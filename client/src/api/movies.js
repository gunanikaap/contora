import apiClient from './client.js';

export const moviesApi = {
  getTrending() {
    return apiClient.get('/movies/trending');
  },

  search(q, page = 1) {
    return apiClient.get('/movies/search', { params: { q, page } });
  },

  getGenres() {
    return apiClient.get('/movies/genres');
  },

  getByGenre(genreId, page = 1) {
    return apiClient.get(`/movies/genre/${genreId}`, { params: { page } });
  },

  getDetails(movieId) {
    return apiClient.get(`/movies/${movieId}`);
  },

  getSimilar(movieId) {
    return apiClient.get(`/movies/${movieId}/similar`);
  },

  getProviders(movieId) {
    return apiClient.get(`/movies/${movieId}/providers`);
  },
};
