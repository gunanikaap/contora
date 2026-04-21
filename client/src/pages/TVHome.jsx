import { useEffect, useState } from 'react';
import { tvApi } from '../api/tv.js';
import MovieGrid from '../components/MovieGrid.jsx';

export default function TVHome() {
  const [shows, setShows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    tvApi
      .getTrending()
      .then((res) => setShows(res.data.results ?? []))
      .catch((err) => setError(err.response?.data?.error ?? err.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="bg-gray-950 min-h-screen text-gray-100">
      <div className="max-w-screen-xl mx-auto px-4 py-10 space-y-8">
        <div className="text-center space-y-2">
          <h1 className="text-4xl font-bold tracking-tight">TV Shows</h1>
          <p className="text-gray-400">Discover shows trending now</p>
        </div>

        <h2 className="text-xl font-semibold text-gray-200">Trending this week</h2>

        {loading && (
          <div className="flex justify-center py-16">
            <div className="w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
          </div>
        )}

        {error && (
          <p className="text-center text-red-400 py-8">
            Could not load trending TV shows. Try again later.
          </p>
        )}

        {!loading && !error && <MovieGrid movies={shows} workType="tv" />}
      </div>
    </div>
  );
}
