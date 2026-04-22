import { useState } from 'react';
import { Link } from 'react-router-dom';
import { recommendApi } from '../api/recommend.js';
import { weatherToMood } from '../utils/weatherMood.js';

const MOODS = [
  { key: 'funny',        emoji: '😂', label: 'Funny' },
  { key: 'feel_good',    emoji: '🌈', label: 'Feel-good' },
  { key: 'chill',        emoji: '🛋️', label: 'Chill' },
  { key: 'romantic',     emoji: '💕', label: 'Romantic' },
  { key: 'thrilling',    emoji: '🔥', label: 'Thrilling' },
  { key: 'scary',        emoji: '😱', label: 'Scary' },
  { key: 'mind_bending', emoji: '🌌', label: 'Mind-bending' },
  { key: 'adventure',    emoji: '🗡️', label: 'Adventure' },
];

const TYPES = [
  { key: 'movie', emoji: '🎬', label: 'Movie' },
  { key: 'tv',    emoji: '📺', label: 'TV Series' },
  { key: 'anime', emoji: '🌸', label: 'Anime' },
  { key: 'book',  emoji: '📚', label: 'Book' },
];

// Same palette as MovieCard so the grid and the detail card speak the same
// visual language for work-type identity.
const TYPE_BORDER = {
  movie: 'border-l-4 border-l-red-500',
  tv:    'border-l-4 border-l-blue-500',
  anime: 'border-l-4 border-l-purple-500',
  book:  'border-l-4 border-l-amber-500',
};

function labelFor(moodKey) {
  const entry = MOODS.find((m) => m.key === moodKey);
  if (entry) return entry.label.toLowerCase();
  return moodKey.replace(/_/g, '-');
}

function typeLabelFor(workType) {
  if (workType === 'tv') return 'TV series';
  return workType;
}

