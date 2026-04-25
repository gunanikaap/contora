import apiClient from './client.js';

export const booksApi = {
  getNewReleases(config = {}) {
    return apiClient.get('/books/new-releases', config);
  },

  getPopular(config = {}) {
    return apiClient.get('/books/popular', config);
  },

  search(q, config = {}) {
    return apiClient.get('/books/search', { params: { q }, ...config });
  },

  getDetails(volumeId, config = {}) {
    return apiClient.get(`/books/${volumeId}`, config);
  },

  getSimilar(volumeId, config = {}) {
    return apiClient.get(`/books/${volumeId}/similar`, config);
  },
};
