import { validationResult } from 'express-validator';
import { moodMap } from '../config/moodMap.js';
import { percentileRankWithinProvider } from '../utils/normalize.js';
import savedForLaterRepository from '../repositories/savedForLaterRepository.js';
import consumedRepository from '../repositories/consumedRepository.js';
import ratingRepository from '../repositories/ratingRepository.js';
import tmdbService from '../services/tmdbService.js';
import animeService from '../services/animeService.js';
import booksService from '../services/booksService.js';
import userTasteService from '../services/userTasteService.js';

const TARGET_RESULTS = 20;
const PER_PROVIDER_FETCH = 20;
const TMDB_IMG_BASE = 'https://image.tmdb.org/t/p/w500';

// ───────────────────────────────────────────────────────────────
// Engagement-exclusion helper (movie-only — Phase 5 brief locked
// engagement filtering to films; TV/anime/book engagement corpora
// remain too sparse to filter against without thinning the candidate
// pool below useful size).
// ───────────────────────────────────────────────────────────────

async function getUserEngagedMovieIds(userId) {
  const [ratings, saved, consumed] = await Promise.all([
    ratingRepository.findByUser(userId),
    savedForLaterRepository.findByUser(userId, 'movie'),
    consumedRepository.findByUser(userId, 'movie'),
  ]);
  const ids = new Set();
  for (const r of ratings)  if (r.workType === 'movie') ids.add(Number(r.workId));
  for (const s of saved)    ids.add(Number(s.workId));
  for (const c of consumed) ids.add(Number(c.workId));
  return ids;
}

// ───────────────────────────────────────────────────────────────
// Per-provider candidate fetchers.
// Each returns an array of items normalized to the unified card shape
// { workId, workType, title, posterUrl, releaseDate, voteAverage }
// and preserves voteAverage as the rating key fed into the percentile helper.
// A fetcher that's been skipped (mood has `null` for its type) returns [].
// A fetcher that throws is handled by the Promise.allSettled branch above.
//
// Mood × user-prefs merge: each fetcher intersects mood genres with the
// user's rating-history top genres (when available). Intersection non-empty
// → that's the discover query. Intersection empty → fall back to mood
// alone, so the user's explicit current intent never gets overridden by
// long-run history. Below the sample-size threshold, prefs is null and
// the intersection step is a no-op (mood-only behavior, same as before).
// ───────────────────────────────────────────────────────────────

async function fetchMovieCandidates(moodEntry, userId, prefs) {
  const moodGenres = moodEntry.movieGenreIds;
  if (!moodGenres || moodGenres.length === 0) return [];

  const userGenres = prefs?.movie?.topGenres ?? [];
  const intersection = moodGenres.filter((id) => userGenres.includes(id));
  const targetGenreIds = intersection.length > 0 ? intersection : moodGenres;

  const [data, engagedIds] = await Promise.all([
    tmdbService.discoverByGenres({ genreIds: targetGenreIds, page: 1 }),
    getUserEngagedMovieIds(userId),
  ]);
  const raw = data.results ?? [];
  return raw
    .filter((m) => !engagedIds.has(m.id))
    .slice(0, PER_PROVIDER_FETCH)
    .map((m) => ({
      workId: String(m.id),
      workType: 'movie',
      title: m.title ?? '',
      posterUrl: m.poster_path ? `${TMDB_IMG_BASE}${m.poster_path}` : null,
      releaseDate: m.release_date ?? null,
      voteAverage: typeof m.vote_average === 'number' ? m.vote_average : null,
    }));
}

async function fetchTvCandidates(moodEntry, _userId, prefs) {
  const moodGenres = moodEntry.tvGenreIds;
  if (!moodGenres || moodGenres.length === 0) return [];

  const userGenres = prefs?.tv?.topGenres ?? [];
  const intersection = moodGenres.filter((id) => userGenres.includes(id));
  const targetGenres = intersection.length > 0 ? intersection : moodGenres;

  // TMDB TV discover takes a single genre id via the existing helper.
  // When the brief gives multi-ids in future, iterate.
  const data = await tmdbService.getTvByGenre(targetGenres[0], 1);
  const raw = data.results ?? [];
  return raw.slice(0, PER_PROVIDER_FETCH).map((t) => ({
    workId: String(t.id),
    workType: 'tv',
    title: t.name ?? t.original_name ?? '',
    posterUrl: t.poster_path ? `${TMDB_IMG_BASE}${t.poster_path}` : null,
    releaseDate: t.first_air_date ?? null,
    voteAverage: typeof t.vote_average === 'number' ? t.vote_average : null,
  }));
}

