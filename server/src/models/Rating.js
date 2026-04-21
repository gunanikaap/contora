import mongoose from 'mongoose';

const ratingSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    movieId: { type: Number, required: true },
    value: { type: Number, required: true, min: 1, max: 5 },
    movieSnapshot: {
      title: String,
      posterPath: String,
      releaseDate: String,
    },
  },
  { timestamps: true }
);

ratingSchema.index({ userId: 1, movieId: 1 }, { unique: true });

export default mongoose.model('Rating', ratingSchema);
