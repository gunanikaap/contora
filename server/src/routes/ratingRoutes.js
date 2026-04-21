import { Router } from 'express';
import { requireAuth, optionalAuth } from '../middleware/auth.js';
import {
  rateMovie,
  rateMovieValidation,
  unrateMovie,
  unrateByWork,
  getMyRatings,
  getMovieRating,
  getMyRatingForMovie,
} from '../controllers/ratingController.js';

const router = Router();

router.post('/', requireAuth, ...rateMovieValidation, rateMovie);

// New canonical delete by workType + workId
router.delete('/:workType/:workId', requireAuth, unrateByWork);

// Legacy delete by numeric movieId — kept for backward compat
router.delete('/:movieId', requireAuth, unrateMovie);

router.get('/me', requireAuth, getMyRatings);
router.get('/movie/:movieId', optionalAuth, getMovieRating);
router.get('/movie/:movieId/mine', requireAuth, getMyRatingForMovie);

export default router;
