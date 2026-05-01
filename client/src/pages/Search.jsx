import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { moviesApi } from '../api/movies.js';
import { tvApi } from '../api/tv.js';
import { animeApi } from '../api/anime.js';
import { booksApi } from '../api/books.js';
import { personApi } from '../api/person.js';
import Input from '../components/ui/Input.jsx';
import Button from '../components/ui/Button.jsx';
import ChipType from '../components/ui/ChipType.jsx';
import StarRating from '../components/ui/StarRating.jsx';
import Spinner from '../components/ui/Spinner.jsx';
import PersonCard from '../components/PersonCard.jsx';
import { TYPE_COLORS } from '../utils/typeColors.js';
import { SEARCH_GENRES, ALL_CATEGORIES } from '../utils/searchGenres.js';

const TMDB_IMG_BASE = 'https://image.tmdb.org/t/p/w500';
const DEBOUNCE_MS = 400;
const MIN_QUERY_LENGTH = 2;

// API call adapters: all take (query, abortSignal) and return the upstream
// axios response. booksApi.search has a (q, config) signature rather than
// (q, page, config) — preserved as-is here; the abort-signal-drop noted
// during Step 1 review is filed as separate polish.
const API_BY_TYPE = {
  movie:  (q, signal) => moviesApi.search(q, 1, { signal }),
  tv:     (q, signal) => tvApi.search(q, 1, { signal }),
  anime:  (q, signal) => animeApi.search(q, 1, { signal }),
  book:   (q, signal) => booksApi.search(q, 1, { signal }),
  person: (q, signal) => personApi.search(q, 1, { signal }),
};

function extractByType(workType, res) {
  const payload = res?.data;
  if (!payload) return [];
  if (workType === 'anime') return Array.isArray(payload.data) ? payload.data : [];
  if (workType === 'book') return Array.isArray(payload.items) ? payload.items : [];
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

// Round-robin merge across the active types: lists[0][0], lists[1][0],
// lists[2][0], lists[3][0], lists[0][1], etc. Skipping empty positions.
// Same shape as the helper that lived here pre-section-refactor.
//
// Filter signaling tradeoff: interleaved render means filter exclusion is
// visually subtle. Cards' per-type colored borders (WorkCard's accent on
// the consolidated home/category cards; SearchCard here keeps a neutral
// border, but the inline ChipType pill on each card carries the type
// signal) provide the type cue. Section-level empty states are not
// surfaced — picking Documentary with Anime active means no anime cards
// silently appear, and the user can't tell whether "anime has no
// documentaries" or "the query returned no anime". This is the deliberate
// tradeoff for the calmer single-grid presentation.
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

// Genre filter applied client-side post-fetch (Path A). The per-type search
// API endpoints don't accept genre params today; for typical query result
// sets (≤20 per type) client-side filter is acceptable. Filed as deferred
// polish to thread genre/subject params into the backend search controllers.
function filterByGenre(items, workType, genreEntry) {
  const target = genreEntry[workType];
  if (target == null) return [];
  if (workType === 'movie' || workType === 'tv') {
    return items.filter((it) =>
      Array.isArray(it.genre_ids) && it.genre_ids.some((g) => target.includes(g))
    );
  }
  if (workType === 'anime') {
    return items.filter((it) =>
      Array.isArray(it.genres) && it.genres.some((g) => target.includes(g.mal_id))
    );
  }
  if (workType === 'book') {
    // Google Books volumeInfo.categories is often missing entirely. Volumes
    // without categories drop out under genre filter — accepted limitation
    // of the post-fetch approach.
    const subject = String(target).toLowerCase();
    return items.filter((it) => {
      const cats = it.volumeInfo?.categories;
      if (!Array.isArray(cats)) return false;
      return cats.some((c) => String(c).toLowerCase().includes(subject));
    });
  }
  return items;
}

// Memoised so typing doesn't re-render every card between debounce fires.
// Future cleanup: replace this inline component with the shared WorkCard
// (filed as deferred polish — Phase A consolidated three other call sites
// but Search was left to keep the diff scoped).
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

function CategoryChip({ category, isSelected, onToggle }) {
  const colors = TYPE_COLORS[category.value];
  // Selected: type-color tint via inline style (matching ChipType / WorkCard
  // border patterns). Unselected: neutral border-subtle, default body color.
  const style = isSelected
    ? { color: colors.pill, backgroundColor: colors.pillBg, borderColor: `${colors.border}66` }
    : undefined;
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={isSelected}
      style={style}
      className={`px-3 py-1.5 rounded-full border text-[13px] font-body transition-colors duration-200 ${
        isSelected
          ? 'font-medium'
          : 'border-border-subtle text-prose-secondary hover:text-prose-primary hover:border-border-muted'
      }`}
    >
      {category.label}
    </button>
  );
}

