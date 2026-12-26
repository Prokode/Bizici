import { createHmac, timingSafeEqual } from "node:crypto";

export const AGE_PHOTO_ACCESS_TTL_MS = 10 * 60 * 1000;

export function evaluateDeclaredAge(
  birthDate: unknown,
  now = new Date(),
): "adult" | "underage" | null {
  if (typeof birthDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) {
    return null;
  }

  const [year, month, day] = birthDate.split("-").map(Number);
  const parsed = new Date(Date.UTC(year!, month! - 1, day!));
  if (
    !Number.isFinite(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== birthDate ||
    parsed.getTime() >
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  ) {
    return null;
  }

  let age = now.getUTCFullYear() - year!;
  if (
    now.getUTCMonth() + 1 < month! ||
    (now.getUTCMonth() + 1 === month! && now.getUTCDate() < day!)
  ) {
    age -= 1;
  }
  return age >= 18 ? "adult" : "underage";
}

function agePhotoSignature(photoId: string, expiresAt: number): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret) throw new Error("SESSION_SECRET is required for age-restricted photos");
  return createHmac("sha256", secret)
    .update(`product-photo:${photoId}:${expiresAt}:age-access-v1`)
    .digest("base64url");
}

export function createAgePhotoAccessToken(
  photoId: string,
  now = Date.now(),
): string {
  const expiresAt = now + AGE_PHOTO_ACCESS_TTL_MS;
  return `${expiresAt}.${agePhotoSignature(photoId, expiresAt)}`;
}

export function verifyAgePhotoAccessToken(
  photoId: string,
  token: unknown,
  now = Date.now(),
): boolean {
  if (typeof token !== "string") return false;
  const [expiresRaw, suppliedSignature, ...extra] = token.split(".");
  const expiresAt = Number(expiresRaw);
  if (
    extra.length ||
    !Number.isSafeInteger(expiresAt) ||
    expiresAt <= now ||
    expiresAt > now + AGE_PHOTO_ACCESS_TTL_MS + 5_000 ||
    !suppliedSignature
  ) {
    return false;
  }

  try {
    const expected = Buffer.from(agePhotoSignature(photoId, expiresAt), "base64url");
    const supplied = Buffer.from(suppliedSignature, "base64url");
    return supplied.length === expected.length && timingSafeEqual(supplied, expected);
  } catch {
    return false;
  }
}

export function signAgeRestrictedPhotoUrl(photoUrl: string): string | null {
  const match = /\/product-photos\/([a-f\d]{24})(?:\?.*)?$/i.exec(photoUrl);
  if (!match?.[1]) return null;
  const access = createAgePhotoAccessToken(match[1]);
  const separator = photoUrl.includes("?") ? "&" : "?";
  return `${photoUrl}${separator}ageAccess=${encodeURIComponent(access)}`;
}
