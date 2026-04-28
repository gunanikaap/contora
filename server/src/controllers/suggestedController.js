// Cross-type personalized suggestions for the home page's "Suggested for you"
// row. Each of the four workTypes contributes a strict 5-item slot; the row
// is always 4 type-groups in fixed order (movie → tv → anime → book) totaling
// up to 20 items.
//
// Per-type fallback chain:
//   prefs[type] !== null  →  signal-based: fetch candidates by the user's
//                            top genres for that type (via discoverByGenres /
//                            getTvByGenre / getByGenre / getBySubject).
//   prefs[type] === null  →  popularity-based: fetch the same upstream the
//                            home page's per-type Trending row reads from
//                            (getTrending / getTrendingTv / getTrending(anime)
//                            / getNewReleases). Keeps Suggested visually
//                            coherent with the Trending row beneath it.
//
// No cross-type ranking. The strict per-type quota IS the ordering — items
// are concatenated in fixed type-order with no inter-type sort. Within each
// type's slot, items are still percentile-ranked desc so the strongest 5 of
// that pool surface first.
//
// Cold-start guard: if the user has zero total activity (ratings + saved +
// consumed all = 0), return 204 No Content. Frontend dismisses the row.
// Note this is stricter than the Phase A guard (which 204'd on all-prefs-
// null) because hybrid would otherwise fill the row entirely from popularity
// for a fresh user — that's not personalized and shouldn't appear at all.
//
// Cache: in-memory Map<userId, {at, items}> at module scope, 1-hour TTL.
// Resets on server restart. No Redis.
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
const PER_TYPE_QUOTA = 5;
const BOOKS_SUBJECTS_TO_FETCH = 3;
const TMDB_VOTE_COUNT_FLOOR = 100;
const TMDB_IMG_BASE = 'https://image.tmdb.org/t/p/w500';

const cache = new Map();

// ───────────────────────────────────────────────────────────────
// Per-type raw-item → camelCase intermediate mappers. Shared by
// the signal and popularity fetchers so both paths produce items
// in identical shape (downstream percentile-rank and wire mapping
// don't need to know which source produced an item).
// ───────────────────────────────────────────────────────────────

function mapMovieItem(m) {
  return {
    workId: String(m.id),
    workType: 'movie',
    title: m.title ?? '',
    posterUrl: m.poster_path ? `${TMDB_IMG_BASE}${m.poster_path}` : null,
    releaseDate: m.release_date ?? null,
    voteAverage: typeof m.vote_average === 'number' ? m.vote_average : null,
  };
}

function mapTvItem(t) {
  return {
    workId: String(t.id),
    workType: 'tv',
    title: t.name ?? t.original_name ?? '',
    posterUrl: t.poster_path ? `${TMDB_IMG_BASE}${t.poster_path}` : null,
    releaseDate: t.first_air_date ?? null,
    voteAverage: typeof t.vote_average === 'number' ? t.vote_average : null,
  };
}

function mapAnimeItem(a) {
  return {
    workId: String(a.mal_id),
    workType: 'anime',
    title: a.title_english ?? a.title ?? '',
    posterUrl: a.images?.jpg?.large_image_url ?? null,
    releaseDate: typeof a.aired?.from === 'string' ? a.aired.from.slice(0, 10) : null,
    voteAverage: typeof a.score === 'number' ? a.score : null,
  };
}

function mapBookItem(b) {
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
}

// ───────────────────────────────────────────────────────────────
// Signal-based candidate fetchers — used when the user has prefs
// for that type (≥5 high-rated entries).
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
  return raw.slice(0, PER_PROVIDER_FETCH).map(mapMovieItem);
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
        if (!seen.has(id)) seen.set(id, mapTvItem(t));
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
        if (!seen.has(id)) seen.set(id, mapAnimeItem(a));
      }
    } catch (err) {
      console.warn(
        `[suggested] anime genre ${genreId} fetch failed: ${err?.message ?? err}`
      );
    }
  }
  return Array.from(seen.values()).slice(0, PER_PROVIDER_FETCH);
}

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
        if (!b.id || seen.has(String(b.id))) continue;
        seen.set(String(b.id), mapBookItem(b));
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
// Popularity-based candidate fetchers — fallback for types where
// the user has insufficient signal. Each pulls from the same
// upstream the home page's per-type Trending row reads, so the
// Suggested row's popularity-fallback content stays consistent
// with what the user sees in the Trending row directly below.
// Books "popularity" is sourced via getNewReleases since Google
// Books has no native popularity endpoint — same proxy as the
// Books Trending row.
// ───────────────────────────────────────────────────────────────

