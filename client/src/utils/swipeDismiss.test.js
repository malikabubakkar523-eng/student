import assert from "node:assert/strict";
import test from "node:test";
import {
  computeSwipeDelta,
  computeSwipeOpacity,
  shouldDismissOnSwipe
} from "./swipeDismiss.js";

test("computeSwipeDelta computes signed horizontal drag distance", () => {
  assert.equal(computeSwipeDelta(100, 185), 85);
  assert.equal(computeSwipeDelta(200, 120), -80);
  assert.equal(computeSwipeDelta(NaN, 120), 0);
});

test("shouldDismissOnSwipe dismisses on distance threshold or fast flick", () => {
  assert.equal(shouldDismissOnSwipe(40, 0.1), false);
  assert.equal(shouldDismissOnSwipe(72, 0.05), true);
  assert.equal(shouldDismissOnSwipe(-75, -0.05), true);
  assert.equal(shouldDismissOnSwipe(30, 0.5), true);
  assert.equal(shouldDismissOnSwipe(10, 0.9), false);
});

test("computeSwipeOpacity fades gracefully while dragging off screen", () => {
  assert.equal(computeSwipeOpacity(0), 1);
  assert.ok(computeSwipeOpacity(90) < 0.75);
  assert.equal(computeSwipeOpacity(500), 0.25);
});
