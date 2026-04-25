import { Router } from 'express';
import {
  getTrending,
  searchMovies,
  filterByGenre,
  getMovieDetails,
  getGenres,
  getMovieSimilar,
  getProviders,
} from '../controllers/movieController.js';

const router = Router();

router.get('/trending', getTrending);
router.get('/search', searchMovies);
router.get('/genres', getGenres);
router.get('/genre/:genreId', filterByGenre);
router.get('/:movieId/providers', getProviders);
router.get('/:movieId/similar', getMovieSimilar);
router.get('/:movieId', getMovieDetails);

export default router;
