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
    // Whether this list appears on the owner's Profile (and any future
    // public-listing surface). Independent from `shareToken` — a private
    // list can still have an active share link, and a public list can lack
    // one. The two represent different intents: isPublic is "feature on my
    // Profile"; shareToken is "anyone with this link can view." Don't bundle.
    isPublic: { type: Boolean, default: false, index: true },
    // No `default: null` here on purpose. MongoDB's sparse index excludes
    // documents where the field is *absent*, not where it's explicitly null —
    // `default: null` would force every insert to write a null and the
    // second new list would collide on the unique index. Field stays
    // undefined until shareList() generates a token; revokeList $unsets
    // it so the absent-field state is restored.
    shareToken: { type: String, unique: true, sparse: true },
  },
  { timestamps: true }
);

listSchema.index({ userId: 1, updatedAt: -1 });

export default mongoose.model('List', listSchema);
