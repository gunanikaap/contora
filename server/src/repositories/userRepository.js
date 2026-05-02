import User from '../models/User.js';

const userRepository = {
  findByEmail(email) {
    return User.findOne({ email });
  },

  findByEmailWithPassword(email) {
    return User.findOne({ email }).select('+password');
  },

  findByUsername(username) {
    // Collation strength 2 = case-insensitive, accent-sensitive lookup.
    // Storage stays case-preserving (the field has no `lowercase: true`),
    // so /users/Bob and /users/bob both resolve to the same user while
    // the username displays exactly as stored. Worth the change because
    // user-typed URLs and shared links frequently differ in case.
    return User.findOne({ username }).collation({ locale: 'en', strength: 2 });
  },

  // Used by PATCH /users/me to validate username uniqueness without
  // matching the requesting user's own record.
  findByUsernameExcluding(username, excludeUserId) {
    return User.findOne({ username, _id: { $ne: excludeUserId } });
  },

  findById(id) {
    return User.findById(id);
  },

  findByGoogleId(googleId) {
    return User.findOne({ googleId });
  },

  // Verification-token lookup. Combines the token match with the
  // not-expired check so the controller doesn't need a second compare,
  // and pulls the select:false fields so the controller can clear them
  // on success.
  findByVerificationToken(token) {
    return User.findOne({
      emailVerificationToken: token,
      emailVerificationTokenExpiresAt: { $gt: new Date() },
    }).select(
      '+emailVerificationToken +emailVerificationTokenExpiresAt +lastVerificationEmailSentAt'
    );
  },

  // For /resend-verification: pulls the select:false fields the
  // controller needs (cooldown check, then token rotation + save).
  findByEmailWithVerificationFields(email) {
    return User.findOne({ email }).select(
      '+emailVerificationToken +emailVerificationTokenExpiresAt +lastVerificationEmailSentAt'
    );
  },

  create(data) {
    return User.create(data);
  },

  updateRole(userId, role) {
    return User.findByIdAndUpdate(userId, { role }, { new: true });
  },

  // Linking Google to an existing local account also flips emailVerified
  // to true — Google's email is vouched, which clears any pending local
  // verification on the same address.
  linkGoogleAccount(userId, { googleId, avatar }) {
    return User.findByIdAndUpdate(
      userId,
      { googleId, avatar, emailVerified: true },
      { new: true }
    );
  },

  updateSubscriptions(userId, subscriptions) {
    return User.findByIdAndUpdate(
      userId,
      { streamingSubscriptions: subscriptions },
      { new: true, runValidators: true }
    );
  },
};

export default userRepository;
