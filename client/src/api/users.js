import apiClient from './client.js';

export const usersApi = {
  // Replace the user's full streaming-subscriptions list with the supplied
  // array. Server validates and dedupes; returns the updated user.
  updateSubscriptions(subscriptions) {
    return apiClient.patch('/users/me/subscriptions', { subscriptions });
  },
};
