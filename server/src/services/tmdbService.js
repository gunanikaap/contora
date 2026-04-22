import axios from 'axios';
import { env } from '../config/env.js';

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
}

export default new TmdbService();
