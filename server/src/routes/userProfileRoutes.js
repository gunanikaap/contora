import { Router } from 'express';
import { param, query } from 'express-validator';
import { optionalAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { resolveUsername } from '../controllers/followController.js';
import { getProfileByUsername } from '../controllers/userProfileController.js';

const router = Router();

// Username param rules mirror followRoutes.js: 3-24 chars, alphanumeric +
// underscore. Validator runs before resolveUsername so a malformed param
// 400s without a DB lookup. The optional ?page= query drives the load-more
// pager on the ratings grid; .toInt() coerces the string to a number so
// the controller can pass it straight to the repository.
const usernameChain = validate([
  param('username')
    .isString()
    .trim()
    .isLength({ min: 3, max: 24 })
    .matches(/^[a-zA-Z0-9_]+$/),
  query('page').optional().isInt({ min: 1 }).toInt(),
]);

// Public read endpoint. Logged-in viewers get isFollowing/isMe relative
// to the target. Guests get isFollowing: false / isMe: false.
router.get(
  '/:username/profile',
  optionalAuth,
  usernameChain,
  resolveUsername,
  getProfileByUsername
);

export default router;
