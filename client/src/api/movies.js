import apiClient from './client.js';

// Methods accept an optional axios config (e.g., { signal }) as the last arg
// so callers in cancellation-aware components can thread an AbortController
// through. Other callers pass nothing and get the default behavior.
export const moviesApi = {
  getTrending(config = {}) {
    return apiClient.get('/movies/trending', config);
  },

  search(q, page = 1, config = {}) {
    return apiClient.get('/movies/search', { params: { q, page }, ...config });
  },

  getGenres(config = {}) {
    return apiClient.get('/movies/genres', config);
  },

  getByGenre(genreId, page = 1, config = {}) {
    return apiClient.get(`/movies/genre/${genreId}`, { params: { page }, ...config });
  },

  getDetails(movieId, config = {}) {
    return apiClient.get(`/movies/${movieId}`, config);
  },

  getSimilar(movieId, config = {}) {
    return apiClient.get(`/movies/${movieId}/similar`, config);
  },

  getProviders(movieId, config = {}) {
    return apiClient.get(`/movies/${movieId}/providers`, config);
  },
};
