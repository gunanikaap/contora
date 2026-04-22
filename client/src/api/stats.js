import apiClient from './client.js';

export const statsApi = {
  getMonthly() {
    return apiClient.get('/stats/monthly');
  },
};
