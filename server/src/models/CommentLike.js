import mongoose from 'mongoose';

const commentLikeSchema = new mongoose.Schema(
  {
    commentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Comment',
      required: true,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  { timestamps: true }
);

// One like per user per comment. Duplicate inserts trigger E11000 which the
// controller treats as idempotent (already liked).
commentLikeSchema.index({ commentId: 1, userId: 1 }, { unique: true });

// "Comments this user has liked" — drives the viewer's like-state hydration
// on the public read endpoint.
commentLikeSchema.index({ userId: 1, commentId: 1 });

export default mongoose.model('CommentLike', commentLikeSchema);