async function fetchMoviePopularCandidates() {
  const data = await tmdbService.getTrending(1);
  const raw = data?.results ?? [];
  const seen = new Map();
  for (const m of raw) {
    if (m?.id == null) continue;
    const id = String(m.id);
    if (!seen.has(id)) seen.set(id, mapMovieItem(m));
  }
  return Array.from(seen.values()).slice(0, PER_PROVIDER_FETCH);
}

async function fetchTvPopularCandidates() {
  const data = await tmdbService.getTrendingTv(1);
  const raw = data?.results ?? [];
  const seen = new Map();
  for (const t of raw) {
    if (t?.id == null) continue;
    const id = String(t.id);
    if (!seen.has(id)) seen.set(id, mapTvItem(t));
  }
  return Array.from(seen.values()).slice(0, PER_PROVIDER_FETCH);
}

async function fetchAnimePopularCandidates() {
  const data = await animeService.getTrending(1);
  const raw = Array.isArray(data?.data) ? data.data : [];
  const seen = new Map();
  for (const a of raw) {
    if (a?.mal_id == null) continue;
    const id = String(a.mal_id);
    if (!seen.has(id)) seen.set(id, mapAnimeItem(a));
  }
  return Array.from(seen.values()).slice(0, PER_PROVIDER_FETCH);
}

