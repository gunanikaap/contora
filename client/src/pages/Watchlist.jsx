import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { worksApi } from '../api/works.js';
import StarRating from '../components/ui/StarRating.jsx';
import Button from '../components/ui/Button.jsx';
import ChipType from '../components/ui/ChipType.jsx';
import Spinner from '../components/ui/Spinner.jsx';
import TypeFilter from '../components/TypeFilter.jsx';
import { resolvePosterSrc } from '../utils/image.js';
import { consumeLabel } from '../utils/consumeLabel.js';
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

function workTypeToChip(wt) {
  return wt === 'movie' ? 'film' : wt;
}

function detailsPath(entry) {
  const id = entryId(entry);
  const wt = entryWorkType(entry);
  if (wt === 'book') return `/books/${id}`;
  if (wt === 'anime') return `/anime/${id}`;
  if (wt === 'tv') return `/tv/${id}`;
  return `/movies/${id}`;
}

function formatRuntime(min) {
  if (!min || min <= 0) return null;
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

export default function Watchlist() {
  const [entries, setEntries] = useState([]);
  const [filter, setFilter] = useState('all');
  const [runtimeFilter, setRuntimeFilter] = useState('any');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [busyKeys, setBusyKeys] = useState(new Set());
  const [promptEntry, setPromptEntry] = useState(null);
  const [promptRating, setPromptRating] = useState(null);
  const [modalBusy, setModalBusy] = useState(false);
  const navigate = useNavigate();

  const load = useCallback(() => {
    setLoading(true);
    setError(false);
    worksApi
      .getSavedList()
      .then((res) => setEntries(res.data.entries ?? []))
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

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

  const modalAddLabel = promptEntry
    ? consumeLabel(entryWorkType(promptEntry)).addLabel
    : '';
  const modalVerb = modalAddLabel.toLowerCase().replace('as ', '');

  return (
    <div className="max-w-[1100px] mx-auto px-5 md:px-8 py-10 md:py-14">
      <header className="mb-8 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <div>
            <h1 className="font-display text-[26px] text-prose-primary tracking-[-0.01em]">
              Your watchlist
            </h1>
            {!loading && !error && (
              <p className="text-[13px] text-prose-tertiary tracking-[0.03em] font-body mt-1">
                {entries.length === 0
                  ? 'Saved for later, whenever you like.'
                  : `${entries.length} ${entries.length === 1 ? 'work' : 'works'} saved for later.`}
              </p>
            )}
          </div>
          {!loading && !error && entries.length > 0 && (
            <Button
              variant="primary"
              size="md"
              onClick={handleSurprise}
              disabled={pickable.length === 0}
              title={surpriseTitle}
            >
              🎲 Surprise me
            </Button>
          )}
        </div>

        {!loading && !error && entries.length > 0 && (
          <div className="space-y-3">
            <TypeFilter value={filter} onChange={setFilter} />
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <div className="flex gap-1 flex-wrap">
                {RUNTIME_BUCKETS.map((bucket) => {
                  const active = runtimeFilter === bucket.key;
                  return (
                    <button
                      key={bucket.key}
                      type="button"
                      onClick={() => setRuntimeFilter(bucket.key)}
                      className={`text-[11px] font-body font-medium uppercase tracking-[0.1em] px-3 py-[6px] rounded-full transition-colors duration-200 ease-gentle ${
                        active
                          ? 'bg-cyan-accent/10 text-cyan-accent'
                          : 'text-prose-tertiary hover:text-prose-primary'
                      }`}
                    >
                      {bucket.label}
                    </button>
                  );
                })}
              </div>
              <span className="text-[11px] text-prose-muted font-body">
                Movie = film length · TV/Anime = one episode · Book = reading time
              </span>
            </div>
          </div>
        )}
      </header>

      {loading && (
        <div className="flex justify-center py-32">
          <Spinner />
        </div>
      )}

      {!loading && error && (
        <div className="text-center py-16 space-y-4" role="status" aria-live="polite">
          <p className="text-prose-secondary font-body italic max-w-[480px] mx-auto">
            Couldn&rsquo;t load your watchlist. Try again in a moment.
          </p>
          <Button variant="secondary" size="md" onClick={load}>
            Try again
          </Button>
        </div>
      )}

      {!loading && !error && entries.length === 0 && (
        <div className="text-center py-24 space-y-4">
          <p className="text-prose-secondary font-body italic">
            Your watchlist is empty.
          </p>
          <Link
            to="/"
            className="text-lavender hover:text-lavender-hover font-body transition-colors duration-200 text-[14px]"
          >
            Browse what's on →
          </Link>
        </div>
      )}

      {!loading && !error && entries.length > 0 && visible.length === 0 && (
        <p className="text-prose-tertiary font-body italic text-center py-16">
          No {filter === 'book' ? 'books' : filter === 'anime' ? 'anime' : filter === 'tv' ? 'TV shows' : 'movies'} in your watchlist.
        </p>
      )}

      {!loading && !error && visible.length > 0 && visibleByRuntime.length === 0 && (
        <p className="text-prose-tertiary font-body italic text-center py-16">
          No items match the selected runtime.
        </p>
      )}

      {!loading && !error && visibleByRuntime.length > 0 && (
        <ul className="space-y-3">
          {visibleByRuntime.map((entry) => {
            const wt = entryWorkType(entry);
            const key = entryKey(entry);
            const busy = busyKeys.has(key);
            const posterSrc = resolvePosterSrc(entry.movieSnapshot?.posterPath);
            const title = entry.movieSnapshot?.title ?? 'Unknown';
            const releaseYear = entry.movieSnapshot?.releaseDate?.slice(0, 4) ?? null;
            const runtime = formatRuntime(entry.movieSnapshot?.runtime);
            return (
              <li
                key={entry._id}
                className="bg-bg-surface border-[0.5px] border-border-subtle rounded-xl p-4 md:p-5 transition-colors duration-300 ease-gentle hover:border-border-muted focus-within:border-border-muted"
              >
                <div className="flex gap-4 md:gap-5">
                  <Link to={detailsPath(entry)} className="shrink-0 group">
                    {posterSrc ? (
                      <img
                        src={posterSrc}
                        alt={title}
                        className="w-16 md:w-20 aspect-[2/3] object-cover rounded-md border-[0.5px] border-border-subtle group-hover:border-border-muted transition-colors duration-200"
                        loading="lazy"
                      />
                    ) : (
                      <div className="w-16 md:w-20 aspect-[2/3] bg-bg-elevated rounded-md flex items-center justify-center text-prose-muted text-[10px] font-body">
                        No poster
                      </div>
                    )}
                  </Link>
                  <div className="flex-1 min-w-0 flex flex-col gap-2">
                    <ChipType type={workTypeToChip(wt)} />
                    <Link
                      to={detailsPath(entry)}
                      className="font-display text-[18px] md:text-[20px] leading-[1.25] text-prose-primary line-clamp-2 hover:text-lavender transition-colors duration-200"
                    >
                      {title}
                    </Link>
                    {(releaseYear || runtime) && (
                      <p className="text-[12px] text-prose-tertiary font-body">
                        {[releaseYear, runtime].filter(Boolean).join(' · ')}
                      </p>
                    )}
                    <div className="flex flex-wrap gap-2 pt-1">
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => openPrompt(entry)}
                        disabled={busy}
                      >
                        {consumeLabel(wt).addLabel}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleRemove(entry)}
                        disabled={busy}
                      >
                        Remove
                      </Button>
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* Mark as watched modal — design-system §7.7 */}
      {promptEntry && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-[10px]"
          style={{ backgroundColor: 'rgba(10, 11, 20, 0.7)' }}
        >
          <div className="bg-bg-surface border-[0.5px] border-border-subtle rounded-xl p-8 max-w-[480px] w-full space-y-5">
            <h3 className="font-display italic text-[22px] text-prose-primary leading-[1.3]">
              {modalAddLabel}
            </h3>
            <p className="text-body-l text-prose-secondary font-body">
              Would you like to rate{' '}
              <span className="text-prose-primary">{promptEntry.movieSnapshot?.title}</span>?
            </p>
            <div className="py-2">
              <StarRating value={promptRating} onRate={setPromptRating} size="lg" />
            </div>
            <div className="flex flex-col gap-2 pt-1">
              <Button
                variant="primary"
                size="md"
                onClick={() => handleSubmitWatched(true)}
                disabled={!promptRating || modalBusy}
                className="w-full"
              >
                Submit rating &amp; {modalVerb}
              </Button>
              <Button
                variant="secondary"
                size="md"
                onClick={() => handleSubmitWatched(false)}
                disabled={modalBusy}
                className="w-full"
              >
                Skip — just {modalVerb}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
