import { Router } from 'express';
import {
  getPublicYear,
  getPublicQuote,
  getPublicRating,
  getPublicWatchlist,
  getPublicWatched,
  getPublicRatingsList,
  getPublicProfile,
  getPublicQuotesBoard,
  getPublicList,
} from '../controllers/publicController.js';

// No auth — these are the read-only public endpoints behind owner-issued
// share tokens. Invalid or revoked tokens 404.
const router = Router();

router.get('/year/:token',      getPublicYear);
router.get('/quote/:token',     getPublicQuote);
router.get('/rating/:token',    getPublicRating);
router.get('/watchlist/:token', getPublicWatchlist);
router.get('/watched/:token',   getPublicWatched);
router.get('/ratings/:token',   getPublicRatingsList);
router.get('/profile/:token',   getPublicProfile);
router.get('/quotes/:token',    getPublicQuotesBoard);
router.get('/list/:token',      getPublicList);

export default router;
