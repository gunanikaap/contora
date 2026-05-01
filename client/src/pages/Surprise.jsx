import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Laugh,
  Sun,
  Sofa,
  Heart,
  Flame,
  Ghost,
  Brain,
  Compass,
  CloudSun,
  Scale,
} from 'lucide-react';
import { recommendApi } from '../api/recommend.js';
import { weatherToMood } from '../utils/weatherMood.js';
import { useAuth } from '../hooks/useAuth.js';
import { useSubscriptionFilter } from '../hooks/useSubscriptionFilter.js';
import Button from '../components/ui/Button.jsx';
import Card from '../components/ui/Card.jsx';
import ChipType from '../components/ui/ChipType.jsx';
import Spinner from '../components/ui/Spinner.jsx';
import StarRating from '../components/ui/StarRating.jsx';
import SubscriptionFilterCheckbox from '../components/SubscriptionFilterCheckbox.jsx';
import SurpriseCompare from '../components/SurpriseCompare.jsx';

const TMDB_IMG_BASE = 'https://image.tmdb.org/t/p/w500';

const MOODS = [
  { key: 'funny',        icon: Laugh,    label: 'Funny' },
  { key: 'feel_good',    icon: Sun,      label: 'Feel-good' },
  { key: 'chill',        icon: Sofa,     label: 'Chill' },
  { key: 'romantic',     icon: Heart,    label: 'Romantic' },
  { key: 'thrilling',    icon: Flame,    label: 'Thrilling' },
  { key: 'scary',        icon: Ghost,    label: 'Scary' },
  { key: 'mind_bending', icon: Brain,    label: 'Mind-bending' },
  { key: 'adventure',    icon: Compass,  label: 'Adventure' },
];

// Type labels aligned with Phase 7A category page titles (Films / Series / Anime / Books)
// rather than the pre-redesign "Movie / TV Series / Anime / Book".
const TYPES = [
  { key: 'movie', emoji: '🎬', label: 'Films', singular: 'film' },
  { key: 'tv',    emoji: '📺', label: 'Series', singular: 'series' },
  { key: 'anime', emoji: '🌸', label: 'Anime', singular: 'anime' },
  { key: 'book',  emoji: '📚', label: 'Books', singular: 'book' },
];

function moodLabelFor(key) {
  const entry = MOODS.find((m) => m.key === key);
  if (entry) return entry.label.toLowerCase();
  return key.replace(/_/g, '-');
}

function typeSingularFor(key) {
  const entry = TYPES.find((t) => t.key === key);
  return entry ? entry.singular : key;
}

function workTypeToChip(wt) {
  return wt === 'movie' ? 'film' : wt;
}

function detailPathFor(workType, id) {
  if (workType === 'book')  return `/books/${id}`;
  if (workType === 'anime') return `/anime/${id}`;
  if (workType === 'tv')    return `/tv/${id}`;
  return `/movies/${id}`;
}

