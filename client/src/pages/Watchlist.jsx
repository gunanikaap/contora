import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { worksApi } from '../api/works.js';
import RatingStars from '../components/RatingStars.jsx';
import TypeFilter from '../components/TypeFilter.jsx';
import { resolvePosterSrc } from '../utils/image.js';
import { consumeLabel } from '../utils/consumeLabel.js';
import { TYPE_BORDER, TYPE_PILL, TYPE_LABEL } from '../utils/typeColors.js';
import { RUNTIME_BUCKETS } from '../utils/runtime.js';

const VALID_WORK_TYPES = ['movie', 'tv', 'anime', 'book'];

function entryId(entry) {
  return entry?.workId ?? (entry?.movieId != null ? String(entry.movieId) : undefined);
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

export default function Watchlist() {
  const [entries, setEntries] = useState([]);
  const [filter, setFilter] = useState('all');
  const [runtimeFilter, setRuntimeFilter] = useState('any');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [busyKeys, setBusyKeys] = useState(new Set());
  const [promptEntry, setPromptEntry] = useState(null);
  const [promptRating, setPromptRating] = useState(null);
  const [modalBusy, setModalBusy] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    worksApi
      .getSavedList()
      .then((res) => setEntries(res.data.entries ?? []))
      .catch((err) => setError(err.response?.data?.error ?? err.message))
      .finally(() => setLoading(false));
  }, []);

  function openPrompt(entry) {
    setPromptEntry(entry);
    setPromptRating(null);
  }

  function closePrompt() {
    setPromptEntry(null);
    setPromptRating(null);
  }

  async function handleSubmitWatched(withRating) {
    if (!promptEntry) return;
    const id = entryId(promptEntry);
    const workType = entryWorkType(promptEntry);
    const key = entryKey(promptEntry);
    const { movieSnapshot } = promptEntry;
    setModalBusy(true);
    try {
      if (withRating && promptRating) {
        // Rating creation auto-upserts Consumed and removes SavedForLater (backend contract)
        await worksApi.rate({ workId: id, workType, value: promptRating, movieSnapshot });
      } else {
        await worksApi.markConsumed({ workId: id, workType, movieSnapshot });
      }
      closePrompt();
      setEntries((prev) => prev.filter((e) => entryKey(e) !== key));
    } finally {
      setModalBusy(false);
    }
  }

  async function handleRemove(entry) {
    const id = entryId(entry);
    const workType = entryWorkType(entry);
    const key = entryKey(entry);
    setBusyKeys((prev) => new Set([...prev, key]));
    try {
      await worksApi.removeFromSaved({ workType, workId: id });
      setEntries((prev) => prev.filter((e) => entryKey(e) !== key));
    } finally {
      setBusyKeys((prev) => {
        const next = new Set(prev);
        next.delete(key);
        return next;
      });
    }
  }

  const visible = filter === 'all'
    ? entries
    : entries.filter((e) => entryWorkType(e) === filter);

  const activeBucket = RUNTIME_BUCKETS.find((b) => b.key === runtimeFilter) ?? RUNTIME_BUCKETS[0];
  const visibleByRuntime = visible.filter((e) =>
    activeBucket.test(e.movieSnapshot?.runtime ?? null)
  );

  const pickable = visibleByRuntime.filter((e) => VALID_WORK_TYPES.includes(entryWorkType(e)));

  function handleSurprise() {
    if (pickable.length === 0) return;
    const pick = pickable[Math.floor(Math.random() * pickable.length)];
    navigate(detailsPath(pick));
  }

  const surpriseTitle = entries.length === 0
    ? 'Add items to your watchlist first'
    : pickable.length === 0
      ? 'No items match the current filters'
      : undefined;

  // addLabel = "Mark as Read" | "Mark as Watched"; modalVerb strips the
  // "as " so button copy reads "mark read" / "mark watched" (lowercase mid-sentence).
  const modalAddLabel = promptEntry
    ? consumeLabel(entryWorkType(promptEntry)).addLabel
    : '';
  const modalVerb = modalAddLabel.toLowerCase().replace('as ', '');

  return (
    <div className="bg-gray-950 min-h-screen text-gray-100">
      <div className="max-w-screen-xl mx-auto px-4 py-10 space-y-6">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h1 className="text-2xl font-bold">My Watchlist</h1>
            {!loading && !error && (
              <div className="flex flex-wrap items-center gap-3">
                <button
                  onClick={handleSurprise}
                  disabled={pickable.length === 0}
                  title={surpriseTitle}
                  className="bg-indigo-700 hover:bg-indigo-600 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-medium px-3 py-1.5 rounded transition-colors"
                >
                  🎲 Surprise me
                </button>
                {entries.length > 0 && (
                  <TypeFilter value={filter} onChange={setFilter} />
                )}
              </div>
            )}
          </div>
          {!loading && !error && entries.length > 0 && (
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex gap-2">
                {RUNTIME_BUCKETS.map((bucket) => (
                  <button
                    key={bucket.key}
                    onClick={() => setRuntimeFilter(bucket.key)}
                    className={`text-sm px-3 py-1 rounded transition-colors ${
                      runtimeFilter === bucket.key
                        ? 'bg-indigo-700 text-white'
                        : 'bg-gray-800 text-gray-300 hover:bg-gray-700'
                    }`}
                  >
                    {bucket.label}
                  </button>
                ))}
              </div>
              <span className="text-xs text-gray-500">
                Movie = film length · TV/Anime = one episode · Book = reading time
              </span>
            </div>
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
            Your watchlist is empty. Browse movies or TV to add some.
          </p>
        )}

        {!loading && !error && entries.length > 0 && visible.length === 0 && (
          <p className="text-gray-500 text-center py-16">
            No {filter === 'book' ? 'books' : filter === 'anime' ? 'anime' : filter === 'tv' ? 'TV shows' : 'movies'} in your watchlist.
          </p>
        )}

        {!loading && !error && visible.length > 0 && visibleByRuntime.length === 0 && (
          <p className="text-gray-500 text-center py-16">
            No items match the selected runtime.
          </p>
        )}

        {!loading && !error && visibleByRuntime.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
            {visibleByRuntime.map((entry) => {
              const wt = entryWorkType(entry);
              const key = entryKey(entry);
              const busy = busyKeys.has(key);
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
                    <button
                      onClick={() => openPrompt(entry)}
                      disabled={busy}
                      className="w-full text-xs bg-emerald-700 hover:bg-emerald-600 disabled:opacity-50 text-white px-2 py-1.5 rounded transition-colors"
                    >
                      ✓ {consumeLabel(wt).addLabel}
                    </button>
                    <button
                      onClick={() => handleRemove(entry)}
                      disabled={busy}
                      className="text-xs text-red-400 hover:text-red-300 transition-colors disabled:opacity-50"
                    >
                      Remove from Watchlist
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Mark as Watched modal */}
      {promptEntry && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-gray-900 border border-gray-700 rounded-lg p-6 max-w-sm w-full space-y-4">
            <p className="text-white font-medium">{modalAddLabel}</p>
            <p className="text-gray-400 text-sm">
              Would you like to rate{' '}
              <span className="text-white">{promptEntry.movieSnapshot?.title}</span>?
            </p>
            <RatingStars value={promptRating} onRate={setPromptRating} size="lg" />
            <div className="flex flex-col gap-2 pt-1">
              <button
                onClick={() => handleSubmitWatched(true)}
                disabled={!promptRating || modalBusy}
                className="w-full bg-emerald-700 hover:bg-emerald-600 disabled:opacity-50 text-white text-sm font-medium py-2 rounded transition-colors"
              >
                Submit rating & {modalVerb}
              </button>
              <button
                onClick={() => handleSubmitWatched(false)}
                disabled={modalBusy}
                className="w-full bg-gray-700 hover:bg-gray-600 disabled:opacity-50 text-gray-200 text-sm font-medium py-2 rounded transition-colors"
              >
                Skip — just {modalVerb}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
