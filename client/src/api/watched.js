// Legacy module — delegates to worksApi so existing call sites continue to work.
// Callers can migrate to works.js directly in future phases.
import { worksApi } from './works.js';

function assertValidId(id, label) {
  if (id == null || id === '' || id === 'undefined' || id === 'null') {
    throw new Error(`watchedApi.${label}: invalid id "${id}"`);
  }
}

export const watchedApi = {
  add({ movieId, workId, movieSnapshot }) {
    const id = movieId ?? workId;
    assertValidId(id, 'add');
    return worksApi.markConsumed({
      workId: String(id),
      workType: 'movie',
      movieSnapshot,
    });
  },

  remove(id) {
    assertValidId(id, 'remove');
    return worksApi.removeFromConsumed({ workType: 'movie', workId: String(id) });
  },

  getMine() {
    return worksApi.getConsumedList();
  },

  contains(id) {
    assertValidId(id, 'contains');
    return worksApi.checkConsumed('movie', String(id)).then((res) => {
      // Translate { isConsumed } → { isWatched } to preserve legacy response shape
      const { data } = res;
      res.data = { isWatched: data.isConsumed };
      return res;
    });
  },
};
