import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import {
  createQuote,
  createQuoteValidation,
  getMyQuotes,
  listMineValidation,
  getQuote,
  updateQuote,
  updateQuoteValidation,
  deleteQuote,
} from '../controllers/quoteController.js';

const router = Router();

router.post('/', requireAuth, ...createQuoteValidation, createQuote);
router.get('/mine', requireAuth, ...listMineValidation, getMyQuotes);
router.get('/:id', requireAuth, getQuote);
router.patch('/:id', requireAuth, ...updateQuoteValidation, updateQuote);
router.delete('/:id', requireAuth, deleteQuote);

export default router;
