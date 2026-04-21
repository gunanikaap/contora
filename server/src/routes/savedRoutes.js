import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import {
  getMyList,
  add,
  remove,
  checkInSaved,
  addToSavedValidation,
} from '../controllers/savedForLaterController.js';

const router = Router();

router.get('/me', requireAuth, getMyList);
router.get('/contains/:workType/:workId', requireAuth, checkInSaved);
router.post('/', requireAuth, ...addToSavedValidation, add);
router.delete('/:workType/:workId', requireAuth, remove);

export default router;
