import { Router } from 'express';
import { query, param } from 'express-validator';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  adminListFlaggedVariants,
  adminRestoreVariant,
  adminDeleteVariant,
} from '../controllers/variantController.js';
import {
  adminListFlaggedComments,
  adminRestoreComment,
  adminDeleteComment,
} from '../controllers/commentController.js';

const router = Router();

// Every admin endpoint runs requireAuth then requireRole('admin'); 403 from
// the latter if the role check fails.
router.get(
  '/variants/flagged',
  requireAuth,
  requireRole('admin'),
  validate([
    query('page').optional().isInt({ min: 1 }),
    query('pageSize').optional().isInt({ min: 1, max: 50 }),
  ]),
  adminListFlaggedVariants
);

router.post(
  '/variants/:id/restore',
  requireAuth,
  requireRole('admin'),
  validate([param('id').isMongoId()]),
  adminRestoreVariant
);

router.delete(
  '/variants/:id',
  requireAuth,
  requireRole('admin'),
  validate([param('id').isMongoId()]),
  adminDeleteVariant
);

// ─── Comment moderation ────────────────────────────────────────────

router.get(
  '/comments/flagged',
  requireAuth,
  requireRole('admin'),
  validate([
    query('page').optional().isInt({ min: 1 }),
    query('pageSize').optional().isInt({ min: 1, max: 50 }),
  ]),
  adminListFlaggedComments
);

router.post(
  '/comments/:id/restore',
  requireAuth,
  requireRole('admin'),
  validate([param('id').isMongoId()]),
  adminRestoreComment
);

router.delete(
  '/comments/:id',
  requireAuth,
  requireRole('admin'),
  validate([param('id').isMongoId()]),
  adminDeleteComment
);

export default router;
