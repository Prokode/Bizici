import assert from "node:assert/strict";
import test from "node:test";

import { parseShopSocialLinks } from "./shopSocialLinks";

test("normalizes valid HTTPS links for supported social networks", () => {
  const result = parseShopSocialLinks({
    instagram: " https://www.instagram.com/bizici ",
    tiktok: "https://www.tiktok.com/@bizici",
    facebook: "https://m.facebook.com/bizici",
  });

  assert.deepEqual(result, {
    success: true,
    values: {
      instagram: "https://www.instagram.com/bizici",
      tiktok: "https://www.tiktok.com/@bizici",
      facebook: "https://m.facebook.com/bizici",
    },
  });
});

test("converts blank or null values to cleared links", () => {
  assert.deepEqual(
    parseShopSocialLinks({ instagram: " ", facebook: null }),
    { success: true, values: { instagram: null, facebook: null } },
  );
});

test("rejects insecure, mismatched, malformed, and oversized links", () => {
  for (const input of [
    { instagram: "http://instagram.com/bizici" },
    { instagram: "https://notinstagram.com/bizici" },
    { tiktok: "https://instagram.com/bizici" },
    { facebook: "javascript:alert(1)" },
    { facebook: `https://facebook.com/${"a".repeat(2048)}` },
    { other: "https://example.com" },
    null,
  ]) {
    assert.equal(parseShopSocialLinks(input).success, false);
  }
});
