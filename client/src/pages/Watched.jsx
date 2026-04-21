import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { watchedApi } from '../api/watched.js';
import { ratingsApi } from '../api/ratings.js';
import RatingStars from '../components/RatingStars.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';

const IMG_BASE = 'https://image.tmdb.org/t/p/w500';

// New Consumed/Rating docs expose workId (String). Legacy docs had movieId (Number).
function entryId(doc) {
  return doc?.workId ?? (doc?.movieId != null ? String(doc.movieId) : undefined);
}

export default function Watched() {
  const [entries, setEntries] = useState([]);
  const [ratingsMap, setRatingsMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [confirmState, setConfirmState] = useState(null);

  useEffect(() => {
    Promise.all([watchedApi.getMine(), ratingsApi.getMine()])
      .then(([watchedRes, ratingsRes]) => {
        setEntries(watchedRes.data.entries ?? []);
        const map = {};
        (ratingsRes.data.ratings ?? []).forEach((r) => {
          const id = entryId(r);
          if (id) map[id] = r.value;
        });
        setRatingsMap(map);
      })
      .catch((err) => setError(err.response?.data?.error ?? err.message))
      .finally(() => setLoading(false));
  }, []);

  function requestRemove(id) {
    const rating = ratingsMap[id];
    setConfirmState({
      id,
      message: rating
        ? `This will also remove your ${rating}-star rating for this movie.`
        : null,
    });
  }

  async function doRemove() {
    if (!confirmState) return;
    const { id } = confirmState;
    setConfirmState(null);
    await watchedApi.remove(id);
    setEntries((prev) => prev.filter((e) => entryId(e) !== id));
    setRatingsMap((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  }

  return (
    <div className="bg-gray-950 min-h-screen text-gray-100">
      <div className="max-w-screen-xl mx-auto px-4 py-10 space-y-6">
        <h1 className="text-2xl font-bold">Watched</h1>

        {loading && (
          <div className="flex justify-center py-16">
            <div className="w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
          </div>
        )}

        {error && <p className="text-red-400 text-center py-8">{error}</p>}

        {!loading && !error && entries.length === 0 && (
          <p className="text-gray-500 text-center py-16">
            No watched movies yet. Rate a movie or use "Mark as Watched" to add one.
          </p>
        )}

        {!loading && !error && entries.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
            {entries.map((entry) => {
              const id = entryId(entry);
              return (
                <div key={entry._id} className="bg-gray-900 rounded-lg overflow-hidden">
                  <Link to={`/movies/${id}`}>
                    {entry.movieSnapshot?.posterPath ? (
                      <img
                        src={`${IMG_BASE}${entry.movieSnapshot.posterPath}`}
                        alt={entry.movieSnapshot.title}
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
                      {entry.movieSnapshot?.title ?? 'Unknown'}
                    </p>
                    {ratingsMap[id] ? (
                      <RatingStars value={ratingsMap[id]} readOnly size="sm" />
                    ) : (
                      <p className="text-xs text-gray-500">Not rated</p>
                    )}
                    <button
                      onClick={() => requestRemove(id)}
                      className="text-xs text-red-400 hover:text-red-300 transition-colors"
                    >
                      Remove from Watched
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={confirmState !== null}
        title="Remove from Watched?"
        message={confirmState?.message}
        confirmLabel="Remove"
        onConfirm={doRemove}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  );
}
