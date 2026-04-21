import mongoose from 'mongoose';

const watchedSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    movieId: { type: Number, required: true },
    movieSnapshot: {
      title: String,
      posterPath: String,
      releaseDate: String,
    },
  },
  { timestamps: true }
);

watchedSchema.index({ userId: 1, movieId: 1 }, { unique: true });

export default mongoose.model('Watched', watchedSchema);
