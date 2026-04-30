import CommentReport from '../models/CommentReport.js';

const POPULATE_REPORTER = { path: 'reporterId', select: 'username' };

const commentReportRepository = {
  create(doc) {
    return CommentReport.create(doc);
  },

  // Newest-first sub-query for the admin flagged list — typically called
  // once per flagged comment.
  findRecentForComment(commentId, limit = 5) {
    return CommentReport.find({ commentId })
      .sort({ createdAt: -1 })
      .limit(limit)
      .populate(POPULATE_REPORTER);
  },

  // Bulk-resolve every pending report for a comment. Used by both admin
  // restore and admin delete; the resolution string distinguishes the two
  // for any future audit query.
  resolveAllForComment(commentId, { resolution, resolvedBy }) {
    return CommentReport.updateMany(
      { commentId, status: 'pending' },
      {
        status: 'resolved',
        resolution,
        resolvedBy,
        resolvedAt: new Date(),
      }
    );
  },
};

export default commentReportRepository;
