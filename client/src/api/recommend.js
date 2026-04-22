import apiClient from './client.js';

export const recommendApi = {
  getRecommendation({ mood, workType }) {
    return apiClient.post('/recommend', { mood, workType });
  },
};
