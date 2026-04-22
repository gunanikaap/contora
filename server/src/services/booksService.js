import axios from 'axios';
import { env } from '../config/env.js';

const BASE_URL = 'https://www.googleapis.com/books/v1';
const MAX_RESULTS = 20;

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
      throw new Error(`Google Books error ${status ?? 'unknown'}: ${message}`);
    }
  }

  getNewReleases() {
    return this._get('/volumes', {
      q: 'subject:fiction',
      orderBy: 'newest',
      maxResults: MAX_RESULTS,
    });
  }

  getPopular() {
    return this._get('/volumes', {
      q: 'subject:fantasy',
      orderBy: 'relevance',
      maxResults: MAX_RESULTS,
    });
  }

  search(query) {
    return this._get('/volumes', { q: query, maxResults: MAX_RESULTS });
  }

  getBySubject(subject) {
    return this._get('/volumes', {
      q: `subject:${subject}`,
      orderBy: 'relevance',
      maxResults: MAX_RESULTS,
    });
  }

  getByAuthor(author) {
    return this._get('/volumes', {
      q: `inauthor:"${author}"`,
      orderBy: 'relevance',
      maxResults: MAX_RESULTS,
    });
  }

  getDetails(volumeId) {
    return this._get(`/volumes/${encodeURIComponent(volumeId)}`);
  }
}

export default new BooksService();
