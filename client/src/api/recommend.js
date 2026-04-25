import apiClient from './client.js';

export const recommendApi = {
  getRecommendation({ mood, workType }, config = {}) {
    return apiClient.post('/recommend', { mood, workType }, config);
  },
};
