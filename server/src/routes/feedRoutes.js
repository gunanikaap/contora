import { Router } from 'express';
import { query } from 'express-validator';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { getFeed } from '../controllers/feedController.js';

const router = Router();

router.get(
  '/',
  requireAuth,
  validate([
    query('cursor').optional().isISO8601(),
    query('limit').optional().isInt({ min: 1, max: 50 }).toInt(),
  ]),
  getFeed
);

export default router;
