import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { moviesApi } from '../api/movies.js';
import { tvApi } from '../api/tv.js';
import { animeApi } from '../api/anime.js';
import { booksApi } from '../api/books.js';
import { statsApi } from '../api/stats.js';
import { recommendApi } from '../api/recommend.js';
import { useAuth } from '../hooks/useAuth.js';
import { useSubscriptionFilter } from '../hooks/useSubscriptionFilter.js';
import HorizontalRow from '../components/HorizontalRow.jsx';
import SubscriptionFilterCheckbox from '../components/SubscriptionFilterCheckbox.jsx';

function currentMonthKey() {
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

function tagWorkType(list, workType) {
  return list.map((item) => ({ ...item, workType }));
}

export default function Home() {
  const { user } = useAuth();
  const [currentMonth, setCurrentMonth] = useState(null);

  // Suggested row state. hasSuggested: null=unknown, true=has items, false=cold start.
  // Render condition is `user && hasSuggested !== false` so the row is visible during
  // initial unknown (skeleton) and once items arrive, but dismissed entirely on 204.
  const [suggestedItems, setSuggestedItems] = useState([]);
  const [suggestedLoading, setSuggestedLoading] = useState(false);
  const [suggestedError, setSuggestedError] = useState(null);
  const [hasSuggested, setHasSuggested] = useState(null);

  const [moviesItems, setMoviesItems] = useState([]);
  const [moviesLoading, setMoviesLoading] = useState(true);
  const [moviesError, setMoviesError] = useState(null);

  const [tvItems, setTvItems] = useState([]);
  const [tvLoading, setTvLoading] = useState(true);
  const [tvError, setTvError] = useState(null);

  const [animeItems, setAnimeItems] = useState([]);
  const [animeLoading, setAnimeLoading] = useState(true);
  const [animeError, setAnimeError] = useState(null);

  const [booksItems, setBooksItems] = useState([]);
  const [booksLoading, setBooksLoading] = useState(true);
  const [booksError, setBooksError] = useState(null);

  // Shared subscription filter. Hook owns the boolean (persisted across
  // pages + reload) and the provider cache. We wrap each row's items in
  // filterItems(...) at render time so the rows narrow live as the cache
  // fills. Anime and Books are filtered down to empty arrays — HorizontalRow
  // already renders nothing on empty items, so those rows visually
  // disappear under the filter. No new empty-state needed.
  const { subFilter, ensureFetched, filterItems } = useSubscriptionFilter();

  // Single batch fetch effect. Combines all rows' items into one call —
  // ensureFetched dedupes via the cache, so overlap between Suggested
  // and Movies trending doesn't cause double dispatch. Anime and Books
  // items are filtered out inside ensureFetched, so passing them is safe.
  useEffect(() => {
    if (!subFilter) return;
    const allItems = [
      ...(suggestedItems ?? []),
      ...(moviesItems ?? []),
      ...(tvItems ?? []),
    ];
    if (allItems.length > 0) ensureFetched(allItems, 'movie');
  }, [subFilter, suggestedItems, moviesItems, tvItems, ensureFetched]);

  // Monthly tracker — logged-in only.
  useEffect(() => {
    if (!user) {
      setCurrentMonth(null);
      return undefined;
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

  // Suggested for you — logged-in only. 204 → row dismissed.
  useEffect(() => {
    if (!user) {
      setHasSuggested(null);
      setSuggestedItems([]);
      setSuggestedLoading(false);
      setSuggestedError(null);
      return undefined;
    }
    const controller = new AbortController();
    setSuggestedLoading(true);
    setSuggestedError(null);
    recommendApi
      .getSuggested({ signal: controller.signal })
      .then((data) => {
        if (data === null) {
          setHasSuggested(false);
        } else {
          setSuggestedItems(data.items ?? []);
          setHasSuggested(true);
        }
        setSuggestedLoading(false);
      })
      .catch((err) => {
        if (err?.name === 'CanceledError') return;
        console.warn('[home] suggested fetch failed:', err?.message ?? err);
        setSuggestedError(err?.message ?? 'Failed to load');
        setSuggestedLoading(false);
      });
    return () => controller.abort();
  }, [user]);

  // Movies trending — TMDB envelope is { results: [...] }.
  useEffect(() => {
    const controller = new AbortController();
    moviesApi
      .getTrending({ signal: controller.signal })
      .then((res) => {
        const list = Array.isArray(res.data?.results) ? res.data.results : [];
        setMoviesItems(tagWorkType(list, 'movie'));
        setMoviesLoading(false);
      })
      .catch((err) => {
        if (err?.name === 'CanceledError') return;
        console.warn('[home] movies trending failed:', err?.message ?? err);
        setMoviesError(err?.message ?? 'Failed to load');
        setMoviesLoading(false);
      });
    return () => controller.abort();
  }, []);

  // TV trending — TMDB envelope is { results: [...] }.
  useEffect(() => {
    const controller = new AbortController();
    tvApi
      .getTrending({ signal: controller.signal })
      .then((res) => {
        const list = Array.isArray(res.data?.results) ? res.data.results : [];
        setTvItems(tagWorkType(list, 'tv'));
        setTvLoading(false);
      })
      .catch((err) => {
        if (err?.name === 'CanceledError') return;
        console.warn('[home] tv trending failed:', err?.message ?? err);
        setTvError(err?.message ?? 'Failed to load');
        setTvLoading(false);
      });
    return () => controller.abort();
  }, []);

  // Anime trending — Jikan envelope is { data: [...] }.
  useEffect(() => {
    const controller = new AbortController();
    animeApi
      .getTrending({ signal: controller.signal })
      .then((res) => {
        const list = Array.isArray(res.data?.data) ? res.data.data : [];
        setAnimeItems(tagWorkType(list, 'anime'));
        setAnimeLoading(false);
      })
      .catch((err) => {
        if (err?.name === 'CanceledError') return;
        console.warn('[home] anime trending failed:', err?.message ?? err);
        setAnimeError(err?.message ?? 'Failed to load');
        setAnimeLoading(false);
      });
    return () => controller.abort();
  }, []);

  // Books "trending" — Google Books has no trending endpoint; we use the existing
  // newest-fiction surface (getNewReleases) as a proxy, the same source the prior
  // mixed grid used. Title is "Books trending" for symmetry with the other rows.
  // Envelope is { items: [...] }.
  useEffect(() => {
    const controller = new AbortController();
    booksApi
      .getNewReleases({ signal: controller.signal })
      .then((res) => {
        const list = Array.isArray(res.data?.items) ? res.data.items : [];
        setBooksItems(tagWorkType(list, 'book'));
        setBooksLoading(false);
      })
      .catch((err) => {
        if (err?.name === 'CanceledError') return;
        console.warn('[home] books new-releases failed:', err?.message ?? err);
        setBooksError(err?.message ?? 'Failed to load');
        setBooksLoading(false);
      });
    return () => controller.abort();
  }, []);

  return (
    <div className="max-w-[1200px] mx-auto px-5 md:px-8">
      {/* Hero */}
      <section className="py-12 md:py-16">
        <p className="text-[12px] text-cyan-accent uppercase tracking-[0.2em] font-body font-medium mb-6">
          A library of your own
        </p>
        <div className="flex flex-col items-start gap-3 md:flex-row md:items-center md:gap-6 mb-6">
          <h1 className="font-display uppercase text-[36px] sm:text-[44px] md:text-display-xl tracking-[-0.01em] text-prose-primary leading-[1.05]">
            Stories
          </h1>
          <div className="flex flex-col items-start gap-2 text-h3 text-lavender font-display italic uppercase">
            <span className="leading-tight inline-flex items-center gap-2">
              kept
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                width="0.7em"
                height="0.7em"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
              </svg>
            </span>
            <span className="leading-tight">waiting</span>
          </div>
        </div>
        <p className="text-body text-prose-secondary max-w-[560px] font-body">
          For the stories you return to, and the ones you haven't met yet.
        </p>
      </section>

      {/* Monthly tracker — small bordered card centered on the page */}
      {user && currentMonth && (
        <section className="mb-12 flex justify-center">
          <div className="bg-bg-surface border border-border-subtle rounded-xl px-6 py-3 flex flex-wrap items-center gap-x-6 gap-y-2 text-body text-prose-secondary font-body">
            <span className="font-medium text-prose-primary">{currentMonth.label}</span>
            <span>
              {currentMonth.counts?.movie ?? 0} Films · {currentMonth.counts?.tv ?? 0} Series · {currentMonth.counts?.anime ?? 0} Anime · {currentMonth.counts?.book ?? 0} Books
            </span>
            <Link
              to="/stats"
              className="text-lavender hover:text-lavender-hover transition-colors duration-200"
            >
              View full tracker →
            </Link>
          </div>
        </section>
      )}

      {/* Subscription filter — gated on logged-in since the filter relies
          on user.streamingSubscriptions. Logged-out users have no
          preferences to filter against. */}
      {user && (
        <div className="mb-10">
          <SubscriptionFilterCheckbox />
        </div>
      )}

      {/* Five horizontal rows: Suggested for you (logged-in, conditional) +
          four per-type trending. Each row owns its own fetch/error state so
          one provider's failure doesn't affect the others. When the
          subscription filter is on, anime and books rows narrow to empty
          and HorizontalRow's existing empty-items short-circuit hides them. */}
      <section className="pb-16">
        {user && hasSuggested !== false && (
          <HorizontalRow
            title="Suggested for you"
            titleHref={null}
            items={filterItems(suggestedItems, 'movie')}
            loading={suggestedLoading}
            error={suggestedError}
          />
        )}
        <HorizontalRow
          title="Movies trending"
          titleHref="/movies"
          items={filterItems(moviesItems, 'movie')}
          loading={moviesLoading}
          error={moviesError}
        />
        <HorizontalRow
          title="TV trending"
          titleHref="/tv"
          items={filterItems(tvItems, 'tv')}
          loading={tvLoading}
          error={tvError}
        />
        <HorizontalRow
          title="Anime trending"
          titleHref="/anime"
          items={filterItems(animeItems, 'anime')}
          loading={animeLoading}
          error={animeError}
        />
        <HorizontalRow
          title="Books trending"
          titleHref="/books"
          items={filterItems(booksItems, 'book')}
          loading={booksLoading}
          error={booksError}
        />
      </section>
    </div>
  );
}
