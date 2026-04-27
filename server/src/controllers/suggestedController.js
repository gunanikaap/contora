// Cross-type personalized suggestions for the home page's "Suggested for you"
// row. Reuses userTasteService for the per-type genre profile (rating-only
// signal, MIN_SAMPLE_SIZE=5 per type), then fetches candidates from each of
// the four providers, percentile-ranks within each pool, and merges the top
// 20 by cross-type rank.
//
// Cache: in-memory Map<userId, {at, items}> at module scope, 1-hour TTL.
// Resets on server restart. No Redis.
//
// Cold-start: when getGenrePreferences returns null for every workType
// (user has < 5 high-rated entries in any type), we 204 — frontend hides
// the row entirely. Per-type cold (e.g. zero anime ratings but plenty of
// movies) just contributes zero anime candidates; the user still sees a
// row of movie/tv/book picks.
//
// Per-provider error isolation: Promise.allSettled means one upstream
// failure (Jikan rate-limit, TMDB 5xx) leaves the other three intact.

import tmdbService from '../services/tmdbService.js';
import animeService from '../services/animeService.js';
import booksService from '../services/booksService.js';
import ratingRepository from '../repositories/ratingRepository.js';
import savedForLaterRepository from '../repositories/savedForLaterRepository.js';
import consumedRepository from '../repositories/consumedRepository.js';
import { getGenrePreferences } from '../services/userTasteService.js';
import { percentileRankWithinProvider } from '../utils/normalize.js';

const CACHE_TTL_MS = 60 * 60 * 1000;
const PER_PROVIDER_FETCH = 12;
const TARGET_RESULTS = 20;
const BOOKS_SUBJECTS_TO_FETCH = 3;
const TMDB_VOTE_COUNT_FLOOR = 100;
const TMDB_IMG_BASE = 'https://image.tmdb.org/t/p/w500';

const cache = new Map();

// ───────────────────────────────────────────────────────────────
// Per-provider candidate fetchers — mirror the field-extraction
// patterns used by recommendController so wire output is identical
// across the two endpoints.
// ───────────────────────────────────────────────────────────────

async function fetchMovieCandidates(topGenres) {
  if (!topGenres || topGenres.length === 0) return [];
  const data = await tmdbService.discoverByGenres({
    genreIds: topGenres,
    page: 1,
    minVoteCount: TMDB_VOTE_COUNT_FLOOR,
    combine: 'or',
  });
  const raw = data?.results ?? [];
  return raw.slice(0, PER_PROVIDER_FETCH).map((m) => ({
    workId: String(m.id),
    workType: 'movie',
    title: m.title ?? '',
    posterUrl: m.poster_path ? `${TMDB_IMG_BASE}${m.poster_path}` : null,
    releaseDate: m.release_date ?? null,
    voteAverage: typeof m.vote_average === 'number' ? m.vote_average : null,
  }));
}

// TMDB TV discover takes a single genre id; iterate top-3, dedupe by id.
async function fetchTvCandidates(topGenres) {
  if (!topGenres || topGenres.length === 0) return [];
  const seen = new Map();
  for (const genreId of topGenres.slice(0, 3)) {
    try {
      const data = await tmdbService.getTvByGenre(genreId, 1);
      const raw = data?.results ?? [];
      for (const t of raw.slice(0, PER_PROVIDER_FETCH)) {
        const id = String(t.id);
        if (seen.has(id)) continue;
        seen.set(id, {
          workId: id,
          workType: 'tv',
          title: t.name ?? t.original_name ?? '',
          posterUrl: t.poster_path ? `${TMDB_IMG_BASE}${t.poster_path}` : null,
          releaseDate: t.first_air_date ?? null,
          voteAverage: typeof t.vote_average === 'number' ? t.vote_average : null,
        });
      }
    } catch (err) {
      console.warn(
        `[suggested] tv genre ${genreId} fetch failed: ${err?.message ?? err}`
      );
    }
  }
  return Array.from(seen.values()).slice(0, PER_PROVIDER_FETCH);
}

