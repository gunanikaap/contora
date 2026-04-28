import SavedForLater from '../models/SavedForLater.js';

const savedForLaterRepository = {
  add(userId, workId, workType, movieSnapshot) {
    return SavedForLater.findOneAndUpdate(
      { userId, workType, workId },
      { movieSnapshot },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
  },

  remove(userId, workType, workId) {
    return SavedForLater.findOneAndDelete({ userId, workType, workId });
  },

  findByUser(userId, workType) {
    const query = workType ? { userId, workType } : { userId };
    return SavedForLater.find(query).sort({ createdAt: -1 });
  },

  countByUser(userId) {
    return SavedForLater.countDocuments({ userId });
  },

  async exists(userId, workType, workId) {
    const doc = await SavedForLater.findOne({ userId, workType, workId }).lean();
    return doc !== null;
  },
};

export default savedForLaterRepository;
