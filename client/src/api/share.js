import apiClient from './client.js';

export const shareApi = {
  generateYear(year)        { return apiClient.post(`/share/year/${year}`); },
  revokeYear(year)          { return apiClient.delete(`/share/year/${year}`); },
  generateQuote(quoteId)    { return apiClient.post(`/share/quote/${quoteId}`); },
  revokeQuote(quoteId)      { return apiClient.delete(`/share/quote/${quoteId}`); },
  generateRating(ratingId)  { return apiClient.post(`/share/rating/${ratingId}`); },
  revokeRating(ratingId)    { return apiClient.delete(`/share/rating/${ratingId}`); },
  generateWatchlist()       { return apiClient.post('/share/watchlist'); },
  revokeWatchlist()         { return apiClient.delete('/share/watchlist'); },
  generateWatched()         { return apiClient.post('/share/watched'); },
  revokeWatched()           { return apiClient.delete('/share/watched'); },
  generateRatings()         { return apiClient.post('/share/ratings'); },
  revokeRatings()           { return apiClient.delete('/share/ratings'); },
  generateProfile()         { return apiClient.post('/share/profile'); },
  revokeProfile()           { return apiClient.delete('/share/profile'); },
  generateQuotesBoard()     { return apiClient.post('/share/quotes'); },
  revokeQuotesBoard()       { return apiClient.delete('/share/quotes'); },
  generateList(listId)      { return apiClient.post(`/share/list/${listId}`); },
  revokeList(listId)        { return apiClient.delete(`/share/list/${listId}`); },
};
