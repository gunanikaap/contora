import apiClient from './client.js';

export const tvApi = {
  getTrending() {
    return apiClient.get('/tv/trending');
  },

  getPopular(page = 1) {
    return apiClient.get('/tv/popular', { params: { page } });
  },

  getTopRated(page = 1) {
    return apiClient.get('/tv/top-rated', { params: { page } });
  },

  search(q, page = 1) {
    return apiClient.get('/tv/search', { params: { q, page } });
  },

  getGenres() {
    return apiClient.get('/tv/genres');
  },

  getByGenre(genreId, page = 1) {
    return apiClient.get(`/tv/genre/${genreId}`, { params: { page } });
  },

  getDetails(tvId) {
    return apiClient.get(`/tv/${tvId}`);
  },

  getSimilar(tvId) {
    return apiClient.get(`/tv/${tvId}/similar`);
  },

  getProviders(tvId) {
    return apiClient.get(`/tv/${tvId}/providers`);
  },
};