async function fetchBookPopularCandidates() {
  const data = await booksService.getNewReleases();
  const raw = Array.isArray(data?.items) ? data.items : [];
  const seen = new Map();
  for (const b of raw) {
    if (!b?.id) continue;
    const id = String(b.id);
    if (!seen.has(id)) seen.set(id, mapBookItem(b));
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
// shape getMoodRecommendation emits, so MovieCard / WorkCard reads
// both without a boundary mapper.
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

    // 1. Cache hit.
    const hit = cache.get(userId);
    if (hit && Date.now() - hit.at < CACHE_TTL_MS) {
      console.log(`[suggested] cache hit for userId=${userId}`);
      return res.json({ items: hit.items });
    }

    // 2. Cold-start guard: zero total activity → 204. Runs before prefs build
    //    so users with no activity skip the upstream-detail-fetch round-trip
    //    that getGenrePreferences performs.
    const [ratingsCount, savedCount, consumedCount] = await Promise.all([
      ratingRepository.countByUser(req.user._id),
      savedForLaterRepository.countByUser(req.user._id),
      consumedRepository.countByUser(req.user._id),
    ]);
    if (ratingsCount === 0 && savedCount === 0 && consumedCount === 0) {
      console.log(`[suggested] cold start for userId=${userId}`);
      return res.status(204).end();
    }

    // 3. Per-type genre prefs.
    const prefs = await getGenrePreferences(req.user._id);

    // 4. Per-type fetcher selection: signal if prefs exist, else popularity.
    const movieSource = prefs.movie ? 'signal'  : 'popular';
    const tvSource    = prefs.tv    ? 'signal'  : 'popular';
    const animeSource = prefs.anime ? 'signal'  : 'popular';
    const bookSource  = prefs.book  ? 'signal'  : 'popular';

    const [moviesRes, tvRes, animeRes, booksRes] = await Promise.allSettled([
      prefs.movie ? fetchMovieCandidates(prefs.movie.topGenres) : fetchMoviePopularCandidates(),
      prefs.tv    ? fetchTvCandidates(prefs.tv.topGenres)       : fetchTvPopularCandidates(),
      prefs.anime ? fetchAnimeCandidates(prefs.anime.topGenres) : fetchAnimePopularCandidates(),
      prefs.book  ? fetchBookCandidates(prefs.book.topGenres)   : fetchBookPopularCandidates(),
    ]);

    // 5. Extract values, log warnings on rejected.
    const movies = moviesRes.status === 'fulfilled' ? moviesRes.value : [];
    const tv     = tvRes.status     === 'fulfilled' ? tvRes.value     : [];
    const anime  = animeRes.status  === 'fulfilled' ? animeRes.value  : [];
    const books  = booksRes.status  === 'fulfilled' ? booksRes.value  : [];

    if (moviesRes.status === 'rejected') console.warn('[suggested] movie provider failed:', moviesRes.reason?.message ?? moviesRes.reason);
    if (tvRes.status === 'rejected')     console.warn('[suggested] tv provider failed:', tvRes.reason?.message ?? tvRes.reason);
    if (animeRes.status === 'rejected')  console.warn('[suggested] anime provider failed:', animeRes.reason?.message ?? animeRes.reason);
    if (booksRes.status === 'rejected')  console.warn('[suggested] book provider failed:', booksRes.reason?.message ?? booksRes.reason);

    // 6. Engagement filter per type.
    const engaged = await getUserEngagedAcrossAllTypes(req.user._id);
    const filterEngaged = (items, workType) =>
      items.filter((it) => !engaged[workType].has(String(it.workId)));

    const moviesFiltered = filterEngaged(movies, 'movie');
    const tvFiltered     = filterEngaged(tv,     'tv');
    const animeFiltered  = filterEngaged(anime,  'anime');
    const booksFiltered  = filterEngaged(books,  'book');

    // 7. Percentile-rank within each type's pool.
    const moviesRanked = percentileRankWithinProvider(moviesFiltered, 'voteAverage');
    const tvRanked     = percentileRankWithinProvider(tvFiltered,     'voteAverage');
    const animeRanked  = percentileRankWithinProvider(animeFiltered,  'voteAverage');
    const booksRanked  = percentileRankWithinProvider(booksFiltered,  'voteAverage');

    // Sort each pool desc by percentile_rank, with voteAverage as tiebreaker.
    // Null-rank items (no upstream rating, common for Google Books volumes)
    // are kept at the tail of the pool in their original upstream-popularity
    // order — strict 5-per-type quota would otherwise empty the books slot
    // entirely. Diverges from the mood recommender's hard null-filter
    // intentionally; the quota requirement here is what justifies the change.
    const sortPool = (pool) =>
      [...pool].sort((a, b) => {
        const aHasRank = a._percentileRank !== null;
        const bHasRank = b._percentileRank !== null;
        if (aHasRank && !bHasRank) return -1;
        if (!aHasRank && bHasRank) return 1;
        if (!aHasRank && !bHasRank) return 0;
        if (b._percentileRank !== a._percentileRank) {
          return b._percentileRank - a._percentileRank;
        }
        return (b.voteAverage ?? 0) - (a.voteAverage ?? 0);
      });

    const moviesSorted = sortPool(moviesRanked);
    const tvSorted     = sortPool(tvRanked);
    const animeSorted  = sortPool(animeRanked);
    const booksSorted  = sortPool(booksRanked);

    // 8. Per-type quota: top 5 from each. Shortfall accepted (per spec — do
    //    not refill from another type when this type's pool is thin).
    const moviesTop = moviesSorted.slice(0, PER_TYPE_QUOTA);
    const tvTop     = tvSorted.slice(0, PER_TYPE_QUOTA);
    const animeTop  = animeSorted.slice(0, PER_TYPE_QUOTA);
    const booksTop  = booksSorted.slice(0, PER_TYPE_QUOTA);

    // 9. Concat in fixed order — NO cross-type sort.
    const all = [...moviesTop, ...tvTop, ...animeTop, ...booksTop];

    // 10. Wire shape.
    const items = all.map(toWireShape);

    // 11. Cache and return.
    cache.set(userId, { at: Date.now(), items });

    console.log(
      `[suggested] computed ${items.length} items for userId=${userId} `
      + `(movie:${movieSource}=${moviesSorted.length}→${moviesTop.length} `
      + `tv:${tvSource}=${tvSorted.length}→${tvTop.length} `
      + `anime:${animeSource}=${animeSorted.length}→${animeTop.length} `
      + `book:${bookSource}=${booksSorted.length}→${booksTop.length})`
    );

    return res.json({ items });
  } catch (err) {
    next(err);
  }
}
