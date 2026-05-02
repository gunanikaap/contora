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
    // Free-form profile blurb shown on the public profile page. Capped at
    // 280 chars (Twitter-bio length) to keep layouts predictable. Empty
    // string default — Mongoose String defaults render as '' on insert,
    // so existing accounts read empty rather than undefined on next fetch.
    bio: { type: String, maxlength: 280, default: '' },
    // Default visibility applied to newly-created Rating documents when
    // the client doesn't pass isPublic explicitly. 'private' is the
    // conservative default: nothing the user rates becomes publicly
    // visible until they opt in (either by flipping this preference or
    // by marking individual ratings public).
    defaultRatingPrivacy: { type: String, enum: ['public', 'private'], default: 'private' },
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
    // ISO 3166 alpha-2 country code for the user's saved region preference.
    // Drives streaming-provider availability and age-certification display.
    // Null means "not set" — the client falls back to localStorage and then
    // to a hardcoded default ('US'), so existing users see no behavior
    // change until they explicitly pick a region in Profile.
    region: {
      type: String,
      match: /^[A-Z]{2}$/,
      uppercase: true,
      default: null,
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
    // No `default: null` here on purpose. MongoDB's sparse index excludes
    // documents where the field is *absent*, not where it's explicitly null —
    // and `default: null` would force every insert to write a null, defeating
    // the sparse semantics and making the second new account collide on the
    // unique index. With no default, Mongoose simply leaves the field unset
    // on insert; the field is added only when a token is actually generated.
    watchlistShareToken:    { type: String, unique: true, sparse: true },
    watchedShareToken:      { type: String, unique: true, sparse: true },
    ratingsShareToken:      { type: String, unique: true, sparse: true },
    profileShareToken:      { type: String, unique: true, sparse: true },
    quotesBoardShareToken:  { type: String, unique: true, sparse: true },

    // Email verification. New local-signup accounts start unverified and
    // are blocked at login until they click the verification link. Google
    // OAuth users are auto-verified on first login. Existing accounts
    // pre-dating this feature are grandfathered to true by an idempotent
    // boot migration in server.js. Token fields are select:false so they
    // never appear in the safeUser projection or general queries.
    emailVerified: { type: Boolean, default: false, index: true },
    emailVerificationToken: { type: String, default: null, select: false },
    emailVerificationTokenExpiresAt: { type: Date, default: null, select: false },
    lastVerificationEmailSentAt: { type: Date, default: null, select: false },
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
