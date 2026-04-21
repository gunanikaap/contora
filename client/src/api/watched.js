import apiClient from './client.js';

export const watchedApi = {
  add(data) {
    return apiClient.post('/watched', data);
  },

  remove(movieId) {
    return apiClient.delete(`/watched/${movieId}`);
  },

  getMine() {
    return apiClient.get('/watched/me');
  },

  contains(movieId) {
    return apiClient.get(`/watched/contains/${movieId}`);
  },
};
