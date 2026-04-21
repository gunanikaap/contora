import animeService from '../services/animeService.js';
import animeProvider, { normalizeAnime } from '../services/animeProvider.js';
import ratingRepository from '../repositories/ratingRepository.js';

function normalizeList(payload) {
  if (!payload || !Array.isArray(payload.data)) return payload;
  return { ...payload, data: payload.data.map(normalizeAnime) };
}

export async function getTrending(req, res, next) {
  try {
    const data = await animeService.getTrending();
    res.json(normalizeList(data));
  } catch (err) {
    next(err);
  }
}

export async function getTopRated(req, res, next) {
  try {
    const { page } = req.query;
    const data = await animeService.getTopRated(page ? Number(page) : 1);
    res.json(normalizeList(data));
  } catch (err) {
    next(err);
  }
}

export async function searchAnime(req, res, next) {
  try {
    const { q, page } = req.query;
    const data = await animeService.search(q, page ? Number(page) : 1);
    res.json(normalizeList(data));
  } catch (err) {
    next(err);
  }
}

export async function filterByGenre(req, res, next) {
  try {
    const { genreId } = req.params;
    const { page } = req.query;
    const data = await animeService.getByGenre(genreId, page ? Number(page) : 1);
    res.json(normalizeList(data));
  } catch (err) {
    next(err);
  }
}

export async function getGenres(req, res, next) {
  try {
    const data = await animeService.getGenres();
    res.json(data);
  } catch (err) {
    next(err);
  }
}

export async function getAnimeDetails(req, res, next) {
  try {
    const { animeId } = req.params;
    const [details, { average, count }] = await Promise.all([
      animeProvider.getDetails(animeId),
      ratingRepository.getAverageByWork('anime', String(animeId)),
    ]);
    if (!details) {
      return res.status(404).json({ error: 'Anime not found' });
    }
    res.json({
      ...details,
      cineVerseRating: average !== null ? Math.round(average * 10) / 10 : null,
      cineVerseRatingCount: count,
    });
  } catch (err) {
    next(err);
  }
}
