import Rating from '../models/Rating.js';

const ratingRepository = {
  upsert(userId, movieId, value, movieSnapshot) {
    return Rating.findOneAndUpdate(
      { userId, movieId },
      { value, movieSnapshot },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
  },

  remove(userId, movieId) {
    return Rating.findOneAndDelete({ userId, movieId });
  },

  findByUser(userId) {
    return Rating.find({ userId }).sort({ createdAt: -1 });
  },

  findByMovie(movieId) {
    return Rating.find({ movieId }).sort({ createdAt: -1 });
  },

  async getAverage(movieId) {
    const [result] = await Rating.aggregate([
      { $match: { movieId: Number(movieId) } },
      { $group: { _id: '$movieId', average: { $avg: '$value' }, count: { $sum: 1 } } },
    ]);
    return result ? { average: result.average, count: result.count } : { average: null, count: 0 };
  },

  findOne(userId, movieId) {
    return Rating.findOne({ userId, movieId });
  },
};

export default ratingRepository;
