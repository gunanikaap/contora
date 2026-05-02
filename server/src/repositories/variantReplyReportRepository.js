import VariantReplyReport from '../models/VariantReplyReport.js';

const POPULATE_REPORTER = { path: 'reporterId', select: 'username' };

// Mirrors commentReportRepository — same three methods. The admin-side
// helpers (findRecentForReply, resolveAllForReply) ship now even though
// the admin UI is deferred, so the future admin-UI session has them ready.

const variantReplyReportRepository = {
  create(doc) {
    return VariantReplyReport.create(doc);
  },

  findRecentForReply(replyId, limit = 5) {
    return VariantReplyReport.find({ replyId })
      .sort({ createdAt: -1 })
      .limit(limit)
      .populate(POPULATE_REPORTER);
  },

  resolveAllForReply(replyId, { resolution, resolvedBy }) {
    return VariantReplyReport.updateMany(
      { replyId, status: 'pending' },
      {
        status: 'resolved',
        resolution,
        resolvedBy,
        resolvedAt: new Date(),
      }
    );
  },
};

export default variantReplyReportRepository;
