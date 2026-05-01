import { Router } from 'express';
import { body } from 'express-validator';
import { requireAuth } from '../middleware/auth.js';
import { getMe, updateMe, updateSubscriptions } from '../controllers/userController.js';

const router = Router();

router.get('/me', requireAuth, getMe);

router.patch(
  '/me',
  requireAuth,
  body('username')
    .optional()
    .isString()
    .trim()
    .isLength({ min: 3, max: 24 })
    .withMessage('Usernames are 3 to 24 characters.')
    .matches(/^[a-zA-Z0-9_]+$/)
    .withMessage('Usernames use letters, numbers, and underscores only.'),
  body('region')
    .optional({ nullable: true })
    .matches(/^[A-Z]{2}$/)
    .withMessage('region must be a 2-letter ISO 3166 alpha-2 code'),
  updateMe
);

router.patch('/me/subscriptions', requireAuth, updateSubscriptions);

export default router;
