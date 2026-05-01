import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.js';
import { worksApi } from '../api/works.js';
import { moviesApi } from '../api/movies.js';
import { tvApi } from '../api/tv.js';
import { shareApi } from '../api/share.js';
import StarRating from '../components/ui/StarRating.jsx';
import Button from '../components/ui/Button.jsx';
import Spinner from '../components/ui/Spinner.jsx';
import ShareLinkModal from '../components/ShareLinkModal.jsx';
import TypeFilter from '../components/TypeFilter.jsx';
import WorkCard from '../components/WorkCard.jsx';
import { resolvePosterSrc } from '../utils/image.js';
import { consumeLabel } from '../utils/consumeLabel.js';
import { RUNTIME_BUCKETS } from '../utils/runtime.js';
import { resolveRegion } from '../utils/regions.js';

const VALID_WORK_TYPES = ['movie', 'tv', 'anime', 'book'];

function entryId(entry) {
  return entry?.workId ?? (entry?.movieId != null ? String(entry.movieId) : undefined);
}

function entryWorkType(entry) {
  return entry?.workType ?? 'movie';
}

function entryKey(entry) {
  return `${entryWorkType(entry)}:${entryId(entry)}`;
}

function detailsPath(entry) {
  const id = entryId(entry);
  const wt = entryWorkType(entry);
  if (wt === 'book') return `/books/${id}`;
  if (wt === 'anime') return `/anime/${id}`;
  if (wt === 'tv') return `/tv/${id}`;
  return `/movies/${id}`;
}

// Books and anime fail the filter — we don't have reliable streaming-
// provider data for either (Google Books has no provider concept; Jikan's
// streaming data is unreliable). The filter label is "Available on my
// subscriptions" — pretending we know they're available would be a worse
// lie than excluding them. Strict interpretation: when the filter is on,
// only TMDB-backed media (movie/tv) we can verify shows up.
//
// For movie/TV: an entry passes when any of its `flatrate` providers in
// the user's region intersects the user's subscribed providers.
// `undefined` from the cache means "fetch in flight" — keep the entry
// visible to avoid a flash of empty; `null` means "fetch errored" —
// fail safe (treat as no match).
function entryMatchesSubscription(entry, providersCache, subscribedIds, region) {
  const wt = entryWorkType(entry);
  if (wt === 'book' || wt === 'anime') return false;
  const id = entryId(entry);
  const providers = providersCache.get(`${wt}:${id}`);
  if (providers === undefined) return true;
  if (providers === null) return false;
  const flatrate = providers?.[region]?.flatrate ?? [];
  return flatrate.some((p) => subscribedIds.has(p.provider_id));
}

// Inline Lucide Wand2 icon. Path data lifted from lucide-icons (MIT-
// licensed). Drawn at the inherited currentColor; size is em-based so the
// icon scales with the surrounding button text. No new dependency added.
function Wand2Icon({ size = 18 }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="m21.64 3.64-1.28-1.28a1.21 1.21 0 0 0-1.72 0L2.36 18.64a1.21 1.21 0 0 0 0 1.72l1.28 1.28a1.2 1.2 0 0 0 1.72 0L21.64 5.36a1.2 1.2 0 0 0 0-1.72Z" />
      <path d="m14 7 3 3" />
      <path d="M5 6v4" />
      <path d="M19 14v4" />
      <path d="M10 2v2" />
      <path d="M7 8H3" />
      <path d="M21 16h-4" />
      <path d="M11 3H9" />
    </svg>
  );
}