function ResultCard({ item, workType, moodLabel }) {
  const title = item.title ?? item.name ?? item.title_english ?? '';
  const dateStr = item.release_date ?? item.first_air_date ?? item.aired?.from;
  const year = typeof dateStr === 'string' ? dateStr.slice(0, 4) : null;
  const rawRating = typeof item.vote_average === 'number' ? item.vote_average : null;
  const ratingLabel = rawRating ? rawRating.toFixed(1) : null;
  const stars = rawRating ? Math.max(0, Math.min(5, Math.round(rawRating / 2))) : 0;
  const posterSrc = item.poster_url
    ?? (item.poster_path ? `${TMDB_IMG_BASE}${item.poster_path}` : null);
  const synopsis = item.overview ?? item.synopsis ?? item.description ?? null;
  const percentile =
    typeof item.percentile_rank === 'number'
      ? Math.max(1, Math.round(100 - item.percentile_rank))
      : null;

  return (
    <div className="bg-bg-surface border-[0.5px] border-border-subtle rounded-2xl p-5 md:p-6">
      <div className="flex flex-col md:flex-row gap-5 md:gap-8">
        {posterSrc ? (
          <img
            src={posterSrc}
            alt={title}
            className="w-full md:w-40 aspect-[2/3] object-cover rounded-lg border-[0.5px] border-border-subtle self-center md:self-start md:shrink-0"
          />
        ) : (
          <div className="w-full md:w-40 aspect-[2/3] bg-bg-elevated rounded-lg flex items-center justify-center text-prose-muted text-[12px] font-body self-center md:self-start md:shrink-0">
            No poster
          </div>
        )}
        <div className="flex-1 min-w-0 flex flex-col gap-3">
          <ChipType type={workTypeToChip(workType)} />
          <h2 className="font-display text-[24px] md:text-[28px] leading-[1.15] text-prose-primary">
            {title}
          </h2>
          <div className="flex items-center gap-4 flex-wrap text-[13px] text-prose-secondary font-body">
            {year && <span>{year}</span>}
            {ratingLabel && (
              <span className="flex items-center gap-2">
                <StarRating value={stars} size="sm" readOnly />
                <span>{ratingLabel}</span>
              </span>
            )}
            {percentile !== null && (
              <span className="text-[11px] text-cyan-accent uppercase tracking-[0.12em] font-body font-medium">
                Top {percentile}% for {moodLabel}
              </span>
            )}
          </div>
          {synopsis && (
            <p className="text-body text-prose-secondary font-body line-clamp-3 mt-1">
              {synopsis}
            </p>
          )}
          <Link
            to={detailPathFor(workType, item.id)}
            className="text-[14px] text-lavender hover:text-lavender-hover font-body transition-colors duration-200 mt-2 self-start"
          >
            View full details →
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function Surprise() {
  const [screen, setScreen] = useState('mood');
  const [selectedMood, setSelectedMood] = useState(null);
  const [selectedType, setSelectedType] = useState(null);
  const [items, setItems] = useState([]);
  const [rerollIndex, setRerollIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState(null);
  // Aborts the in-flight recommendation fetch when the user changes type
  // mid-load or navigates away — prevents stale results from clobbering
  // a newer pick.
  const abortRef = useRef(null);

  const { user } = useAuth();
  const { subFilter, ensureFetched, filterItems, hasNoSubscriptions } = useSubscriptionFilter();

  useEffect(() => {
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, []);

  // Populate the shared provider cache for the recommender pool when the
  // filter is on. Anime and book types have no provider concept and are
  // skipped here (the hook would short-circuit anyway, but gating at the
  // call site makes the intent explicit).
  useEffect(() => {
    if (!subFilter) return;
    if (items.length === 0) return;
    if (selectedType !== 'movie' && selectedType !== 'tv') return;
    ensureFetched(items, selectedType);
  }, [subFilter, items, selectedType, ensureFetched]);

  // When the filter flips, the pool size changes — rerollIndex could
  // point past the end of the new pool. Reset to 0. Side effect: the
  // user gets a fresh pick when toggling the filter, which is the right
  // UX outcome ("filter changed, here's a different suggestion").
  useEffect(() => {
    setRerollIndex(0);
  }, [subFilter]);

  function resetToMood() {
    setScreen('mood');
    setSelectedMood(null);
    setSelectedType(null);
    setItems([]);
    setRerollIndex(0);
    setError(null);
    setWeatherError(null);
  }

  function handleMoodSelect(moodKey) {
    setSelectedMood(moodKey);
    setWeatherError(null);
    setScreen('type');
  }

  function handleBackToMoods() {
    setSelectedMood(null);
    setScreen('mood');
  }

  function handleBackToTypes() {
    setSelectedType(null);
    setItems([]);
    setRerollIndex(0);
    setError(null);
    setScreen('type');
  }

  async function fetchRecommendation(mood, workType) {
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const { signal } = controller;
    setLoading(true);
    setError(null);
    setItems([]);
    setRerollIndex(0);
    try {
      const res = await recommendApi.getRecommendation(
        { mood, workType },
        { signal }
      );
      const raw = Array.isArray(res.data?.items) ? res.data.items : [];
      setItems(raw);
    } catch (err) {
      if (err?.name === 'CanceledError') return;
      setError(true);
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  }

  async function handleTypeSelect(typeKey) {
    setSelectedType(typeKey);
    setScreen('result');
    await fetchRecommendation(selectedMood, typeKey);
  }

  function handleReroll() {
    if (items.length === 0) return;
    setRerollIndex((i) => (i + 1) % items.length);
  }

  function handleRetry() {
    if (selectedMood && selectedType) fetchRecommendation(selectedMood, selectedType);
  }

  async function handleWeatherMood() {
    setWeatherLoading(true);
    setWeatherError(null);
    try {
      const position = await new Promise((resolve, reject) =>
        navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 10000 })
      );
      const { latitude, longitude } = position.coords;
      const res = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,is_day,weathercode`
      );
      const data = await res.json();
      const { temperature_2m: temp, is_day: isDay, weathercode: code } = data.current;
      const mood = weatherToMood(code, isDay === 1, temp);
      handleMoodSelect(mood);
    } catch {
      setWeatherError('Could not detect the weather. Pick a mood manually.');
    } finally {
      setWeatherLoading(false);
    }
  }

  const containerCls = 'max-w-[900px] mx-auto px-5 md:px-8 py-10 md:py-14';

  // ─── Screen: side-by-side comparison mode ──────────────────────────────
  if (screen === 'compare') {
    return (
      <div className={containerCls}>
        <SurpriseCompare onExit={resetToMood} />
      </div>
    );
  }

  // ─── Screen 1: mood selection ───────────────────────────────────────────
  if (screen === 'mood') {
    return (
      <div className={containerCls}>
        <section className="mb-10 md:mb-12 text-center">
          <p className="text-[12px] text-cyan-accent uppercase tracking-[0.2em] font-body font-medium mb-5">
            Discover something new
          </p>
          <h1 className="font-display font-light text-[32px] md:text-[40px] tracking-[-0.01em] text-prose-primary mb-5 leading-[1.1]">
            What are you in the mood for?
          </h1>
          <p className="font-display italic text-body-l text-prose-secondary max-w-[520px] mx-auto">
            Name a feeling and we&rsquo;ll find a story to meet it.
          </p>
        </section>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-5 mb-6">
          {MOODS.map((m) => (
            <Card
              key={m.key}
              as="button"
              type="button"
              variant="interactive"
              padding="sm"
              onClick={() => handleMoodSelect(m.key)}
              className="flex flex-col items-center gap-2 text-center"
            >
              <m.icon size={24} strokeWidth={1.75} className="text-prose-secondary" aria-hidden="true" />
              <span className="font-display text-[13px] text-prose-primary leading-none">
                {m.label}
              </span>
            </Card>
          ))}
        </div>

        <button
          type="button"
          onClick={handleWeatherMood}
          disabled={weatherLoading}
          className="w-full bg-bg-surface border-[0.5px] border-border-subtle rounded-xl px-4 py-3 flex items-center justify-center gap-2 transition-[transform,border-color] duration-300 ease-gentle hover:-translate-y-[3px] hover:border-border-muted disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {weatherLoading ? (
            <Spinner size="sm" />
          ) : (
            <CloudSun size={20} strokeWidth={1.75} className="text-prose-secondary" aria-hidden="true" />
          )}
          <span className="font-display italic text-[13px] text-prose-secondary">
            Let the weather decide
          </span>
        </button>
        {weatherError && (
          <p className="text-state-danger text-[12px] font-body text-center mt-3">
            {weatherError}
          </p>
        )}

        <button
          type="button"
          onClick={() => setScreen('compare')}
          className="w-full mt-4 bg-bg-surface border-[0.5px] border-border-subtle rounded-xl px-4 py-3 flex items-center justify-center gap-2 transition-[transform,border-color] duration-300 ease-gentle hover:-translate-y-[3px] hover:border-border-muted"
        >
          <Scale size={20} strokeWidth={1.75} className="text-prose-secondary" aria-hidden="true" />
          <span className="font-display italic text-[13px] text-prose-secondary">
            Help me decide between options
          </span>
        </button>
      </div>
    );
  }

  const moodLabel = moodLabelFor(selectedMood);

  // ─── Screen 2: type selection ───────────────────────────────────────────
  if (screen === 'type') {
    return (
      <div className={containerCls}>
        <button
          type="button"
          onClick={handleBackToMoods}
          className="text-[13px] text-prose-tertiary hover:text-prose-primary font-body transition-colors duration-200 mb-6"
        >
          ← Return to moods
        </button>
        <section className="mb-10 md:mb-12 text-center">
          <h1 className="font-display font-light text-[32px] md:text-[40px] tracking-[-0.01em] text-prose-primary leading-[1.15]">
            You&rsquo;re in a{' '}
            <em className="not-italic font-display italic text-lavender">{moodLabel}</em>
            {' '}mood. What are you after?
          </h1>
        </section>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-5">
          {TYPES.map((t) => (
            <Card
              key={t.key}
              as="button"
              type="button"
              variant="interactive"
              padding="sm"
              onClick={() => handleTypeSelect(t.key)}
              className="flex flex-col items-center gap-2 text-center"
            >
              <span className="text-2xl leading-none" aria-hidden="true">{t.emoji}</span>
              <span className="font-display text-[13px] text-prose-primary leading-none">
                {t.label}
              </span>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  // ─── Screen 3: single result + reroll ───────────────────────────────────
  const singularType = typeSingularFor(selectedType);
  // pool: when filter is on AND the current type is filterable (movie/tv),
  // narrow the recommender pool to entries on the user's subscriptions.
  // Anime/book bypass the filter — they have no provider concept.
  const pool = (subFilter && (selectedType === 'movie' || selectedType === 'tv'))
    ? filterItems(items, selectedType)
    : items;
  const current = pool[rerollIndex] ?? null;

  return (
    <div className={containerCls}>
      <div className="flex flex-wrap gap-x-5 gap-y-2 mb-6 text-[13px]">
        <button
          type="button"
          onClick={handleBackToMoods}
          className="text-prose-tertiary hover:text-prose-primary font-body transition-colors duration-200"
        >
          ← Back to moods
        </button>
        <button
          type="button"
          onClick={handleBackToTypes}
          className="text-prose-tertiary hover:text-prose-primary font-body transition-colors duration-200"
        >
          ← Back to types
        </button>
      </div>

      {/* Subscription filter — gated on logged-in (logged-out users have
          no subscriptions to filter against) and on filterable types
          (anime/book have no provider concept; matches the AnimeHome/
          BooksHome carve-out). */}
      {user && (selectedType === 'movie' || selectedType === 'tv') && (
        <div className="mb-6">
          <SubscriptionFilterCheckbox />
        </div>
      )}

      <section className="mb-8 md:mb-10 text-center">
        <h1 className="font-display font-light text-[28px] md:text-[36px] tracking-[-0.01em] text-prose-primary leading-[1.15]">
          A{' '}
          <em className="not-italic font-display italic text-lavender">{singularType}</em>
          {' '}for your{' '}
          <em className="not-italic font-display italic text-lavender">{moodLabel}</em>
          {' '}mood
        </h1>
      </section>

      {loading && (
        <p className="text-prose-tertiary font-body italic text-center py-20">
          Looking for something that fits…
        </p>
      )}

      {!loading && error && (
        <div className="text-center py-20 space-y-4">
          <p className="text-state-danger font-body italic">
            The recommender is unreachable. Try again in a moment.
          </p>
          <Button variant="primary" size="md" onClick={handleRetry}>Retry</Button>
        </div>
      )}

      {!loading && !error && pool.length === 0 && (
        <div className="text-center py-20 space-y-6">
          {subFilter
            && hasNoSubscriptions
            && (selectedType === 'movie' || selectedType === 'tv') ? (
            <p className="text-prose-secondary font-body italic max-w-[480px] mx-auto">
              You haven&rsquo;t set any subscriptions yet.{' '}
              <Link
                to="/profile"
                className="text-lavender hover:text-lavender-hover transition-colors duration-200"
              >
                Set them in Profile
              </Link>{' '}
              to filter, or try anime or books.
            </p>
          ) : subFilter && (selectedType === 'movie' || selectedType === 'tv') ? (
            <p className="text-prose-secondary font-body italic max-w-[480px] mx-auto">
              Nothing on your subscriptions matches this mood. Try another type or a different mood.
            </p>
          ) : (
            <p className="text-prose-secondary font-body italic max-w-[480px] mx-auto">
              Nothing in the archive quite fits {moodLabel} and {singularType} together. Try
              a different type, or a different mood.
            </p>
          )}
          <div className="flex gap-3 justify-center flex-wrap">
            <Button variant="primary" size="md" onClick={handleBackToTypes}>
              Pick another type
            </Button>
            <Button variant="secondary" size="md" onClick={resetToMood}>
              Pick a different mood
            </Button>
          </div>
        </div>
      )}

      {!loading && !error && current && (
        <>
          <ResultCard item={current} workType={selectedType} moodLabel={moodLabel} />
          <div className="flex gap-3 justify-center flex-wrap mt-8">
            <Button
              variant="primary"
              size="md"
              onClick={handleReroll}
              disabled={pool.length <= 1}
              title={pool.length <= 1 ? 'Only one match for this combination' : undefined}
            >
              Show me another {singularType}
            </Button>
            <Button variant="secondary" size="md" onClick={resetToMood}>
              Start over
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
