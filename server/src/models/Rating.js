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
    note: { type: String, default: '', maxlength: 500, trim: true },
    movieSnapshot: {
      title: String,
      posterPath: String,
      releaseDate: String,
      runtime: { type: Number, default: null },
    },
    shareToken: { type: String, default: null, unique: true, sparse: true },
  },
  { timestamps: true }
);

ratingSchema.index({ userId: 1, workType: 1, workId: 1 }, { unique: true });

export default mongoose.model('Rating', ratingSchema);