function detailPathFor(workType, id) {
  if (workType === 'book')  return `/books/${id}`;
  if (workType === 'anime') return `/anime/${id}`;
  if (workType === 'tv')    return `/tv/${id}`;
  return `/movies/${id}`;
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

  async function fetchRecommendation(mood, workType) {
    setLoading(true);
    setError(null);
    setItems([]);
    setRerollIndex(0);
    try {
      const res = await recommendApi.getRecommendation({ mood, workType });
      const raw = Array.isArray(res.data?.items) ? res.data.items : [];
      setItems(raw);
    } catch (err) {
      setError(err.response?.data?.error ?? err.message);
    } finally {
      setLoading(false);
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

  function handlePickAnotherType() {
    setSelectedType(null);
    setItems([]);
    setRerollIndex(0);
    setError(null);
    setScreen('type');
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
      setWeatherError('Could not detect weather. Pick a mood manually.');
    } finally {
      setWeatherLoading(false);
    }
  }

  // ─── Screen 1: mood selection ─────────────────────────────────────────
  if (screen === 'mood') {
    return (
      <div className="bg-gray-950 min-h-screen text-gray-100">
        <div className="max-w-screen-xl mx-auto px-4 py-12 space-y-8">
          <div className="text-center space-y-2">
            <h1 className="text-3xl font-bold">What are you in the mood for?</h1>
            <p className="text-gray-400">Pick a vibe and we'll find your next watch.</p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 max-w-3xl mx-auto">
            {MOODS.map((m) => (
              <button
                key={m.key}
                onClick={() => handleMoodSelect(m.key)}
                className="bg-gray-900 hover:bg-gray-800 border border-gray-800 hover:border-indigo-500 rounded-xl p-6 flex flex-col items-center gap-3 transition-all"
              >
                <span className="text-5xl">{m.emoji}</span>
                <span className="text-sm font-medium text-gray-200">{m.label}</span>
              </button>
            ))}
          </div>

          <div className="max-w-3xl mx-auto space-y-2">
            <button
              onClick={handleWeatherMood}
              disabled={weatherLoading}
              className="w-full bg-gray-900 hover:bg-gray-800 border border-gray-800 hover:border-indigo-500 rounded-xl p-4 flex items-center justify-center gap-3 transition-all disabled:opacity-50"
            >
              {weatherLoading ? (
                <div className="w-5 h-5 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
              ) : (
                <span className="text-2xl">🌦️</span>
              )}
              <span className="text-sm font-medium text-gray-200">Based on weather</span>
            </button>
            {weatherError && (
              <p className="text-red-400 text-xs text-center">{weatherError}</p>
            )}
          </div>
        </div>
      </div>
    );
  }

  const moodLabel = labelFor(selectedMood);

  // ─── Screen 2: type selection ─────────────────────────────────────────
  if (screen === 'type') {
    return (
      <div className="bg-gray-950 min-h-screen text-gray-100">
        <div className="max-w-screen-xl mx-auto px-4 py-12 space-y-8">
          <button
            onClick={handleBackToMoods}
            className="text-sm text-gray-400 hover:text-white transition-colors"
          >
            ← Back to moods
          </button>
          <div className="text-center space-y-2">
            <h1 className="text-3xl font-bold">
              You're in a {moodLabel} mood. What do you want?
            </h1>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 max-w-3xl mx-auto">
            {TYPES.map((t) => (
              <button
                key={t.key}
                onClick={() => handleTypeSelect(t.key)}
                className="bg-gray-900 hover:bg-gray-800 border border-gray-800 hover:border-indigo-500 rounded-xl p-6 flex flex-col items-center gap-3 transition-all"
              >
                <span className="text-5xl">{t.emoji}</span>
                <span className="text-sm font-medium text-gray-200">{t.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // ─── Screen 3: single result + reroll ─────────────────────────────────
  const typeLabel = typeLabelFor(selectedType);
  const current = items[rerollIndex] ?? null;

  return (
    <div className="bg-gray-950 min-h-screen text-gray-100">
      <div className="max-w-screen-xl mx-auto px-4 py-12 space-y-6">
        <h1 className="text-2xl font-bold text-center">
          Here's a {typeLabel} for your {moodLabel} mood
        </h1>

        {loading && (
          <div className="flex justify-center py-16 text-gray-400">
            Finding a {typeLabel} for your {moodLabel} mood…
          </div>
        )}

        {!loading && error && (
          <div className="text-center py-16 space-y-3">
            <p className="text-red-400">Couldn't reach the recommender. Try again?</p>
            <button
              onClick={handleRetry}
              className="bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded transition-colors"
            >
              Retry
            </button>
          </div>
        )}

        {!loading && !error && items.length === 0 && (
          <div className="text-center py-16 space-y-4">
            <p className="text-gray-400 max-w-xl mx-auto">
              No {typeLabel} matches your {moodLabel} mood. The mood-to-{typeLabel} mapping
              doesn't exist for this combo (e.g., romantic TV). Try a different type.
            </p>
            <div className="flex gap-3 justify-center flex-wrap">
              <button
                onClick={handlePickAnotherType}
                className="bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded transition-colors"
              >
                Pick another type
              </button>
              <button
                onClick={resetToMood}
                className="bg-gray-800 hover:bg-gray-700 text-gray-300 px-4 py-2 rounded transition-colors"
              >
                Pick a different mood
              </button>
            </div>
          </div>
        )}

        {!loading && !error && current && (
          <>
            <div className={`bg-gray-900 rounded-lg overflow-hidden ${TYPE_BORDER[selectedType] ?? ''}`}>
              <div className="flex flex-col md:flex-row">
                {current.poster_url ? (
                  <img
                    src={current.poster_url}
                    alt={current.title}
                    className="w-full md:w-72 aspect-[2/3] md:aspect-auto object-cover shrink-0"
                  />
                ) : (
                  <div className="w-full md:w-72 aspect-[2/3] bg-gray-800 flex items-center justify-center text-gray-600">
                    No poster
                  </div>
                )}
                <div className="flex-1 p-6 space-y-3">
                  <h2 className="text-2xl font-bold leading-tight">{current.title}</h2>
                  <div className="flex items-center gap-4 text-sm text-gray-400 flex-wrap">
                    <span>{current.release_date?.slice(0, 4) ?? '—'}</span>
                    <span className="flex items-center gap-1">
                      <span className="text-yellow-400">★</span>
                      {typeof current.vote_average === 'number' ? current.vote_average.toFixed(1) : 'N/A'}
                    </span>
                    {typeof current.percentile_rank === 'number' && (
                      <span className="text-xs bg-gray-800 px-2 py-0.5 rounded">
                        Top {Math.max(1, Math.round(100 - current.percentile_rank))}% for {moodLabel}
                      </span>
                    )}
                  </div>
                  <Link
                    to={detailPathFor(selectedType, current.id)}
                    className="inline-block text-indigo-400 hover:text-indigo-300 text-sm transition-colors"
                  >
                    View full details →
                  </Link>
                </div>
              </div>
            </div>

            <div className="flex gap-3 justify-center flex-wrap">
              <button
                onClick={handleReroll}
                className="bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded transition-colors"
              >
                Show me another {typeLabel}
              </button>
              <button
                onClick={resetToMood}
                className="bg-gray-800 hover:bg-gray-700 text-gray-300 px-4 py-2 rounded transition-colors"
              >
                Pick a different mood
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
