import booksService from '../services/booksService.js';
import booksProvider, { normalizeBook } from '../services/booksProvider.js';
import ratingRepository from '../repositories/ratingRepository.js';

function normalizeList(payload) {
  if (!payload || !Array.isArray(payload.items)) {
    return { items: [], totalItems: payload?.totalItems ?? 0 };
  }
  return {
    items: payload.items.map(normalizeBook).filter(Boolean),
    totalItems: payload.totalItems ?? 0,
  };
}

export async function getNewReleases(req, res, next) {
  try {
    const data = await booksService.getNewReleases();
    res.json(normalizeList(data));
  } catch (err) {
    next(err);
  }
}

export async function getPopular(req, res, next) {
  try {
    const data = await booksService.getPopular();
    res.json(normalizeList(data));
  } catch (err) {
    next(err);
  }
}

export async function searchBooks(req, res, next) {
  try {
    const { q } = req.query;
    if (!q || !q.trim()) {
      return res.json({ items: [], totalItems: 0 });
    }
    const data = await booksService.search(q.trim());
    res.json(normalizeList(data));
  } catch (err) {
    next(err);
  }
}

export async function getBookDetails(req, res, next) {
  try {
    const { volumeId } = req.params;
    const [details, { average, count }] = await Promise.all([
      booksProvider.getDetails(volumeId),
      ratingRepository.getAverageByWork('book', String(volumeId)),
    ]);
    if (!details) {
      return res.status(404).json({ error: 'Book not found' });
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
