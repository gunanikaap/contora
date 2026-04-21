// Legacy module — delegates to worksApi so existing call sites continue to work.
// Callers can migrate to works.js directly in future phases.
import { worksApi } from './works.js';

function assertValidId(id, label) {
  if (id == null || id === '' || id === 'undefined' || id === 'null') {
    throw new Error(`watchlistApi.${label}: invalid id "${id}"`);
  }
}

export const watchlistApi = {
  add({ movieId, workId, movieSnapshot }) {
    const id = movieId ?? workId;
    assertValidId(id, 'add');
    return worksApi.addToSaved({
      workId: String(id),
      workType: 'movie',
      movieSnapshot,
    });
  },

  remove(id) {
    assertValidId(id, 'remove');
    return worksApi.removeFromSaved({ workType: 'movie', workId: String(id) });
  },

  getMine() {
    return worksApi.getSavedList();
  },

  contains(id) {
    assertValidId(id, 'contains');
    return worksApi.checkSaved('movie', String(id));
  },
};
