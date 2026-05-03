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

  // Follow / unfollow are idempotent server-side (compound unique catches
  // dupes; deletes return 200 even when no row exists). Callers can fire
  // these without pre-checks.
  follow(username) {
    return apiClient.post(`/users/${encodeURIComponent(username)}/follow`);
  },
  unfollow(username) {
    return apiClient.delete(`/users/${encodeURIComponent(username)}/follow`);
  },

  // Paginated follower / following list endpoints. params: { page, pageSize }
  // (server caps pageSize at 50). config supports AbortController signals.
  getFollowers(username, params = {}, config = {}) {
    return apiClient.get(`/users/${encodeURIComponent(username)}/followers`, { params, ...config });
  },
  getFollowing(username, params = {}, config = {}) {
    return apiClient.get(`/users/${encodeURIComponent(username)}/following`, { params, ...config });
  },

  // Inline people-search. Server caps results at 10 (max 20); no pagination.
  // Used by the Feed empty state to find people to follow.
  searchUsers(q, config = {}) {
    return apiClient.get('/users/search', { params: { q }, ...config });
  },
};
