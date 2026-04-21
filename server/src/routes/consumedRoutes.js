import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import {
  getMyList,
  add,
  remove,
  checkConsumed,
  markConsumedValidation,
} from '../controllers/consumedController.js';

const router = Router();

router.get('/me', requireAuth, getMyList);
router.get('/contains/:workType/:workId', requireAuth, checkConsumed);
router.post('/', requireAuth, ...markConsumedValidation, add);
router.delete('/:workType/:workId', requireAuth, remove);

export default router;
