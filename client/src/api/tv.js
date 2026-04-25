import apiClient from './client.js';

export const tvApi = {
  getTrending(config = {}) {
    return apiClient.get('/tv/trending', config);
  },

  getPopular(page = 1, config = {}) {
    return apiClient.get('/tv/popular', { params: { page }, ...config });
  },

  getTopRated(page = 1, config = {}) {
    return apiClient.get('/tv/top-rated', { params: { page }, ...config });
  },

  search(q, page = 1, config = {}) {
    return apiClient.get('/tv/search', { params: { q, page }, ...config });
  },

  getGenres(config = {}) {
    return apiClient.get('/tv/genres', config);
  },

  getByGenre(genreId, page = 1, config = {}) {
    return apiClient.get(`/tv/genre/${genreId}`, { params: { page }, ...config });
  },

  getDetails(tvId, config = {}) {
    return apiClient.get(`/tv/${tvId}`, config);
  },

  getSimilar(tvId, config = {}) {
    return apiClient.get(`/tv/${tvId}/similar`, config);
  },

  getProviders(tvId, config = {}) {
    return apiClient.get(`/tv/${tvId}/providers`, config);
  },
};
