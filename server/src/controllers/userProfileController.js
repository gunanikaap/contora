import { aggregateProfileStats } from './publicController.js';
import followRepository from '../repositories/followRepository.js';
import ratingRepository from '../repositories/ratingRepository.js';

// Page size for the ratings grid on the public profile. Matches what the
// load-more button on the frontend expects; bumping it requires updating
// nothing else (the response carries pageSize back to the client).
const RATINGS_PAGE_SIZE = 24;

// Public profile by username. Sister of the token-based getPublicProfile,
// but always-on (no token gate) and includes a richer payload — public
// lists preview + follower/following counts + quotes-board share link
// if the owner has one + paginated ratings grid.
//
// Sanity barrier: this endpoint must NOT return email, region, streaming
// subscriptions, role, share tokens (other than the public quotesBoardShareToken
// the owner has explicitly published), or any verification field. The
// projection below is the allow-list.

export async function getProfileByUsername(req, res, next) {
  try {
    const owner = req.targetUser;  // resolveUsername middleware attached this
    const viewerId = req.user?._id;
    // Validator already coerced ?page= to an int >= 1; default to 1.
    const page = req.query.page ?? 1;

    const [stats, followerCount, followingCount, isFollowing, ratings] = await Promise.all([
      aggregateProfileStats(owner._id),
      followRepository.countFollowers(owner._id),
      followRepository.countFollowing(owner._id),
      viewerId
        ? followRepository.isFollowing({ followerId: viewerId, followeeId: owner._id })
        : Promise.resolve(false),
      ratingRepository.findByUserPaginated(owner._id, { page, pageSize: RATINGS_PAGE_SIZE }),
    ]);

    res.json({
      username: owner.username,
      avatar: owner.avatar ?? null,
      memberSince: owner.createdAt,
      // Owner-published quotes board, if any. Frontend renders a
      // "View quotes board →" link to /share/quotes/<token> when present.
      quotesBoardShareToken: owner.quotesBoardShareToken ?? null,
      ...stats,
      followerCount,
      followingCount,
      isFollowing,
      isMe: viewerId ? viewerId.equals(owner._id) : false,
      // Ratings ride the same response so page 1 is one round trip.
      // Load-more re-calls this endpoint with ?page=N; the frontend
      // pulls just the `ratings` field from the response and ignores
      // the rest (counts and lists don't shift between pages).
      ratings,
    });
  } catch (err) { next(err); }
}
