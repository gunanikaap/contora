import { Router } from 'express';
import { body, query } from 'express-validator';
import { requireAuth } from '../middleware/auth.js';
import { getMoodRecommendation, getComparisonPool } from '../controllers/recommendController.js';
import { getSuggested } from '../controllers/suggestedController.js';
import { VALID_MOODS } from '../config/moodMap.js';

const router = Router();

router.post(
  '/',
  requireAuth,
  body('mood').isIn(VALID_MOODS).withMessage('mood must be one of the 8 known mood keys'),
  body('workType').isIn(['movie', 'tv', 'anime', 'book'])
    .withMessage('workType must be one of: movie, tv, anime, book'),
  body('subFilter').optional().isBoolean()
    .withMessage('subFilter must be a boolean'),
  getMoodRecommendation
);

router.get(
  '/comparison-pool',
  requireAuth,
  query('workType').isIn(['movie', 'tv', 'anime', 'book'])
    .withMessage('workType must be one of: movie, tv, anime, book'),
  getComparisonPool
);

router.get('/suggested', requireAuth, getSuggested);

export default router;
