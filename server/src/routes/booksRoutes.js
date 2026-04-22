import { Router } from 'express';
import {
  getNewReleases,
  getPopular,
  searchBooks,
  getBookDetails,
  getBookSimilar,
} from '../controllers/booksController.js';

const router = Router();

router.get('/new-releases', getNewReleases);
router.get('/popular', getPopular);
router.get('/search', searchBooks);
router.get('/:volumeId/similar', getBookSimilar);
router.get('/:volumeId', getBookDetails);

export default router;
