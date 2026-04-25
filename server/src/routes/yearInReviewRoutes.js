import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { getYearInReview } from '../controllers/yearInReviewController.js';

const router = Router();

router.get('/:year', requireAuth, getYearInReview);

export default router;
