const CHUNK_RELOAD_STORAGE_KEY = "smit_chunk_reload_at";
const CHUNK_RELOAD_COOLDOWN_MS = 15000;

export function isChunkLoadError(error) {
  const name = String(error?.name || "");
  const message = String(error?.message || error || "");
  if (name === "ChunkLoadError") return true;
  return /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|Loading chunk [^\s]+ failed|Unable to preload CSS/i.test(
    message
  );
}

export function tryReloadForChunkUpdate(options = {}) {
  const storage =
    options.storage !== undefined
      ? options.storage
      : typeof window !== "undefined"
        ? window.sessionStorage
        : null;
  const reloadFn =
    options.reloadFn ||
    (typeof window !== "undefined" ? () => window.location.reload() : null);
  const nowMs = typeof options.nowMs === "number" ? options.nowMs : Date.now();

  if (typeof reloadFn !== "function") return false;

  try {
    const rawLast = storage?.getItem?.(CHUNK_RELOAD_STORAGE_KEY);
    const lastMs = rawLast ? Number(rawLast) : 0;
    if (Number.isFinite(lastMs) && lastMs > 0 && nowMs - lastMs < CHUNK_RELOAD_COOLDOWN_MS) {
      return false;
    }
    storage?.setItem?.(CHUNK_RELOAD_STORAGE_KEY, String(nowMs));
  } catch {
    // Proceed with one-shot reload if storage is unavailable
  }

  reloadFn();
  return true;
}

export function lazyWithRetry(lazyFactory, importer, options = {}) {
  return lazyFactory(async () => {
    try {
      return await importer();
    } catch (error) {
      if (isChunkLoadError(error) && tryReloadForChunkUpdate(options)) {
        return new Promise(() => {});
      }
      throw error;
    }
  });
}
