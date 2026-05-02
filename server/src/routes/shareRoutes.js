import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import {
  generateYear, revokeYear,
  generateQuote, revokeQuote,
  generateRating, revokeRating,
  generateWatchlist, revokeWatchlist,
  generateWatched, revokeWatched,
  generateRatings, revokeRatings,
  generateProfile, revokeProfile,
  generateQuotesBoard, revokeQuotesBoard,
  generateList, revokeList,
} from '../controllers/shareController.js';

const router = Router();

router.post  ('/year/:year',          requireAuth, generateYear);
router.delete('/year/:year',          requireAuth, revokeYear);
router.post  ('/quote/:quoteId',      requireAuth, generateQuote);
router.delete('/quote/:quoteId',      requireAuth, revokeQuote);
router.post  ('/rating/:ratingId',    requireAuth, generateRating);
router.delete('/rating/:ratingId',    requireAuth, revokeRating);
router.post  ('/watchlist',           requireAuth, generateWatchlist);
router.delete('/watchlist',           requireAuth, revokeWatchlist);
router.post  ('/watched',             requireAuth, generateWatched);
router.delete('/watched',             requireAuth, revokeWatched);
router.post  ('/ratings',             requireAuth, generateRatings);
router.delete('/ratings',             requireAuth, revokeRatings);
router.post  ('/profile',             requireAuth, generateProfile);
router.delete('/profile',             requireAuth, revokeProfile);
router.post  ('/quotes',              requireAuth, generateQuotesBoard);
router.delete('/quotes',              requireAuth, revokeQuotesBoard);
router.post  ('/list/:listId',        requireAuth, generateList);
router.delete('/list/:listId',        requireAuth, revokeList);

export default router;
