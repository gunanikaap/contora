import apiClient from './client.js';

export const adminApi = {
  listFlaggedVariants({ page = 1, pageSize = 20 } = {}, config = {}) {
    return apiClient.get('/admin/variants/flagged', {
      ...config,
      params: { page, pageSize },
    });
  },

  restoreVariant(id) {
    return apiClient.post(`/admin/variants/${id}/restore`);
  },

  deleteVariant(id) {
    return apiClient.delete(`/admin/variants/${id}`);
  },
};
