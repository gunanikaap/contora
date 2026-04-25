import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { getProviders } from '../controllers/streamingController.js';

const router = Router();

router.get('/providers', requireAuth, getProviders);

export default router;
