import { useEffect, useState } from 'react';
import { useParams, Link, Navigate } from 'react-router-dom';
import { usersApi } from '../api/users.js';
import { useAuth } from '../hooks/useAuth.js';
import Avatar from '../components/ui/Avatar.jsx';
import Button from '../components/ui/Button.jsx';
import StatCard from '../components/StatCard.jsx';
import StarRating from '../components/ui/StarRating.jsx';
import Spinner from '../components/ui/Spinner.jsx';
import FollowButton from '../components/FollowButton.jsx';
import WorkCard from '../components/WorkCard.jsx';
import { resolvePosterSrc } from '../utils/image.js';

// Same icon set as the token-based ProfileShare. Kept co-located with the
// consumer rather than lifted to a shared module — both files are short,
// and the locality makes voice changes (e.g. swapping 🎌 for a different
// anime glyph) a single-file edit.
const STAT_CELLS = [
  { key: 'films',  icon: '🎬', label: 'Films' },
  { key: 'series', icon: '📺', label: 'Series' },
  { key: 'anime',  icon: '🎌', label: 'Anime' },
  { key: 'books',  icon: '📖', label: 'Books' },
];

function formatMemberSince(dateStr) {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
}

export default function UserProfile() {
  const { username: paramUsername } = useParams();
  const { user } = useAuth();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  // Mutable slots driven by the FollowButton's optimistic toggle. Lifted
  // out of `data` so the toggle can update them without re-fetching.
  // followingCount stays in `data` — it's the profile owner's outgoing
  // follow count, untouched by the viewer following them.
  const [isFollowing, setIsFollowing] = useState(false);
  const [followerCount, setFollowerCount] = useState(0);
  // Ratings state is lifted out of `data` because load-more accumulates
  // pages — `data.ratings` only ever holds the most recently fetched
  // page, while `ratings` here is the running concatenation rendered in
  // the grid.
  const [ratings, setRatings] = useState([]);
  const [ratingsPage, setRatingsPage] = useState(1);
  const [ratingsTotal, setRatingsTotal] = useState(0);
  const [loadingMoreRatings, setLoadingMoreRatings] = useState(false);

  // Fetch the profile data. AbortController cancels in-flight requests if
  // the route param changes mid-fetch (rare on this page, but cheap).
  useEffect(() => {
    if (!paramUsername) return undefined;
    const controller = new AbortController();
    setLoading(true);
    setNotFound(false);
    setData(null);
    setRatings([]);
    setRatingsPage(1);
    setRatingsTotal(0);
    usersApi
      .getProfileByUsername(paramUsername, { signal: controller.signal })
      .then((res) => {
        if (controller.signal.aborted) return;
        setData(res.data);
        setIsFollowing(res.data?.isFollowing ?? false);
        setFollowerCount(res.data?.followerCount ?? 0);
        setRatings(res.data?.ratings?.items ?? []);
        setRatingsPage(res.data?.ratings?.page ?? 1);
        setRatingsTotal(res.data?.ratings?.total ?? 0);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        if (err?.name === 'CanceledError' || err?.name === 'SessionExpiredError') return;
        setNotFound(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [paramUsername]);

  // Load-more re-calls the same profile endpoint with ?page=N and
  // appends the new batch of ratings. The other response fields
  // (counts, lists, stats) don't shift between pages, so we ignore
  // them on subsequent fetches and only consume `ratings`.
  async function loadMoreRatings() {
    if (loadingMoreRatings) return;
    const nextPage = ratingsPage + 1;
    setLoadingMoreRatings(true);
    try {
      const res = await usersApi.getProfileByUsername(paramUsername, {
        params: { page: nextPage },
      });
      const incoming = res.data?.ratings?.items ?? [];
      setRatings((prev) => [...prev, ...incoming]);
      setRatingsPage(nextPage);
    } catch {
      // Silent — viewer can click again or refresh.
    } finally {
      setLoadingMoreRatings(false);
    }
  }

  // Self-redirect: viewer looking at their own /users/:theirusername →
  // bounce to /profile (the auth-only personal dashboard) where they
  // can actually take owner actions. Backend's isMe is the source of
  // truth and works regardless of route-param case (the backend's
  // collation-based findByUsername normalises the lookup).
  if (user && data?.isMe === true) {
    return <Navigate to="/profile" replace />;
  }

  if (loading) {
    return (
      <div className="max-w-[960px] mx-auto px-5 md:px-8 py-10 md:py-14">
        <div className="py-20 flex justify-center">
          <Spinner label="Loading profile" />
        </div>
      </div>
    );
  }

  if (notFound || !data) {
    return (
      <div className="max-w-[960px] mx-auto px-5 md:px-8 py-10 md:py-14">
        <div className="py-20 text-center max-w-[480px] mx-auto space-y-3">
          <h1 className="font-display text-[24px] text-prose-primary">
            Profile not found
          </h1>
          <p className="text-prose-secondary font-body italic text-[14px] leading-relaxed">
            We couldn&rsquo;t find a user with that handle. Check the spelling, or head back home.
          </p>
          <Link
            to="/"
            className="inline-block text-lavender hover:text-lavender-hover transition-colors duration-200 font-body text-[14px]"
          >
            Back to CineVerse →
          </Link>
        </div>
      </div>
    );
  }

  const {
    username,
    avatar,
    memberSince,
    quotesBoardShareToken,
    totals,
    ratingsCount,
    quotesCount,
    averageRating,
    publicListsCount,
    publicListsPreview,
    followingCount,
  } = data;
  // followerCount + isFollowing are lifted to local state (above) so the
  // FollowButton can mutate them optimistically.

  return (
    <div className="max-w-[960px] mx-auto px-5 md:px-8 py-10 md:py-14 space-y-10 md:space-y-12">
      {/* Identity header — avatar+info on the left, FollowButton on the right
          (drops below info on mobile because the outer flex is column). */}
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5 sm:gap-6">
        <div className="flex flex-col sm:flex-row sm:items-center gap-5 sm:gap-6 min-w-0">
          <Avatar src={avatar} initials={username} alt={username} size="lg" />
          <div className="space-y-1.5 min-w-0">
            <h1 className="font-display text-[28px] md:text-[32px] text-prose-primary tracking-[-0.01em]">
              @{username}
            </h1>
            {memberSince && (
              <p className="text-[13px] text-prose-tertiary font-body">
                Member since {formatMemberSince(memberSince)}
              </p>
            )}
            {/* Clickable counts — link to the followers/following list pages. */}
            <p className="text-[14px] text-prose-secondary font-body pt-1">
              <Link
                to={`/users/${username}/followers`}
                className="hover:text-prose-primary transition-colors duration-200"
              >
                <span className="text-prose-primary font-medium">{followerCount}</span>{' '}
                {followerCount === 1 ? 'follower' : 'followers'}
              </Link>
              <span className="text-prose-muted mx-2" aria-hidden="true">·</span>
              <Link
                to={`/users/${username}/following`}
                className="hover:text-prose-primary transition-colors duration-200"
              >
                <span className="text-prose-primary font-medium">{followingCount}</span> following
              </Link>
            </p>
          </div>
        </div>

        {/* Follow button — only when viewer is logged in AND not viewing self.
            The /users/:username self-redirect already short-circuits the
            isMe case, but defense in depth keeps the gate explicit. */}
        {user && !data.isMe && (
          <div className="shrink-0">
            <FollowButton
              username={username}
              isFollowing={isFollowing}
              onChange={(next) => {
                setIsFollowing(next);
                setFollowerCount((c) => c + (next ? 1 : -1));
              }}
            />
          </div>
        )}
      </header>

      {/* Aggregate stats — same StatCard treatment as ProfileShare */}
      <section className="space-y-4">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
          {STAT_CELLS.map((cell) => (
            <StatCard key={cell.key} cell={cell} count={totals?.[cell.key] ?? 0} />
          ))}
        </div>
        <p className="text-[13px] text-prose-tertiary font-body italic">
          {ratingsCount} {ratingsCount === 1 ? 'rating' : 'ratings'},{' '}
          {quotesCount} {quotesCount === 1 ? 'quote saved' : 'quotes saved'}
          {averageRating !== null && (
            <>, {averageRating}★ average</>
          )}
        </p>
      </section>

      {/* Ratings — paginated WorkCard grid. updatedAt-desc sort, so a
          re-rate bubbles to the top. Empty-state copy is unconditional
          since ratings are no longer privacy-gated. */}
      <section className="space-y-4">
        <header className="flex items-baseline justify-between gap-3">
          <h2 className="font-display text-[20px] text-prose-primary">
            Ratings
            {ratingsTotal > 0 && (
              <span className="text-prose-tertiary font-body text-[14px] ml-2 font-normal">
                ({ratingsTotal})
              </span>
            )}
          </h2>
        </header>

        {ratingsTotal === 0 ? (
          <p className="text-prose-tertiary font-body italic text-[14px]">
            This user hasn&rsquo;t rated anything yet.
          </p>
        ) : (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4 md:gap-6">
              {ratings.map((r) => {
                // Adapter from Rating shape to WorkCard's `item` prop.
                // vote_average: null suppresses WorkCard's TMDB-stars row
                // so the user's personal stars below are the only ones
                // visible in the cell — same pattern MyRatings uses.
                const cardItem = {
                  id: r.workId,
                  workType: r.workType,
                  title: r.movieSnapshot?.title ?? '',
                  poster_url: resolvePosterSrc(r.movieSnapshot?.posterPath),
                  release_date: r.movieSnapshot?.releaseDate ?? null,
                  vote_average: null,
                };
                return (
                  <div key={r._id} className="flex flex-col gap-3">
                    <WorkCard item={cardItem} workType={r.workType} />
                    <StarRating value={r.value} readOnly size="sm" />
                  </div>
                );
              })}
            </div>

            {ratings.length < ratingsTotal && (
              <div className="flex justify-center pt-2">
                <Button
                  variant="secondary"
                  size="md"
                  onClick={loadMoreRatings}
                  disabled={loadingMoreRatings}
                >
                  {loadingMoreRatings
                    ? 'Loading…'
                    : `Load more (${ratingsTotal - ratings.length} left)`}
                </Button>
              </div>
            )}
          </>
        )}
      </section>

      {/* Quotes board — only when the owner has published one */}
      {quotesBoardShareToken && (
        <section className="space-y-2">
          <h2 className="font-display text-[20px] text-prose-primary">
            Favourite quotes
          </h2>
          <Link
            to={`/share/quotes/${quotesBoardShareToken}`}
            className="inline-flex items-center gap-2 text-[14px] text-lavender hover:text-lavender-hover transition-colors duration-200 font-body"
          >
            View their quotes board →
          </Link>
        </section>
      )}

      {/* Public lists preview */}
      <section className="space-y-4">
        <header className="flex items-baseline justify-between gap-3">
          <h2 className="font-display text-[20px] text-prose-primary">
            Public lists
            {publicListsCount > 0 && (
              <span className="text-prose-tertiary font-body text-[14px] ml-2 font-normal">
                ({publicListsCount})
              </span>
            )}
          </h2>
        </header>

        {publicListsCount === 0 ? (
          <p className="text-prose-tertiary font-body italic text-[14px]">
            No public lists yet.
          </p>
        ) : (
          <ul className="space-y-3">
            {publicListsPreview.map((list) => (
              <li
                key={list.id}
                className="bg-bg-surface border-[0.5px] border-border-subtle rounded-xl p-5"
              >
                {/* Static cards — public list-detail pages don't exist yet.
                    /lists/:listId is owner-scoped (auth-required +
                    findOneOwned). A future session may build a public
                    list-detail surface so viewers can drill in. */}
                <h3 className="font-display text-[18px] text-prose-primary leading-[1.3]">
                  {list.name}
                </h3>
                <p className="mt-1 text-[12px] text-prose-tertiary font-body">
                  {list.itemCount} {list.itemCount === 1 ? 'work' : 'works'}
                </p>
              </li>
            ))}
            {publicListsCount > publicListsPreview.length && (
              <li className="text-[13px] text-prose-tertiary font-body italic px-5">
                + {publicListsCount - publicListsPreview.length} more
              </li>
            )}
          </ul>
        )}
      </section>

      {/* Phase 3 will mount the follow button here, alongside the identity header */}
    </div>
  );
}
