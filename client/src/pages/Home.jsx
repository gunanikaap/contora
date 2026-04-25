import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { moviesApi } from '../api/movies.js';
import { tvApi } from '../api/tv.js';
import { animeApi } from '../api/anime.js';
import { booksApi } from '../api/books.js';
import { statsApi } from '../api/stats.js';
import { useAuth } from '../hooks/useAuth.js';
import Button from '../components/ui/Button.jsx';
import ChipType from '../components/ui/ChipType.jsx';
import StarRating from '../components/ui/StarRating.jsx';

const MAX_ITEMS = 24;
const TMDB_IMG_BASE = 'https://image.tmdb.org/t/p/w500';

function currentMonthKey() {
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

const PROVIDER_LABELS = ['movie', 'tv', 'anime', 'book'];

const TRACKER_CELLS = [
  { key: 'movie', icon: '🎬', label: 'Films' },
  { key: 'tv',    icon: '📺', label: 'Series' },
  { key: 'anime', icon: '🎌', label: 'Anime' },
  { key: 'book',  icon: '📖', label: 'Books' },
];

function tagWorkType(list, workType) {
  return list.map((item) => ({ ...item, workType }));
}

function interleave(lists) {
  const out = [];
  const lens = lists.map((l) => l.length);
  const maxLen = Math.max(0, ...lens);
  for (let i = 0; i < maxLen; i++) {
    for (let j = 0; j < lists.length; j++) {
      if (i < lens[j]) out.push(lists[j][i]);
    }
  }
  return out;
}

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

function TrendingCard({ item }) {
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
}

function MonthlyTrackerCard({ month }) {
  return (
    <div className="bg-bg-surface border-[0.5px] border-border-subtle rounded-2xl p-6">
      <div className="mb-6">
        <h3 className="font-display italic text-h4 text-prose-primary">{month.label}</h3>
        <p className="text-body text-prose-secondary mt-1 font-display italic">
          An ordinary {month.label.split(' ')[0]}, beautifully spent.
        </p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-[2px] bg-border-subtle rounded-lg overflow-hidden">
        {TRACKER_CELLS.map((cell) => {
          const count = month.counts?.[cell.key] ?? 0;
          const numeralColor = count === 0 ? 'text-prose-muted' : 'text-prose-primary';
          return (
            <div key={cell.key} className="bg-bg-surface px-3 py-5 text-center">
              <div className="text-lg mb-1.5 opacity-60" aria-hidden="true">{cell.icon}</div>
              <div
                className={`font-display font-light text-[34px] leading-none mb-1.5 ${numeralColor}`}
              >
                {count}
              </div>
              <div className="text-[12px] md:text-micro text-prose-secondary uppercase tracking-[0.08em] font-body font-medium">
                {cell.label}
              </div>
            </div>
          );
        })}
      </div>

      <Link
        to="/stats"
        className="text-[14px] text-lavender hover:text-lavender-hover font-body inline-block mt-5 transition-colors duration-200"
      >
        → View full tracker
      </Link>
    </div>
  );
}

export default function Home() {
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [failedProviders, setFailedProviders] = useState([]);
  const [allFailed, setAllFailed] = useState(false);
  const [currentMonth, setCurrentMonth] = useState(null);

  useEffect(() => {
    if (!user) {
      setCurrentMonth(null);
      return;
    }
    let cancelled = false;
    statsApi
      .getMonthly()
      .then((res) => {
        if (cancelled) return;
        const key = currentMonthKey();
        const found = (res.data.months ?? []).find((m) => m.month === key);
        setCurrentMonth(found ?? null);
      })
      .catch((err) => {
        if (cancelled) return;
        console.warn('[home] monthly tracker fetch failed:', err);
        setCurrentMonth(null);
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  const fetchAll = useCallback(() => {
    setLoading(true);
    setFailedProviders([]);
    setAllFailed(false);
    Promise.allSettled([
      moviesApi.getTrending(),
      tvApi.getTrending(),
      animeApi.getTrending(),
      booksApi.getNewReleases(),
    ]).then((settled) => {
      const perProvider = [];
      const failed = [];
      settled.forEach((result, i) => {
        const list = extractList(result, i);
        if (list === null) {
          failed.push(PROVIDER_LABELS[i]);
          console.warn(
            `[home] provider "${PROVIDER_LABELS[i]}" failed: `
            + `${result.reason?.message ?? result.reason}`
          );
          perProvider.push([]);
        } else {
          perProvider.push(tagWorkType(list, PROVIDER_LABELS[i]));
        }
      });
      const mixed = interleave(perProvider).slice(0, MAX_ITEMS);
      setItems(mixed);
      setFailedProviders(failed);
      setAllFailed(failed.length === PROVIDER_LABELS.length);
      setLoading(false);
    });
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  return (
    <div className="max-w-[1200px] mx-auto px-5 md:px-8">
      {/* Hero */}
      <section className="py-12 md:py-16">
        <p className="text-[12px] text-cyan-accent uppercase tracking-[0.2em] font-body font-medium mb-6">
          A library of your own
        </p>
        <h1 className="font-display font-light text-[36px] md:text-display-l tracking-[-0.01em] text-prose-primary mb-6 leading-[1.05]">
          Stories collected,{' '}
          <em className="not-italic font-display italic text-lavender">deliberately remembered.</em>
        </h1>
        <p className="text-body text-prose-secondary max-w-[560px] font-body">
          Track what you watch, what you read, and what stays with you. No follower counts, no recommendations — just your record.
        </p>
      </section>

      {/* Monthly tracker */}
      {user && currentMonth && (
        <section className="mb-12">
          <MonthlyTrackerCard month={currentMonth} />
        </section>
      )}

      {/* Restrained text link to the streaming-aware watchlist filter.
          Only renders when the user has declared subscriptions; otherwise
          the link would lead to an empty-state. Intentionally a single
          line — no carousel, no card grid; the personal-archive
          positioning in DESIGN_SYSTEM.md §14 keeps Home from becoming a
          recommendation surface. */}
      {user && (user.streamingSubscriptions ?? []).length > 0 && (
        <section className="mb-12">
          <Link
            to="/watchlist?streaming=on"
            className="text-[14px] text-lavender hover:text-lavender-hover transition-colors duration-200 font-body"
          >
            Available on your services →
          </Link>
        </section>
      )}

      {/* Trending */}
      <section className="pb-16">
        <header className="mb-8">
          {/* NOTE: inline h2 at 26px because DESIGN_SYSTEM.md §3.2 specifies
              text-h2 = 34px which proved too large during Phase 3 review.
              Do not alter SectionHeader.jsx; the scale update belongs in a
              DESIGN_SYSTEM.md amendment after Phase 3 validates. */}
          <h2 className="font-display text-[26px] text-prose-primary tracking-[-0.01em]">
            Trending across CineVerse
          </h2>
        </header>

        {loading && (
          <p className="text-prose-tertiary text-center py-16 font-body italic">
            Loading…
          </p>
        )}

        {!loading && allFailed && (
          <div className="text-center py-16 space-y-4">
            <p className="text-state-danger font-body">
              Could not load trending content right now.
            </p>
            <Button onClick={fetchAll} variant="primary" size="md">
              Retry
            </Button>
          </div>
        )}

        {!loading && !allFailed && (
          <>
            {failedProviders.length > 0 && (
              <p className="text-[12px] text-prose-tertiary mb-4 font-body">
                Some sources are unavailable right now ({failedProviders.join(', ')}).
              </p>
            )}
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-5">
              {items.map((item) => (
                <TrendingCard key={`${item.workType}:${item.id}`} item={item} />
              ))}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
