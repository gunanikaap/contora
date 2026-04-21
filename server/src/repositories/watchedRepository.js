import Watched from '../models/Watched.js';

const watchedRepository = {
  add(userId, movieId, movieSnapshot) {
    return Watched.findOneAndUpdate(
      { userId, movieId },
      { movieSnapshot },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
  },

  remove(userId, movieId) {
    return Watched.findOneAndDelete({ userId, movieId });
  },

  findByUser(userId) {
    return Watched.find({ userId }).sort({ createdAt: -1 });
  },

  async exists(userId, movieId) {
    const doc = await Watched.findOne({ userId, movieId }).lean();
    return doc !== null;
  },
};

export default watchedRepository;
