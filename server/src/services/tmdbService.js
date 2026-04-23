import axios from 'axios';
import { env } from '../config/env.js';

const TMDB_PROFILE_BASE = 'https://image.tmdb.org/t/p/w185';
const TMDB_CREW_JOBS = new Set(['Director', 'Writer', 'Screenplay']);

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
      throw new Error(`TMDB error ${status}: ${message}`);
    }
  }

  getTrending() {
    return this._get('/trending/movie/week');
  }

  search(query, page = 1) {
    return this._get('/search/movie', { query, page });
  }

  getByGenre(genreId, page = 1) {
    return this._get('/discover/movie', { with_genres: genreId, page });
  }

  getDetails(movieId) {
    return this._get(`/movie/${movieId}`, { append_to_response: 'videos,credits' });
  }

  async getWatchProviders(movieId) {
    const data = await this._get(`/movie/${movieId}/watch/providers`);
    return data.results ?? {};
  }

  async getGenres() {
    if (this._genreCache) return this._genreCache;
    const data = await this._get('/genre/movie/list');
    this._genreCache = data;
    return data;
  }

  getMovieGenres(movieId) {
    return this._get(`/movie/${movieId}`);
  }

  getReleaseDates(movieId) {
    return this._get(`/movie/${movieId}/release_dates`);
  }

  getRecommendations(movieId) {
    return this._get(`/movie/${movieId}/recommendations`);
  }

  getTvRecommendations(tvId) {
    return this._get(`/tv/${tvId}/recommendations`);
  }

  discoverByGenres({ genreIds, page = 1, minVoteCount = 100 }) {
    return this._get('/discover/movie', {
      with_genres: genreIds.join(','),
      sort_by: 'popularity.desc',
      'vote_count.gte': minVoteCount,
      page,
    });
  }

  // TV methods (Phase 2)
  getTrendingTv() {
    return this._get('/trending/tv/week');
  }

  getPopularTv(page = 1) {
    return this._get('/tv/popular', { page });
  }

  getTopRatedTv(page = 1) {
    return this._get('/tv/top_rated', { page });
  }

  searchTv(query, page = 1) {
    return this._get('/search/tv', { query, page });
  }

  getTvByGenre(genreId, page = 1) {
    return this._get('/discover/tv', { with_genres: genreId, page });
  }

  getTvDetails(tvId) {
    return this._get(`/tv/${tvId}`, { append_to_response: 'videos,credits' });
  }

  async getTvWatchProviders(tvId) {
    const data = await this._get(`/tv/${tvId}/watch/providers`);
    return data.results ?? {};
  }

  getTvContentRatings(tvId) {
    return this._get(`/tv/${tvId}/content_ratings`);
  }

  async getTvGenres() {
    if (this._tvGenreCache) return this._tvGenreCache;
    const data = await this._get('/genre/tv/list');
    this._tvGenreCache = data;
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
