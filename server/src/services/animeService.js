import axios from 'axios';

const BASE_URL = 'https://api.jikan.moe/v4';
const MAX_CONCURRENT = 2;
const SPACING_MS = 400;
const JITTER_MS = 50;
const RETRY_DELAY_MS = 1500;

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
        throw new Error(`Jikan error ${status ?? 'unknown'}: ${message}`);
      }
    };

    return this._enqueue(() => attempt(1));
  }

  getTrending() {
    return this._get('/seasons/now');
  }

  getTopRated(page = 1) {
    return this._get('/top/anime', { page });
  }

  search(query, page = 1) {
    return this._get('/anime', { q: query, limit: 20, page });
  }

  getByGenre(genreId, page = 1) {
    return this._get('/anime', { genres: genreId, page });
  }

  getDetails(animeId) {
    return this._get(`/anime/${animeId}/full`);
  }

  getRecommendations(animeId) {
    return this._get(`/anime/${animeId}/recommendations`);
  }

  // Jikan's /full endpoint does NOT include staff; fetch separately.
  // Throughput note: detail-page load now costs 2 Jikan calls instead of 1.
  // The shared queue (3 req/sec, 400ms spacing) absorbs this; if it becomes
  // hot, consider caching staff per animeId.
  getStaff(animeId) {
    return this._get(`/anime/${animeId}/staff`);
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
