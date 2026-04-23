import apiClient from './client.js';

function enc(v) {
  return encodeURIComponent(String(v));
}

export const personApi = {
  get(provider, id) {
    return apiClient.get(`/person/${enc(provider)}/${enc(id)}`);
  },
};
