import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const userSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Invalid email format'],
    },
    username: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      minlength: 3,
    },
    password: {
      type: String,
      required: true,
      minlength: 6,
      select: false,
    },
    role: {
      type: String,
      enum: ['user', 'admin'],
      default: 'user',
    },
    googleId: {
      type: String,
      sparse: true,
      unique: true,
    },
    avatar: {
      type: String,
    },
    // Streaming services the user has declared they subscribe to. Used by
    // Watchlist's "On your services" filter to highlight saved items
    // currently reachable on those services. providerId matches TMDB's
    // /watch/providers/* taxonomy (8 = Netflix, 337 = Disney+, etc.).
    streamingSubscriptions: {
      type: [
        {
          _id: false,
          providerId: { type: Number, required: true },
          providerName: { type: String, required: true, trim: true, maxlength: 100 },
        },
      ],
      default: [],
    },
    // Owner-controlled public share tokens. Each is a base64url string from
    // crypto.randomBytes(16); regenerating replaces the old value, revoking
    // sets it to null. Sparse uniqueness lets multiple users keep null tokens
    // simultaneously without colliding on the unique index.
    yearShareTokens: {
      type: [
        {
          _id: false,
          year: { type: Number, required: true },
          token: { type: String, required: true },
          createdAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
    watchlistShareToken: { type: String, default: null, unique: true, sparse: true },
    watchedShareToken:   { type: String, default: null, unique: true, sparse: true },
    profileShareToken:   { type: String, default: null, unique: true, sparse: true },
  },
  { timestamps: true }
);

userSchema.index({ 'yearShareTokens.token': 1 }, { sparse: true });

userSchema.pre('save', async function () {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, 10);
});

userSchema.methods.comparePassword = function (candidate) {
  return bcrypt.compare(candidate, this.password);
};

export default mongoose.model('User', userSchema);
