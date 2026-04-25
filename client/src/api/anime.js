import apiClient from './client.js';

export const animeApi = {
  getTrending(config = {}) {
    return apiClient.get('/anime/trending', config);
  },

  getTopRated(page = 1, config = {}) {
    return apiClient.get('/anime/top-rated', { params: { page }, ...config });
  },

  search(q, page = 1, config = {}) {
    return apiClient.get('/anime/search', { params: { q, page }, ...config });
  },

  getGenres(config = {}) {
    return apiClient.get('/anime/genres', config);
  },

  getByGenre(genreId, page = 1, config = {}) {
    return apiClient.get(`/anime/genre/${genreId}`, { params: { page }, ...config });
  },

  getDetails(animeId, config = {}) {
    return apiClient.get(`/anime/${animeId}`, config);
  },

  getSimilar(animeId, config = {}) {
    return apiClient.get(`/anime/${animeId}/similar`, config);
  },
};
