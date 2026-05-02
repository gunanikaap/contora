import axios from 'axios';

// Public-share routes don't require auth; we deliberately use a separate
// axios instance so the standard apiClient's Bearer-token interceptor +
// 401 redirect-to-login don't fire on these reads.
const baseURL = import.meta.env.VITE_API_URL ?? 'http://localhost:5000/api';
const publicClient = axios.create({ baseURL });

export const publicApi = {
  getYear(token)      { return publicClient.get(`/public/year/${token}`); },
  getQuote(token)     { return publicClient.get(`/public/quote/${token}`); },
  getRating(token)    { return publicClient.get(`/public/rating/${token}`); },
  getWatchlist(token) { return publicClient.get(`/public/watchlist/${token}`); },
  getWatched(token)   { return publicClient.get(`/public/watched/${token}`); },
  getRatingsList(token, config = {}) { return publicClient.get(`/public/ratings/${token}`, config); },
  getProfile(token)   { return publicClient.get(`/public/profile/${token}`); },
  getQuotesBoard(token, config = {}) { return publicClient.get(`/public/quotes/${token}`, config); },
  getList(token)      { return publicClient.get(`/public/list/${token}`); },
};
