import apiClient from './client.js';

export const ratingsApi = {
  rate(data) {
    return apiClient.post('/ratings', data);
  },

  unrate(movieId) {
    return apiClient.delete(`/ratings/${movieId}`);
  },

  getMine() {
    return apiClient.get('/ratings/me');
  },

  getMovieRating(movieId) {
    return apiClient.get(`/ratings/movie/${movieId}`);
  },

  getMyRatingForMovie(movieId) {
    return apiClient.get(`/ratings/movie/${movieId}/mine`);
  },
};
