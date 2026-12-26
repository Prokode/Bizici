import { getAuth } from "@clerk/express";
import type { Request } from "express";
import { User } from "@workspace/db";

export const AGE_RULE_VERSION = "18-plus-self-attestation-v1";
export {
  AGE_PHOTO_ACCESS_TTL_MS,
  createAgePhotoAccessToken,
  evaluateDeclaredAge,
  signAgeRestrictedPhotoUrl,
  verifyAgePhotoAccessToken,
} from "./age-verification-logic";

export type AgeVerificationRecord = {
  result: "adult" | "underage";
  checkedAt: Date;
  method: "self_attestation";
  ruleVersion: string;
};

export async function getAgeVerificationForUser(
  userId: string,
): Promise<AgeVerificationRecord | null> {
  if (!userId) return null;
  const user = await User.findById(userId).select("ageVerification").lean();
  return (user?.ageVerification as AgeVerificationRecord | null | undefined) ?? null;
}

export async function getAgeVerificationForRequest(
  req: Request,
): Promise<AgeVerificationRecord | null> {
  const auth = getAuth(req);
  const clerkUserId =
    (auth?.sessionClaims?.userId as string | undefined) ?? auth?.userId;
  if (!clerkUserId) return null;

  const user = await User.findOne({ clerkUserId })
    .select("ageVerification")
    .lean();
  return (user?.ageVerification as AgeVerificationRecord | null | undefined) ?? null;
}
