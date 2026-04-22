import apiClient from './client.js';

export const booksApi = {
  getNewReleases() {
    return apiClient.get('/books/new-releases');
  },

  getPopular() {
    return apiClient.get('/books/popular');
  },

  search(q) {
    return apiClient.get('/books/search', { params: { q } });
  },

  getDetails(volumeId) {
    return apiClient.get(`/books/${volumeId}`);
  },

  getSimilar(volumeId) {
    return apiClient.get(`/books/${volumeId}/similar`);
  },
};
