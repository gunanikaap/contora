import axios from 'axios';
import { env } from '../config/env.js';
import { createTtlCache } from '../utils/ttlCache.js';

const TMDB_PROFILE_BASE = 'https://image.tmdb.org/t/p/w185';
const TMDB_CREW_JOBS = new Set(['Director', 'Writer', 'Screenplay']);

// Short-TTL for lists that shift hour-to-hour on the provider (trending,
// popular, top-rated, discover, by-genre). Longer TTL for individual works
// which rarely change within a session. Search is intentionally NOT cached
// (per-user queries, infinite key space, low hit rate). Person + credits
// are NOT cached here either — personService caches at a higher level
// (6-hour TTL per provider:id), which subsumes these inner calls.
const TTL_30_MIN = 30 * 60 * 1000;
const TTL_60_MIN = 60 * 60 * 1000;
const cache = createTtlCache();

// Reshape a TMDB movie/tv detail payload (with append_to_response=credits)
// into the uniform { cast: [...], crew: [...] } shape served by /api/<type>/:id.
// Pass { includeCreatedBy: true } for TV — TMDB exposes show creators on the
// top-level `created_by` field, not in the credits.crew array.
export function extractTmdbCredits(rawData, { includeCreatedBy = false } = {}) {
  if (!rawData) return { cast: [], crew: [] };

  const rawCast = Array.isArray(rawData.credits?.cast) ? rawData.credits.cast : [];
  const cast = rawCast
    .slice()
    .sort((a, b) => (a.order ?? Number.MAX_SAFE_INTEGER) - (b.order ?? Number.MAX_SAFE_INTEGER))
    .slice(0, 10)
    .map((m) => ({
      provider: 'tmdb',
      id: m.id,
      name: m.name,
      character: m.character ?? null,
      profileUrl: m.profile_path ? `${TMDB_PROFILE_BASE}${m.profile_path}` : null,
    }));

  const crewByKey = new Map();
  const rawCrew = Array.isArray(rawData.credits?.crew) ? rawData.credits.crew : [];
  for (const m of rawCrew) {
    if (!TMDB_CREW_JOBS.has(m.job)) continue;
    const key = `${m.id}:${m.job}`;
    if (crewByKey.has(key)) continue;
    crewByKey.set(key, {
      provider: 'tmdb',
      id: m.id,
      name: m.name,
      role: m.job,
      profileUrl: m.profile_path ? `${TMDB_PROFILE_BASE}${m.profile_path}` : null,
    });
  }

  if (includeCreatedBy && Array.isArray(rawData.created_by)) {
    for (const c of rawData.created_by) {
      const key = `${c.id}:Creator`;
      if (crewByKey.has(key)) continue;
      crewByKey.set(key, {
        provider: 'tmdb',
        id: c.id,
        name: c.name,
        role: 'Creator',
        profileUrl: c.profile_path ? `${TMDB_PROFILE_BASE}${c.profile_path}` : null,
      });
    }
  }

  return { cast, crew: [...crewByKey.values()] };
}

class TmdbService {
  constructor() {
    this.client = axios.create({
      baseURL: env.TMDB_BASE_URL,
      params: { api_key: env.TMDB_API_KEY },
    });
    this._genreCache = null;
    this._tvGenreCache = null;
  }

  async _get(path, params = {}) {
    try {
      const { data } = await this.client.get(path, { params });
      return data;
    } catch (err) {
      const status = err.response?.status ?? 'unknown';
      const message = err.response?.data?.status_message ?? err.message;
      const wrapped = new Error(`TMDB error ${status}: ${message}`);
      // Surface 404 to the global error middleware so detail-page controllers
      // can return the correct status — letting the frontend's State A
      // ("Couldn't find this film") fire on invalid TMDB ids rather than the
      // generic State B retry pattern. Other statuses still default to 500.
      if (err.response?.status === 404) wrapped.status = 404;
      throw wrapped;
    }
  }

  async getTrending(page = 1) {
    const key = `trending:movie:${page}`;
    const cached = cache.get(key);
    if (cached) return cached;
    const data = await this._get('/trending/movie/week', { page });
    if (data?.results?.length > 0) cache.set(key, data, TTL_30_MIN);
    return data;
  }

  search(query, page = 1) {
    // Intentionally uncached — search keys are per-user queries.
    return this._get('/search/movie', { query, page });
  }

  async getByGenre(genreId, page = 1) {
    const key = `byGenre:movie:${genreId}:${page}`;
    const cached = cache.get(key);
    if (cached) return cached;
    const data = await this._get('/discover/movie', { with_genres: genreId, page });
    if (data?.results?.length > 0) cache.set(key, data, TTL_30_MIN);
    return data;
  }

