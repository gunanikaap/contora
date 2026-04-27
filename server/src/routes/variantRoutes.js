import { Router } from 'express';
import { body, query, param } from 'express-validator';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  createVariant,
  listVariantsForWork,
  listMyVariants,
  updateVariant,
  deleteVariant,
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

export default router;
