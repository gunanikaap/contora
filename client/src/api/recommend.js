import apiClient from './client.js';

export const recommendApi = {
  getRecommendation({ mood, workType }, config = {}) {
    return apiClient.post('/recommend', { mood, workType }, config);
  },

  getComparisonPool(workType, config = {}) {
    return apiClient.get('/recommend/comparison-pool', { ...config, params: { workType } });
  },
};
