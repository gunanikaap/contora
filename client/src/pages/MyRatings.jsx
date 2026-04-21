import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ratingsApi } from '../api/ratings.js';
import RatingStars from '../components/RatingStars.jsx';

const IMG_BASE = 'https://image.tmdb.org/t/p/w500';

export default function MyRatings() {
  const [ratings, setRatings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    ratingsApi
      .getMine()
      .then((res) => setRatings(res.data.ratings ?? []))
      .catch((err) => setError(err.response?.data?.error ?? err.message))
      .finally(() => setLoading(false));
  }, []);

  async function handleUnrate(movieId) {
    await ratingsApi.unrate(movieId);
    setRatings((prev) => prev.filter((r) => r.movieId !== movieId));
  }

  return (
    <div className="bg-gray-950 min-h-screen text-gray-100">
      <div className="max-w-screen-xl mx-auto px-4 py-10 space-y-6">
        <h1 className="text-2xl font-bold">My Ratings</h1>

        {loading && (
          <div className="flex justify-center py-16">
            <div className="w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
          </div>
        )}

        {error && <p className="text-red-400 text-center py-8">{error}</p>}

        {!loading && !error && ratings.length === 0 && (
          <p className="text-gray-500 text-center py-16">You haven't rated any movies yet.</p>
        )}

        {!loading && !error && ratings.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
            {ratings.map((r) => (
              <div key={r._id} className="bg-gray-900 rounded-lg overflow-hidden">
                <Link to={`/movies/${r.movieId}`}>
                  {r.movieSnapshot?.posterPath ? (
                    <img
                      src={`${IMG_BASE}${r.movieSnapshot.posterPath}`}
                      alt={r.movieSnapshot.title}
                      className="w-full aspect-[2/3] object-cover hover:opacity-90 transition-opacity"
                      loading="lazy"
                    />
                  ) : (
                    <div className="w-full aspect-[2/3] bg-gray-800 flex items-center justify-center text-gray-600 text-sm">
                      No poster
                    </div>
                  )}
                </Link>
                <div className="p-3 space-y-2">
                  <p className="text-white text-sm font-medium leading-tight line-clamp-2">
                    {r.movieSnapshot?.title ?? 'Unknown'}
                  </p>
                  <RatingStars value={r.value} readOnly size="sm" />
                  <button
                    onClick={() => handleUnrate(r.movieId)}
                    className="text-xs text-red-400 hover:text-red-300 transition-colors"
                  >
                    Remove rating
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
