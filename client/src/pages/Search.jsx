import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { moviesApi } from '../api/movies.js';
import { tvApi } from '../api/tv.js';
import { animeApi } from '../api/anime.js';
import { booksApi } from '../api/books.js';
import Input from '../components/ui/Input.jsx';
import Button from '../components/ui/Button.jsx';
import ChipType from '../components/ui/ChipType.jsx';
import StarRating from '../components/ui/StarRating.jsx';
import Spinner from '../components/ui/Spinner.jsx';

const TMDB_IMG_BASE = 'https://image.tmdb.org/t/p/w500';
const DEBOUNCE_MS = 400;
const MIN_QUERY_LENGTH = 2;

// Matches Home's PROVIDER_LABELS ordering and naming, so the "Some sources
// are unavailable right now" hint reads consistently across the two surfaces.
const PROVIDER_LABELS = ['movie', 'tv', 'anime', 'book'];

// Each provider carries its own response envelope:
//   TMDB (movies, TV): res.data.results
//   Jikan (anime):     res.data.data
//   Google Books:      res.data.items
// Index matches PROVIDER_LABELS / the Promise.allSettled argument order.
function extractList(result, providerIndex) {
  if (result.status !== 'fulfilled') return null;
  const payload = result.value?.data;
  if (!payload) return [];
  if (providerIndex === 2) return Array.isArray(payload.data) ? payload.data : [];
  if (providerIndex === 3) return Array.isArray(payload.items) ? payload.items : [];
  return Array.isArray(payload.results) ? payload.results : [];
}

function workTypeToChip(workType) {
  return workType === 'movie' ? 'film' : workType;
}

function detailPath(workType, id) {
  if (workType === 'book') return `/books/${id}`;
  if (workType === 'anime') return `/anime/${id}`;
  if (workType === 'tv') return `/tv/${id}`;
  return `/movies/${id}`;
}

function tagWorkType(list, workType) {
  return list.map((item) => ({ ...item, workType }));
}

function interleave(lists) {
  const out = [];
  const maxLen = Math.max(0, ...lists.map((l) => l.length));
  for (let i = 0; i < maxLen; i++) {
    for (let j = 0; j < lists.length; j++) {
      if (i < lists[j].length) out.push(lists[j][i]);
    }
  }
  return out;
}

// Memoised so typing doesn't re-render every card between debounce fires —
// the `item` references stay stable while `results` is unchanged, so the
// default shallow compare on props correctly skips.
const SearchCard = memo(function SearchCard({ item }) {
  const workType = item.workType ?? 'movie';
  const title = item.title ?? item.name ?? item.title_english ?? '';
  const dateStr = item.release_date ?? item.first_air_date ?? item.aired?.from;
  const year = typeof dateStr === 'string' ? dateStr.slice(0, 4) : null;
  const rawRating = typeof item.vote_average === 'number' ? item.vote_average : null;
  const ratingLabel = rawRating ? rawRating.toFixed(1) : null;
  const stars = rawRating ? Math.max(0, Math.min(5, Math.round(rawRating / 2))) : 0;
  const to = detailPath(workType, item.id);
  const posterSrc = item.poster_url
    ?? (item.poster_path ? `${TMDB_IMG_BASE}${item.poster_path}` : null);

  return (
    <Link
      to={to}
      className="group block bg-bg-surface border-[0.5px] border-border-subtle rounded-xl overflow-hidden transition-[transform,border-color] duration-300 ease-gentle hover:-translate-y-[3px] hover:border-border-muted focus:outline-none focus-visible:-translate-y-[3px] focus-visible:border-lavender"
    >
      {posterSrc ? (
        <img
          src={posterSrc}
          alt={title}
          className="w-full aspect-[2/3] object-cover"
          loading="lazy"
        />
      ) : (
        <div className="w-full aspect-[2/3] bg-bg-elevated flex items-center justify-center text-prose-muted text-[12px] font-body">
          No poster
        </div>
      )}
      <div className="p-4 md:p-3 space-y-2">
        <ChipType type={workTypeToChip(workType)} />
        <p className="font-display text-[16px] leading-[1.25] text-prose-primary line-clamp-2">
          {title}
        </p>
        <p className="text-[12px] text-prose-tertiary font-body">{year ?? '—'}</p>
        {ratingLabel && (
          <div className="flex items-center gap-2 pt-1">
            <StarRating value={stars} size="sm" readOnly />
            <span className="text-[12px] text-prose-secondary font-body">{ratingLabel}</span>
          </div>
        )}
      </div>
    </Link>
  );
});

