import { useState } from 'react';
import { Link } from 'react-router-dom';
import { recommendApi } from '../api/recommend.js';
import { weatherToMood } from '../utils/weatherMood.js';

const IMG_BASE = 'https://image.tmdb.org/t/p/w500';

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

const GENRE_NAMES = {
  28: 'Action', 12: 'Adventure', 36: 'History', 80: 'Crime',
  99: 'Documentary', 18: 'Drama', 10751: 'Family', 14: 'Fantasy',
  10402: 'Music', 9648: 'Mystery', 10749: 'Romance', 878: 'Sci-Fi',
  27: 'Horror', 53: 'Thriller', 16: 'Animation', 35: 'Comedy',
};

export default function Surprise() {
  const [selectedMood, setSelectedMood] = useState(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState(null);

  async function fetchRecommendation(mood) {
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await recommendApi.getMood(mood);
      setResult(res.data);
    } catch (err) {
      setError(err.response?.data?.error ?? err.message);
    } finally {
      setLoading(false);
    }
  }

  function handleMoodSelect(moodKey) {
    setSelectedMood(moodKey);
    fetchRecommendation(moodKey);
  }

  function handlePickDifferent() {
    setSelectedMood(null);
    setResult(null);
    setError(null);
    setWeatherError(null);
  }

  function handleReroll() {
    fetchRecommendation(selectedMood);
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

  if (!selectedMood) {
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

  if (loading) {
    return (
      <div className="bg-gray-950 min-h-screen flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-gray-950 min-h-screen text-gray-100 flex flex-col items-center justify-center gap-4">
        <p className="text-red-400">{error}</p>
        <button
          onClick={handlePickDifferent}
          className="bg-gray-700 hover:bg-gray-600 text-white px-4 py-2 rounded transition-colors"
        >
          Pick a different mood
        </button>
      </div>
    );
  }

  if (result?.empty) {
    return (
      <div className="bg-gray-950 min-h-screen text-gray-100 flex flex-col items-center justify-center gap-4 px-4">
        <p className="text-gray-300 text-lg text-center max-w-md">{result.message}</p>
        <button
          onClick={handlePickDifferent}
          className="bg-gray-700 hover:bg-gray-600 text-white px-4 py-2 rounded transition-colors"
        >
          Pick a different mood
        </button>
      </div>
    );
  }

  if (result) {
    const { movie, reasoning } = result;
    const year = movie.releaseDate?.slice(0, 4);
    const genreNames = (movie.genreIds ?? []).map((id) => GENRE_NAMES[id]).filter(Boolean);

    return (
      <div className="bg-gray-950 min-h-screen text-gray-100">
        <div className="max-w-screen-xl mx-auto px-4 py-12">
          <h1 className="text-2xl font-bold mb-8">Your Surprise Pick</h1>
          <div className="flex flex-col sm:flex-row gap-8">
            {movie.posterPath ? (
              <img
                src={`${IMG_BASE}${movie.posterPath}`}
                alt={movie.title}
                className="w-full sm:w-64 rounded-lg shrink-0 self-start shadow-xl object-cover"
              />
            ) : (
              <div className="w-full sm:w-64 shrink-0 flex items-center justify-center bg-gray-800 rounded-lg aspect-[2/3] text-gray-600 text-sm">
                No poster
              </div>
            )}

            <div className="space-y-4 min-w-0">
              <div>
                <h2 className="text-3xl font-bold">{movie.title}</h2>
                {year && <p className="text-gray-400 mt-1">{year}</p>}
              </div>

              {movie.voteAverage > 0 && (
                <div className="flex items-center gap-1.5 text-sm text-gray-200">
                  <span className="text-yellow-400">★</span>
                  {movie.voteAverage.toFixed(1)}
                  <span className="text-gray-500">TMDB</span>
                </div>
              )}

              {genreNames.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {genreNames.map((name) => (
                    <span key={name} className="bg-gray-800 text-gray-300 text-xs px-2 py-1 rounded-full">
                      {name}
                    </span>
                  ))}
                </div>
              )}

              {movie.overview && (
                <p className="text-gray-300 leading-relaxed max-w-2xl">{movie.overview}</p>
              )}

              {reasoning && (
                <p className="text-gray-500 italic text-sm">{reasoning}</p>
              )}

              <div className="flex flex-wrap gap-3 pt-2">
                <button
                  onClick={handleReroll}
                  className="bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded transition-colors"
                >
                  Show me another
                </button>
                <Link
                  to={`/movies/${movie.tmdbId}`}
                  className="bg-gray-700 hover:bg-gray-600 text-white px-4 py-2 rounded transition-colors"
                >
                  View details
                </Link>
                <button
                  onClick={handlePickDifferent}
                  className="bg-gray-800 hover:bg-gray-700 text-gray-300 px-4 py-2 rounded transition-colors"
                >
                  Pick a different mood
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
