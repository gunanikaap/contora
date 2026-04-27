import { Router } from 'express';
import { body } from 'express-validator';
import passport from 'passport';
import {
  register,
  login,
  me,
  googleCallback,
  verifyEmail,
  resendVerification,
} from '../controllers/authController.js';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.post(
  '/register',
  validate([
    body('email').isEmail().withMessage('Valid email is required'),
    body('username').isLength({ min: 3 }).withMessage('Username must be at least 3 characters'),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  ]),
  register
);

router.post(
  '/login',
  validate([
    body('email').isEmail().withMessage('Valid email is required'),
    body('password').notEmpty().withMessage('Password is required'),
  ]),
  login
);

router.get('/me', requireAuth, me);

// Email verification — both routes are public. /verify-email skips the
// validator so a missing/blank token returns the same {error:'INVALID'}
// shape as a stale or unknown one (plan: no leakage between cases).
router.get('/verify-email', verifyEmail);

router.post(
  '/resend-verification',
  validate([
    body('email').isEmail().withMessage('Valid email is required'),
  ]),
  resendVerification
);

router.get(
  '/google',
  passport.authenticate('google', { scope: ['profile', 'email'], session: false })
);

router.get(
  '/google/callback',
  passport.authenticate('google', { session: false, failureRedirect: '/login' }),
  googleCallback
);

export default router;
