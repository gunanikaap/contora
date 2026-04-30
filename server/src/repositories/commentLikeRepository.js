import CommentLike from '../models/CommentLike.js';

const commentLikeRepository = {
  // Caller catches E11000 on the (commentId, userId) unique index and treats
  // it as idempotent (already liked).
  create({ commentId, userId }) {
    return CommentLike.create({ commentId, userId });
  },

  // Returns the deleted doc, or null if the user hadn't liked the comment.
  remove({ commentId, userId }) {
    return CommentLike.findOneAndDelete({ commentId, userId });
  },

  // Cascade used when a comment is hard-deleted (leaf removal, by user or
  // admin). Returns the Mongoose deletion result with deletedCount.
  removeAllForComment(commentId) {
    return CommentLike.deleteMany({ commentId });
  },

  // Hydrate the viewer's like-state for a thread in a single query. Returns
  // an array of CommentLike docs (each carrying commentId) restricted to
  // the requested commentIds. Guest viewers (userId null) get an empty
  // array without touching the DB.
  async findByUserForComments(userId, commentIds) {
    if (!userId) return [];
    if (!commentIds || commentIds.length === 0) return [];
    return CommentLike.find({
      userId,
      commentId: { $in: commentIds },
    });
  },
};

export default commentLikeRepository;
