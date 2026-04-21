import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import {
  addToWatchlist,
  addToWatchlistValidation,
  removeFromWatchlist,
  getMyWatchlist,
  checkInWatchlist,
} from '../controllers/watchlistController.js';

const router = Router();

router.post('/', requireAuth, ...addToWatchlistValidation, addToWatchlist);
router.delete('/:movieId', requireAuth, removeFromWatchlist);
router.get('/me', requireAuth, getMyWatchlist);
router.get('/contains/:movieId', requireAuth, checkInWatchlist);

export default router;
