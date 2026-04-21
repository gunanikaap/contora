import apiClient from './client.js';

export const recommendApi = {
  getMood(mood) {
    return apiClient.post('/recommend', { mood });
  },
};
