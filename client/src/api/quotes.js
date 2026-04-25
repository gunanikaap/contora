import apiClient from './client.js';

function enc(v) {
  return encodeURIComponent(String(v));
}

export const quotesApi = {
  create({ workType, workId, text, context, speaker }) {
    return apiClient.post('/quotes', { workType, workId, text, context, speaker });
  },

  listMine({ workType, workId } = {}, config = {}) {
    const params = {};
    if (workType) params.workType = workType;
    if (workId) params.workId = workId;
    return apiClient.get('/quotes/mine', { params, ...config });
  },

  get(id) {
    return apiClient.get(`/quotes/${enc(id)}`);
  },

  update(id, { text, context, speaker }) {
    const body = {};
    if (typeof text === 'string') body.text = text;
    if (typeof context === 'string') body.context = context;
    if (typeof speaker === 'string') body.speaker = speaker;
    return apiClient.patch(`/quotes/${enc(id)}`, body);
  },

  delete(id) {
    return apiClient.delete(`/quotes/${enc(id)}`);
  },
};
