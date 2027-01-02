import assert from "node:assert/strict";
import test from "node:test";
import { isChunkLoadError, lazyWithRetry, tryReloadForChunkUpdate } from "./chunkRecovery.js";

test("isChunkLoadError detects Vite and Rollup dynamic module fetch failures", () => {
  assert.equal(
    isChunkLoadError(
      new TypeError("Failed to fetch dynamically imported module: https://example.com/assets/SignInScreen-123.js")
    ),
    true
  );
  assert.equal(
    isChunkLoadError(new Error("Importing a module script failed.")),
    true
  );
  assert.equal(isChunkLoadError(new Error("Network validation error")), false);
});

test("tryReloadForChunkUpdate reloads once and blocks rapid reload loops", () => {
  const store = new Map();
  const storage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, v)
  };
  let reloadCount = 0;

  assert.equal(
    tryReloadForChunkUpdate({ storage, reloadFn: () => { reloadCount += 1; }, nowMs: 10000 }),
    true
  );
  assert.equal(reloadCount, 1);

  assert.equal(
    tryReloadForChunkUpdate({ storage, reloadFn: () => { reloadCount += 1; }, nowMs: 15000 }),
    false
  );
  assert.equal(reloadCount, 1);

  assert.equal(
    tryReloadForChunkUpdate({ storage, reloadFn: () => { reloadCount += 1; }, nowMs: 30000 }),
    true
  );
  assert.equal(reloadCount, 2);
});

test("lazyWithRetry triggers reload recovery when chunk fetch fails", async () => {
  let reloaded = false;
  const loader = lazyWithRetry(
    (fn) => fn,
    async () => {
      throw new TypeError("Failed to fetch dynamically imported module: /assets/SignInScreen-old.js");
    },
    {
      storage: null,
      reloadFn: () => {
        reloaded = true;
      }
    }
  );

  const raceResult = await Promise.race([
    loader(),
    new Promise((resolve) => setTimeout(() => resolve("pending_reload"), 25))
  ]);
  assert.equal(reloaded, true);
  assert.equal(raceResult, "pending_reload");
});
