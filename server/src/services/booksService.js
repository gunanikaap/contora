import axios from 'axios';
import { env } from '../config/env.js';
import { createTtlCache } from '../utils/ttlCache.js';

const BASE_URL = 'https://www.googleapis.com/books/v1';
const MAX_RESULTS = 20;

// Google Books is the most quota-exposed of the three providers — anonymous
// quota is 1000 req/day. Caching here has the largest direct payoff.
// Search is still uncached (per-user query space).
const TTL_30_MIN = 30 * 60 * 1000;
const TTL_60_MIN = 60 * 60 * 1000;
const cache = createTtlCache();

class BooksService {
  constructor() {
    const apiKey = env.GOOGLE_BOOKS_API_KEY;
    // Attach the key as a default axios param so it flows into every
    // outbound query. With a key, the daily quota jumps from the 1000-req
    // anonymous cap to the project's configured limit.
    this.client = axios.create({
      baseURL: BASE_URL,
      params: apiKey ? { key: apiKey } : {},
    });
    if (apiKey) {
      console.log('[books] Google Books authenticated');
    } else {
      console.warn('[books] Google Books API key not set — using anonymous quota (1000 req/day)');
    }
  }

  async _get(path, params = {}) {
    try {
      const { data } = await this.client.get(path, { params });
      return data;
    } catch (err) {
      const status = err.response?.status;
      const message = err.response?.data?.error?.message ?? err.message;
      const wrapped = new Error(`Google Books error ${status ?? 'unknown'}: ${message}`);
      // Surface 404 to the global error middleware so the frontend's State A
      // ("Couldn't find this book") fires on invalid volume ids rather than
      // the generic State B retry pattern. Mirrors tmdbService.
      if (err.response?.status === 404) wrapped.status = 404;
      throw wrapped;
    }
  }

  async getNewReleases() {
    const key = 'newReleases';
    const cached = cache.get(key);
    if (cached) return cached;
    const data = await this._get('/volumes', {
      q: 'subject:fiction',
      orderBy: 'newest',
      maxResults: MAX_RESULTS,
    });
    if (data?.items?.length > 0) cache.set(key, data, TTL_30_MIN);
    return data;
  }

  async getPopular(maxResults = MAX_RESULTS) {
    const key = `popular:${maxResults}`;
    const cached = cache.get(key);
    if (cached) return cached;
    const data = await this._get('/volumes', {
      q: 'subject:fantasy',
      orderBy: 'relevance',
      maxResults,
    });
    if (data?.items?.length > 0) cache.set(key, data, TTL_30_MIN);
    return data;
  }

  search(query) {
    // Intentionally uncached — per-user queries.
    return this._get('/volumes', { q: query, maxResults: MAX_RESULTS });
  }

  async getBySubject(subject, options = {}) {
    const { startIndex = 0, maxResults = MAX_RESULTS } = options;
    const key = `bySubject:${subject}:${startIndex}:${maxResults}`;
    const cached = cache.get(key);
    if (cached) return cached;
    const data = await this._get('/volumes', {
      q: `subject:${subject}`,
      orderBy: 'relevance',
      startIndex,
      maxResults,
    });
    if (data?.items?.length > 0) cache.set(key, data, TTL_30_MIN);
    return data;
  }

  async getByAuthor(author) {
    const key = `byAuthor:${author}`;
    const cached = cache.get(key);
    if (cached) return cached;
    const data = await this._get('/volumes', {
      q: `inauthor:"${author}"`,
      orderBy: 'relevance',
      maxResults: MAX_RESULTS,
    });
    if (data?.items?.length > 0) cache.set(key, data, TTL_30_MIN);
    return data;
  }

  async getDetails(volumeId) {
    const key = `details:${volumeId}`;
    const cached = cache.get(key);
    if (cached) return cached;
    const data = await this._get(`/volumes/${encodeURIComponent(volumeId)}`);
    if (data) cache.set(key, data, TTL_60_MIN);
    return data;
  }
}

export default new BooksService();
