import mongoose from 'mongoose';

// Report on a VariantReply. Mirrors CommentReport exactly — same reason
// vocabulary, same status / resolution machinery for the future admin UI.
// Unique compound index on (replyId, reporterId) catches duplicate
// reports — the controller's 11000 catch becomes a 409.

const REASON_VALUES = ['spam', 'offensive', 'hateful', 'sexual', 'other'];
const STATUS_VALUES = ['pending', 'resolved'];
const RESOLUTION_VALUES = ['deleted', 'restored', 'dismissed', null];

const variantReplyReportSchema = new mongoose.Schema(
  {
    replyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'VariantReply',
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

// One report per user per reply.
variantReplyReportSchema.index({ replyId: 1, reporterId: 1 }, { unique: true });

// Admin queue ordering (forward-compat with future admin UI session).
variantReplyReportSchema.index({ status: 1, createdAt: -1 });

export const VARIANT_REPLY_REPORT_REASONS = REASON_VALUES;
export default mongoose.model('VariantReplyReport', variantReplyReportSchema);
