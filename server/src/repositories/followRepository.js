import Follow from '../models/Follow.js';

const followRepository = {
  async create({ followerId, followeeId }) {
    return Follow.create({ followerId, followeeId });
  },

  async remove({ followerId, followeeId }) {
    return Follow.findOneAndDelete({ followerId, followeeId });
  },

  async isFollowing({ followerId, followeeId }) {
    if (!followerId || !followeeId) return false;
    const doc = await Follow.findOne({ followerId, followeeId }).lean();
    return !!doc;
  },

  // Who follows this user. Paginated, populates the follower's username + avatar.
  async findFollowers(userId, { page = 1, pageSize = 20 } = {}) {
    const filter = { followeeId: userId };
    const [items, total] = await Promise.all([
      Follow.find(filter)
        .populate({ path: 'followerId', select: 'username avatar' })
        .sort({ createdAt: -1 })
        .skip((page - 1) * pageSize)
        .limit(pageSize)
        .lean(),
      Follow.countDocuments(filter),
    ]);
    return { items, total, page, pageSize };
  },

  // Who this user follows. Paginated, populates the followee's username + avatar.
  async findFollowing(userId, { page = 1, pageSize = 20 } = {}) {
    const filter = { followerId: userId };
    const [items, total] = await Promise.all([
      Follow.find(filter)
        .populate({ path: 'followeeId', select: 'username avatar' })
        .sort({ createdAt: -1 })
        .skip((page - 1) * pageSize)
        .limit(pageSize)
        .lean(),
      Follow.countDocuments(filter),
    ]);
    return { items, total, page, pageSize };
  },

  async countFollowers(userId) {
    return Follow.countDocuments({ followeeId: userId });
  },

  async countFollowing(userId) {
    return Follow.countDocuments({ followerId: userId });
  },
};

export default followRepository;
