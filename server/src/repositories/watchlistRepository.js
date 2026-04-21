import Watchlist from '../models/Watchlist.js';

const watchlistRepository = {
  add(userId, movieId, movieSnapshot) {
    return Watchlist.findOneAndUpdate(
      { userId, movieId },
      { movieSnapshot },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
  },

  remove(userId, movieId) {
    return Watchlist.findOneAndDelete({ userId, movieId });
  },

  findByUser(userId) {
    return Watchlist.find({ userId }).sort({ createdAt: -1 });
  },

  async exists(userId, movieId) {
    const doc = await Watchlist.findOne({ userId, movieId }).lean();
    return doc !== null;
  },
};

export default watchlistRepository;
