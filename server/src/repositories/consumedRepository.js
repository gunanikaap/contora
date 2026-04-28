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

  countByUser(userId) {
    return Consumed.countDocuments({ userId });
  },

  async exists(userId, workType, workId) {
    const doc = await Consumed.findOne({ userId, workType, workId }).lean();
    return doc !== null;
  },

  // Aggregates consumed entries by calendar month (UTC) and workType.
  // Returns rows like { _id: { year, month }, buckets: [{ workType, count }] }
  // sorted newest month first. Months with zero activity are not emitted.
  monthlyCounts(userId) {
    return Consumed.aggregate([
      { $match: { userId } },
      {
        $group: {
          _id: {
            year: { $year: '$createdAt' },
            month: { $month: '$createdAt' },
            workType: '$workType',
          },
          count: { $sum: 1 },
        },
      },
      {
        $group: {
          _id: { year: '$_id.year', month: '$_id.month' },
          buckets: {
            $push: { workType: '$_id.workType', count: '$count' },
          },
        },
      },
      { $sort: { '_id.year': -1, '_id.month': -1 } },
    ]);
  },
};

export default consumedRepository;
