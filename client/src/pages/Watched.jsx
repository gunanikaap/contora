import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { worksApi } from '../api/works.js';
import RatingStars from '../components/RatingStars.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import TypeFilter from '../components/TypeFilter.jsx';
import { resolvePosterSrc } from '../utils/image.js';
import { TYPE_BORDER, TYPE_PILL, TYPE_LABEL } from '../utils/typeColors.js';

function entryId(doc) {
  return doc?.workId ?? (doc?.movieId != null ? String(doc.movieId) : undefined);
}

function entryWorkType(entry) {
  return entry?.workType ?? 'movie';
}

function entryKey(entry) {
  return `${entryWorkType(entry)}:${entryId(entry)}`;
}

function detailsPath(entry) {
  const id = entryId(entry);
  const wt = entryWorkType(entry);
  if (wt === 'book') return `/books/${id}`;
  if (wt === 'anime') return `/anime/${id}`;
  if (wt === 'tv') return `/tv/${id}`;
  return `/movies/${id}`;
}

export default function Watched() {
  const [entries, setEntries] = useState([]);
  const [filter, setFilter] = useState('all');
  const [ratingsMap, setRatingsMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [confirmState, setConfirmState] = useState(null);

  useEffect(() => {
    Promise.all([worksApi.getConsumedList(), worksApi.getMyRatings()])
      .then(([watchedRes, ratingsRes]) => {
        setEntries(watchedRes.data.entries ?? []);
        const map = {};
        (ratingsRes.data.ratings ?? []).forEach((r) => {
          const key = entryKey(r);
          if (key) map[key] = r.value;
        });
        setRatingsMap(map);
      })
      .catch((err) => setError(err.response?.data?.error ?? err.message))
      .finally(() => setLoading(false));
  }, []);

  function requestRemove(entry) {
    const key = entryKey(entry);
    const rating = ratingsMap[key];
    setConfirmState({
      id: entryId(entry),
      workType: entryWorkType(entry),
      key,
      message: rating
        ? `This will also remove your ${rating}-star rating for this title.`
        : null,
    });
  }

  async function doRemove() {
    if (!confirmState) return;
    const { id, workType, key } = confirmState;
    setConfirmState(null);
    await worksApi.removeFromConsumed({ workType, workId: id });
    setEntries((prev) => prev.filter((e) => entryKey(e) !== key));
    setRatingsMap((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  const visible = filter === 'all'
    ? entries
    : entries.filter((e) => entryWorkType(e) === filter);

  return (
    <div className="bg-gray-950 min-h-screen text-gray-100">
      <div className="max-w-screen-xl mx-auto px-4 py-10 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-2xl font-bold">Watched</h1>
          {!loading && !error && entries.length > 0 && (
            <TypeFilter value={filter} onChange={setFilter} />
          )}
        </div>

        {loading && (
          <div className="flex justify-center py-16">
            <div className="w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin" />
          </div>
        )}

        {error && <p className="text-red-400 text-center py-8">{error}</p>}

        {!loading && !error && entries.length === 0 && (
          <p className="text-gray-500 text-center py-16">
            Nothing watched yet. Rate something or use "Mark as Watched" to add it.
          </p>
        )}

        {!loading && !error && entries.length > 0 && visible.length === 0 && (
          <p className="text-gray-500 text-center py-16">
            No watched {filter === 'book' ? 'books' : filter === 'anime' ? 'anime' : filter === 'tv' ? 'TV shows' : 'movies'} yet.
          </p>
        )}

        {!loading && !error && visible.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
            {visible.map((entry) => {
              const wt = entryWorkType(entry);
              const rating = ratingsMap[entryKey(entry)];
              const posterSrc = resolvePosterSrc(entry.movieSnapshot?.posterPath);
              return (
                <div key={entry._id} className={`bg-gray-900 rounded-lg overflow-hidden ${TYPE_BORDER[wt] ?? ''}`}>
                  <Link to={detailsPath(entry)} className="block relative">
                    {posterSrc ? (
                      <img
                        src={posterSrc}
                        alt={entry.movieSnapshot.title}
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
                      {entry.movieSnapshot?.title ?? 'Unknown'}
                    </p>
                    {rating ? (
                      <RatingStars value={rating} readOnly size="sm" />
                    ) : (
                      <p className="text-xs text-gray-500">Not rated</p>
                    )}
                    <button
                      onClick={() => requestRemove(entry)}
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
