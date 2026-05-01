import apiClient from './client.js';

export const recommendApi = {
  getRecommendation({ mood, workType, subFilter = false }, config = {}) {
    return apiClient.post('/recommend', { mood, workType, subFilter }, config);
  },

  getComparisonPool(workType, config = {}) {
    return apiClient.get('/recommend/comparison-pool', { ...config, params: { workType } });
  },

  // Returns null on 204 (cold start — caller dismisses the row), or { items: [...] } on 200.
  // The 204→null contract is load-bearing: Home.jsx keys on the null return to set
  // hasSuggested=false and omit the Suggested row from render.
  async getSuggested(config = {}) {
    const res = await apiClient.get('/recommend/suggested', config);
    if (res.status === 204) return null;
    return res.data;
  },
};
