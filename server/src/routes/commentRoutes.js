import { Router } from 'express';
import { body, query, param } from 'express-validator';
import { requireAuth, optionalAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { rateLimit } from '../middleware/rateLimit.js';
import {
  createComment,
  listCommentsForWork,
  updateComment,
  deleteComment,
  likeComment,
  unlikeComment,
  reportComment,
} from '../controllers/commentController.js';
import { COMMENT_MAX_LENGTH } from '../config/moderation.js';
import { COMMENT_REPORT_REASONS } from '../models/CommentReport.js';

const router = Router();

const WORK_TYPES = ['movie', 'tv', 'anime', 'book'];

// Public read. optionalAuth so guests get a clean response with likedByMe=false
// across the board, while logged-in viewers get their like-state hydrated.
router.get(
  '/',
  optionalAuth,
  validate([
    query('workType').isIn(WORK_TYPES),
    query('workId').notEmpty(),
    query('cursor').optional().isISO8601().withMessage('cursor must be an ISO 8601 timestamp'),
  ]),
  listCommentsForWork
);

// Create. Rate-limited at 5/min, 30/hour per user. parentId optional;
// when present, controller validates it points to a top-level comment on
// the same work.
router.post(
  '/',
  requireAuth,
  rateLimit({ minute: 5, hour: 30 }),
  validate([
    body('workType').isIn(WORK_TYPES),
    body('workId').notEmpty(),
    body('body')
      .isString()
      .trim()
      .isLength({ min: 1, max: COMMENT_MAX_LENGTH })
      .withMessage(`Comment must be 1–${COMMENT_MAX_LENGTH} characters`),
    body('parentId').optional().isMongoId(),
  ]),
  createComment
);

// Edit own. 5-minute window enforced in controller (403 past it).
router.patch(
  '/:id',
  requireAuth,
  validate([
    param('id').isMongoId(),
    body('body')
      .isString()
      .trim()
      .isLength({ min: 1, max: COMMENT_MAX_LENGTH })
      .withMessage(`Comment must be 1–${COMMENT_MAX_LENGTH} characters`),
  ]),
  updateComment
);

// Delete own. Soft-delete if has replies (tombstone), hard-delete if leaf.
router.delete(
  '/:id',
  requireAuth,
  validate([param('id').isMongoId()]),
  deleteComment
);

// Like / unlike. Both idempotent; count never goes negative.
router.post(
  '/:id/like',
  requireAuth,
  validate([param('id').isMongoId()]),
  likeComment
);
router.delete(
  '/:id/like',
  requireAuth,
  validate([param('id').isMongoId()]),
  unlikeComment
);

// Report. Mirrors Variant report flow exactly — 3-report auto-hide threshold
// from shared moderation config.
router.post(
  '/:id/report',
  requireAuth,
  validate([
    param('id').isMongoId(),
    body('reason').isIn(COMMENT_REPORT_REASONS),
    body('note').optional().isString().isLength({ max: 500 }),
  ]),
  reportComment
);

export default router;
