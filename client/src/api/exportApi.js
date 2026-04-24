import apiClient from './client.js';

export const exportApi = {
  // Backend enforces auth via Bearer header, which a naked <a href> cannot carry.
  // Axios attaches the token via its request interceptor; the caller turns the
  // returned Blob into a download via URL.createObjectURL + <a download>.
  download({ category, format }) {
    return apiClient.get(`/export/${category}/${format}`, {
      responseType: 'blob',
    });
  },
};