  async getDetails(movieId) {
    const key = `details:movie:${movieId}`;
    const cached = cache.get(key);
    if (cached) return cached;
    const data = await this._get(`/movie/${movieId}`, { append_to_response: 'videos,credits' });
    if (data) cache.set(key, data, TTL_60_MIN);
    return data;
  }

  async getWatchProviders(movieId) {
    const key = `watchProviders:movie:${movieId}`;
    const cached = cache.get(key);
    if (cached) return cached;
    const data = await this._get(`/movie/${movieId}/watch/providers`);
    const results = data.results ?? {};
    if (Object.keys(results).length > 0) cache.set(key, results, TTL_60_MIN);
    return results;
  }

  async getGenres() {
    if (this._genreCache) return this._genreCache;
    const data = await this._get('/genre/movie/list');
    this._genreCache = data;
    return data;
  }

  getMovieGenres(movieId) {
    // Uncached here — recommendController has its own movieGenreCache Map
    // for this exact path.
    return this._get(`/movie/${movieId}`);
  }

  async getReleaseDates(movieId) {
    const key = `releaseDates:${movieId}`;
    const cached = cache.get(key);
    if (cached) return cached;
    const data = await this._get(`/movie/${movieId}/release_dates`);
    if (data?.results?.length > 0) cache.set(key, data, TTL_60_MIN);
    return data;
  }

  async getRecommendations(movieId) {
    const key = `recommendations:movie:${movieId}`;
    const cached = cache.get(key);
    if (cached) return cached;
    const data = await this._get(`/movie/${movieId}/recommendations`);
    if (data?.results?.length > 0) cache.set(key, data, TTL_60_MIN);
    return data;
  }

  async getTvRecommendations(tvId) {
    const key = `recommendations:tv:${tvId}`;
    const cached = cache.get(key);
    if (cached) return cached;
    const data = await this._get(`/tv/${tvId}/recommendations`);
    if (data?.results?.length > 0) cache.set(key, data, TTL_60_MIN);
    return data;
  }

  async discover({ page = 1, minVoteCount = 100, sortBy = 'popularity.desc' } = {}) {
    const key = `discover-wide:${page}:${minVoteCount}:${sortBy}`;
    const cached = cache.get(key);
    if (cached) return cached;
    const data = await this._get('/discover/movie', {
      page,
      'vote_count.gte': minVoteCount,
      sort_by: sortBy,
    });
    if (data?.results?.length > 0) cache.set(key, data, TTL_30_MIN);
    return data;
  }

  async discoverTv({ page = 1, minVoteCount = 100, sortBy = 'popularity.desc' } = {}) {
    const key = `discoverTv-wide:${page}:${minVoteCount}:${sortBy}`;
    const cached = cache.get(key);
    if (cached) return cached;
    const data = await this._get('/discover/tv', {
      page,
      'vote_count.gte': minVoteCount,
      sort_by: sortBy,
    });
    if (data?.results?.length > 0) cache.set(key, data, TTL_30_MIN);
    return data;
  }

  async discoverByGenres({
    genreIds,
    page = 1,
    minVoteCount = 100,
    combine = 'and',
    withWatchProviders,
    watchRegion,
  }) {
    // TMDB's with_genres uses ',' as AND (must have all listed genres) and
    // '|' as OR (must have any). Default 'and' preserves the curated mood-
    // map behavior; callers passing a wider list (e.g. user-prefs top
    // genres spanning diverse rating history) should pass combine: 'or'
    // to avoid the empty intersection.
    //
    // withWatchProviders + watchRegion are paired — TMDB silently ignores
    // with_watch_providers without watch_region. We require both or
    // neither; passing one alone is a no-op (caller's responsibility).
    const separator = combine === 'or' ? '|' : ',';
    const key = `discover:${[...genreIds].sort().join(',')}:${separator}:${page}:${minVoteCount}:${withWatchProviders ?? '_'}:${watchRegion ?? '_'}`;
    const cached = cache.get(key);
    if (cached) return cached;
    const params = {
      with_genres: genreIds.join(separator),
      sort_by: 'popularity.desc',
      'vote_count.gte': minVoteCount,
      page,
    };
    if (withWatchProviders && watchRegion) {
      params.with_watch_providers = withWatchProviders;
      params.watch_region = watchRegion;
    }
    const data = await this._get('/discover/movie', params);
    if (data?.results?.length > 0) cache.set(key, data, TTL_30_MIN);
    return data;
  }

