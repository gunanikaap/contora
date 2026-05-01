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
const POOL_SIZE_FILTERED = 30;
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

async function fetchMovieCandidates(moodEntry, userId, prefs, options = {}) {
  const moodGenres = moodEntry.movieGenreIds;
  if (!moodGenres || moodGenres.length === 0) return [];

  const userGenres = prefs?.movie?.topGenres ?? [];
  const intersection = moodGenres.filter((id) => userGenres.includes(id));
  const targetGenreIds = intersection.length > 0 ? intersection : moodGenres;

  // Multi-page fan-out for the filtered case — TMDB's with_watch_providers
  // narrows the result space, so a single page often comes back with too
  // few mood-matching streamables. pages defaults to 1 for parity with the
  // previous unfiltered behavior.
  const { watchProviderParam = null, watchRegion = null, pages = 1 } = options;

  const fetches = Array.from({ length: pages }, (_, i) =>
    tmdbService.discoverByGenres({
      genreIds: targetGenreIds,
      page: i + 1,
      withWatchProviders: watchProviderParam,
      watchRegion: watchProviderParam ? watchRegion : null,
    })
  );
  const [settled, engagedIds] = await Promise.all([
    Promise.allSettled(fetches),
    getUserEngagedMovieIds(userId),
  ]);

  const merged = [];
  const seen = new Set();
  for (const result of settled) {
    if (result.status !== 'fulfilled') continue;
    for (const m of (result.value?.results ?? [])) {
      if (seen.has(m.id)) continue;
      if (engagedIds.has(m.id)) continue;
      seen.add(m.id);
      merged.push(m);
    }
  }

  return merged
    .slice(0, PER_PROVIDER_FETCH * pages)
    .map((m) => ({
      workId: String(m.id),
      workType: 'movie',
      title: m.title ?? '',
      posterUrl: m.poster_path ? `${TMDB_IMG_BASE}${m.poster_path}` : null,
      releaseDate: m.release_date ?? null,
      voteAverage: typeof m.vote_average === 'number' ? m.vote_average : null,
    }));
}

