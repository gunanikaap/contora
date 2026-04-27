import apiClient from './client.js';

export const variantsApi = {
  create({ workType, workId, workTitle, prompt, content, isPublic }) {
    return apiClient.post('/variants', { workType, workId, workTitle, prompt, content, isPublic });
  },

  listForWork({ workType, workId }, config = {}) {
    return apiClient.get('/variants', { ...config, params: { workType, workId } });
  },

  listMine({ page = 1, pageSize = 20 } = {}, config = {}) {
    return apiClient.get('/variants/mine', { ...config, params: { page, pageSize } });
  },

  listCommunity({ page = 1, pageSize = 20, author } = {}, config = {}) {
    return apiClient.get('/variants/community', {
      ...config,
      params: { page, pageSize, ...(author ? { author } : {}) },
    });
  },

  update(id, patch) {
    return apiClient.patch(`/variants/${id}`, patch);
  },

  remove(id) {
    return apiClient.delete(`/variants/${id}`);
  },

  report(id, { reason, note }) {
    return apiClient.post(`/variants/${id}/report`, { reason, note });
  },
};
