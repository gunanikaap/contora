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

// ───────────────────────────────────────────────────────────────
// Comparison-pool builder — assembles an 8-candidate single-type pool
// for the side-by-side Surprise mode (tournament elimination).
//
// Caller chooses the type (?workType=movie|tv|anime|book). Pool is
// built in three tiers; each runs only if the previous tier hasn't
// yet filled POOL_SIZE. Items are dedupe + engagement-filtered as they
// land, so each tier only needs to contribute the deficit.
//
//   Tier 1 — Genre-weighted from the user's top genres for this type.
//            Pages 1+2 in parallel for paginated TMDB/Jikan endpoints
//            so we actually get ~40 raw candidates rather than 20.
//            Skipped entirely when prefs are absent (zero-history users).
//   Tier 2 — Trending fallback. Same multi-page pattern. Books bump
//            maxResults to 40 in a single call. Always runs as top-up
//            when tier 1 falls short (and is the primary source for
//            zero-prefs users since tier 1 returns []).
//   Tier 3 — Random non-favored genres. Picks 3 random genres outside
//            the user's top genres and pulls a fresh page from each.
//            Final defense against engagement-heavy accounts where
//            tiers 1+2 land entirely inside the user's already-engaged
//            set.
//
// Engagement filter is scoped to the chosen type. Pool is shuffled at
// the end. With three-tier defense in depth, partial: true should be
// rare — only when all three tiers combined can't yield 8 unique
// non-engaged works.
// ───────────────────────────────────────────────────────────────

const POOL_SIZE = 8;

// Hardcoded broad subjects for tier 3 books — Google Books has no
// genre-list endpoint to enumerate from.
const BOOK_SUBJECTS = [
  'fiction', 'nonfiction', 'history', 'science', 'biography',
  'mystery', 'romance', 'fantasy', 'thriller', 'memoir',
  'poetry', 'philosophy',
];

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

function pickRandom(arr, n) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, n);
}

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

async function fetchTier1(workType, prefs) {
  const userGenres = prefs?.[workType]?.topGenres ?? [];
  if (userGenres.length === 0) return [];

  if (workType === 'movie') {
    const [p1, p2] = await Promise.all([
      tmdbService.discoverByGenres({ genreIds: userGenres, page: 1, combine: 'or' }),
      tmdbService.discoverByGenres({ genreIds: userGenres, page: 2, combine: 'or' }),
    ]);
    return [...(p1?.results ?? []), ...(p2?.results ?? [])].map(COMPARISON_MAPPERS.movie);
  }
  if (workType === 'tv') {
    const [p1, p2] = await Promise.all([
      tmdbService.getTvByGenre(userGenres[0], 1),
      tmdbService.getTvByGenre(userGenres[0], 2),
    ]);
    return [...(p1?.results ?? []), ...(p2?.results ?? [])].map(COMPARISON_MAPPERS.tv);
  }
  if (workType === 'anime') {
    const [p1, p2] = await Promise.all([
      animeService.getByGenre(userGenres[0], 1),
      animeService.getByGenre(userGenres[0], 2),
    ]);
    const a1 = Array.isArray(p1?.data) ? p1.data : [];
    const a2 = Array.isArray(p2?.data) ? p2.data : [];
    return [...a1, ...a2].map(COMPARISON_MAPPERS.anime);
  }
  if (workType === 'book') {
    const data = await booksService.getBySubject(userGenres[0]);
    const items = Array.isArray(data?.items) ? data.items : [];
    return items.map(COMPARISON_MAPPERS.book);
  }
  return [];
}

async function fetchTier2(workType) {
  if (workType === 'movie') {
    const [p1, p2] = await Promise.all([
      tmdbService.getTrending(1),
      tmdbService.getTrending(2),
    ]);
    return [...(p1?.results ?? []), ...(p2?.results ?? [])].map(COMPARISON_MAPPERS.movie);
  }
  if (workType === 'tv') {
    const [p1, p2] = await Promise.all([
      tmdbService.getTrendingTv(1),
      tmdbService.getTrendingTv(2),
    ]);
    return [...(p1?.results ?? []), ...(p2?.results ?? [])].map(COMPARISON_MAPPERS.tv);
  }
  if (workType === 'anime') {
    const [p1, p2] = await Promise.all([
      animeService.getTrending(1),
      animeService.getTrending(2),
    ]);
    const a1 = Array.isArray(p1?.data) ? p1.data : [];
    const a2 = Array.isArray(p2?.data) ? p2.data : [];
    return [...a1, ...a2].map(COMPARISON_MAPPERS.anime);
  }
  if (workType === 'book') {
    const data = await booksService.getPopular(40);
    const items = Array.isArray(data?.items) ? data.items : [];
    return items.map(COMPARISON_MAPPERS.book);
  }
  return [];
}

