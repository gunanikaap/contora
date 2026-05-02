import mongoose from 'mongoose';
import { COMMENT_MAX_LENGTH } from '../config/moderation.js';

// Reply on a Variant. Single-level only — no nested replies (no parentId
// field). Hard-delete (no soft-delete tombstone) since there are no
// children to preserve. Mirrors the Comment moderation pattern (report →
// auto-hide at AUTO_HIDE_THRESHOLD reports). Body cap shared with Comments
// at 280 chars — same "quick thought" register.

const variantReplySchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    variantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Variant',
      required: true,
      index: true,
    },
    body: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: COMMENT_MAX_LENGTH,
    },
    reportCount: { type: Number, default: 0 },
    isHidden: { type: Boolean, default: false, index: true },
    hiddenAt: { type: Date, default: null },
  },
  { timestamps: true }
);

// Per-variant list query: filter by variantId + isHidden + sort by createdAt asc.
variantReplySchema.index({ variantId: 1, isHidden: 1, createdAt: 1 });

export default mongoose.model('VariantReply', variantReplySchema);
