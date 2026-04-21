import Consumed from '../models/Consumed.js';

const consumedRepository = {
  add(userId, workId, workType, movieSnapshot) {
    return Consumed.findOneAndUpdate(
      { userId, workType, workId },
      { movieSnapshot },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
  },

  remove(userId, workType, workId) {
    return Consumed.findOneAndDelete({ userId, workType, workId });
  },

  findByUser(userId, workType) {
    const query = workType ? { userId, workType } : { userId };
    return Consumed.find(query).sort({ createdAt: -1 });
  },

  async exists(userId, workType, workId) {
    const doc = await Consumed.findOne({ userId, workType, workId }).lean();
    return doc !== null;
  },
};

export default consumedRepository;
