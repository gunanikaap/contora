import { Router } from 'express';
import { requireAuth, optionalAuth } from '../middleware/auth.js';
import {
  rateMovie,
  rateMovieValidation,
  unrateMovie,
  getMyRatings,
  getMovieRating,
  getMyRatingForMovie,
} from '../controllers/ratingController.js';

const router = Router();

router.post('/', requireAuth, ...rateMovieValidation, rateMovie);
router.delete('/:movieId', requireAuth, unrateMovie);
router.get('/me', requireAuth, getMyRatings);
router.get('/movie/:movieId', optionalAuth, getMovieRating);
router.get('/movie/:movieId/mine', requireAuth, getMyRatingForMovie);

export default router;
