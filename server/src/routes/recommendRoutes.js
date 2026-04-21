import { Router } from 'express';
import { body } from 'express-validator';
import { requireAuth } from '../middleware/auth.js';
import { getMoodRecommendation } from '../controllers/recommendController.js';

const VALID_MOODS = [
  'funny', 'feel_good', 'chill', 'romantic',
  'thrilling', 'scary', 'mind_bending', 'adventure',
];

const router = Router();

router.post(
  '/',
  requireAuth,
  body('mood').isIn(VALID_MOODS).withMessage('mood must be one of the 8 known mood keys'),
  getMoodRecommendation
);

export default router;
