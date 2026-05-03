import apiClient from './client.js';

export const feedApi = {
  // Cursor-based load-more on /feed. Pass nextCursor from the prior
  // response to fetch the next page; omit on the initial fetch to start
  // from newest. The server caps limit at 50; default 20 matches the
  // controller's DEFAULT_LIMIT.
  getFeed({ cursor, limit } = {}) {
    const params = {};
    if (cursor) params.cursor = cursor;
    if (limit) params.limit = limit;
    return apiClient.get('/feed', { params });
  },
};
