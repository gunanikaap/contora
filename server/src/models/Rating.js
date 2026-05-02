import mongoose from 'mongoose';

const ratingSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    // Legacy field — kept for backward compatibility. New code uses workId.
    movieId: { type: Number },
    workId: {
      type: String,
      required: true,
      default: function () {
        return this.movieId != null ? String(this.movieId) : undefined;
      },
    },
    workType: {
      type: String,
      required: true,
      enum: ['movie', 'tv', 'anime', 'book'],
      default: 'movie',
    },
    value: { type: Number, required: true, min: 1, max: 5 },
    movieSnapshot: {
      title: String,
      posterPath: String,
      releaseDate: String,
      runtime: { type: Number, default: null },
    },
    // Per-rating visibility flag for the social-layer pivot. Default false
    // and indexed so feed-style queries ("public ratings by users I follow")
    // can filter without a collection scan. Pre-existing rating documents
    // omit the field entirely; reads return undefined and the app treats
    // !isPublic as private — no backfill needed.
    isPublic: { type: Boolean, default: false, index: true },
    // Drop of `unique: true` (Phase 5+ polish, 2026-04): the previous unique
    // sparse index combined with `default: null` produced E11000 collisions
    // because Mongo's sparse-unique still indexes documents that have the
    // field set to an explicit null. Rating-share is currently a deferred-
    // polish backend surface (frontend removal in commit 25462f0); token-
    // collision risk on randomly-generated share strings is vanishingly low
    // and the public route would resolve either token if it ever happened.
    // If rating-share is reintroduced, partialFilterExpression is the right
    // path. The pre-existing `shareToken_1` index must be dropped manually
    // in dev/prod since Mongoose autoIndex only creates indexes, never
    // drops them on schema change.
    shareToken: { type: String, default: null, sparse: true },
  },
  { timestamps: true }
);

ratingSchema.index({ userId: 1, workType: 1, workId: 1 }, { unique: true });

export default mongoose.model('Rating', ratingSchema);
