export const MAX_BRAND_NAME_LENGTH = 80;

export function normalizeBrandName(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}

export function parseBrandName(value: unknown): { name: string | null; error: string | null } {
  if (value == null) return { name: null, error: null };
  if (typeof value !== "string") return { name: null, error: "brand must be a string" };

  const name = value.normalize("NFKC").trim().replace(/\s+/g, " ");
  if (!name) return { name: null, error: null };
  if (name.length > MAX_BRAND_NAME_LENGTH) {
    return { name: null, error: `brand must be at most ${MAX_BRAND_NAME_LENGTH} characters` };
  }
  return { name, error: null };
}
