import axios from 'axios';

const BASE_URL = 'https://www.googleapis.com/books/v1';
const MAX_RESULTS = 20;

class BooksService {
  constructor() {
    this.client = axios.create({ baseURL: BASE_URL });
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

  getDetails(volumeId) {
    return this._get(`/volumes/${encodeURIComponent(volumeId)}`);
  }
}

export default new BooksService();
