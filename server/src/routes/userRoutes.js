import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { updateSubscriptions } from '../controllers/userController.js';

const router = Router();

router.patch('/me/subscriptions', requireAuth, updateSubscriptions);

export default router;
