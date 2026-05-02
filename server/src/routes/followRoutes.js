import { Router } from 'express';
import { param } from 'express-validator';
import { requireAuth, optionalAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  resolveUsername,
  followUser,
  unfollowUser,
  listFollowers,
  listFollowing,
  getFollowStats,
} from '../controllers/followController.js';

const router = Router();

// Username param rules mirror userRoutes.js's PATCH /me chain:
// 3-24 chars, alphanumeric + underscore. Validator runs before
// resolveUsername so a malformed param 400s without a DB lookup.
const usernameChain = [
  param('username')
    .isString()
    .trim()
    .isLength({ min: 3, max: 24 })
    .matches(/^[a-zA-Z0-9_]+$/),
];

// Mutations require auth.
router.post(
  '/:username/follow',
  requireAuth,
  validate(usernameChain),
  resolveUsername,
  followUser
);
router.delete(
  '/:username/follow',
  requireAuth,
  validate(usernameChain),
  resolveUsername,
  unfollowUser
);

// Public read endpoints. optionalAuth populates req.user when the request
// carries a token, so getFollowStats can return isFollowing for the viewer.
router.get(
  '/:username/followers',
  optionalAuth,
  validate(usernameChain),
  resolveUsername,
  listFollowers
);
router.get(
  '/:username/following',
  optionalAuth,
  validate(usernameChain),
  resolveUsername,
  listFollowing
);
router.get(
  '/:username/follow-stats',
  optionalAuth,
  validate(usernameChain),
  resolveUsername,
  getFollowStats
);

export default router;
