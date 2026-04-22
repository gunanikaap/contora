import { Router } from 'express';
import {
  getTrending,
  getPopular,
  getTopRated,
  searchTv,
  filterByGenre,
  getGenres,
  getTvDetails,
  getProviders,
  getTvSimilar,
} from '../controllers/tvController.js';

const router = Router();

router.get('/trending', getTrending);
router.get('/popular', getPopular);
router.get('/top-rated', getTopRated);
router.get('/search', searchTv);
router.get('/genres', getGenres);
router.get('/genre/:genreId', filterByGenre);
router.get('/:tvId/providers', getProviders);
router.get('/:tvId/similar', getTvSimilar);
router.get('/:tvId', getTvDetails);

export default router;
