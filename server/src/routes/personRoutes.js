import { Router } from 'express';
import { getPerson, searchPersons } from '../controllers/personController.js';

const router = Router();

// Public — person data is identical across all users.
// /search must be declared before /:provider/:id, otherwise the
// parametric catch-all matches first with provider="search".
router.get('/search', searchPersons);
router.get('/:provider/:id', getPerson);

export default router;
