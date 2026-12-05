import assert from "node:assert/strict";
import { test } from "node:test";
import { nextHalfLife, predictedRecall, validMask } from "../src/learning.js";

test("unseen characters are selected before practiced ones", () => {
  assert.equal(predictedRecall(null), 0);
  const reviewedOneHourAgo = new Date(Date.now() - 3_600_000);
  assert.ok(Math.abs(predictedRecall({ correct_count: 1, incorrect_count: 0, half_life: 1, last_reviewed_at: reviewedOneHourAgo }) - 0.5) < 0.001);
});

test("correct answers extend half-life; mistakes shorten it", () => {
  assert.equal(nextHalfLife(2, true, false), 4);
  assert.equal(nextHalfLife(2, true, true), 2.7);
  assert.equal(nextHalfLife(2, false, false), 1.3);
  assert.equal(nextHalfLife(0.25, false, false), 0.25);
});

test("six-dot masks are exactly integers from zero through 63", () => {
  assert.equal(validMask(0), true);
  assert.equal(validMask(63), true);
  assert.equal(validMask(64), false);
  assert.equal(validMask(2.5), false);
});