export default function Watchlist() {
  const { user, refreshUser } = useAuth();
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [entries, setEntries] = useState([]);
  const [filter, setFilter] = useState('all');
  const [runtimeFilter, setRuntimeFilter] = useState('any');
  const [subFilter, setSubFilter] = useState(false);
  const [subFilterLoading, setSubFilterLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [busyKeys, setBusyKeys] = useState(new Set());
  const [promptEntry, setPromptEntry] = useState(null);
  const [promptRating, setPromptRating] = useState(null);
  const [modalBusy, setModalBusy] = useState(false);
  const navigate = useNavigate();

  // Per-mount cache of region-keyed providers objects, keyed by
  // `${workType}:${workId}`. Toggling the subscription filter on after
  // the first fetch is instant within a page mount; after navigation away
  // the cache is discarded (the server cache absorbs most of the cost on
  // the next visit anyway — see tmdbService.getWatchProviders cache).
  const providersCacheRef = useRef(new Map());

  // Bumped after each fetch batch completes so the visibleBySubscription
  // useMemo re-evaluates. Without this, mutating the ref's Map wouldn't
  // be visible to React's dependency tracking.
  const [providersTick, setProvidersTick] = useState(0);

  const watchlistShareUrl = user?.watchlistShareToken
    ? `${window.location.origin}/share/watchlist/${user.watchlistShareToken}`
    : null;

  async function handleGenerateWatchlistShare() {
    await shareApi.generateWatchlist();
    await refreshUser();
  }

  async function handleRevokeWatchlistShare() {
    await shareApi.revokeWatchlist();
    await refreshUser();
  }

  const load = useCallback(() => {
    setLoading(true);
    setError(false);
    worksApi
      .getSavedList()
      .then((res) => setEntries(res.data.entries ?? []))
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Provider lookup batch. Fires when the user turns the subscription
  // filter on, but only for movie/TV entries we don't already have
  // cached. Books and anime are skipped entirely (carve-out per the
  // inspection decisions). Promise.allSettled so a single failed lookup
  // doesn't blank the whole filter.
  useEffect(() => {
    if (!subFilter) return undefined;
    if (entries.length === 0) return undefined;

    const cache = providersCacheRef.current;
    const toFetch = entries.filter((entry) => {
      const wt = entryWorkType(entry);
      if (wt !== 'movie' && wt !== 'tv') return false;
      return !cache.has(`${wt}:${entryId(entry)}`);
    });

    if (toFetch.length === 0) return undefined;

    let cancelled = false;
    setSubFilterLoading(true);

    const fetches = toFetch.map((entry) => {
      const wt = entryWorkType(entry);
      const id = entryId(entry);
      const apiCall = wt === 'movie'
        ? moviesApi.getProviders(id)
        : tvApi.getProviders(id);
      return apiCall
        .then((res) => ({ key: `${wt}:${id}`, providers: res.data?.results ?? {} }))
        .catch((err) => {
          if (err?.name === 'CanceledError') return null;
          // Cache null so we don't retry within this mount; the filter
          // helper treats null as "no match" (fail safe).
          return { key: `${wt}:${id}`, providers: null };
        });
    });

    Promise.allSettled(fetches).then((settled) => {
      if (cancelled) return;
      for (const result of settled) {
        if (result.status !== 'fulfilled' || !result.value) continue;
        cache.set(result.value.key, result.value.providers);
      }
      setProvidersTick((t) => t + 1);
      setSubFilterLoading(false);
    });

    return () => { cancelled = true; };
  }, [subFilter, entries]);

  function openPrompt(entry) {
    setPromptEntry(entry);
    setPromptRating(null);
  }

  function closePrompt() {
    setPromptEntry(null);
    setPromptRating(null);
  }

  async function handleSubmitWatched(withRating) {
    if (!promptEntry) return;
    const id = entryId(promptEntry);
    const workType = entryWorkType(promptEntry);
    const key = entryKey(promptEntry);
    const { movieSnapshot } = promptEntry;
    setModalBusy(true);
    try {
      if (withRating && promptRating) {
        await worksApi.rate({ workId: id, workType, value: promptRating, movieSnapshot });
      } else {
        await worksApi.markConsumed({ workId: id, workType, movieSnapshot });
      }
      closePrompt();
      setEntries((prev) => prev.filter((e) => entryKey(e) !== key));
    } finally {
      setModalBusy(false);
    }
  }

  async function handleRemove(entry) {
    const id = entryId(entry);
    const workType = entryWorkType(entry);
    const key = entryKey(entry);
    setBusyKeys((prev) => new Set([...prev, key]));
    try {
      await worksApi.removeFromSaved({ workType, workId: id });
      setEntries((prev) => prev.filter((e) => entryKey(e) !== key));
    } finally {
      setBusyKeys((prev) => {
        const next = new Set(prev);
        next.delete(key);
        return next;
      });
    }
  }

  const visible = filter === 'all'
    ? entries
    : entries.filter((e) => entryWorkType(e) === filter);

  const activeBucket = RUNTIME_BUCKETS.find((b) => b.key === runtimeFilter) ?? RUNTIME_BUCKETS[0];
  const visibleByRuntime = visible.filter((e) =>
    activeBucket.test(e.movieSnapshot?.runtime ?? null)
  );

  const subscribedProviderIds = useMemo(
    () => new Set((user?.streamingSubscriptions ?? []).map((s) => s.providerId)),
    [user?.streamingSubscriptions]
  );

  const region = resolveRegion(user);

  const visibleBySubscription = useMemo(() => {
    if (!subFilter) return visibleByRuntime;
    return visibleByRuntime.filter((entry) =>
      entryMatchesSubscription(
        entry,
        providersCacheRef.current,
        subscribedProviderIds,
        region
      )
    );
    // providersTick forces re-evaluation when the cache fills after a
    // fetch batch — without it the filter would be stuck on first render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subFilter, visibleByRuntime, subscribedProviderIds, region, providersTick]);

  const pickable = visibleBySubscription.filter((e) => VALID_WORK_TYPES.includes(entryWorkType(e)));

  function handleSurprise() {
    if (pickable.length === 0) return;
    const pick = pickable[Math.floor(Math.random() * pickable.length)];
    navigate(detailsPath(pick));
  }

  const surpriseTitle = entries.length === 0
    ? 'Add items to your watchlist first'
    : pickable.length === 0
      ? 'No items match the current filters'
      : undefined;

  const modalAddLabel = promptEntry
    ? consumeLabel(entryWorkType(promptEntry)).addLabel
    : '';
  const modalVerb = modalAddLabel.toLowerCase().replace('as ', '');

  return (
    <div className="max-w-[1100px] mx-auto px-5 md:px-8 py-10 md:py-14">
      <header className="mb-8 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <div>
            <h1 className="font-display text-[26px] text-prose-primary tracking-[-0.01em]">
              Saved for Later
            </h1>
            {!loading && !error && (
              <p className="text-[13px] text-prose-tertiary tracking-[0.03em] font-body mt-1">
                {entries.length === 0
                  ? 'Nothing kept yet.'
                  : `${entries.length} ${entries.length === 1 ? 'story' : 'stories'}, kept for another time.`}
              </p>
            )}
          </div>
          {!loading && !error && entries.length > 0 && (
            <div className="flex items-center gap-3 flex-wrap">
              <Button
                variant="secondary"
                size="md"
                onClick={() => setShareModalOpen(true)}
              >
                Share watchlist
              </Button>
              <Button
                variant="primary"
                size="md"
                onClick={handleSurprise}
                disabled={pickable.length === 0}
                title={surpriseTitle}
              >
                <span className="inline-flex items-center gap-2">
                  <Wand2Icon size={18} />
                  Pick One
                </span>
              </Button>
            </div>
          )}
        </div>

        {!loading && !error && entries.length > 0 && (
          <div className="space-y-3">
            <TypeFilter value={filter} onChange={setFilter} />
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <div className="flex gap-1 flex-wrap">
                {RUNTIME_BUCKETS.map((bucket) => {
                  const active = runtimeFilter === bucket.key;
                  return (
                    <button
                      key={bucket.key}
                      type="button"
                      onClick={() => setRuntimeFilter(bucket.key)}
                      className={`text-[11px] font-body font-medium uppercase tracking-[0.1em] px-3 py-[6px] rounded-full transition-colors duration-200 ease-gentle ${
                        active
                          ? 'bg-cyan-accent/10 text-cyan-accent'
                          : 'text-prose-tertiary hover:text-prose-primary'
                      }`}
                    >
                      {bucket.label}
                    </button>
                  );
                })}
              </div>
              <span className="text-[11px] text-prose-muted font-body">
                Movie = film length · TV/Anime = one episode · Book = reading time
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={subFilter}
                  onChange={(e) => setSubFilter(e.target.checked)}
                  className="w-4 h-4 accent-lavender"
                />
                <span className="text-[13px] text-prose-secondary font-body">
                  Available on my subscriptions
                </span>
              </label>
              {subFilter && subscribedProviderIds.size === 0 && (
                <p className="text-[12px] text-prose-tertiary font-body italic">
                  You haven&rsquo;t set any subscriptions yet.{' '}
                  <Link
                    to="/profile"
                    className="text-lavender hover:text-lavender-hover transition-colors duration-200"
                  >
                    Set them in Profile
                  </Link>{' '}
                  to filter by what you can stream.
                </p>
              )}
            </div>
          </div>
        )}
      </header>

      {loading && (
        <div className="flex justify-center py-32">
          <Spinner />
        </div>
      )}

      {!loading && error && (
        <div className="text-center py-16 space-y-4" role="status" aria-live="polite">
          <p className="text-prose-secondary font-body italic max-w-[480px] mx-auto">
            Couldn&rsquo;t load your watchlist. Try again in a moment.
          </p>
          <Button variant="secondary" size="md" onClick={load}>
            Try again
          </Button>
        </div>
      )}

      {!loading && !error && entries.length === 0 && (
        <div className="text-center py-24 space-y-4">
          <p className="text-prose-secondary font-body italic">
            Nothing kept yet. Pick something worth coming back to.
          </p>
          <Link
            to="/"
            className="text-lavender hover:text-lavender-hover font-body transition-colors duration-200 text-[14px]"
          >
            Explore stories →
          </Link>
        </div>
      )}

      {!loading && !error && entries.length > 0 && visible.length === 0 && (
        <p className="text-prose-tertiary font-body italic text-center py-16">
          No {filter === 'book' ? 'books' : filter === 'anime' ? 'anime' : filter === 'tv' ? 'series' : 'films'} kept yet.
        </p>
      )}

      {!loading && !error && visible.length > 0 && visibleByRuntime.length === 0 && (
        <p className="text-prose-tertiary font-body italic text-center py-16">
          Nothing fits that length.
        </p>
      )}

      {!loading
        && !error
        && visibleByRuntime.length > 0
        && visibleBySubscription.length === 0
        && subFilter
        && subscribedProviderIds.size > 0
        && !subFilterLoading && (
        <p className="text-prose-tertiary font-body italic text-center py-16">
          Nothing in your watchlist is on your current subscriptions.
        </p>
      )}

      {!loading && !error && visibleByRuntime.length > 0 && (visibleBySubscription.length > 0 || subFilterLoading) && (
        <div className="relative">
          <div className={`grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4 md:gap-6 ${subFilterLoading ? 'opacity-50 pointer-events-none' : ''}`}>
            {visibleBySubscription.map((entry) => {
              const wt = entryWorkType(entry);
              const key = entryKey(entry);
              const busy = busyKeys.has(key);
              // Adapter: reshape the watchlist entry's snake_case-ish snapshot
              // into WorkCard's flat `item` shape. resolvePosterSrc keeps
              // provider-specific URL handling (TMDB w500 vs Google Books vs
              // MAL) inside one place. vote_average is null because the
              // snapshot doesn't carry rating data — WorkCard hides the star
              // row when rating is null.
              const cardItem = {
                id: entryId(entry),
                workType: wt,
                title: entry.movieSnapshot?.title ?? '',
                poster_url: resolvePosterSrc(entry.movieSnapshot?.posterPath),
                release_date: entry.movieSnapshot?.releaseDate ?? null,
                vote_average: null,
              };
              return (
                <div key={key} className="flex flex-col gap-3">
                  <WorkCard item={cardItem} workType={wt} />
                  <div className="flex flex-col gap-2">
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => openPrompt(entry)}
                      disabled={busy}
                      className="w-full"
                    >
                      {consumeLabel(wt).addLabel}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleRemove(entry)}
                      disabled={busy}
                      className="w-full"
                    >
                      Remove
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
          {subFilterLoading && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="bg-bg-surface/90 border-[0.5px] border-border-subtle rounded-xl px-5 py-3 backdrop-blur-sm flex items-center gap-3 pointer-events-auto">
                <Spinner size="sm" />
                <span className="text-[13px] font-body text-prose-secondary">
                  Checking your subscriptions&hellip;
                </span>
              </div>
            </div>
          )}
        </div>
      )}

      <ShareLinkModal
        open={shareModalOpen}
        title="Share watchlist"
        itemLabel="watchlist"
        url={watchlistShareUrl}
        onGenerate={handleGenerateWatchlistShare}
        onRevoke={handleRevokeWatchlistShare}
        onClose={() => setShareModalOpen(false)}
      />

      {/* Mark as Finished modal — design-system §7.7 */}
      {promptEntry && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-[10px]"
          style={{ backgroundColor: 'rgba(10, 11, 20, 0.7)' }}
        >
          <div className="bg-bg-surface border-[0.5px] border-border-subtle rounded-xl p-8 max-w-[480px] w-full space-y-5">
            <h3 className="font-display italic text-[22px] text-prose-primary leading-[1.3]">
              {modalAddLabel}
            </h3>
            <p className="text-body-l text-prose-secondary font-body">
              Would you like to rate{' '}
              <span className="text-prose-primary">{promptEntry.movieSnapshot?.title}</span>?
            </p>
            <div className="py-2">
              <StarRating value={promptRating} onRate={setPromptRating} size="lg" />
            </div>
            <div className="flex flex-col gap-2 pt-1">
              <Button
                variant="primary"
                size="md"
                onClick={() => handleSubmitWatched(true)}
                disabled={!promptRating || modalBusy}
                className="w-full"
              >
                Submit rating &amp; {modalVerb}
              </Button>
              <Button
                variant="secondary"
                size="md"
                onClick={() => handleSubmitWatched(false)}
                disabled={modalBusy}
                className="w-full"
              >
                Skip — just {modalVerb}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
