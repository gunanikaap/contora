import followRepository from '../repositories/followRepository.js';
import userRepository from '../repositories/userRepository.js';

// Resolves :username → User document. 404s if not found. Attaches
// the resolved user to req.targetUser so handlers can read it
// without re-querying. Used as middleware on the route stack.
export async function resolveUsername(req, res, next) {
  try {
    const username = req.params.username;
    if (!username) return res.status(404).json({ error: 'User not found.' });
    const user = await userRepository.findByUsername(username);
    if (!user) return res.status(404).json({ error: 'User not found.' });
    req.targetUser = user;
    next();
  } catch (err) { next(err); }
}

export async function followUser(req, res, next) {
  try {
    const targetUser = req.targetUser;
    const followerId = req.user._id;
    const followeeId = targetUser._id;

    // Self-follow blocked. ObjectId.equals() because === on ObjectIds is always false.
    if (followerId.equals(followeeId)) {
      return res.status(400).json({ error: "You can't follow yourself." });
    }

    try {
      await followRepository.create({ followerId, followeeId });
    } catch (err) {
      // E11000 = duplicate key on the (followerId, followeeId) compound unique.
      // Treat as idempotent: the relationship the client wanted already exists.
      if (err?.code !== 11000) throw err;
    }

    res.json({ following: true });
  } catch (err) { next(err); }
}

export async function unfollowUser(req, res, next) {
  try {
    const targetUser = req.targetUser;
    const followerId = req.user._id;
    const followeeId = targetUser._id;

    // Self-unfollow trivially has no effect; allowing it through is fine
    // (findOneAndDelete returns null, response is consistent).
    await followRepository.remove({ followerId, followeeId });
    res.json({ following: false });
  } catch (err) { next(err); }
}

// List who follows :username. Public — guests can read.
export async function listFollowers(req, res, next) {
  try {
    const targetUser = req.targetUser;
    const page = Number(req.query.page) || 1;
    const pageSize = Math.min(Number(req.query.pageSize) || 20, 50);

    const result = await followRepository.findFollowers(targetUser._id, { page, pageSize });

    res.json({
      users: result.items
        .filter((row) => row.followerId)  // defensive: skip orphans
        .map((row) => ({
          id: String(row.followerId._id),
          username: row.followerId.username,
          avatar: row.followerId.avatar ?? null,
          followedAt: row.createdAt,
        })),
      total: result.total,
      page: result.page,
      pageSize: result.pageSize,
    });
  } catch (err) { next(err); }
}

// List who :username follows. Public — guests can read.
export async function listFollowing(req, res, next) {
  try {
    const targetUser = req.targetUser;
    const page = Number(req.query.page) || 1;
    const pageSize = Math.min(Number(req.query.pageSize) || 20, 50);

    const result = await followRepository.findFollowing(targetUser._id, { page, pageSize });

    res.json({
      users: result.items
        .filter((row) => row.followeeId)
        .map((row) => ({
          id: String(row.followeeId._id),
          username: row.followeeId.username,
          avatar: row.followeeId.avatar ?? null,
          followedAt: row.createdAt,
        })),
      total: result.total,
      page: result.page,
      pageSize: result.pageSize,
    });
  } catch (err) { next(err); }
}

// Stats endpoint. Returns counts + viewer's relationship to the target.
// Phase 2's /users/:username route can fold these into the profile-fetch
// response; for Phase 1, expose as a separate endpoint so the curl matrix
// can verify counts/relationship cleanly.
export async function getFollowStats(req, res, next) {
  try {
    const targetUser = req.targetUser;
    const viewerId = req.user?._id;

    const [followerCount, followingCount, isFollowing] = await Promise.all([
      followRepository.countFollowers(targetUser._id),
      followRepository.countFollowing(targetUser._id),
      viewerId
        ? followRepository.isFollowing({ followerId: viewerId, followeeId: targetUser._id })
        : Promise.resolve(false),
    ]);

    res.json({
      followerCount,
      followingCount,
      isFollowing,
      isMe: viewerId ? viewerId.equals(targetUser._id) : false,
    });
  } catch (err) { next(err); }
}
