import { Router } from 'express';
import { body, param, query } from 'express-validator';
import { requireAuth, optionalAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { rateLimit } from '../middleware/rateLimit.js';
import {
  listForVariant,
  createReply,
  deleteReply,
  reportReply,
} from '../controllers/variantReplyController.js';
import { COMMENT_MAX_LENGTH } from '../config/moderation.js';
import { VARIANT_REPLY_REPORT_REASONS } from '../models/VariantReplyReport.js';

const router = Router();

// Mounted at /api in server.js. Two URL families share this router because
// the resource has two natural addresses — /variants/:variantId/replies
// for collection ops, /replies/:id for item ops. Single router keeps the
// rate-limit + auth wiring in one file.

// Public list — guests can read replies. optionalAuth so logged-in
// viewers see their own hidden replies (owner banner) while guests see
// only non-hidden.
router.get(
  '/variants/:variantId/replies',
  optionalAuth,
  validate([
    param('variantId').isMongoId(),
    query('page').optional().isInt({ min: 1 }),
    query('pageSize').optional().isInt({ min: 1, max: 50 }),
  ]),
  listForVariant
);

// Create. Rate-limited at the same per-user thresholds as Comments
// (5/min, 30/hour).
router.post(
  '/variants/:variantId/replies',
  requireAuth,
  rateLimit({ minute: 5, hour: 30 }),
  validate([
    param('variantId').isMongoId(),
    body('body')
      .isString()
      .trim()
      .isLength({ min: 1, max: COMMENT_MAX_LENGTH })
      .withMessage(`Reply must be 1–${COMMENT_MAX_LENGTH} characters`),
  ]),
  createReply
);

// Delete own. Hard-delete (no soft-delete tombstone — single-level
// threading means no children to preserve).
router.delete(
  '/replies/:id',
  requireAuth,
  validate([param('id').isMongoId()]),
  deleteReply
);

// Report. Mirrors Comment + Variant report flows — 3-report auto-hide
// threshold from shared moderation config.
router.post(
  '/replies/:id/report',
  requireAuth,
  rateLimit({ minute: 5, hour: 30 }),
  validate([
    param('id').isMongoId(),
    body('reason').isIn(VARIANT_REPLY_REPORT_REASONS),
    body('note').optional().isString().isLength({ max: 500 }),
  ]),
  reportReply
);

export default router;
