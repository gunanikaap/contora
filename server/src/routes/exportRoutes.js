import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { exportCategory } from '../controllers/exportController.js';

const router = Router();

router.get('/:category/:format', requireAuth, exportCategory);

export default router;
