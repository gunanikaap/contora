import mongoose from 'mongoose';

// One direction of follow. User A follows User B is a single row;
// mutual follows are two rows. The unique compound index on
// (followerId, followeeId) is the source of truth for dedup —
// duplicate-follow attempts produce E11000 which the controller
// catches and treats as idempotent (200, "already following"-equivalent).

const followSchema = new mongoose.Schema(
  {
    followerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    followeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
  },
  { timestamps: true }
);

// Compound unique — dedup + isFollowing-lookup index.
// Prefix-matches the (followerId, ...) pattern, so the single followerId
// index is technically redundant but kept for query-planner clarity
// at this scale; storage cost is trivial.
followSchema.index({ followerId: 1, followeeId: 1 }, { unique: true });

export default mongoose.model('Follow', followSchema);
