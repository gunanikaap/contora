import mongoose from 'mongoose';
import { COMMENT_MAX_LENGTH } from '../config/moderation.js';

const commentSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    workType: {
      type: String,
      enum: ['movie', 'tv', 'anime', 'book'],
      required: true,
    },
    workId: { type: String, required: true },

    // null for top-level comments. ObjectId for replies — must point to a
    // top-level comment (controller enforces this; replies-to-replies are
    // rejected with 400). One level of threading by design.
    parentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Comment',
      default: null,
      index: true,
    },

    body: {
      type: String,
      required: true,
      minlength: 1,
      maxlength: COMMENT_MAX_LENGTH,
      trim: true,
    },

    // True once the user has edited the body. Surface this in the wire
    // format so the UI can render an "(edited)" affordance.
    edited: { type: Boolean, default: false },

    // Soft-delete marker. When a parent comment with replies is deleted,
    // body becomes "[deleted]" and isDeleted flips true; the row is kept
    // so reply threading isn't orphaned. Leaf comments hard-delete (no
    // tombstone needed).
    isDeleted: { type: Boolean, default: false },

    // Denormalized like count. Updated atomically alongside CommentLike
    // inserts/deletes. Reads never count() the likes collection.
    likeCount: { type: Number, default: 0 },

    // Moderation. Mirror of Variant pattern.
    reportCount: { type: Number, default: 0 },
    isHidden: { type: Boolean, default: false, index: true },
    hiddenAt: { type: Date, default: null },
  },
  { timestamps: true }
);

// Detail-page query: top-level comments for a work, newest first. Replies
// are fetched via a follow-up query keyed by parentId IN (...top-level ids).
commentSchema.index({ workType: 1, workId: 1, parentId: 1, createdAt: -1 });

// "My comments" hub query (future surface, indexed proactively).
commentSchema.index({ userId: 1, createdAt: -1 });

export default mongoose.model('Comment', commentSchema);
