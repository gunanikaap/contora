import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.js';
import { worksApi } from '../api/works.js';
import { shareApi } from '../api/share.js';
import { shareOrCopy } from '../utils/share.js';
import StarRating from '../components/ui/StarRating.jsx';
import Button from '../components/ui/Button.jsx';
import ChipType from '../components/ui/ChipType.jsx';
import Spinner from '../components/ui/Spinner.jsx';
import ShareLinkModal from '../components/ShareLinkModal.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import TypeFilter from '../components/TypeFilter.jsx';
import { resolvePosterSrc } from '../utils/image.js';

function entryId(doc) {
  return doc?.workId ?? (doc?.movieId != null ? String(doc.movieId) : undefined);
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

export default function Watched() {
  const { user, refreshUser } = useAuth();
  const [entries, setEntries] = useState([]);
  const [filter, setFilter] = useState('all');
  const [ratingsMap, setRatingsMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [confirmState, setConfirmState] = useState(null);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [copiedFlash, setCopiedFlash] = useState(false);

  const watchedShareUrl = user?.watchedShareToken
    ? `${window.location.origin}/share/watched/${user.watchedShareToken}`
    : null;

  async function handleShareClick() {
    let url = watchedShareUrl;
    if (!url) {
      const res = await shareApi.generateWatched();
      url = res.data.url;
      await refreshUser();
    }
    try {
      const result = await shareOrCopy({ title: 'My watched list', url });
      if (result === 'copied') {
        setCopiedFlash(true);
        setTimeout(() => setCopiedFlash(false), 1500);
      }
    } catch {
      // ignore
    }
  }

  async function handleGenerateWatchedShare() {
    await shareApi.generateWatched();
    await refreshUser();
  }

  async function handleRevokeWatchedShare() {
    await shareApi.revokeWatched();
    await refreshUser();
  }

  const load = useCallback(() => {
    setLoading(true);
    setError(false);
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
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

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
    <div className="max-w-[1100px] mx-auto px-5 md:px-8 py-10 md:py-14">
      <header className="mb-8 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <div>
          <h1 className="font-display text-[26px] text-prose-primary tracking-[-0.01em]">
            Watched
          </h1>
          {!loading && !error && (
            <p className="text-[13px] text-prose-tertiary tracking-[0.03em] font-body mt-1">
              {entries.length === 0
                ? 'A record of what you\'ve seen and read.'
                : `${entries.length} ${entries.length === 1 ? 'work' : 'works'} in your record.`}
            </p>
          )}
          </div>
          {!loading && !error && entries.length > 0 && (
            <div className="flex items-center gap-3 flex-wrap">
              <Button variant="secondary" size="md" onClick={handleShareClick}>
                Share watched list
              </Button>
              <button
                type="button"
                onClick={() => setShareModalOpen(true)}
                className="text-[13px] text-prose-tertiary hover:text-prose-primary font-body transition-colors duration-200 focus:outline-none focus-visible:underline"
              >
                Manage link
              </button>
              {copiedFlash && (
                <span className="text-[11px] text-state-success font-body" role="status" aria-live="polite">
                  Copied!
                </span>
              )}
            </div>
          )}
        </div>
        {!loading && !error && entries.length > 0 && (
          <TypeFilter value={filter} onChange={setFilter} />
        )}
      </header>

      <ShareLinkModal
        open={shareModalOpen}
        title="Share watched list"
        itemLabel="watched list"
        url={watchedShareUrl}
        onGenerate={handleGenerateWatchedShare}
        onRevoke={handleRevokeWatchedShare}
        onClose={() => setShareModalOpen(false)}
      />

      {loading && (
        <div className="flex justify-center py-32">
          <Spinner />
        </div>
      )}

      {!loading && error && (
        <div className="text-center py-16 space-y-4" role="status" aria-live="polite">
          <p className="text-prose-secondary font-body italic max-w-[480px] mx-auto">
            Couldn&rsquo;t load your watched list. Try again in a moment.
          </p>
          <Button variant="secondary" size="md" onClick={load}>
            Try again
          </Button>
        </div>
      )}

      {!loading && !error && entries.length === 0 && (
        <div className="text-center py-24 space-y-4">
          <p className="text-prose-secondary font-body italic">
            You haven't marked anything as watched yet.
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
          No watched {filter === 'book' ? 'books' : filter === 'anime' ? 'anime' : filter === 'tv' ? 'TV shows' : 'movies'} yet.
        </p>
      )}

      {!loading && !error && visible.length > 0 && (
        <ul className="space-y-3">
          {visible.map((entry) => {
            const wt = entryWorkType(entry);
            const rating = ratingsMap[entryKey(entry)];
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
                    {rating ? (
                      <StarRating value={rating} readOnly size="sm" />
                    ) : (
                      <p className="text-[12px] text-prose-muted italic font-body">Not rated</p>
                    )}
                    <div className="flex flex-wrap gap-2 pt-1">
                      <Button
                        as={Link}
                        to={detailsPath(entry)}
                        variant="secondary"
                        size="sm"
                      >
                        Edit rating
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => requestRemove(entry)}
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
