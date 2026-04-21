// Legacy module — delegates to worksApi so existing call sites continue to work.
// Callers can migrate to works.js directly in future phases.
import { worksApi } from './works.js';

function assertValidId(id, label) {
  if (id == null || id === '' || id === 'undefined' || id === 'null') {
    throw new Error(`ratingsApi.${label}: invalid id "${id}"`);
  }
}

export const ratingsApi = {
  rate({ movieId, workId, value, movieSnapshot }) {
    const id = movieId ?? workId;
    assertValidId(id, 'rate');
    return worksApi.rate({
      workId: String(id),
      workType: 'movie',
      value,
      movieSnapshot,
    });
  },

  unrate(id) {
    assertValidId(id, 'unrate');
    return worksApi.removeRating({ workType: 'movie', workId: String(id) });
  },

  getMine() {
    return worksApi.getMyRatings();
  },

  getMovieRating(id) {
    assertValidId(id, 'getMovieRating');
    return worksApi.getWorkRating('movie', String(id));
  },

  getMyRatingForMovie(id) {
    assertValidId(id, 'getMyRatingForMovie');
    return worksApi.getMyRatingForWork('movie', String(id));
  },
};
