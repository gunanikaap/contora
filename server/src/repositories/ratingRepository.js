import Rating from '../models/Rating.js';

const ratingRepository = {
  upsert(userId, workId, workType, value, movieSnapshot) {
    const update = { value, movieSnapshot };
    if (workType === 'movie') {
      update.movieId = Number(workId) || undefined;
    }
    return Rating.findOneAndUpdate(
      { userId, workType, workId },
      update,
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
  },

  remove(userId, movieId) {
    return Rating.findOneAndDelete({ userId, workType: 'movie', movieId: Number(movieId) });
  },

  removeByWork(userId, workType, workId) {
    return Rating.findOneAndDelete({ userId, workType, workId });
  },

  findByUser(userId) {
    return Rating.find({ userId }).sort({ createdAt: -1 });
  },

  // Paginated cousin of findByUser, scoped for the public profile grid.
  // Sort order is updatedAt (not createdAt) so re-rated works bubble to
  // the top of someone's profile — a re-rate is a more recent signal of
  // the user's current opinion than the original rating timestamp.
  // Projection trims fields the WorkCard grid doesn't need (movieId,
  // shareToken, __v) so each profile-page payload stays small.
  async findByUserPaginated(userId, { page = 1, pageSize = 24 } = {}) {
    const filter = { userId };
    const [items, total] = await Promise.all([
      Rating.find(filter)
        .select('_id workType workId value updatedAt movieSnapshot')
        .sort({ updatedAt: -1 })
        .skip((page - 1) * pageSize)
        .limit(pageSize)
        .lean(),
      Rating.countDocuments(filter),
    ]);
    return { items, total, page, pageSize };
  },

  countByUser(userId) {
    return Rating.countDocuments({ userId });
  },

  // Activity-feed source. Returns the most recent ratings authored by any
  // user in `userIds`, optionally older than `cursor` (ISO date string)
  // for pagination. Cursor uses strict $lt against createdAt — items
  // sharing the boundary tick get dropped on the next page, which is
  // an acceptable miss at this scale (university project, low write rate).
  // Author is populated lean so the controller can build the wire shape
  // without a Mongoose hydration step.
  async findByUserIds(userIds, { cursor, limit = 20 } = {}) {
    const filter = { userId: { $in: userIds } };
    if (cursor) filter.createdAt = { $lt: new Date(cursor) };
    return Rating.find(filter)
      .select('_id userId workType workId movieSnapshot value createdAt')
      .sort({ createdAt: -1 })
      .limit(limit)
      .populate({ path: 'userId', select: 'username' })
      .lean();
  },

  findByMovie(movieId) {
    return Rating.find({ workType: 'movie', movieId: Number(movieId) }).sort({ createdAt: -1 });
  },

  async getAverage(movieId) {
    const [result] = await Rating.aggregate([
      { $match: { workType: 'movie', movieId: Number(movieId) } },
      { $group: { _id: '$movieId', average: { $avg: '$value' }, count: { $sum: 1 } } },
    ]);
    return result ? { average: result.average, count: result.count } : { average: null, count: 0 };
  },

  async getAverageByWork(workType, workId) {
    const [result] = await Rating.aggregate([
      { $match: { workType, workId: String(workId) } },
      { $group: { _id: null, average: { $avg: '$value' }, count: { $sum: 1 } } },
    ]);
    return result ? { average: result.average, count: result.count } : { average: null, count: 0 };
  },

  findOne(userId, movieId) {
    return Rating.findOne({ userId, workType: 'movie', movieId: Number(movieId) });
  },

  findOneByWork(userId, workType, workId) {
    return Rating.findOne({ userId, workType, workId });
  },
};

export default ratingRepository;
