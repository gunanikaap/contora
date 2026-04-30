import mongoose from 'mongoose';

const REASON_VALUES = ['spam', 'offensive', 'hateful', 'sexual', 'other'];
const STATUS_VALUES = ['pending', 'resolved'];
const RESOLUTION_VALUES = ['deleted', 'restored', 'dismissed', null];

const commentReportSchema = new mongoose.Schema(
  {
    commentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Comment',
      required: true,
      index: true,
    },
    reporterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    reason: { type: String, enum: REASON_VALUES, required: true },
    note: { type: String, default: '', maxlength: 500, trim: true },
    status: { type: String, enum: STATUS_VALUES, default: 'pending', index: true },
    resolvedAt: { type: Date, default: null },
    resolvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    resolution: { type: String, enum: RESOLUTION_VALUES, default: null },
  },
  { timestamps: true }
);

// One report per user per comment. Same pattern as Report on Variant.
commentReportSchema.index({ commentId: 1, reporterId: 1 }, { unique: true });

// Admin queue ordering.
commentReportSchema.index({ status: 1, createdAt: -1 });

export const COMMENT_REPORT_REASONS = REASON_VALUES;
export default mongoose.model('CommentReport', commentReportSchema);
