export const SWIPE_THRESHOLD_PX = 72;
export const SWIPE_VELOCITY_PX_MS = 0.42;

export function computeSwipeDelta(startX, currentX) {
  if (!Number.isFinite(startX) || !Number.isFinite(currentX)) return 0;
  return currentX - startX;
}

export function shouldDismissOnSwipe(deltaX, velocityPxPerMs = 0) {
  if (!Number.isFinite(deltaX)) return false;
  if (Math.abs(deltaX) >= SWIPE_THRESHOLD_PX) return true;
  if (
    Number.isFinite(velocityPxPerMs) &&
    Math.abs(velocityPxPerMs) >= SWIPE_VELOCITY_PX_MS &&
    Math.abs(deltaX) >= 22
  ) {
    return true;
  }
  return false;
}

export function computeSwipeOpacity(deltaX) {
  if (!Number.isFinite(deltaX)) return 1;
  const ratio = Math.min(1, Math.abs(deltaX) / 180);
  return Math.max(0.2, Number((1 - ratio * 0.75).toFixed(3)));
}