function GenreDropdown({ selectedGenre, onSelect }) {
  const [isOpen, setIsOpen] = useState(false);
  const wrapperRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;
    function handleClickOutside(event) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    }
    function handleEscape(event) {
      if (event.key === 'Escape') setIsOpen(false);
    }
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isOpen]);

  const label = selectedGenre ?? 'All genres';
  return (
    <div ref={wrapperRef} className="relative">
      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        aria-expanded={isOpen}
        aria-haspopup="menu"
        className="px-3 py-1.5 rounded-full border border-border-subtle text-[13px] font-body text-prose-secondary hover:text-prose-primary hover:border-border-muted flex items-center gap-1 transition-colors duration-200"
      >
        {label}
        <span className={`text-xs transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}>
          ▾
        </span>
      </button>
      {isOpen && (
        <div
          role="menu"
          className="absolute left-0 mt-2 min-w-[160px] bg-bg-surface border-[0.5px] border-border-subtle rounded-xl overflow-hidden z-20"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => { onSelect(null); setIsOpen(false); }}
            className="block w-full text-left px-4 py-2 font-body text-[14px] text-prose-secondary hover:bg-bg-hover hover:text-prose-primary transition-colors duration-200"
          >
            All genres
          </button>
          {SEARCH_GENRES.map((g) => (
            <button
              key={g.label}
              type="button"
              role="menuitem"
              onClick={() => { onSelect(g.label); setIsOpen(false); }}
              className="block w-full text-left px-4 py-2 font-body text-[14px] text-prose-secondary hover:bg-bg-hover hover:text-prose-primary transition-colors duration-200"
            >
              {g.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

const EMPTY_RESULTS = { movie: [], tv: [], anime: [], book: [], person: [] };

export default function Search() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQuery = searchParams.get('q') ?? '';
  const [query, setQuery] = useState(initialQuery);
  const [selectedCategories, setSelectedCategories] = useState(
    ALL_CATEGORIES.map((c) => c.value)
  );
  const [selectedGenre, setSelectedGenre] = useState(null);
  const [results, setResults] = useState(EMPTY_RESULTS);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [failedProviders, setFailedProviders] = useState([]);
  const [searched, setSearched] = useState(false);
  const debounceRef = useRef(null);
  const lastQueryRef = useRef('');
  const abortRef = useRef(null);

  const runSearch = useCallback((trimmed) => {
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const { signal } = controller;

    // Defensive UX: empty selection → behave as all-selected. The chips
    // remain visually unchecked; results return for all four types.
    const active = selectedCategories.length > 0
      ? selectedCategories
      : ALL_CATEGORIES.map((c) => c.value);

    const genreEntry = selectedGenre
      ? SEARCH_GENRES.find((g) => g.label === selectedGenre)
      : null;

    // Skip categories whose mapping for the selected genre is null. The
    // section will still render in the UI (via `active`) — it just shows
    // its empty state.
    const fetchTypes = genreEntry
      ? active.filter((t) => genreEntry[t] != null)
      : active;

    setLoading(true);
    setError(false);
    setFailedProviders([]);
    setSearched(true);
    lastQueryRef.current = trimmed;

    Promise.allSettled(
      fetchTypes.map((workType) => API_BY_TYPE[workType](trimmed, signal))
    ).then((settled) => {
      if (lastQueryRef.current !== trimmed) return;
      const next = { movie: [], tv: [], anime: [], book: [], person: [] };
      const failed = [];
      settled.forEach((result, i) => {
        const workType = fetchTypes[i];
        if (result.status === 'fulfilled') {
          let list = extractByType(workType, result.value);
          list = tagWorkType(list, workType);
          if (genreEntry) list = filterByGenre(list, workType, genreEntry);
          next[workType] = list;
        } else {
          failed.push(workType);
          console.warn(
            `[search] provider "${workType}" failed: `
            + `${result.reason?.message ?? result.reason}`
          );
        }
      });
      setResults(next);
      setFailedProviders(failed);
      // Only the all-fetched-types-failed case surfaces the global error UI.
      // Partial failures still show whatever did come back, with a muted
      // "Some sources are unavailable" hint above the sections.
      setError(fetchTypes.length > 0 && failed.length === fetchTypes.length);
      setLoading(false);
    });
  }, [selectedCategories, selectedGenre]);

  function handleQueryChange(e) {
    const val = e.target.value;
    setQuery(val);
    clearTimeout(debounceRef.current);
    const trimmed = val.trim();
    if (trimmed.length < MIN_QUERY_LENGTH) {
      setResults(EMPTY_RESULTS);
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

  // Honour ?q= deep-link on first mount.
  useEffect(() => {
    const trimmed = initialQuery.trim();
    if (trimmed.length >= MIN_QUERY_LENGTH) runSearch(trimmed);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Re-fire search immediately when filters change (no debounce — filter
  // changes are intentional clicks, not typing). The typed-debounce path
  // owns query→fetch; this effect owns filters→fetch. AbortController
  // inside runSearch handles the race between the two paths cleanly.
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length >= MIN_QUERY_LENGTH) runSearch(trimmed);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCategories, selectedGenre]);

  // Cleanup on unmount.
  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      if (abortRef.current) abortRef.current.abort();
    };
  }, []);

  function toggleCategory(workType) {
    setSelectedCategories((prev) =>
      prev.includes(workType)
        ? prev.filter((v) => v !== workType)
        : [...prev, workType]
    );
  }

  const trimmed = query.trim();
  const showFirstVisit = !searched && !loading && !error;
  const effectiveActive = selectedCategories.length > 0
    ? selectedCategories
    : ALL_CATEGORIES.map((c) => c.value);
  // Genre filter has already been applied per-type inside runSearch; we
  // just collect the active types and round-robin merge them here.
  const interleavedResults = interleave(
    effectiveActive.map((t) => results[t] ?? [])
  );
  const showAllEmpty = !loading && !error && searched && interleavedResults.length === 0;

  return (
    <div className="max-w-[1100px] mx-auto px-5 md:px-8 py-10 md:py-14">
      <section className="mb-10 md:mb-12">
        <p className="text-[12px] text-cyan-accent uppercase tracking-[0.2em] font-body font-medium mb-5">
          Find a story
        </p>
        <h1 className="font-display font-light text-[36px] md:text-[48px] tracking-[-0.01em] text-prose-primary mb-5 leading-[1.05]">
          Search
        </h1>
        <p className="font-display italic text-body-l text-prose-secondary max-w-[560px]">
          A single search, across every story.
        </p>
      </section>

      <div className="flex flex-wrap items-center gap-2 mb-5">
        {ALL_CATEGORIES.map((cat) => (
          <CategoryChip
            key={cat.value}
            category={cat}
            isSelected={selectedCategories.includes(cat.value)}
            onToggle={() => toggleCategory(cat.value)}
          />
        ))}
        <GenreDropdown selectedGenre={selectedGenre} onSelect={setSelectedGenre} />
      </div>

      <div className="mb-10 md:mb-12">
        <Input
          type="search"
          value={query}
          onChange={handleQueryChange}
          placeholder="Start with a title, a name, a memory…"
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
          Begin typing. Results will follow.
        </p>
      )}

      {showAllEmpty && (
        <div className="text-center py-20 space-y-3">
          <p className="text-prose-tertiary font-body italic">
            Nothing yet. Try a different word.
          </p>
          {failedProviders.length > 0 && (
            <p className="text-[12px] text-prose-tertiary font-body">
              Some sources are unavailable right now ({failedProviders.join(', ')}).
            </p>
          )}
        </div>
      )}

      {!loading && !error && !showFirstVisit && !showAllEmpty && (
        <>
          {failedProviders.length > 0 && (
            <p className="text-[12px] text-prose-tertiary mb-4 font-body">
              Some sources are unavailable right now ({failedProviders.join(', ')}).
            </p>
          )}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-5">
            {interleavedResults.map((item) =>
              item.workType === 'person'
                ? <PersonCard key={`person:${item.id}`} person={item} />
                : <SearchCard key={`${item.workType}:${item.id}`} item={item} />
            )}
          </div>
        </>
      )}
    </div>
  );
}
