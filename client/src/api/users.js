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
};
