import { Router } from 'express';
import { getPerson } from '../controllers/personController.js';

const router = Router();

// Public — person data is identical across all users.
router.get('/:provider/:id', getPerson);

export default router;
