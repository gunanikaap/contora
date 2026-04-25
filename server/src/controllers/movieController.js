import tmdbService, { extractTmdbCredits } from '../services/tmdbService.js';
import ratingRepository from '../repositories/ratingRepository.js';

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
    const [data, watchProviders, { average, count }, releaseDatesData] = await Promise.all([
      tmdbService.getDetails(movieId),
      tmdbService.getWatchProviders(movieId).catch(() => ({})),
      ratingRepository.getAverage(Number(movieId)),
      tmdbService.getReleaseDates(movieId).catch(() => ({ results: [] })),
    ]);
    res.json({
      ...data,
      cineVerseRating: average !== null ? Math.round(average * 10) / 10 : null,
      cineVerseRatingCount: count,
      watchProviders,
      releaseDates: releaseDatesData.results ?? [],
      credits: extractTmdbCredits(data),
    });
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

export async function getProviders(req, res, next) {
  try {
    const { movieId } = req.params;
    const providers = await tmdbService.getWatchProviders(movieId);
    res.json({ results: providers });
  } catch (err) {
    next(err);
  }
}

export async function getMovieSimilar(req, res) {
  const { movieId } = req.params;
  let data;
  try {
    data = await tmdbService.getRecommendations(movieId);
  } catch (err) {
    console.warn('[movies/similar] upstream error:', err.message);
    return res.json({ items: [] });
  }
  const results = Array.isArray(data?.results) ? data.results : [];
  const items = results.slice(0, 6).map((r) => ({ ...r, workType: 'movie' }));
  res.json({ items });
}
