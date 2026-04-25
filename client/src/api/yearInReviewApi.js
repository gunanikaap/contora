import apiClient from './client.js';

export const yearInReviewApi = {
  get(year) {
    return apiClient.get(`/year-in-review/${year}`);
  },
};
