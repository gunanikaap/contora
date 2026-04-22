import tmdbService, { extractTmdbCredits } from '../services/tmdbService.js';
import ratingRepository from '../repositories/ratingRepository.js';

// TMDB /tv/:id/content_ratings returns { results: [{ iso_3166_1, rating }] }.
// The frontend's pickCertification() expects the /movie/:id/release_dates shape:
// [{ iso_3166_1, release_dates: [{ certification }] }]. Normalize here so the
// frontend sees one shape regardless of workType.
function normalizeContentRatingsToReleaseDates(results) {
  if (!Array.isArray(results)) return [];
  return results
    .filter((r) => typeof r.rating === 'string' && r.rating.trim())
    .map((r) => ({
      iso_3166_1: r.iso_3166_1,
      release_dates: [{ certification: r.rating.trim() }],
    }));
}

export async function getTrending(req, res, next) {
  try {
    const data = await tmdbService.getTrendingTv();
    res.json(data);
  } catch (err) {
    next(err);
  }
}

export async function getPopular(req, res, next) {
  try {
    const { page } = req.query;
    const data = await tmdbService.getPopularTv(page ? Number(page) : 1);
    res.json(data);
  } catch (err) {
    next(err);
  }
}

export async function getTopRated(req, res, next) {
  try {
    const { page } = req.query;
    const data = await tmdbService.getTopRatedTv(page ? Number(page) : 1);
    res.json(data);
  } catch (err) {
    next(err);
  }
}

export async function searchTv(req, res, next) {
  try {
    const { q, page } = req.query;
    const data = await tmdbService.searchTv(q, page ? Number(page) : 1);
    res.json(data);
  } catch (err) {
    next(err);
  }
}

export async function filterByGenre(req, res, next) {
  try {
    const { genreId } = req.params;
    const { page } = req.query;
    const data = await tmdbService.getTvByGenre(genreId, page ? Number(page) : 1);
    res.json(data);
  } catch (err) {
    next(err);
  }
}

export async function getGenres(req, res, next) {
  try {
    const data = await tmdbService.getTvGenres();
    res.json(data);
  } catch (err) {
    next(err);
  }
}

export async function getTvDetails(req, res, next) {
  try {
    const { tvId } = req.params;
    const [data, watchProviders, { average, count }, contentRatings] = await Promise.all([
      tmdbService.getTvDetails(tvId),
      tmdbService.getTvWatchProviders(tvId).catch(() => ({})),
      ratingRepository.getAverageByWork('tv', String(tvId)),
      tmdbService.getTvContentRatings(tvId).catch(() => ({ results: [] })),
    ]);
    res.json({
      ...data,
      cineVerseRating: average !== null ? Math.round(average * 10) / 10 : null,
      cineVerseRatingCount: count,
      watchProviders,
      releaseDates: normalizeContentRatingsToReleaseDates(contentRatings.results ?? []),
      credits: extractTmdbCredits(data, { includeCreatedBy: true }),
    });
  } catch (err) {
    next(err);
  }
}

export async function getProviders(req, res, next) {
  try {
    const { tvId } = req.params;
    const providers = await tmdbService.getTvWatchProviders(tvId);
    res.json({ results: providers });
  } catch (err) {
    next(err);
  }
}

export async function getTvSimilar(req, res) {
  const { tvId } = req.params;
  let data;
  try {
    data = await tmdbService.getTvRecommendations(tvId);
  } catch (err) {
    console.warn('[tv/similar] upstream error:', err.message);
    return res.json({ items: [] });
  }
  const results = Array.isArray(data?.results) ? data.results : [];
  const items = results.slice(0, 6).map((r) => ({ ...r, workType: 'tv' }));
  res.json({ items });
}
