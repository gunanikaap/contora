import axios from 'axios';
import { createTtlCache } from '../utils/ttlCache.js';

const BASE_URL = 'https://api.jikan.moe/v4';
const MAX_CONCURRENT = 2;
const SPACING_MS = 400;
const JITTER_MS = 50;
const RETRY_DELAY_MS = 1500;

// Cache hits short-circuit the rate-limit queue entirely, which is the
// biggest win here — Jikan's 3 req/sec cap is the tightest of the three
// providers. Search uncached (per-user); person delegated to personService.
const TTL_30_MIN = 30 * 60 * 1000;
const TTL_60_MIN = 60 * 60 * 1000;
const cache = createTtlCache();

class AnimeService {
  constructor() {
    this.client = axios.create({ baseURL: BASE_URL });
    this._genreCache = null;
    this._queue = [];
    this._inFlight = 0;
    this._lastDispatchAt = 0;
  }

  _schedule() {
    if (this._inFlight >= MAX_CONCURRENT) return;
    if (this._queue.length === 0) return;
    const jitter = (Math.random() * 2 - 1) * JITTER_MS;
    const wait = Math.max(0, this._lastDispatchAt + SPACING_MS + jitter - Date.now());
    if (wait > 0) {
      setTimeout(() => this._schedule(), wait);
      return;
    }
    const job = this._queue.shift();
    this._inFlight += 1;
    this._lastDispatchAt = Date.now();
    job.run().then(job.resolve, job.reject).finally(() => {
      this._inFlight -= 1;
      this._schedule();
    });
    this._schedule();
  }

  _enqueue(runFn) {
    return new Promise((resolve, reject) => {
      this._queue.push({ run: runFn, resolve, reject });
      this._schedule();
    });
  }

  async _get(path, params = {}) {
    const runOnce = async () => {
      const { data } = await this.client.get(path, { params });
      return data;
    };

    const attempt = async (retriesLeft) => {
      try {
        return await runOnce();
      } catch (err) {
        const status = err.response?.status;
        if (status === 429 && retriesLeft > 0) {
          await new Promise((r) => setTimeout(r, RETRY_DELAY_MS));
          return attempt(retriesLeft - 1);
        }
        const message = err.response?.data?.message ?? err.message;
        const wrapped = new Error(`Jikan error ${status ?? 'unknown'}: ${message}`);
        // Surface 404 to the global error middleware so the frontend's State A
        // ("Couldn't find this anime") fires on invalid mal_ids rather than
        // the generic State B retry pattern. Mirrors tmdbService.
        if (err.response?.status === 404) wrapped.status = 404;
        throw wrapped;
      }
    };

    return this._enqueue(() => attempt(1));
  }

  async getTrending(page = 1) {
    const key = `trending:${page}`;
    const cached = cache.get(key);
    if (cached) return cached;
    const data = await this._get('/seasons/now', { page });
    if (data?.data?.length > 0) cache.set(key, data, TTL_30_MIN);
    return data;
  }

  async getTopRated(page = 1) {
    const key = `topRated:${page}`;
    const cached = cache.get(key);
    if (cached) return cached;
    const data = await this._get('/top/anime', { page });
    if (data?.data?.length > 0) cache.set(key, data, TTL_30_MIN);
    return data;
  }

  search(query, page = 1) {
    // Intentionally uncached — per-user queries.
    return this._get('/anime', { q: query, limit: 20, page });
  }

  async getByGenre(genreId, page = 1) {
    const key = `byGenre:${genreId}:${page}`;
    const cached = cache.get(key);
    if (cached) return cached;
    const data = await this._get('/anime', { genres: genreId, page });
    if (data?.data?.length > 0) cache.set(key, data, TTL_30_MIN);
    return data;
  }

  async getDetails(animeId) {
    const key = `details:${animeId}`;
    const cached = cache.get(key);
    if (cached) return cached;
    const data = await this._get(`/anime/${animeId}/full`);
    if (data?.data) cache.set(key, data, TTL_60_MIN);
    return data;
  }

  async getRecommendations(animeId) {
    const key = `recommendations:${animeId}`;
    const cached = cache.get(key);
    if (cached) return cached;
    const data = await this._get(`/anime/${animeId}/recommendations`);
    if (data?.data?.length > 0) cache.set(key, data, TTL_60_MIN);
    return data;
  }

  // Jikan's /full endpoint does NOT include staff; fetch separately. The
  // cache here is the biggest single relief for Jikan throughput — the
  // staff endpoint was identified in an earlier audit as the costliest
  // detail-page companion call.
  async getStaff(animeId) {
    const key = `staff:${animeId}`;
    const cached = cache.get(key);
    if (cached) return cached;
    const data = await this._get(`/anime/${animeId}/staff`);
    if (data?.data?.length > 0) cache.set(key, data, TTL_60_MIN);
    return data;
  }

  // Person endpoint — bio + anime list in one call.
  getPerson(personId) {
    return this._get(`/people/${personId}/full`);
  }

  async getGenres() {
    if (this._genreCache) return this._genreCache;
    const data = await this._get('/genres/anime');
    this._genreCache = data;
    return data;
  }
}

export default new AnimeService();
