import { aggregateProfileStats } from './publicController.js';
import followRepository from '../repositories/followRepository.js';

// Public profile by username. Sister of the token-based getPublicProfile,
// but always-on (no token gate) and includes a richer payload — public
// lists preview + follower/following counts + quotes-board share link
// if the owner has one.
//
// Sanity barrier: this endpoint must NOT return email, region, streaming
// subscriptions, role, share tokens (other than the public quotesBoardShareToken
// the owner has explicitly published), or any verification field. The
// projection below is the allow-list.

export async function getProfileByUsername(req, res, next) {
  try {
    const owner = req.targetUser;  // resolveUsername middleware attached this
    const viewerId = req.user?._id;

    const [stats, followerCount, followingCount, isFollowing] = await Promise.all([
      aggregateProfileStats(owner._id),
      followRepository.countFollowers(owner._id),
      followRepository.countFollowing(owner._id),
      viewerId
        ? followRepository.isFollowing({ followerId: viewerId, followeeId: owner._id })
        : Promise.resolve(false),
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
    });
  } catch (err) { next(err); }
}
