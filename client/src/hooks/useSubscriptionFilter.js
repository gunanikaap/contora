import { useEffect, useState, useSyncExternalStore, useCallback } from 'react';
import { useAuth } from './useAuth.js';
import { moviesApi } from '../api/movies.js';
import { tvApi } from '../api/tv.js';
import { resolveRegion } from '../utils/regions.js';

// Shared "Available on my subscriptions" filter, used by Watchlist (one
// grid, strict hide of book/anime), Home (five carousels, narrow movie/TV
// rows in place; book/anime rows render to nothing via HorizontalRow's
// existing empty-items branch), and the per-type Movies/TV home pages
// (one grid each).
//
// Module-level state intentionally — multiple components read the same
// boolean and the same provider cache during a session. Toggling the
// filter on Watchlist and navigating to Home should keep it on (and
// hit the cache for any items already fetched).
//
// Persistence: filter boolean lives in localStorage so the user's
// "I want subscription-filtered everything" mental model survives
// reload. Provider cache lives in module memory only — re-fetched
// after reload, but the server's 60-min TMDB cache eats most of it.

const STORAGE_KEY = 'cineverse_subFilter';
const PROVIDERS_CACHE = new Map();   // key: `${workType}:${id}`, value: region-keyed providers obj or null
const SUBSCRIBERS = new Set();        // setState callbacks for subFilter syncing across mounts

// External store: read the localStorage-backed boolean.
function readFilter() {
  try { return localStorage.getItem(STORAGE_KEY) === '1'; } catch { return false; }
}

let currentFilter = readFilter();

function getSnapshot() { return currentFilter; }
function getServerSnapshot() { return false; }   // SSR-safe; no SSR in this app but keep the contract

function subscribe(callback) {
  SUBSCRIBERS.add(callback);
  return () => SUBSCRIBERS.delete(callback);
}

function setFilterShared(next) {
  if (next === currentFilter) return;
  currentFilter = next;
  try {
    if (next) localStorage.setItem(STORAGE_KEY, '1');
    else localStorage.removeItem(STORAGE_KEY);
  } catch { /* private mode etc. — ignore */ }
  SUBSCRIBERS.forEach((fn) => fn());
}

// Pure helper. Doesn't mutate; reads from the shared cache.
function entryMatchesSubscription(item, defaultWorkType, subscribedIds, region) {
  const workType = item.workType ?? defaultWorkType;
  if (workType === 'book' || workType === 'anime') return false;
  const id = item.id ?? item.workId;
  if (id == null) return false;
  const providers = PROVIDERS_CACHE.get(`${workType}:${id}`);
  if (providers === undefined) return true;   // fetch in flight — keep visible
  if (providers === null) return false;        // fetch errored — fail safe
  const flatrate = providers?.[region]?.flatrate ?? [];
  return flatrate.some((p) => subscribedIds.has(p.provider_id));
}

export function useSubscriptionFilter() {
  const { user } = useAuth();
  const subFilter = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const [subFilterLoading, setSubFilterLoading] = useState(false);
  // Tick increments after each fetch batch lands so consumers using
  // useMemo on filterItems re-evaluate against the freshly-filled cache.
  const [tick, setTick] = useState(0);

  const subscribedProviderIds = (() => {
    return new Set((user?.streamingSubscriptions ?? []).map((s) => s.providerId));
  })();
  const region = resolveRegion(user);

  const setSubFilter = useCallback((next) => {
    setFilterShared(typeof next === 'function' ? next(currentFilter) : next);
  }, []);

  // ensureFetched: dispatch fetches for any (workType, id) pairs not in
  // the cache yet. Books and anime are excluded from the fetch list — we
  // never look up providers for them; the filter predicate handles them.
  const ensureFetched = useCallback(async (items, defaultWorkType) => {
    if (!subFilter) return;
    if (!items || items.length === 0) return;

    const toFetch = [];
    for (const item of items) {
      const workType = item.workType ?? defaultWorkType;
      if (workType !== 'movie' && workType !== 'tv') continue;
      const id = item.id ?? item.workId;
      if (id == null) continue;
      const key = `${workType}:${id}`;
      if (PROVIDERS_CACHE.has(key)) continue;
      toFetch.push({ workType, id, key });
    }
    if (toFetch.length === 0) return;

    setSubFilterLoading(true);
    try {
      const fetches = toFetch.map(({ workType, id, key }) => {
        const apiCall = workType === 'movie' ? moviesApi.getProviders(id) : tvApi.getProviders(id);
        return apiCall
          .then((res) => ({ key, providers: res.data?.results ?? {} }))
          .catch((err) => {
            if (err?.name === 'CanceledError') return null;
            return { key, providers: null };
          });
      });
      const settled = await Promise.allSettled(fetches);
      for (const result of settled) {
        if (result.status !== 'fulfilled' || !result.value) continue;
        PROVIDERS_CACHE.set(result.value.key, result.value.providers);
      }
      setTick((t) => t + 1);
    } finally {
      setSubFilterLoading(false);
    }
  }, [subFilter]);

  // filterItems: synchronous predicate over an array. Use this to render
  // the filtered view. ensureFetched should be called separately (in an
  // effect) to populate the cache before filterItems sees the items.
  const filterItems = useCallback((items, defaultWorkType) => {
    if (!subFilter) return items ?? [];
    if (!items) return [];
    return items.filter((item) =>
      entryMatchesSubscription(item, defaultWorkType, subscribedProviderIds, region)
    );
  // tick is included so memoized callers re-run after fetches land.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subFilter, subscribedProviderIds, region, tick]);

  const hasNoSubscriptions = subscribedProviderIds.size === 0;

  return {
    subFilter,
    setSubFilter,
    subFilterLoading,
    ensureFetched,
    filterItems,
    hasNoSubscriptions,
  };
}
