import { Router } from 'express';
import {
  getTrending,
  getTopRated,
  searchAnime,
  filterByGenre,
  getGenres,
  getAnimeDetails,
  getAnimeSimilar,
} from '../controllers/animeController.js';

const router = Router();

router.get('/trending', getTrending);
router.get('/top-rated', getTopRated);
router.get('/search', searchAnime);
router.get('/genres', getGenres);
router.get('/genre/:genreId', filterByGenre);
router.get('/:animeId/similar', getAnimeSimilar);
router.get('/:animeId', getAnimeDetails);

export default router;