async function fetchTvCandidates(moodEntry, _userId, prefs, options = {}) {
  const moodGenres = moodEntry.tvGenreIds;
  if (!moodGenres || moodGenres.length === 0) return [];

  const userGenres = prefs?.tv?.topGenres ?? [];
  const intersection = moodGenres.filter((id) => userGenres.includes(id));
  const targetGenres = intersection.length > 0 ? intersection : moodGenres;

  // Consolidated to discoverTvByGenres for both filtered and unfiltered
  // calls (the previous getTvByGenre handled only the unfiltered single-
  // genre case). Mood TV genre arrays are mostly single-element today, so
  // the AND-joined multi-genre behavior matches the prior single-id call
  // in practice; future multi-id moods get richer filtering for free.
  const { watchProviderParam = null, watchRegion = null, pages = 1 } = options;

  const fetches = Array.from({ length: pages }, (_, i) =>
    tmdbService.discoverTvByGenres({
      genreIds: targetGenres,
      page: i + 1,
      withWatchProviders: watchProviderParam,
      watchRegion: watchProviderParam ? watchRegion : null,
    })
  );
  const settled = await Promise.allSettled(fetches);

  const merged = [];
  const seen = new Set();
  for (const result of settled) {
    if (result.status !== 'fulfilled') continue;
    for (const t of (result.value?.results ?? [])) {
      if (seen.has(t.id)) continue;
      seen.add(t.id);
      merged.push(t);
    }
  }

  return merged
    .slice(0, PER_PROVIDER_FETCH * pages)
    .map((t) => ({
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
  movie: (moodEntry, userId, prefs, options) => fetchMovieCandidates(moodEntry, userId, prefs, options),
  tv:    (moodEntry, userId, prefs, options) => fetchTvCandidates(moodEntry, userId, prefs, options),
  anime: (moodEntry, userId, prefs)          => fetchAnimeCandidates(moodEntry, userId, prefs),
  book:  (moodEntry)                         => fetchBookCandidates(moodEntry),
};

export async function getMoodRecommendation(req, res, next) {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const { mood, workType } = req.body;
    const subFilter = Boolean(req.body.subFilter);
    const userId = req.user._id;
    const moodEntry = moodMap[mood];

    // Provider filter applies only to TMDB-backed types (movie/tv) and
    // only when the user has at least one subscription configured.
    // No-subs users with the box checked silently fall through to the
    // unfiltered pool — the frontend surfaces the no-subs case to them
    // separately; backend doesn't pretend the filter ran when it didn't.
    const subscribedProviderIds = (req.user.streamingSubscriptions ?? []).map((s) => s.providerId);
    const userRegion = req.user.region ?? 'US';
    const filterApplicable = subFilter
      && subscribedProviderIds.length > 0
      && (workType === 'movie' || workType === 'tv');
    const watchProviderParam = filterApplicable ? subscribedProviderIds.join('|') : null;
    const fetchPages = filterApplicable ? 2 : 1;

    const prefs = await userTasteService.getGenrePreferences(userId);

    let candidates;
    try {
      candidates = await fetcherByWorkType[workType](moodEntry, userId, prefs, {
        watchProviderParam,
        watchRegion: filterApplicable ? userRegion : null,
        pages: fetchPages,
      });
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
    const targetSize = filterApplicable ? POOL_SIZE_FILTERED : TARGET_RESULTS;
    const top = ranked.slice(0, targetSize).map((item) => ({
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
      `[recommend] mood="${mood}" workType="${workType}" `
      + `subFilter=${subFilter} filterApplicable=${filterApplicable} `
      + `prefsApplied=${prefsApplied} returned ${top.length} items`
    );

    res.json({ items: top });
  } catch (err) {
    next(err);
  }
}

// ───────────────────────────────────────────────────────────────
// Comparison-pool builder — assembles an 8-candidate single-type pool
// for the side-by-side Surprise mode (tournament elimination).
//
// Caller chooses the type (?workType=movie|tv|anime|book). Pool is
// built from three parallel slices via Promise.allSettled, drawing
// from the broader TMDB/Jikan/Books catalog rather than trending
// (trending cycles the same popular titles; users want surprise):
//
//   Slice 1 — Preferred-genre. User's top genres (when prefs exist),
//             OR-joined, random page within the first 5. Skipped
//             entirely for zero-prefs users.
//   Slice 2 — Wide-catalog. No genre filter, random page across the
//             first 20, vote-count floor of 50 to skip total
//             obscurities while keeping the catalog vastly wider
//             than trending.
//   Slice 3 — Random-genre. One random pick from the full taxonomy
//             (favored or not), random page within the first 5.
//
// Per-slice try/catch via allSettled means one failed slice doesn't
// sink the pool — wide and random fill in if preferred-genre throws.
// Random page selection per request means repeat clicks produce
// different pools.
//
// Engagement filter (rated + saved-for-later + consumed, scoped to
// the chosen type) is the only hard exclusion. Pool is shuffled and
// capped at POOL_SIZE.
// ───────────────────────────────────────────────────────────────

const POOL_SIZE = 16;
const TMDB_VOTE_COUNT_FLOOR = 50;

// Hardcoded broad subjects for the random-subject slice — Google Books
// has no genre-list endpoint to enumerate from.
const BOOK_SUBJECTS = [
  'fiction', 'nonfiction', 'history', 'science', 'biography',
  'mystery', 'romance', 'fantasy', 'thriller', 'memoir',
  'poetry', 'philosophy',
];

// Subset used for the wide-catalog slice — a smaller set of broad
// subjects gives a wider startIndex window (Google Books has more
// volumes deep in 'fiction' than in 'poetry').
const BOOK_SUBJECTS_WIDE = ['fiction', 'nonfiction', 'history', 'biography', 'mystery'];

const COMPARISON_MAPPERS = {
  movie: (m) => ({
    id: String(m.id),
    workType: 'movie',
    title: m.title ?? '',
    poster_url: m.poster_path ? `${TMDB_IMG_BASE}${m.poster_path}` : null,
    year: typeof m.release_date === 'string' ? m.release_date.slice(0, 4) : null,
    synopsis: m.overview ?? null,
  }),
  tv: (t) => ({
    id: String(t.id),
    workType: 'tv',
    title: t.name ?? t.original_name ?? '',
    poster_url: t.poster_path ? `${TMDB_IMG_BASE}${t.poster_path}` : null,
    year: typeof t.first_air_date === 'string' ? t.first_air_date.slice(0, 4) : null,
    synopsis: t.overview ?? null,
  }),
  anime: (a) => ({
    id: String(a.mal_id),
    workType: 'anime',
    title: a.title_english ?? a.title ?? '',
    poster_url: a.images?.jpg?.large_image_url ?? null,
    year: typeof a.aired?.from === 'string' ? a.aired.from.slice(0, 4) : null,
    synopsis: a.synopsis ?? null,
  }),
  book: (b) => {
    const v = b.volumeInfo ?? {};
    const img = v.imageLinks ?? null;
    const posterUrl =
      (img?.large ?? img?.medium ?? img?.thumbnail ?? img?.smallThumbnail ?? null)
        ?.replace(/^http:\/\//, 'https://') ?? null;
    return {
      id: String(b.id),
      workType: 'book',
      title: v.title ?? '',
      poster_url: posterUrl,
      year: typeof v.publishedDate === 'string' ? v.publishedDate.slice(0, 4) : null,
      synopsis: typeof v.description === 'string' ? v.description : null,
    };
  },
};

function randomPage(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pickOne(arr) {
  return arr.length === 0 ? null : arr[Math.floor(Math.random() * arr.length)];
}

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// ─── Movie slices ──────────────────────────────────────────────
async function sliceMoviePreferredGenre(prefs) {
  const userGenres = prefs?.movie?.topGenres ?? [];
  if (userGenres.length === 0) return [];
  const data = await tmdbService.discoverByGenres({
    genreIds: userGenres,
    page: randomPage(1, 5),
    minVoteCount: TMDB_VOTE_COUNT_FLOOR,
    combine: 'or',
  });
  return (data?.results ?? []).map(COMPARISON_MAPPERS.movie);
}

async function sliceMovieWideCatalog() {
  const data = await tmdbService.discover({
    page: randomPage(1, 20),
    minVoteCount: TMDB_VOTE_COUNT_FLOOR,
  });
  return (data?.results ?? []).map(COMPARISON_MAPPERS.movie);
}

async function sliceMovieRandomGenre() {
  const all = (await tmdbService.getGenres())?.genres ?? [];
  const pick = pickOne(all);
  if (!pick) return [];
  const data = await tmdbService.discoverByGenres({
    genreIds: [pick.id],
    page: randomPage(1, 5),
    minVoteCount: TMDB_VOTE_COUNT_FLOOR,
  });
  return (data?.results ?? []).map(COMPARISON_MAPPERS.movie);
}

// ─── TV slices ─────────────────────────────────────────────────
async function sliceTvPreferredGenre(prefs) {
  const userGenres = prefs?.tv?.topGenres ?? [];
  if (userGenres.length === 0) return [];
  const data = await tmdbService.getTvByGenre(userGenres[0], randomPage(1, 5));
  return (data?.results ?? []).map(COMPARISON_MAPPERS.tv);
}

async function sliceTvWideCatalog() {
  const data = await tmdbService.discoverTv({
    page: randomPage(1, 20),
    minVoteCount: TMDB_VOTE_COUNT_FLOOR,
  });
  return (data?.results ?? []).map(COMPARISON_MAPPERS.tv);
}

async function sliceTvRandomGenre() {
  const all = (await tmdbService.getTvGenres())?.genres ?? [];
  const pick = pickOne(all);
  if (!pick) return [];
  const data = await tmdbService.getTvByGenre(pick.id, randomPage(1, 5));
  return (data?.results ?? []).map(COMPARISON_MAPPERS.tv);
}

// ─── Anime slices ──────────────────────────────────────────────
async function sliceAnimePreferredGenre(prefs) {
  const userGenres = prefs?.anime?.topGenres ?? [];
  if (userGenres.length === 0) return [];
  const pick = pickOne(userGenres);
  const data = await animeService.getByGenre(pick, randomPage(1, 3));
  const items = Array.isArray(data?.data) ? data.data : [];
  return items.map(COMPARISON_MAPPERS.anime);
}

async function sliceAnimeWideCatalog() {
  // Jikan's /top/anime is the closest equivalent to "wide catalog,
  // randomized" — paginates ~25 per page across hundreds of pages.
  const data = await animeService.getTopRated(randomPage(1, 10));
  const items = Array.isArray(data?.data) ? data.data : [];
  return items.map(COMPARISON_MAPPERS.anime);
}

async function sliceAnimeRandomGenre() {
  const all = (await animeService.getGenres())?.data ?? [];
  const pick = pickOne(all);
  if (!pick) return [];
  const data = await animeService.getByGenre(pick.mal_id, 1);
  const items = Array.isArray(data?.data) ? data.data : [];
  return items.map(COMPARISON_MAPPERS.anime);
}

// ─── Book slices ───────────────────────────────────────────────
async function sliceBookPreferredSubject(prefs) {
  const userSubjects = prefs?.book?.topGenres ?? [];
  if (userSubjects.length === 0) return [];
  const pick = pickOne(userSubjects);
  const data = await booksService.getBySubject(String(pick), {
    startIndex: randomPage(0, 40),
    maxResults: 20,
  });
  const items = Array.isArray(data?.items) ? data.items : [];
  return items.map(COMPARISON_MAPPERS.book);
}

async function sliceBookWideCatalog() {
  const subject = pickOne(BOOK_SUBJECTS_WIDE);
  const data = await booksService.getBySubject(subject, {
    startIndex: randomPage(0, 200),
    maxResults: 20,
  });
  const items = Array.isArray(data?.items) ? data.items : [];
  return items.map(COMPARISON_MAPPERS.book);
}

async function sliceBookRandomSubject() {
  const pick = pickOne(BOOK_SUBJECTS);
  const data = await booksService.getBySubject(pick, { maxResults: 20 });
  const items = Array.isArray(data?.items) ? data.items : [];
  return items.map(COMPARISON_MAPPERS.book);
}

// ─── Pool builder ──────────────────────────────────────────────
async function fetchWideCatalogPool(workType, prefs) {
  let slicePromises;
  if (workType === 'movie') {
    slicePromises = [
      sliceMoviePreferredGenre(prefs),
      sliceMovieWideCatalog(),
      sliceMovieRandomGenre(),
    ];
  } else if (workType === 'tv') {
    slicePromises = [
      sliceTvPreferredGenre(prefs),
      sliceTvWideCatalog(),
      sliceTvRandomGenre(),
    ];
  } else if (workType === 'anime') {
    slicePromises = [
      sliceAnimePreferredGenre(prefs),
      sliceAnimeWideCatalog(),
      sliceAnimeRandomGenre(),
    ];
  } else if (workType === 'book') {
    slicePromises = [
      sliceBookPreferredSubject(prefs),
      sliceBookWideCatalog(),
      sliceBookRandomSubject(),
    ];
  } else {
    return [];
  }

  const settled = await Promise.allSettled(slicePromises);
  const labels = ['preferred', 'wide', 'random'];
  const items = [];
  for (let i = 0; i < settled.length; i++) {
    const result = settled[i];
    if (result.status === 'fulfilled') {
      items.push(...result.value);
    } else {
      console.warn(
        `[comparisonPool] ${workType} slice "${labels[i]}" failed: `
        + `${result.reason?.message ?? result.reason}`
      );
    }
  }
  return shuffle(items);
}

export async function getComparisonPool(req, res, next) {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const userId = req.user._id;
    const workType = req.query.workType;

    const [allRatings, savedAll, consumedAll, prefs] = await Promise.all([
      ratingRepository.findByUser(userId),
      savedForLaterRepository.findByUser(userId),
      consumedRepository.findByUser(userId),
      userTasteService.getGenrePreferences(userId),
    ]);

    const engaged = new Set();
    for (const r of allRatings)  if (r.workType === workType) engaged.add(String(r.workId));
    for (const s of savedAll)    if (s.workType === workType) engaged.add(String(s.workId));
    for (const c of consumedAll) if (c.workType === workType) engaged.add(String(c.workId));

    let allCandidates = [];
    try {
      allCandidates = await fetchWideCatalogPool(workType, prefs);
    } catch (err) {
      console.warn(`[comparisonPool] ${workType} fetch failed: ${err?.message ?? err}`);
    }

    const seen = new Set();
    const pool = [];
    for (const item of allCandidates) {
      if (pool.length >= POOL_SIZE) break;
      if (engaged.has(item.id) || seen.has(item.id)) continue;
      seen.add(item.id);
      pool.push(item);
    }

    shuffle(pool);

    res.json({ candidates: pool, partial: pool.length < POOL_SIZE });
  } catch (err) {
    next(err);
  }
}