export default function Search() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQuery = searchParams.get('q') ?? '';
  const [query, setQuery] = useState(initialQuery);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [failedProviders, setFailedProviders] = useState([]);
  const [searched, setSearched] = useState(false);
  const debounceRef = useRef(null);
  // Tracks the most recent in-flight query so stale Promise.allSettled responses can be dropped.
  // Belt-and-suspenders alongside the AbortController below: if a response arrives in the brief
  // window between abort signal dispatch and the actual cancellation, this guard still drops it.
  const lastQueryRef = useRef('');
  // Aborts the in-flight 4-provider fan-out when the user types again. One controller per
  // runSearch call; aborting it cancels all four outbound requests cleanly, freeing Jikan's
  // rate-limit budget rather than letting old queries serialize through the queue.
  const abortRef = useRef(null);

  const runSearch = useCallback((trimmed) => {
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const { signal } = controller;

    setLoading(true);
    setError(false);
    setFailedProviders([]);
    setSearched(true);
    lastQueryRef.current = trimmed;
    Promise.allSettled([
      moviesApi.search(trimmed, 1, { signal }),
      tvApi.search(trimmed, 1, { signal }),
      animeApi.search(trimmed, 1, { signal }),
      booksApi.search(trimmed, 1, { signal }),
    ]).then((settled) => {
      if (lastQueryRef.current !== trimmed) return;
      const perProvider = [];
      const failed = [];
      settled.forEach((result, i) => {
        const list = extractList(result, i);
        if (list === null) {
          failed.push(PROVIDER_LABELS[i]);
          console.warn(
            `[search] provider "${PROVIDER_LABELS[i]}" failed: `
            + `${result.reason?.message ?? result.reason}`
          );
          perProvider.push([]);
        } else {
          perProvider.push(tagWorkType(list, PROVIDER_LABELS[i]));
        }
      });
      const merged = interleave(perProvider);
      const seen = new Set();
      const deduped = merged.filter((item) => {
        const key = `${item.workType}:${item.id}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
      setResults(deduped);
      setFailedProviders(failed);
      // Only surface the error UI when EVERY provider failed. A partial
      // failure still shows results + a muted "some sources unavailable" hint.
      setError(failed.length === PROVIDER_LABELS.length);
      setLoading(false);
    });
  }, []);

  function handleQueryChange(e) {
    const val = e.target.value;
    setQuery(val);
    clearTimeout(debounceRef.current);
    const trimmed = val.trim();
    if (trimmed.length < MIN_QUERY_LENGTH) {
      setResults([]);
      setSearched(false);
      setError(false);
      lastQueryRef.current = '';
      if (searchParams.has('q')) setSearchParams({}, { replace: true });
      return;
    }
    debounceRef.current = setTimeout(() => {
      setSearchParams({ q: trimmed }, { replace: true });
      runSearch(trimmed);
    }, DEBOUNCE_MS);
  }

  // Honour ?q= on first mount so deep-links work. Subsequent URL updates come from our
  // own debounce callback, so we don't need to re-react to searchParams changes.
  useEffect(() => {
    const trimmed = initialQuery.trim();
    if (trimmed.length >= MIN_QUERY_LENGTH) {
      runSearch(trimmed);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Clear the debounce timer on unmount so a pending setTimeout doesn't fire
  // setSearchParams / setLoading after the component has left the tree.
  // Same cleanup also aborts any in-flight 4-provider fan-out so requests
  // don't keep traveling the rate-limit queue once the user has navigated away.
  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      if (abortRef.current) abortRef.current.abort();
    };
  }, []);

  const trimmed = query.trim();
  const showFirstVisit = !searched && !loading && !error;
  const showNoResults = !loading && !error && searched && results.length === 0;

  return (
    <div className="max-w-[1100px] mx-auto px-5 md:px-8 py-10 md:py-14">
      <section className="mb-10 md:mb-12">
        <p className="text-[12px] text-cyan-accent uppercase tracking-[0.2em] font-body font-medium mb-5">
          Find what you're after
        </p>
        <h1 className="font-display font-light text-[36px] md:text-[48px] tracking-[-0.01em] text-prose-primary mb-5 leading-[1.05]">
          Search
        </h1>
        <p className="font-display italic text-body-l text-prose-secondary max-w-[560px]">
          Films, series, anime, books — four libraries, one quiet query.
        </p>
      </section>

      <div className="mb-10 md:mb-12">
        <Input
          type="search"
          value={query}
          onChange={handleQueryChange}
          placeholder="What are you looking for?"
          autoFocus
          aria-label="Search across films, series, anime, and books"
        />
      </div>

      {loading && (
        <div className="flex justify-center py-20">
          <Spinner />
        </div>
      )}

      {!loading && error && (
        <div className="text-center py-20 space-y-4" role="status" aria-live="polite">
          <p className="text-state-danger font-body italic">
            Something broke while searching. Try again in a moment.
          </p>
          <Button variant="primary" size="md" onClick={() => runSearch(trimmed)}>
            Retry
          </Button>
        </div>
      )}

      {!loading && !error && showFirstVisit && (
        <p className="text-prose-tertiary font-body italic text-center py-20">
          Start typing — results arrive after two characters.
        </p>
      )}

      {showNoResults && (
        <div className="text-center py-20 space-y-3">
          <p className="text-prose-tertiary font-body italic">
            Nothing matched &ldquo;{trimmed}&rdquo;. Try a different phrase.
          </p>
          {failedProviders.length > 0 && (
            <p className="text-[12px] text-prose-tertiary font-body">
              Some sources are unavailable right now ({failedProviders.join(', ')}).
            </p>
          )}
        </div>
      )}

      {!loading && !error && results.length > 0 && (
        <>
          {failedProviders.length > 0 && (
            <p className="text-[12px] text-prose-tertiary mb-4 font-body">
              Some sources are unavailable right now ({failedProviders.join(', ')}).
            </p>
          )}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-5">
            {results.map((item) => (
              <SearchCard key={`${item.workType}:${item.id}`} item={item} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
