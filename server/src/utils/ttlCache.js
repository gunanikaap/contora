// In-memory TTL cache factory. Each call to `createTtlCache()` returns an
// independent Map-backed cache with `get` and `set` methods. Used by the
// provider services (tmdbService, animeService, booksService) to avoid
// re-hitting external APIs on every request.
//
// Design notes:
//   - Module-scoped in each consumer (one cache per service). Lost on
//     server restart — acceptable at current scale.
//   - `set` rejects null / undefined / empty-array values so transient
//     provider failures don't pin the absence for the full TTL. Callers
//     with envelope responses (e.g. `{ results: [] }`) should do their
//     own "meaningfully empty" check before calling `set` — this layer
//     only catches the most obvious bad values.
//   - Errors from upstream calls must NOT be cached. Callers propagate
//     them so the literary error-state rendering keeps working.

export function createTtlCache() {
  const cache = new Map();

  return {
    get(key) {
      const entry = cache.get(key);
      if (!entry) return null;
      if (entry.expiresAt < Date.now()) {
        cache.delete(key);
        return null;
      }
      return entry.value;
    },

    set(key, value, ttlMs) {
      if (value === null || value === undefined) return;
      if (Array.isArray(value) && value.length === 0) return;
      cache.set(key, { value, expiresAt: Date.now() + ttlMs });
    },
  };
}
