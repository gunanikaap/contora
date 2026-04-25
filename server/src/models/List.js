import mongoose from 'mongoose';

// User-curated cross-type collections. Items can mix movies, TV, anime, books
// freely. Snapshot fields are denormalised at add-time so the list-detail
// page can render rows without re-hitting external providers.
const listSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: { type: String, required: true, maxlength: 80, trim: true },
    description: { type: String, maxlength: 280, trim: true, default: '' },
    items: [
      {
        _id: false,
        workType: {
          type: String,
          enum: ['movie', 'tv', 'anime', 'book'],
          required: true,
        },
        workId: { type: String, required: true },
        snapshot: {
          title: String,
          posterUrl: String,
          year: { type: Number, default: null },
        },
        addedAt: { type: Date, default: Date.now },
      },
    ],
    shareToken: { type: String, default: null, unique: true, sparse: true },
  },
  { timestamps: true }
);

listSchema.index({ userId: 1, updatedAt: -1 });

export default mongoose.model('List', listSchema);
