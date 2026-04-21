import apiClient from './client.js';

export const watchlistApi = {
  add(data) {
    return apiClient.post('/watchlist', data);
  },

  remove(movieId) {
    return apiClient.delete(`/watchlist/${movieId}`);
  },

  getMine() {
    return apiClient.get('/watchlist/me');
  },

  contains(movieId) {
    return apiClient.get(`/watchlist/contains/${movieId}`);
  },
};
