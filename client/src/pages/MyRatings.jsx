import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { worksApi } from '../api/works.js';
import { shareApi } from '../api/share.js';
import { shareOrCopy } from '../utils/share.js';
import StarRating from '../components/ui/StarRating.jsx';
import Button from '../components/ui/Button.jsx';
import ChipType from '../components/ui/ChipType.jsx';
import Spinner from '../components/ui/Spinner.jsx';
import ShareLinkModal from '../components/ShareLinkModal.jsx';
import TypeFilter from '../components/TypeFilter.jsx';
import { resolvePosterSrc } from '../utils/image.js';

function ratingId(r) {
  return r?.workId ?? (r?.movieId != null ? String(r.movieId) : undefined);
}

function ratingWorkType(r) {
  return r?.workType ?? 'movie';
}

function ratingKey(r) {
  return `${ratingWorkType(r)}:${ratingId(r)}`;
}

function workTypeToChip(wt) {
  return wt === 'movie' ? 'film' : wt;
}

function detailsPath(r) {
  const id = ratingId(r);
  const wt = ratingWorkType(r);
  if (wt === 'book') return `/books/${id}`;
  if (wt === 'anime') return `/anime/${id}`;
  if (wt === 'tv') return `/tv/${id}`;
  return `/movies/${id}`;
}

function formatRatedDate(dateStr) {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' });
}

export default function MyRatings() {
  const [ratings, setRatings] = useState([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [sharingRating, setSharingRating] = useState(null);

  const sharingRatingUrl = sharingRating?.shareToken
    ? `${window.location.origin}/share/rating/${sharingRating.shareToken}`
    : null;

  function applyShareTokenLocally(ratingId, shareToken) {
    setRatings((prev) => prev.map((r) => (r._id === ratingId ? { ...r, shareToken } : r)));
    setSharingRating((prev) => (prev && prev._id === ratingId ? { ...prev, shareToken } : prev));
  }

  async function handleQuickShare(r) {
    let token = r.shareToken;
    if (!token) {
      const res = await shareApi.generateRating(r._id);
      token = res.data.token;
      applyShareTokenLocally(r._id, token);
    }
    const url = `${window.location.origin}/share/rating/${token}`;
    try {
      await shareOrCopy({
        title: `My rating: ${r.movieSnapshot?.title ?? 'a work'}`,
        url,
      });
    } catch {
      // ignore
    }
  }

  async function handleGenerateRatingShare() {
    if (!sharingRating) return;
    const res = await shareApi.generateRating(sharingRating._id);
    applyShareTokenLocally(sharingRating._id, res.data.token);
  }

  async function handleRevokeRatingShare() {
    if (!sharingRating) return;
    await shareApi.revokeRating(sharingRating._id);
    applyShareTokenLocally(sharingRating._id, null);
  }

  const load = useCallback(() => {
    setLoading(true);
    setError(false);
    worksApi
      .getMyRatings()
      .then((res) => setRatings(res.data.ratings ?? []))
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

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
    <div className="max-w-[1100px] mx-auto px-5 md:px-8 py-10 md:py-14">
      <header className="mb-8 space-y-4">
        <div>
          <h1 className="font-display text-[26px] text-prose-primary tracking-[-0.01em]">
            Your ratings
          </h1>
          {!loading && !error && (
            <p className="text-[13px] text-prose-tertiary tracking-[0.03em] font-body mt-1">
              {ratings.length === 0
                ? 'A diary of stars and thoughts.'
                : `${ratings.length} ${ratings.length === 1 ? 'rating' : 'ratings'} on the page.`}
            </p>
          )}
        </div>
        {!loading && !error && ratings.length > 0 && (
          <TypeFilter value={filter} onChange={setFilter} />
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
            Couldn&rsquo;t load your ratings. Try again in a moment.
          </p>
          <Button variant="secondary" size="md" onClick={load}>
            Try again
          </Button>
        </div>
      )}

      {!loading && !error && ratings.length === 0 && (
        <div className="text-center py-24 space-y-4">
          <p className="text-prose-secondary font-body italic">No ratings yet.</p>
          <Link
            to="/"
            className="text-lavender hover:text-lavender-hover font-body transition-colors duration-200 text-[14px]"
          >
            Browse what's on →
          </Link>
        </div>
      )}

      {!loading && !error && ratings.length > 0 && visible.length === 0 && (
        <p className="text-prose-tertiary font-body italic text-center py-16">
          You haven't rated any {filter === 'book' ? 'books' : filter === 'anime' ? 'anime' : filter === 'tv' ? 'TV shows' : 'movies'} yet.
        </p>
      )}

      <ShareLinkModal
        open={sharingRating !== null}
        title="Share rating"
        itemLabel={sharingRating?.movieSnapshot?.title ?? 'rating'}
        url={sharingRatingUrl}
        onGenerate={handleGenerateRatingShare}
        onRevoke={handleRevokeRatingShare}
        onClose={() => setSharingRating(null)}
      />

      {!loading && !error && visible.length > 0 && (
        <ul className="space-y-3">
          {visible.map((r) => {
            const wt = ratingWorkType(r);
            const posterSrc = resolvePosterSrc(r.movieSnapshot?.posterPath);
            const title = r.movieSnapshot?.title ?? 'Unknown';
            const releaseYear = r.movieSnapshot?.releaseDate?.slice(0, 4) ?? null;
            const ratedDate = formatRatedDate(r.createdAt);
            return (
              <li
                key={r._id}
                className="bg-bg-surface border-[0.5px] border-border-subtle rounded-xl p-4 md:p-5 transition-colors duration-300 ease-gentle hover:border-border-muted focus-within:border-border-muted"
              >
                <div className="flex gap-4 md:gap-5">
                  <Link to={detailsPath(r)} className="shrink-0 group">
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
                      to={detailsPath(r)}
                      className="font-display text-[18px] md:text-[20px] leading-[1.25] text-prose-primary line-clamp-2 hover:text-lavender transition-colors duration-200"
                    >
                      {title}
                    </Link>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <StarRating value={r.value} readOnly size="sm" />
                      <span className="text-[12px] text-prose-tertiary font-body">
                        {[releaseYear, ratedDate && `Rated ${ratedDate}`].filter(Boolean).join(' · ')}
                      </span>
                    </div>
                    {r.note && (
                      <p className="font-display italic text-[14px] md:text-[15px] leading-[1.5] text-prose-secondary pl-4 border-l-[0.5px] border-border-muted whitespace-pre-wrap break-words mt-1">
                        {r.note}
                      </p>
                    )}
                    <div className="flex flex-wrap gap-2 pt-1">
                      <Button
                        as={Link}
                        to={detailsPath(r)}
                        variant="secondary"
                        size="sm"
                      >
                        Edit rating
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleQuickShare(r)}
                      >
                        Share
                      </Button>
                      <button
                        type="button"
                        onClick={() => setSharingRating(r)}
                        className="text-[13px] text-prose-tertiary hover:text-prose-primary font-body transition-colors duration-200 px-3 py-[9px] focus:outline-none focus-visible:underline"
                      >
                        Manage link
                      </button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleUnrate(r)}
                      >
                        Remove rating
                      </Button>
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
