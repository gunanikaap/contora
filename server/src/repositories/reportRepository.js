import Report from '../models/Report.js';

const POPULATE_REPORTER = { path: 'reporterId', select: 'username' };

const reportRepository = {
  create(doc) {
    return Report.create(doc);
  },

  // Newest-first sub-query for the admin flagged list — typically called
  // once per flagged variant.
  findRecentForVariant(variantId, limit = 5) {
    return Report.find({ variantId })
      .sort({ createdAt: -1 })
      .limit(limit)
      .populate(POPULATE_REPORTER);
  },

  // Bulk-resolve every pending report for a variant. Used by both admin
  // restore and admin delete; the resolution string distinguishes the two
  // for any future audit query.
  resolveAllForVariant(variantId, { resolution, resolvedBy }) {
    return Report.updateMany(
      { variantId, status: 'pending' },
      {
        status: 'resolved',
        resolution,
        resolvedBy,
        resolvedAt: new Date(),
      }
    );
  },
};

export default reportRepository;
