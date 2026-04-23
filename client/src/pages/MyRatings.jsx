import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { worksApi } from '../api/works.js';
import StarRating from '../components/ui/StarRating.jsx';
import TypeFilter from '../components/TypeFilter.jsx';
import { resolvePosterSrc } from '../utils/image.js';
import { TYPE_BORDER, TYPE_PILL, TYPE_LABEL } from '../utils/typeColors.js';

function ratingId(r) {
  return r?.workId ?? (r?.movieId != null ? String(r.movieId) : undefined);
}

function ratingWorkType(r) {
  return r?.workType ?? 'movie';
}

function ratingKey(r) {
  return `${ratingWorkType(r)}:${ratingId(r)}`;
}

function detailsPath(r) {
  const id = ratingId(r);
  const wt = ratingWorkType(r);
  if (wt === 'book') return `/books/${id}`;
  if (wt === 'anime') return `/anime/${id}`;
  if (wt === 'tv') return `/tv/${id}`;
  return `/movies/${id}`;
}

export default function MyRatings() {
  const [ratings, setRatings] = useState([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    worksApi
      .getMyRatings()
      .then((res) => setRatings(res.data.ratings ?? []))
      .catch((err) => setError(err.response?.data?.error ?? err.message))
      .finally(() => setLoading(false));
  }, []);

  async function handleUnrate(r) {
    const id = ratingId(r);
    const workType = ratingWorkType(r);
    const key = ratingKey(r);
    await worksApi.removeRating({ workType, workId: id });
    setRatings((prev) => prev.filter((x) => ratingKey(x) !== key));
  }

  const visible = filter === 'all'
    ? ratings
    : ratings.filter((r) => ratingWorkType(r) === filter);

  return (
    <div className="bg-gray-950 min-h-screen text-gray-100">
      <div className="max-w-screen-xl mx-auto px-4 py-10 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-2xl font-bold">My Ratings</h1>
          {!loading && !error && ratings.length > 0 && (
            <TypeFilter value={filter} onChange={setFilter} />
          )}
        </div>

        {loading && (
          <div className="flex justify-center py-16">
            <div className="w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
          </div>
        )}

        {error && <p className="text-red-400 text-center py-8">{error}</p>}

        {!loading && !error && ratings.length === 0 && (
          <p className="text-gray-500 text-center py-16">You haven't rated anything yet.</p>
        )}

        {!loading && !error && ratings.length > 0 && visible.length === 0 && (
          <p className="text-gray-500 text-center py-16">
            You haven't rated any {filter === 'book' ? 'books' : filter === 'anime' ? 'anime' : filter === 'tv' ? 'TV shows' : 'movies'} yet.
          </p>
        )}

        {!loading && !error && visible.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
            {visible.map((r) => {
              const wt = ratingWorkType(r);
              const posterSrc = resolvePosterSrc(r.movieSnapshot?.posterPath);
              return (
                <div key={r._id} className={`bg-gray-900 rounded-lg overflow-hidden ${TYPE_BORDER[wt] ?? ''}`}>
                  <Link to={detailsPath(r)} className="block relative">
                    {posterSrc ? (
                      <img
                        src={posterSrc}
                        alt={r.movieSnapshot.title}
                        className="w-full aspect-[2/3] object-cover hover:opacity-90 transition-opacity"
                        loading="lazy"
                      />
                    ) : (
                      <div className="w-full aspect-[2/3] bg-gray-800 flex items-center justify-center text-gray-600 text-sm">
                        No poster
                      </div>
                    )}
                    {TYPE_PILL[wt] && (
                      <span className={`absolute top-2 right-2 z-10 ${TYPE_PILL[wt]}`}>
                        {TYPE_LABEL[wt]}
                      </span>
                    )}
                  </Link>
                  <div className="p-3 space-y-2">
                    <p className="text-white text-sm font-medium leading-tight line-clamp-2">
                      {r.movieSnapshot?.title ?? 'Unknown'}
                    </p>
                    <StarRating value={r.value} readOnly size="sm" />
                    {r.note && (
                      <p className="text-xs italic text-gray-400 border-l-2 border-gray-700 pl-2 break-words whitespace-pre-wrap">
                        {r.note}
                      </p>
                    )}
                    <button
                      onClick={() => handleUnrate(r)}
                      className="text-xs text-red-400 hover:text-red-300 transition-colors"
                    >
                      Remove rating
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
