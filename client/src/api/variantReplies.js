import apiClient from './client.js';

// Mirror of api/comments.js shape, with the cuts: no like/unlike, no
// edit (PATCH not exposed). The list endpoint is publicly readable —
// apiClient handles the optional Authorization header so guests get a
// clean response.

export const variantRepliesApi = {
  list(variantId, { page = 1, pageSize = 20, signal } = {}) {
    return apiClient.get(`/variants/${variantId}/replies`, {
      params: { page, pageSize },
      signal,
    });
  },

  create(variantId, { body }) {
    return apiClient.post(`/variants/${variantId}/replies`, { body });
  },

  remove(replyId) {
    return apiClient.delete(`/replies/${replyId}`);
  },

  report(replyId, { reason, note }) {
    return apiClient.post(`/replies/${replyId}/report`, { reason, note });
  },
};
