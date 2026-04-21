import { Router } from 'express';
import {
  getNewReleases,
  getPopular,
  searchBooks,
  getBookDetails,
} from '../controllers/booksController.js';

const router = Router();

router.get('/new-releases', getNewReleases);
router.get('/popular', getPopular);
router.get('/search', searchBooks);
router.get('/:volumeId', getBookDetails);

export default router;
