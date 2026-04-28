import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.js';
import { worksApi } from '../api/works.js';
import { shareApi } from '../api/share.js';
import StarRating from '../components/ui/StarRating.jsx';
import Button from '../components/ui/Button.jsx';
import Spinner from '../components/ui/Spinner.jsx';
import ShareLinkModal from '../components/ShareLinkModal.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import TypeFilter from '../components/TypeFilter.jsx';
import WorkCard from '../components/WorkCard.jsx';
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

function detailsPath(entry) {
  const id = entryId(entry);
  const wt = entryWorkType(entry);
  if (wt === 'book') return `/books/${id}`;
  if (wt === 'anime') return `/anime/${id}`;
  if (wt === 'tv') return `/tv/${id}`;
  return `/movies/${id}`;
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

  const watchedShareUrl = user?.watchedShareToken
    ? `${window.location.origin}/share/watched/${user.watchedShareToken}`
    : null;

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
            Consumed
          </h1>
          {!loading && !error && (
            <p className="text-[13px] text-prose-tertiary tracking-[0.03em] font-body mt-1">
              {entries.length === 0
                ? 'A record of stories you\'ve finished.'
                : `${entries.length} ${entries.length === 1 ? 'story' : 'stories'} in your record.`}
            </p>
          )}
          </div>
          {!loading && !error && entries.length > 0 && (
            <div className="flex items-center gap-3 flex-wrap">
              <Button
                variant="secondary"
                size="md"
                onClick={() => setShareModalOpen(true)}
              >
                Share watched list
              </Button>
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
            Nothing consumed yet.
          </p>
          <Link
            to="/"
            className="text-lavender hover:text-lavender-hover font-body transition-colors duration-200 text-[14px]"
          >
            Explore stories →
          </Link>
        </div>
      )}

      {!loading && !error && entries.length > 0 && visible.length === 0 && (
        <p className="text-prose-tertiary font-body italic text-center py-16">
          No {filter === 'book' ? 'books' : filter === 'anime' ? 'anime' : filter === 'tv' ? 'series' : 'films'} consumed yet.
        </p>
      )}

      {!loading && !error && visible.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4 md:gap-6">
          {visible.map((entry) => {
            const wt = entryWorkType(entry);
            const rating = ratingsMap[entryKey(entry)];
            // Adapter for WorkCard. vote_average: null hides WorkCard's
            // internal star row so the user's personal rating below is the
            // only stars visible in the cell.
            const cardItem = {
              id: entryId(entry),
              workType: wt,
              title: entry.movieSnapshot?.title ?? '',
              poster_url: resolvePosterSrc(entry.movieSnapshot?.posterPath),
              release_date: entry.movieSnapshot?.releaseDate ?? null,
              vote_average: null,
            };
            return (
              <div key={entryKey(entry)} className="flex flex-col gap-3">
                <WorkCard item={cardItem} workType={wt} />
                {rating ? (
                  <StarRating value={rating} readOnly size="sm" />
                ) : (
                  <p className="text-[12px] text-prose-muted italic font-body">Not rated</p>
                )}
                <div className="flex flex-col gap-2">
                  <Button
                    as={Link}
                    to={detailsPath(entry)}
                    variant="primary"
                    size="sm"
                    className="w-full"
                  >
                    Edit rating
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="w-full"
                    onClick={() => requestRemove(entry)}
                  >
                    Remove
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={confirmState !== null}
        title="Remove from Consumed?"
        message={confirmState?.message}
        confirmLabel="Remove"
        onConfirm={doRemove}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  );
}