  // Mirror of discoverByGenres for TV — used by the mood recommender when
  // we need both genre filtering AND optional with_watch_providers. The
  // existing getTvByGenre takes a single genre id and no provider params,
  // so it stays for callers that just want "TV by one genre"; the new
  // method handles the multi-genre / provider-filtered cases.
  async discoverTvByGenres({
    genreIds,
    page = 1,
    minVoteCount = 100,
    combine = 'and',
    withWatchProviders,
    watchRegion,
  }) {
    const separator = combine === 'or' ? '|' : ',';
    const key = `discoverTvByGenres:${[...genreIds].sort().join(',')}:${separator}:${page}:${minVoteCount}:${withWatchProviders ?? '_'}:${watchRegion ?? '_'}`;
    const cached = cache.get(key);
    if (cached) return cached;
    const params = {
      with_genres: genreIds.join(separator),
      sort_by: 'popularity.desc',
      'vote_count.gte': minVoteCount,
      page,
    };
    if (withWatchProviders && watchRegion) {
      params.with_watch_providers = withWatchProviders;
      params.watch_region = watchRegion;
    }
    const data = await this._get('/discover/tv', params);
    if (data?.results?.length > 0) cache.set(key, data, TTL_30_MIN);
    return data;
  }

  // TV methods (Phase 2)
  async getTrendingTv(page = 1) {
    const key = `trending:tv:${page}`;
    const cached = cache.get(key);
    if (cached) return cached;
    const data = await this._get('/trending/tv/week', { page });
    if (data?.results?.length > 0) cache.set(key, data, TTL_30_MIN);
    return data;
  }

  async getPopularTv(page = 1) {
    const key = `popular:tv:${page}`;
    const cached = cache.get(key);
    if (cached) return cached;
    const data = await this._get('/tv/popular', { page });
    if (data?.results?.length > 0) cache.set(key, data, TTL_30_MIN);
    return data;
  }

  async getTopRatedTv(page = 1) {
    const key = `topRated:tv:${page}`;
    const cached = cache.get(key);
    if (cached) return cached;
    const data = await this._get('/tv/top_rated', { page });
    if (data?.results?.length > 0) cache.set(key, data, TTL_30_MIN);
    return data;
  }

  searchTv(query, page = 1) {
    // Intentionally uncached — per-user queries.
    return this._get('/search/tv', { query, page });
  }

  searchPerson(query, page = 1) {
    // Intentionally uncached — per-user queries.
    return this._get('/search/person', { query, page });
  }

  async getTvByGenre(genreId, page = 1) {
    const key = `byGenre:tv:${genreId}:${page}`;
    const cached = cache.get(key);
    if (cached) return cached;
    const data = await this._get('/discover/tv', { with_genres: genreId, page });
    if (data?.results?.length > 0) cache.set(key, data, TTL_30_MIN);
    return data;
  }

  async getTvDetails(tvId) {
    const key = `details:tv:${tvId}`;
    const cached = cache.get(key);
    if (cached) return cached;
    const data = await this._get(`/tv/${tvId}`, { append_to_response: 'videos,credits' });
    if (data) cache.set(key, data, TTL_60_MIN);
    return data;
  }

  async getTvWatchProviders(tvId) {
    const key = `watchProviders:tv:${tvId}`;
    const cached = cache.get(key);
    if (cached) return cached;
    const data = await this._get(`/tv/${tvId}/watch/providers`);
    const results = data.results ?? {};
    if (Object.keys(results).length > 0) cache.set(key, results, TTL_60_MIN);
    return results;
  }

  async getTvContentRatings(tvId) {
    const key = `contentRatings:tv:${tvId}`;
    const cached = cache.get(key);
    if (cached) return cached;
    const data = await this._get(`/tv/${tvId}/content_ratings`);
    if (data?.results?.length > 0) cache.set(key, data, TTL_60_MIN);
    return data;
  }

  async getTvGenres() {
    if (this._tvGenreCache) return this._tvGenreCache;
    const data = await this._get('/genre/tv/list');
    this._tvGenreCache = data;
    return data;
  }

  // Master providers list — used by the streaming-subscriptions UI on Profile.
  // The list rarely changes (services launch/sunset on the order of months),
  // so we cache permanently per region+mediaType. mediaType is 'movie' or 'tv'.
  async getProvidersList({ region, mediaType = 'movie' }) {
    const key = `providersList:${mediaType}:${region}`;
    const cached = cache.get(key);
    if (cached) return cached;
    const data = await this._get(`/watch/providers/${mediaType}`, { watch_region: region });
    if (data?.results?.length > 0) {
      // Effectively permanent — the next list refresh after a server restart
      // is fine. 30 days here just to give it an outer bound.
      cache.set(key, data, 30 * 24 * 60 * 60 * 1000);
    }
    return data;
  }

  // Person (Phase 6 cast/crew commit 2)
  getPerson(personId) {
    return this._get(`/person/${personId}`);
  }

  getPersonCombinedCredits(personId) {
    return this._get(`/person/${personId}/combined_credits`);
  }
}

export default new TmdbService();
