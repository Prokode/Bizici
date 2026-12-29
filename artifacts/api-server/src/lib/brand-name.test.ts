import assert from "node:assert/strict";
import test from "node:test";

import { normalizeBrandName, parseBrandName } from "./brand-name";

test("brand labels trim and collapse whitespace while preserving display casing", () => {
  assert.deepEqual(parseBrandName("  Acme\t  Foods  "), {
    name: "Acme Foods",
    error: null,
  });
});

test("brand uniqueness ignores case, accents, and repeated whitespace", () => {
  assert.equal(normalizeBrandName("  CAFÉ\t  Rio "), "cafe rio");
});

test("blank brands are optional and invalid or oversized values are rejected", () => {
  assert.deepEqual(parseBrandName("   "), { name: null, error: null });
  assert.deepEqual(parseBrandName(null), { name: null, error: null });
  assert.equal(parseBrandName({}).error, "brand must be a string");
  assert.equal(parseBrandName("B".repeat(81)).error, "brand must be at most 80 characters");
});