async function fetchTier3(workType, prefs) {
  const PICK_N = 3;
  const favoredTopGenres = prefs?.[workType]?.topGenres ?? [];

  if (workType === 'movie') {
    const all = (await tmdbService.getGenres())?.genres ?? [];
    const favored = new Set(favoredTopGenres);
    const unfavored = all.filter((g) => !favored.has(g.id));
    const picks = pickRandom(unfavored, PICK_N);
    if (picks.length === 0) return [];
    const results = await Promise.all(picks.map((g) =>
      tmdbService.discoverByGenres({ genreIds: [g.id], page: 1 })
    ));
    return results.flatMap((r) => r?.results ?? []).map(COMPARISON_MAPPERS.movie);
  }
  if (workType === 'tv') {
    const all = (await tmdbService.getTvGenres())?.genres ?? [];
    const favored = new Set(favoredTopGenres);
    const unfavored = all.filter((g) => !favored.has(g.id));
    const picks = pickRandom(unfavored, PICK_N);
    if (picks.length === 0) return [];
    const results = await Promise.all(picks.map((g) =>
      tmdbService.getTvByGenre(g.id, 1)
    ));
    return results.flatMap((r) => r?.results ?? []).map(COMPARISON_MAPPERS.tv);
  }
  if (workType === 'anime') {
    const all = (await animeService.getGenres())?.data ?? [];
    const favored = new Set(favoredTopGenres);
    const unfavored = all.filter((g) => !favored.has(g.mal_id));
    const picks = pickRandom(unfavored, PICK_N);
    if (picks.length === 0) return [];
    const results = await Promise.all(picks.map((g) =>
      animeService.getByGenre(g.mal_id, 1)
    ));
    return results
      .flatMap((r) => Array.isArray(r?.data) ? r.data : [])
      .map(COMPARISON_MAPPERS.anime);
  }
  if (workType === 'book') {
    const favored = new Set(favoredTopGenres.map((s) => String(s).toLowerCase()));
    const unfavored = BOOK_SUBJECTS.filter((s) => !favored.has(s));
    const picks = pickRandom(unfavored, PICK_N);
    if (picks.length === 0) return [];
    const results = await Promise.all(picks.map((subj) => booksService.getBySubject(subj)));
    return results
      .flatMap((r) => Array.isArray(r?.items) ? r.items : [])
      .map(COMPARISON_MAPPERS.book);
  }
  return [];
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

    const seen = new Set();
    const pool = [];
    function ingest(items) {
      for (const item of items) {
        if (pool.length >= POOL_SIZE) return;
        if (engaged.has(item.id) || seen.has(item.id)) continue;
        seen.add(item.id);
        pool.push(item);
      }
    }

    try {
      ingest(await fetchTier1(workType, prefs));
    } catch (err) {
      console.warn(`[comparisonPool] ${workType} tier1 failed: ${err?.message ?? err}`);
    }

    if (pool.length < POOL_SIZE) {
      try {
        ingest(await fetchTier2(workType));
      } catch (err) {
        console.warn(`[comparisonPool] ${workType} tier2 failed: ${err?.message ?? err}`);
      }
    }

    if (pool.length < POOL_SIZE) {
      try {
        ingest(await fetchTier3(workType, prefs));
      } catch (err) {
        console.warn(`[comparisonPool] ${workType} tier3 failed: ${err?.message ?? err}`);
      }
    }

    shuffle(pool);
    const final = pool.slice(0, POOL_SIZE);

    res.json({ candidates: final, partial: final.length < POOL_SIZE });
  } catch (err) {
    next(err);
  }
}
