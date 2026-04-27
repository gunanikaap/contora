import User from '../models/User.js';

const userRepository = {
  findByEmail(email) {
    return User.findOne({ email });
  },

  findByEmailWithPassword(email) {
    return User.findOne({ email }).select('+password');
  },

  findByUsername(username) {
    return User.findOne({ username });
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

  create(data) {
    return User.create(data);
  },

  updateRole(userId, role) {
    return User.findByIdAndUpdate(userId, { role }, { new: true });
  },

  linkGoogleAccount(userId, { googleId, avatar }) {
    return User.findByIdAndUpdate(userId, { googleId, avatar }, { new: true });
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
