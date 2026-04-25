import apiClient from './client.js';

export const streamingApi = {
  // Returns the master list of streaming providers for a region, capped to the
  // top ~30 by display priority. Used by the Profile subscriptions UI.
  getProviders(region = 'US') {
    return apiClient.get('/streaming/providers', { params: { region } });
  },
};
