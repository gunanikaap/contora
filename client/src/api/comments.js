import apiClient from './client.js';

export const commentsApi = {
  // Public read — works for guests (no auth header required). Returns
  // { topLevel, replies, nextCursor }. Pass cursor for pagination.
  listForWork({ workType, workId, cursor }, config = {}) {
    return apiClient.get('/comments', {
      ...config,
      params: { workType, workId, ...(cursor ? { cursor } : {}) },
    });
  },

  create({ workType, workId, body, parentId }) {
    return apiClient.post('/comments', {
      workType,
      workId,
      body,
      ...(parentId ? { parentId } : {}),
    });
  },

  update(id, { body }) {
    return apiClient.patch(`/comments/${id}`, { body });
  },

  remove(id) {
    return apiClient.delete(`/comments/${id}`);
  },

  like(id) {
    return apiClient.post(`/comments/${id}/like`);
  },

  unlike(id) {
    return apiClient.delete(`/comments/${id}/like`);
  },

  report(id, { reason, note }) {
    return apiClient.post(`/comments/${id}/report`, { reason, note });
  },
};
