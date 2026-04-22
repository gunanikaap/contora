import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { getMonthlyStats } from '../controllers/statsController.js';

const router = Router();

router.get('/monthly', requireAuth, getMonthlyStats);

export default router;
