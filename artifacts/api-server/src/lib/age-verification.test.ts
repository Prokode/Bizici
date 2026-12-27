import assert from "node:assert/strict";
import test from "node:test";

import {
  AGE_PHOTO_ACCESS_TTL_MS,
  createAgePhotoAccessToken,
  evaluateDeclaredAge,
  verifyAgePhotoAccessToken,
} from "./age-verification-logic";

test("checks the 18th birthday on the UTC calendar date", () => {
  const today = new Date("2026-12-26T12:00:00.000Z");
  assert.equal(evaluateDeclaredAge("2008-12-25", today), "adult");
  assert.equal(evaluateDeclaredAge("2008-12-26", today), "adult");
  assert.equal(evaluateDeclaredAge("2008-12-27", today), "underage");
});

test("rejects malformed and future declared birth dates", () => {
  const today = new Date("2026-12-26T12:00:00.000Z");
  for (const date of ["2008-02-30", "26/12/2000", "2027-01-01", ""]) {
    assert.equal(evaluateDeclaredAge(date, today), null);
  }
});

test("age-restricted photo access tokens are signed and expire", () => {
  const previousSecret = process.env.SESSION_SECRET;
  const photoId = "000000000000000000000001";
  process.env.SESSION_SECRET = "test-only-session-secret";
  try {
    const token = createAgePhotoAccessToken(photoId, 1_000);
    assert.equal(
      verifyAgePhotoAccessToken(photoId, token, 1_001),
      true,
    );
    assert.equal(
      verifyAgePhotoAccessToken("000000000000000000000002", token, 1_001),
      false,
    );
    assert.equal(
      verifyAgePhotoAccessToken(
        photoId,
        token,
        1_001 + AGE_PHOTO_ACCESS_TTL_MS,
      ),
      false,
    );
  } finally {
    if (previousSecret === undefined) delete process.env.SESSION_SECRET;
    else process.env.SESSION_SECRET = previousSecret;
  }
});
