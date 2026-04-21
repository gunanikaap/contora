import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import {
  getMyWatched,
  markWatched,
  markWatchedValidation,
  removeWatched,
  checkInWatched,
} from '../controllers/watchedController.js';

const router = Router();

router.get('/me', requireAuth, getMyWatched);
router.get('/contains/:movieId', requireAuth, checkInWatched);
router.post('/', requireAuth, ...markWatchedValidation, markWatched);
router.delete('/:movieId', requireAuth, removeWatched);

export default router;
