import mongoose from 'mongoose';

const variantSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    workType: {
      type: String,
      enum: ['movie', 'tv', 'anime', 'book'],
      required: true,
    },
    workId: { type: String, required: true },
    workTitle: { type: String, required: true, maxlength: 300, trim: true },
    prompt: { type: String, required: true, minlength: 3, maxlength: 200, trim: true },
    content: { type: String, required: true, minlength: 10, maxlength: 1500, trim: true },
    isPublic: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

// Detail-page query: variants for a specific work, public-or-mine, recent first.
variantSchema.index({ workType: 1, workId: 1, isPublic: 1, createdAt: -1 });

// "My variants" hub query (session 2 will use this; ship the index now).
variantSchema.index({ userId: 1, createdAt: -1 });

export default mongoose.model('Variant', variantSchema);
