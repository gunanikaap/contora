import Rating from '../models/Rating.js';

const ratingRepository = {
  upsert(userId, workId, workType, value, movieSnapshot, note) {
    const update = { value, movieSnapshot };
    if (workType === 'movie') {
      update.movieId = Number(workId) || undefined;
    }
    // note is intentionally only included when explicitly provided.
    // Caller passes undefined to preserve any existing note on re-rate;
    // empty string clears it. See ratingController.rateMovie hasOwnProperty check.
    if (note !== undefined) {
      update.note = note;
    }
    return Rating.findOneAndUpdate(
      { userId, workType, workId },
      update,
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
  },

  updateNote(userId, workType, workId, note) {
    return Rating.findOneAndUpdate(
      { userId, workType, workId: String(workId) },
      { note },
      { new: true }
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

  countByUser(userId) {
    return Rating.countDocuments({ userId });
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
