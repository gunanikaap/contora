import { Router } from 'express';
import { body, query, param } from 'express-validator';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  createVariant,
  listVariantsForWork,
  listMyVariants,
  listCommunity,
  updateVariant,
  deleteVariant,
  reportVariant,
} from '../controllers/variantController.js';

const router = Router();

const WORK_TYPES = ['movie', 'tv', 'anime', 'book'];

router.post(
  '/',
  requireAuth,
  validate([
    body('workType').isIn(WORK_TYPES).withMessage('workType must be one of: movie, tv, anime, book'),
    body('workId').notEmpty().withMessage('workId is required'),
    body('workTitle').isString().isLength({ min: 1, max: 300 })
      .withMessage('workTitle is required (≤ 300 chars)'),
    body('prompt').isString().trim().isLength({ min: 3, max: 200 })
      .withMessage('prompt must be 3–200 characters'),
    body('content').isString().trim().isLength({ min: 10, max: 1500 })
      .withMessage('content must be 10–1500 characters'),
    body('isPublic').optional().isBoolean(),
  ]),
  createVariant
);

router.get(
  '/',
  requireAuth,
  validate([
    query('workType').isIn(WORK_TYPES),
    query('workId').notEmpty(),
  ]),
  listVariantsForWork
);

router.get(
  '/mine',
  requireAuth,
  validate([
    query('page').optional().isInt({ min: 1 }),
    query('pageSize').optional().isInt({ min: 1, max: 50 }),
  ]),
  listMyVariants
);

// Mounted before the parametric /:id routes below so 'community' isn't
// swallowed as a variant id.
router.get(
  '/community',
  requireAuth,
  validate([
    query('page').optional().isInt({ min: 1 }),
    query('pageSize').optional().isInt({ min: 1, max: 50 }),
    query('author').optional().isString().trim()
      .isLength({ min: 3, max: 24 })
      .matches(/^[a-zA-Z0-9_]+$/)
      .withMessage('Usernames use letters, numbers, and underscores only.'),
  ]),
  listCommunity
);

router.patch(
  '/:id',
  requireAuth,
  validate([
    param('id').isMongoId().withMessage('Invalid variant id'),
    body('prompt').optional().isString().trim().isLength({ min: 3, max: 200 }),
    body('content').optional().isString().trim().isLength({ min: 10, max: 1500 }),
    body('isPublic').optional().isBoolean(),
  ]),
  updateVariant
);

router.delete(
  '/:id',
  requireAuth,
  validate([
    param('id').isMongoId().withMessage('Invalid variant id'),
  ]),
  deleteVariant
);

router.post(
  '/:id/report',
  requireAuth,
  validate([
    param('id').isMongoId().withMessage('Invalid variant id'),
    body('reason').isIn(['spam', 'offensive', 'hateful', 'sexual', 'other'])
      .withMessage('reason must be one of: spam, offensive, hateful, sexual, other'),
    body('note').optional().isString().trim().isLength({ max: 500 })
      .withMessage('note must be ≤ 500 characters'),
  ]),
  reportVariant
);

export default router;
