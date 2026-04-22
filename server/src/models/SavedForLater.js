import mongoose from 'mongoose';

const savedForLaterSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    workId: { type: String, required: true },
    workType: {
      type: String,
      required: true,
      enum: ['movie', 'tv', 'anime', 'book'],
      default: 'movie',
    },
    movieSnapshot: {
      title: String,
      posterPath: String,
      releaseDate: String,
      runtime: { type: Number, default: null },
    },
  },
  { timestamps: true }
);

savedForLaterSchema.index({ userId: 1, workType: 1, workId: 1 }, { unique: true });

export default mongoose.model('SavedForLater', savedForLaterSchema);
