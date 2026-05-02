import apiClient from './client.js';

export const listsApi = {
  list({ publicOnly = false } = {}) {
    const params = publicOnly ? { publicOnly: 'true' } : {};
    return apiClient.get('/lists', { params });
  },
  create({ name, description, isPublic = false }) {
    return apiClient.post('/lists', { name, description, isPublic });
  },
  get(listId)             { return apiClient.get(`/lists/${listId}`); },
  update(listId, fields)  { return apiClient.patch(`/lists/${listId}`, fields); },
  delete(listId)          { return apiClient.delete(`/lists/${listId}`); },
  addItem(listId, { workType, workId, snapshot }) {
    return apiClient.post(`/lists/${listId}/items`, { workType, workId, snapshot });
  },
  removeItem(listId, workType, workId) {
    return apiClient.delete(`/lists/${listId}/items/${workType}/${workId}`);
  },
};
