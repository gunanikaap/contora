import apiClient from './client.js';

export const usersApi = {
  getMe(config = {}) {
    return apiClient.get('/users/me', config);
  },

  // Patch the current user. Today only `username` is accepted; future fields
  // can ride this same endpoint without a new method.
  updateMe(patch) {
    return apiClient.patch('/users/me', patch);
  },

  // Replace the user's full streaming-subscriptions list with the supplied
  // array. Server validates and dedupes; returns the updated user.
  updateSubscriptions(subscriptions) {
    return apiClient.patch('/users/me/subscriptions', { subscriptions });
  },

  // Fetch the public-by-username profile. Used by /users/:username (the
  // social profile page) — sister of the token-based publicApi.getProfile
  // but always-on. Accepts an axios config so callers can pass
  // an AbortController signal.
  getProfileByUsername(username, config = {}) {
    return apiClient.get(`/users/${encodeURIComponent(username)}/profile`, config);
  },
};
