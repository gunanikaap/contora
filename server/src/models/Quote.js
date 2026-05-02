import mongoose from 'mongoose';

const quoteSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    workType: {
      type: String,
      required: true,
      enum: ['movie', 'tv', 'anime', 'book'],
    },
    // String because books use alphanumeric IDs (e.g. "zyTCAlFPjgYC").
    workId: { type: String, required: true },
    // Denormalized from workRegistry at create-time so the profile page can
    // render "From <title>" without N+1 fan-out to each provider.
    workTitle: { type: String, required: true, maxlength: 300, trim: true },
    text: { type: String, required: true, maxlength: 2000, trim: true },
    context: { type: String, maxlength: 200, trim: true, default: '' },
    speaker: { type: String, maxlength: 100, trim: true, default: '' },
    // No `default: null` here on purpose. MongoDB's sparse index excludes
    // documents where the field is *absent*, not where it's explicitly null —
    // `default: null` would force every insert to write a null and the
    // second new quote would collide on the unique index. Field stays
    // undefined until shareQuote() generates a token; revokeQuote $unsets
    // it so the absent-field state is restored.
    shareToken: { type: String, unique: true, sparse: true },
  },
  { timestamps: true }
);

quoteSchema.index({ userId: 1, workType: 1, workId: 1, createdAt: -1 });

export default mongoose.model('Quote', quoteSchema);
