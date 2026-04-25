// User taste aggregation — quietly genre-weights Surprise picks from each
// user's high-rated history. Statistical aggregation only, not ML: tally the
// genres on works the user rated >= 4, return the top few.
//
// The recommender (controllers/recommendController.js) intersects these top
// genres with the explicit mood the user just picked, so a horror fan who
// asks for "comfort" still gets comfort recommendations — mood overrides
// long-run history.
//
// Per-user prefs are TTL-cached to dedupe within a session; per-work genre
// lookups (which never change) are kept in a permanent process-scoped Map.

import ratingRepository from '../repositories/ratingRepository.js';
import tmdbService from './tmdbService.js';
import animeService from './animeService.js';
import booksService from './booksService.js';
import { createTtlCache } from '../utils/ttlCache.js';

const HIGH_RATING_THRESHOLD = 4;
const MIN_SAMPLE_SIZE = 5;
const TOP_N_GENRES = 5;
const PREFS_TTL_MS = 15 * 60 * 1000;

const prefsCache = createTtlCache();
const workGenreCache = new Map();

async function fetchGenresForWork(workType, workId) {
  const cacheKey = `${workType}:${workId}`;
  if (workGenreCache.has(cacheKey)) return workGenreCache.get(cacheKey);

  let genres = [];
  try {
    if (workType === 'movie') {
      const data = await tmdbService.getMovieGenres(workId);
      genres = (data?.genres ?? []).map((g) => g.id);
    } else if (workType === 'tv') {
      const data = await tmdbService.getTvDetails(workId);
      genres = (data?.genres ?? []).map((g) => g.id);
    } else if (workType === 'anime') {
      const data = await animeService.getDetails(workId);
      genres = (data?.data?.genres ?? []).map((g) => g.mal_id);
    } else if (workType === 'book') {
      const data = await booksService.getDetails(workId);
      genres = data?.volumeInfo?.categories ?? [];
    }
  } catch (err) {
    console.warn(
      `[userTaste] failed to fetch genres for ${workType}:${workId} — `
      + `${err?.message ?? err}`
    );
    genres = [];
  }

  workGenreCache.set(cacheKey, genres);
  return genres;
}

function aggregateTopGenres(perWorkGenreLists) {
  const tally = new Map();
  for (const list of perWorkGenreLists) {
    for (const g of list) tally.set(g, (tally.get(g) ?? 0) + 1);
  }
  return [...tally.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, TOP_N_GENRES)
    .map(([g]) => g);
}

// Returns { movie, tv, anime, book } — each entry is
// { topGenres: number[] | string[], sampleSize: number } or null.
// null means "below sample threshold or no genre data" — caller falls back
// to mood-only logic.
//
// Books carry string categories (e.g. "Fiction / Mystery") because Google
// Books has no numeric genre id system. The recommender doesn't currently
// consume book prefs (mood map gives a single subject per mood, no list to
// intersect) but the data is still computed for future use.
export async function getGenrePreferences(userId) {
  const cacheKey = `prefs:${String(userId)}`;
  const cached = prefsCache.get(cacheKey);
  if (cached) return cached;

  const allRatings = await ratingRepository.findByUser(userId);
  const highRated = allRatings.filter((r) => r.value >= HIGH_RATING_THRESHOLD);

  const result = { movie: null, tv: null, anime: null, book: null };

  for (const workType of ['movie', 'tv', 'anime', 'book']) {
    const ratings = highRated.filter((r) => r.workType === workType);
    if (ratings.length < MIN_SAMPLE_SIZE) continue;

    const perWorkGenres = await Promise.all(
      ratings.map((r) => fetchGenresForWork(workType, r.workId))
    );
    const present = perWorkGenres.filter((list) => list.length > 0);
    if (present.length === 0) continue;

    result[workType] = {
      topGenres: aggregateTopGenres(present),
      sampleSize: ratings.length,
    };
  }

  prefsCache.set(cacheKey, result, PREFS_TTL_MS);
  return result;
}

export default { getGenrePreferences };
