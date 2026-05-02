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
import {
  adminListFlaggedReplies,
  adminRestoreReply,
  adminDeleteReply,
} from '../controllers/variantReplyController.js';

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

// ─── Variant-reply moderation ──────────────────────────────────────
// Endpoints exist for the future admin UI session; no client consumer
// yet. Auto-hide at 3 reports works server-side regardless.

router.get(
  '/replies/flagged',
  requireAuth,
  requireRole('admin'),
  validate([
    query('page').optional().isInt({ min: 1 }),
    query('pageSize').optional().isInt({ min: 1, max: 50 }),
  ]),
  adminListFlaggedReplies
);

router.post(
  '/replies/:id/restore',
  requireAuth,
  requireRole('admin'),
  validate([param('id').isMongoId()]),
  adminRestoreReply
);

router.delete(
  '/replies/:id',
  requireAuth,
  requireRole('admin'),
  validate([param('id').isMongoId()]),
  adminDeleteReply
);

export default router;
