import { Router } from 'express';
import { requireAuth, optionalAuth } from '../middleware/auth.js';
import {
  rateMovie,
  rateMovieValidation,
  updateNote,
  updateNoteValidation,
  unrateMovie,
  unrateByWork,
  getMyRatings,
  getMovieRating,
  getMyRatingForMovie,
  getWorkRating,
  getMyRatingForWork,
} from '../controllers/ratingController.js';

const router = Router();

router.post('/', requireAuth, ...rateMovieValidation, rateMovie);

// Note-only update on an existing rating
router.patch('/:workType/:workId/note', requireAuth, ...updateNoteValidation, updateNote);

// New canonical delete by workType + workId
router.delete('/:workType/:workId', requireAuth, unrateByWork);

// Legacy delete by numeric movieId — kept for backward compat
router.delete('/:movieId', requireAuth, unrateMovie);

router.get('/me', requireAuth, getMyRatings);

// Route-ordering invariant: the legacy /movie/:movieId[/mine] routes below MUST
// stay registered BEFORE the polymorphic /:workType/:workId[/mine] routes that
// follow. Both patterns have the same segment count, so Express resolves by
// registration order. Reversing them would route /ratings/movie/123 through the
// polymorphic handler (which matches on workType+workId strings) and break
// reads for any legacy Rating document that only has a numeric movieId.
router.get('/movie/:movieId', optionalAuth, getMovieRating);
router.get('/movie/:movieId/mine', requireAuth, getMyRatingForMovie);

// Polymorphic canonical lookups (Phase 2+)
router.get('/:workType/:workId', optionalAuth, getWorkRating);
router.get('/:workType/:workId/mine', requireAuth, getMyRatingForWork);

export default router;
