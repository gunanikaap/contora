import { Router } from 'express';
import { param, query } from 'express-validator';
import { optionalAuth, requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { resolveUsername } from '../controllers/followController.js';
import { getProfileByUsername } from '../controllers/userProfileController.js';
import userRepository from '../repositories/userRepository.js';

const router = Router();

// Inline people-search for the Feed empty state. Mounted before the
// /:username/profile route below so a literal "search" segment isn't
// matched as a username — Express tries routes in registration order.
// requireAuth (not optionalAuth) because the only consumer is the Feed
// page, which itself is auth-gated; no reason to expose user listing
// to guests.
router.get(
  '/search',
  requireAuth,
  validate([
    query('q').isString().trim().isLength({ min: 1, max: 50 }),
  ]),
  async (req, res, next) => {
    try {
      const users = await userRepository.searchByUsername(req.query.q, {
        exclude: req.user._id,
      });
      res.json({ users });
    } catch (err) {
      next(err);
    }
  }
);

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
