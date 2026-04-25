import apiClient from './client.js';

function enc(v) {
  return encodeURIComponent(String(v));
}

export const worksApi = {
  // Saved-for-later
  getSavedList() {
    return apiClient.get('/saved/me');
  },
  checkSaved(workType, workId, config = {}) {
    return apiClient.get(`/saved/contains/${enc(workType)}/${enc(workId)}`, config);
  },
  addToSaved({ workId, workType = 'movie', movieSnapshot }) {
    return apiClient.post('/saved', { workId, workType, movieSnapshot });
  },
  removeFromSaved({ workType = 'movie', workId }) {
    return apiClient.delete(`/saved/${enc(workType)}/${enc(workId)}`);
  },

  // Consumed
  getConsumedList() {
    return apiClient.get('/consumed/me');
  },
  checkConsumed(workType, workId, config = {}) {
    return apiClient.get(`/consumed/contains/${enc(workType)}/${enc(workId)}`, config);
  },
  markConsumed({ workId, workType = 'movie', movieSnapshot }) {
    return apiClient.post('/consumed', { workId, workType, movieSnapshot });
  },
  removeFromConsumed({ workType = 'movie', workId }) {
    return apiClient.delete(`/consumed/${enc(workType)}/${enc(workId)}`);
  },

  // Ratings
  getMyRatings() {
    return apiClient.get('/ratings/me');
  },
  getWorkRating(workType, workId, config = {}) {
    return apiClient.get(`/ratings/${enc(workType)}/${enc(workId)}`, config);
  },
  getMyRatingForWork(workType, workId, config = {}) {
    return apiClient.get(`/ratings/${enc(workType)}/${enc(workId)}/mine`, config);
  },
  rate({ workId, workType = 'movie', value, movieSnapshot }) {
    return apiClient.post('/ratings', { workId, workType, value, movieSnapshot });
  },
  updateNote({ workType = 'movie', workId, note }) {
    return apiClient.patch(`/ratings/${enc(workType)}/${enc(workId)}/note`, { note });
  },
  removeRating({ workType = 'movie', workId }) {
    return apiClient.delete(`/ratings/${enc(workType)}/${enc(workId)}`);
  },
};
