import tmdbService from '../services/tmdbService.js';

export async function getTrending(req, res, next) {
  try {
    const data = await tmdbService.getTrending();
    res.json(data);
  } catch (err) {
    next(err);
  }
}

export async function searchMovies(req, res, next) {
  try {
    const { q, page } = req.query;
    const data = await tmdbService.search(q, page ? Number(page) : 1);
    res.json(data);
  } catch (err) {
    next(err);
  }
}

export async function filterByGenre(req, res, next) {
  try {
    const { genreId } = req.params;
    const { page } = req.query;
    const data = await tmdbService.getByGenre(genreId, page ? Number(page) : 1);
    res.json(data);
  } catch (err) {
    next(err);
  }
}

export async function getMovieDetails(req, res, next) {
  try {
    const { movieId } = req.params;
    const data = await tmdbService.getDetails(movieId);
    res.json(data);
  } catch (err) {
    next(err);
  }
}

export async function getGenres(req, res, next) {
  try {
    const data = await tmdbService.getGenres();
    res.json(data);
  } catch (err) {
    next(err);
  }
}
