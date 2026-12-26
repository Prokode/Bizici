export const SHOP_SOCIAL_NETWORKS = [
  "instagram",
  "tiktok",
  "facebook",
] as const;

export type ShopSocialNetwork = (typeof SHOP_SOCIAL_NETWORKS)[number];
export type ShopSocialLinksUpdate = Partial<
  Record<ShopSocialNetwork, string | null>
>;

const ALLOWED_HOSTS: Record<ShopSocialNetwork, ReadonlySet<string>> = {
  instagram: new Set(["instagram.com", "www.instagram.com"]),
  tiktok: new Set(["tiktok.com", "www.tiktok.com", "m.tiktok.com"]),
  facebook: new Set([
    "facebook.com",
    "www.facebook.com",
    "m.facebook.com",
    "fb.com",
    "www.fb.com",
  ]),
};

type ParseResult =
  | { success: true; values: ShopSocialLinksUpdate }
  | { success: false };

export function parseShopSocialLinks(input: unknown): ParseResult {
  if (
    typeof input !== "object" ||
    input === null ||
    Array.isArray(input)
  ) {
    return { success: false };
  }

  const record = input as Record<string, unknown>;
  if (Object.keys(record).some((key) => !SHOP_SOCIAL_NETWORKS.includes(key as ShopSocialNetwork))) {
    return { success: false };
  }

  const values: ShopSocialLinksUpdate = {};
  for (const network of SHOP_SOCIAL_NETWORKS) {
    if (!Object.hasOwn(record, network)) continue;
    const rawValue = record[network];

    if (rawValue === null) {
      values[network] = null;
      continue;
    }
    if (typeof rawValue !== "string" || rawValue.length > 2048) {
      return { success: false };
    }

    const trimmed = rawValue.trim();
    if (!trimmed) {
      values[network] = null;
      continue;
    }

    try {
      const url = new URL(trimmed);
      if (
        url.protocol !== "https:" ||
        url.port ||
        url.username ||
        url.password ||
        !ALLOWED_HOSTS[network].has(url.hostname.toLowerCase())
      ) {
        return { success: false };
      }
      values[network] = url.toString();
    } catch {
      return { success: false };
    }
  }

  return { success: true, values };
}
