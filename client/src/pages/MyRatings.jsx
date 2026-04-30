import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.js';
import { worksApi } from '../api/works.js';
import { shareApi } from '../api/share.js';
import StarRating from '../components/ui/StarRating.jsx';
import Button from '../components/ui/Button.jsx';
import Spinner from '../components/ui/Spinner.jsx';
import TypeFilter from '../components/TypeFilter.jsx';
import WorkCard from '../components/WorkCard.jsx';
import ShareLinkModal from '../components/ShareLinkModal.jsx';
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

function detailsPath(r) {
  const id = ratingId(r);
  const wt = ratingWorkType(r);
  if (wt === 'book') return `/books/${id}`;
  if (wt === 'anime') return `/anime/${id}`;
  if (wt === 'tv') return `/tv/${id}`;
  return `/movies/${id}`;
}

export default function MyRatings() {
  const { user, refreshUser } = useAuth();
  const [ratings, setRatings] = useState([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);

  const ratingsShareUrl = user?.ratingsShareToken
    ? `${window.location.origin}/share/ratings/${user.ratingsShareToken}`
    : null;

  async function handleGenerateRatingsShare() {
    await shareApi.generateRatings();
    await refreshUser();
  }

  async function handleRevokeRatingsShare() {
    await shareApi.revokeRatings();
    await refreshUser();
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
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <div>
            <h1 className="font-display text-[26px] text-prose-primary tracking-[-0.01em]">
              Your Ratings
            </h1>
            {!loading && !error && (
              <p className="text-[13px] text-prose-tertiary tracking-[0.03em] font-body mt-1">
                {ratings.length === 0
                  ? 'A diary of stars and thoughts.'
                  : `${ratings.length} ${ratings.length === 1 ? 'impression' : 'impressions'}, kept.`}
              </p>
            )}
          </div>
          {!loading && !error && ratings.length > 0 && (
            <div className="flex items-center gap-3 flex-wrap">
              <Button variant="secondary" size="md" onClick={() => setShareModalOpen(true)}>
                Share ratings
              </Button>
            </div>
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

      {!loading && !error && visible.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4 md:gap-6">
          {visible.map((r) => {
            const wt = ratingWorkType(r);
            // Adapter for WorkCard. vote_average: null hides WorkCard's
            // internal star row so the user's personal rating below is
            // the only stars visible in the cell — same trick Watchlist
            // and Watched use.
            const cardItem = {
              id: ratingId(r),
              workType: wt,
              title: r.movieSnapshot?.title ?? '',
              poster_url: resolvePosterSrc(r.movieSnapshot?.posterPath),
              release_date: r.movieSnapshot?.releaseDate ?? null,
              vote_average: null,
            };
            return (
              <div key={r._id} className="flex flex-col gap-3">
                <WorkCard item={cardItem} workType={wt} />
                <StarRating value={r.value} readOnly size="sm" />
                <div className="flex flex-col gap-2">
                  <Button
                    as={Link}
                    to={detailsPath(r)}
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
                    onClick={() => handleUnrate(r)}
                  >
                    Remove
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ShareLinkModal
        open={shareModalOpen}
        title="Share ratings"
        itemLabel="ratings"
        url={ratingsShareUrl}
        onGenerate={handleGenerateRatingsShare}
        onRevoke={handleRevokeRatingsShare}
        onClose={() => setShareModalOpen(false)}
      />
    </div>
  );
}
