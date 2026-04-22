import { Router } from 'express';
import { body } from 'express-validator';
import { requireAuth } from '../middleware/auth.js';
import { getMoodRecommendation } from '../controllers/recommendController.js';
import { VALID_MOODS } from '../config/moodMap.js';

const router = Router();

router.post(
  '/',
  requireAuth,
  body('mood').isIn(VALID_MOODS).withMessage('mood must be one of the 8 known mood keys'),
  body('workType').isIn(['movie', 'tv', 'anime', 'book'])
    .withMessage('workType must be one of: movie, tv, anime, book'),
  getMoodRecommendation
);

export default router;