async function fetchAnimeCandidates(moodEntry, _userId, prefs) {
  const moodGenres = moodEntry.animeGenreIds;
  if (!moodGenres || moodGenres.length === 0) return [];

  const userGenres = prefs?.anime?.topGenres ?? [];
  const intersection = moodGenres.filter((id) => userGenres.includes(id));
  const targetGenres = intersection.length > 0 ? intersection : moodGenres;

  const data = await animeService.getByGenre(targetGenres[0], 1);
  const raw = Array.isArray(data?.data) ? data.data : [];
  return raw.slice(0, PER_PROVIDER_FETCH).map((a) => ({
    workId: String(a.mal_id),
    workType: 'anime',
    title: a.title_english ?? a.title ?? '',
    posterUrl: a.images?.jpg?.large_image_url ?? null,
    releaseDate: typeof a.aired?.from === 'string' ? a.aired.from.slice(0, 10) : null,
    voteAverage: typeof a.score === 'number' ? a.score : null,
  }));
}

async function fetchBookCandidates(moodEntry) {
  // Books unchanged: mood map gives a single subject string per mood, so
  // there's no list to intersect against user's top categories. Prefs are
  // still computed by userTasteService for symmetry but unused here.
  const subject = moodEntry.bookSubject;
  if (!subject) return [];
  const data = await booksService.getBySubject(subject);
  const raw = Array.isArray(data?.items) ? data.items : [];
  return raw.slice(0, PER_PROVIDER_FETCH).map((b) => {
    const v = b.volumeInfo ?? {};
    const img = v.imageLinks ?? null;
    const posterUrl =
      (img?.large ?? img?.medium ?? img?.thumbnail ?? img?.smallThumbnail ?? null)
        ?.replace(/^http:\/\//, 'https://') ?? null;
    return {
      workId: String(b.id),
      workType: 'book',
      title: v.title ?? '',
      posterUrl,
      releaseDate: typeof v.publishedDate === 'string' ? v.publishedDate : null,
      voteAverage: typeof v.averageRating === 'number' ? v.averageRating : null,
    };
  });
}

// ───────────────────────────────────────────────────────────────
// Controller
// ───────────────────────────────────────────────────────────────

const fetcherByWorkType = {
  movie: (moodEntry, userId, prefs) => fetchMovieCandidates(moodEntry, userId, prefs),
  tv:    (moodEntry, userId, prefs) => fetchTvCandidates(moodEntry, userId, prefs),
  anime: (moodEntry, userId, prefs) => fetchAnimeCandidates(moodEntry, userId, prefs),
  book:  (moodEntry)                => fetchBookCandidates(moodEntry),
};

export async function getMoodRecommendation(req, res, next) {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const { mood, workType } = req.body;
    const userId = req.user._id;
    const moodEntry = moodMap[mood];

    const prefs = await userTasteService.getGenrePreferences(userId);

    let candidates;
    try {
      candidates = await fetcherByWorkType[workType](moodEntry, userId, prefs);
    } catch (err) {
      // Provider-side failure (429, 5xx, network). Return 200 with an
      // error marker so the frontend can render the empty state without
      // treating it as a client bug.
      console.warn(
        `[recommend] provider "${workType}" failed for mood "${mood}" — `
        + `returning empty: ${err?.message ?? err}`
      );
      return res.json({ items: [], error: 'provider_failed' });
    }

    // Rank within the single provider's candidate pool. Items with a null
    // percentile (e.g. books without averageRating) drop out here.
    const ranked = percentileRankWithinProvider(candidates, 'voteAverage')
      .filter((item) => item._percentileRank !== null);

    ranked.sort((a, b) => {
      if (b._percentileRank !== a._percentileRank) {
        return b._percentileRank - a._percentileRank;
      }
      return (b.voteAverage ?? 0) - (a.voteAverage ?? 0);
    });

    // App-wide wire shape: snake_case TMDB-style keys + `id`. The recommender
    // is the one endpoint that used to emit camelCase + `workId`; normalizing
    // here means MovieCard reads the response directly with no boundary mapper.
    const top = ranked.slice(0, TARGET_RESULTS).map((item) => ({
      id: item.workId,
      workType: item.workType,
      title: item.title,
      poster_url: item.posterUrl,
      release_date: item.releaseDate,
      vote_average: item.voteAverage,
      percentile_rank: item._percentileRank,
    }));

    const prefsApplied = prefs?.[workType] != null;
    console.log(
      `[recommend] mood="${mood}" workType="${workType}" prefsApplied=${prefsApplied} `
      + `returned ${top.length} items`
    );

    res.json({ items: top });
  } catch (err) {
    next(err);
  }
}
