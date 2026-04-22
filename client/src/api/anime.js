import apiClient from './client.js';

export const animeApi = {
  getTrending() {
    return apiClient.get('/anime/trending');
  },

  getTopRated(page = 1) {
    return apiClient.get('/anime/top-rated', { params: { page } });
  },

  search(q, page = 1) {
    return apiClient.get('/anime/search', { params: { q, page } });
  },

  getGenres() {
    return apiClient.get('/anime/genres');
  },

  getByGenre(genreId, page = 1) {
    return apiClient.get(`/anime/genre/${genreId}`, { params: { page } });
  },

  getDetails(animeId) {
    return apiClient.get(`/anime/${animeId}`);
  },

  getSimilar(animeId) {
    return apiClient.get(`/anime/${animeId}/similar`);
  },
};
