import apiClient from './client.js';

function enc(v) {
  return encodeURIComponent(String(v));
}

export const worksApi = {
  // Saved-for-later
  getSavedList() {
    return apiClient.get('/saved/me');
  },
  checkSaved(workType, workId) {
    return apiClient.get(`/saved/contains/${enc(workType)}/${enc(workId)}`);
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
  checkConsumed(workType, workId) {
    return apiClient.get(`/consumed/contains/${enc(workType)}/${enc(workId)}`);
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
  getWorkRating(workType, workId) {
    return apiClient.get(`/ratings/${enc(workType)}/${enc(workId)}`);
  },
  getMyRatingForWork(workType, workId) {
    return apiClient.get(`/ratings/${enc(workType)}/${enc(workId)}/mine`);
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