async function fetchAnimeCandidates(topGenres) {
  if (!topGenres || topGenres.length === 0) return [];
  const seen = new Map();
  for (const genreId of topGenres.slice(0, 3)) {
    try {
      const data = await animeService.getByGenre(genreId, 1);
      const raw = Array.isArray(data?.data) ? data.data : [];
      for (const a of raw.slice(0, PER_PROVIDER_FETCH)) {
        const id = String(a.mal_id);
        if (seen.has(id)) continue;
        seen.set(id, {
          workId: id,
          workType: 'anime',
          title: a.title_english ?? a.title ?? '',
          posterUrl: a.images?.jpg?.large_image_url ?? null,
          releaseDate: typeof a.aired?.from === 'string' ? a.aired.from.slice(0, 10) : null,
          voteAverage: typeof a.score === 'number' ? a.score : null,
        });
      }
    } catch (err) {
      console.warn(
        `[suggested] anime genre ${genreId} fetch failed: ${err?.message ?? err}`
      );
    }
  }
  return Array.from(seen.values()).slice(0, PER_PROVIDER_FETCH);
}

// Books: iterate the user's top categories (per A1 review decision 4).
// 8 results × 3 subjects = up to 24 candidates, then capped at
// PER_PROVIDER_FETCH after dedupe by volume id.
async function fetchBookCandidates(topSubjects) {
  if (!topSubjects || topSubjects.length === 0) return [];
  const seen = new Map();
  for (const subject of topSubjects.slice(0, BOOKS_SUBJECTS_TO_FETCH)) {
    try {
      const data = await booksService.getBySubject(String(subject), {
        startIndex: 0,
        maxResults: 8,
      });
      const raw = Array.isArray(data?.items) ? data.items : [];
      for (const b of raw) {
        const id = b.id;
        if (!id || seen.has(String(id))) continue;
        const v = b.volumeInfo ?? {};
        const img = v.imageLinks ?? null;
        const posterUrl =
          (img?.large ?? img?.medium ?? img?.thumbnail ?? img?.smallThumbnail ?? null)
            ?.replace(/^http:\/\//, 'https://') ?? null;
        seen.set(String(id), {
          workId: String(id),
          workType: 'book',
          title: v.title ?? '',
          posterUrl,
          releaseDate: typeof v.publishedDate === 'string' ? v.publishedDate : null,
          voteAverage: typeof v.averageRating === 'number' ? v.averageRating : null,
        });
      }
    } catch (err) {
      console.warn(
        `[suggested] book subject "${subject}" fetch failed: ${err?.message ?? err}`
      );
    }
  }
  return Array.from(seen.values()).slice(0, PER_PROVIDER_FETCH);
}

// ───────────────────────────────────────────────────────────────
// Cross-type engagement filter — a single user query against each
// of the three activity stores returns ALL their entries; we
// bucket by workType so per-type filtering is O(1).
// ───────────────────────────────────────────────────────────────

async function getUserEngagedAcrossAllTypes(userId) {
  const [ratings, saved, consumed] = await Promise.all([
    ratingRepository.findByUser(userId),
    savedForLaterRepository.findByUser(userId),
    consumedRepository.findByUser(userId),
  ]);
  const engaged = {
    movie: new Set(),
    tv: new Set(),
    anime: new Set(),
    book: new Set(),
  };
  for (const r of ratings)  if (engaged[r.workType]) engaged[r.workType].add(String(r.workId));
  for (const s of saved)    if (engaged[s.workType]) engaged[s.workType].add(String(s.workId));
  for (const c of consumed) if (engaged[c.workType]) engaged[c.workType].add(String(c.workId));
  return engaged;
}

// ───────────────────────────────────────────────────────────────
// Wire shape — snake_case TMDB-style keys + `id`. Identical to the
// shape getMoodRecommendation emits, so MovieCard reads both
// without a boundary mapper.
// ───────────────────────────────────────────────────────────────

function toWireShape(item) {
  return {
    id: item.workId,
    workType: item.workType,
    title: item.title,
    poster_url: item.posterUrl,
    release_date: item.releaseDate,
    vote_average: item.voteAverage,
    percentile_rank: item._percentileRank,
  };
}

// ───────────────────────────────────────────────────────────────
// Controller
// ───────────────────────────────────────────────────────────────

export async function getSuggested(req, res, next) {
  try {
    const userId = String(req.user._id);

    const hit = cache.get(userId);
    if (hit && Date.now() - hit.at < CACHE_TTL_MS) {
      console.log(`[suggested] cache hit for userId=${userId}`);
      return res.json({ items: hit.items });
    }

    const prefs = await getGenrePreferences(userId);

    const hasAnyPrefs = ['movie', 'tv', 'anime', 'book'].some(
      (type) => prefs[type] !== null
    );
    if (!hasAnyPrefs) {
      console.log(`[suggested] cold start for userId=${userId}`);
      return res.status(204).end();
    }

    const [moviesRes, tvRes, animeRes, booksRes] = await Promise.allSettled([
      prefs.movie ? fetchMovieCandidates(prefs.movie.topGenres) : Promise.resolve([]),
      prefs.tv    ? fetchTvCandidates(prefs.tv.topGenres)       : Promise.resolve([]),
      prefs.anime ? fetchAnimeCandidates(prefs.anime.topGenres) : Promise.resolve([]),
      prefs.book  ? fetchBookCandidates(prefs.book.topGenres)   : Promise.resolve([]),
    ]);

    const movies = moviesRes.status === 'fulfilled' ? moviesRes.value : [];
    const tv     = tvRes.status     === 'fulfilled' ? tvRes.value     : [];
    const anime  = animeRes.status  === 'fulfilled' ? animeRes.value  : [];
    const books  = booksRes.status  === 'fulfilled' ? booksRes.value  : [];

    if (moviesRes.status === 'rejected') console.warn('[suggested] movie provider failed:', moviesRes.reason?.message ?? moviesRes.reason);
    if (tvRes.status === 'rejected')     console.warn('[suggested] tv provider failed:', tvRes.reason?.message ?? tvRes.reason);
    if (animeRes.status === 'rejected')  console.warn('[suggested] anime provider failed:', animeRes.reason?.message ?? animeRes.reason);
    if (booksRes.status === 'rejected')  console.warn('[suggested] book provider failed:', booksRes.reason?.message ?? booksRes.reason);

    const engaged = await getUserEngagedAcrossAllTypes(userId);
    const filterEngaged = (items, workType) =>
      items.filter((it) => !engaged[workType].has(String(it.workId)));

    const moviesFiltered = filterEngaged(movies, 'movie');
    const tvFiltered     = filterEngaged(tv,     'tv');
    const animeFiltered  = filterEngaged(anime,  'anime');
    const booksFiltered  = filterEngaged(books,  'book');

    // Percentile-rank within each provider's pool — see normalize.js for why
    // this normalizes across distinct rating distributions before merging.
    const moviesRanked = percentileRankWithinProvider(moviesFiltered, 'voteAverage');
    const tvRanked     = percentileRankWithinProvider(tvFiltered,     'voteAverage');
    const animeRanked  = percentileRankWithinProvider(animeFiltered,  'voteAverage');
    const booksRanked  = percentileRankWithinProvider(booksFiltered,  'voteAverage');

    const ranked = [...moviesRanked, ...tvRanked, ...animeRanked, ...booksRanked]
      .filter((item) => item._percentileRank !== null)
      .sort((a, b) => {
        if (b._percentileRank !== a._percentileRank) {
          return b._percentileRank - a._percentileRank;
        }
        return (b.voteAverage ?? 0) - (a.voteAverage ?? 0);
      })
      .slice(0, TARGET_RESULTS);

    const items = ranked.map(toWireShape);

    cache.set(userId, { at: Date.now(), items });

    console.log(
      `[suggested] computed ${items.length} items for userId=${userId} `
      + `(movies=${moviesRanked.length}, tv=${tvRanked.length}, `
      + `anime=${animeRanked.length}, books=${booksRanked.length})`
    );

    return res.json({ items });
  } catch (err) {
    next(err);
  }
}
