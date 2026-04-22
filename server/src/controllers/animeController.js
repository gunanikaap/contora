import animeService from '../services/animeService.js';
import animeProvider, { normalizeAnime, normalizeStaff } from '../services/animeProvider.js';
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
    const [details, { average, count }, rawStaff] = await Promise.all([
      animeProvider.getDetails(animeId),
      ratingRepository.getAverageByWork('anime', String(animeId)),
      animeService.getStaff(animeId).catch((err) => {
        console.warn(`[anime/staff] failed for ${animeId}:`, err.message);
        return null;
      }),
    ]);
    if (!details) {
      return res.status(404).json({ error: 'Anime not found' });
    }
    res.json({
      ...details,
      cineVerseRating: average !== null ? Math.round(average * 10) / 10 : null,
      cineVerseRatingCount: count,
      credits: { cast: [], crew: normalizeStaff(rawStaff) },
    });
  } catch (err) {
    next(err);
  }
}

export async function getAnimeSimilar(req, res) {
  const { animeId } = req.params;
  let raw;
  try {
    raw = await animeService.getRecommendations(animeId);
  } catch (err) {
    console.warn('[anime/similar] upstream error:', err.message);
    return res.json({ items: [] });
  }
  // Jikan wraps each recommendation as {entry, votes, url}. Unwrap the
  // entry and run it through normalizeAnime so shape matches list endpoints.
  const entries = Array.isArray(raw?.data) ? raw.data : [];
  const items = entries
    .slice(0, 6)
    .map((rec) => normalizeAnime(rec?.entry))
    .filter(Boolean)
    .map((item) => ({ ...item, workType: 'anime' }));
  res.json({ items });
}
