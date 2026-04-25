import consumedRepository from '../repositories/consumedRepository.js';
import ratingRepository from '../repositories/ratingRepository.js';
import quoteRepository from '../repositories/quoteRepository.js';

const TMDB_IMG_BASE = 'https://image.tmdb.org/t/p/w500';

function yearBoundsUtc(year) {
  return {
    start: new Date(Date.UTC(year, 0, 1, 0, 0, 0, 0)),
    end: new Date(Date.UTC(year + 1, 0, 1, 0, 0, 0, 0)),
  };
}

function inRange(date, start, end) {
  if (!date) return false;
  const t = new Date(date).getTime();
  return t >= start.getTime() && t < end.getTime();
}

function resolvePosterUrl(posterPath) {
  if (!posterPath) return null;
  if (typeof posterPath !== 'string') return null;
  if (posterPath.startsWith('http')) return posterPath;
  return `${TMDB_IMG_BASE}${posterPath}`;
}

function workTypeBucket(workType) {
  if (workType === 'movie') return 'films';
  if (workType === 'tv') return 'series';
  if (workType === 'anime') return 'anime';
  if (workType === 'book') return 'books';
  return null;
}

function emptyTotals() {
  return {
    films: 0,
    series: 0,
    anime: 0,
    books: 0,
    quotes: 0,
    ratings: 0,
    averageRating: null,
  };
}

function emptyMonthlyBreakdown() {
  return Array.from({ length: 12 }, (_, i) => ({
    month: i + 1,
    films: 0,
    series: 0,
    anime: 0,
    books: 0,
  }));
}

function computeTotals(consumedInYear, ratingsInYear, quotesInYear) {
  const totals = emptyTotals();
  for (const c of consumedInYear) {
    const bucket = workTypeBucket(c.workType);
    if (bucket) totals[bucket]++;
  }
  totals.ratings = ratingsInYear.length;
  totals.quotes = quotesInYear.length;
  if (ratingsInYear.length > 0) {
    const sum = ratingsInYear.reduce((acc, r) => acc + (r.value || 0), 0);
    totals.averageRating = Math.round((sum / ratingsInYear.length) * 10) / 10;
  }
  return totals;
}

function buildMonthlyBreakdown(consumedInYear) {
  const months = emptyMonthlyBreakdown();
  for (const c of consumedInYear) {
    const monthIdx = new Date(c.createdAt).getUTCMonth();
    const bucket = workTypeBucket(c.workType);
    if (bucket) months[monthIdx][bucket]++;
  }
  return months;
}

function consumedHighlight(entry) {
  const s = entry.movieSnapshot ?? {};
  return {
    workType: entry.workType,
    workId: entry.workId,
    title: s.title ?? 'Unknown',
    posterUrl: resolvePosterUrl(s.posterPath),
    consumedAt: entry.createdAt ? new Date(entry.createdAt).toISOString() : null,
  };
}

function ratingHighlight(rating) {
  const s = rating.movieSnapshot ?? {};
  return {
    workType: rating.workType,
    workId: rating.workId,
    title: s.title ?? 'Unknown',
    posterUrl: resolvePosterUrl(s.posterPath),
    rating: rating.value,
  };
}

function quoteHighlight(quote) {
  return {
    text: quote.text,
    speaker: quote.speaker ?? '',
    workTitle: quote.workTitle ?? '',
    createdAt: quote.createdAt ? new Date(quote.createdAt).toISOString() : null,
  };
}

function computeHighlights(consumedInYear, ratingsInYear, quotesInYear) {
  // Top-rated: highest stars first, most recent as tiebreaker. Cap at 3.
  const topRated = [...ratingsInYear]
    .filter((r) => typeof r.value === 'number')
    .sort(
      (a, b) =>
        b.value - a.value ||
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    )
    .slice(0, 3)
    .map(ratingHighlight);

  const firstWatched =
    consumedInYear.length > 0
      ? consumedHighlight(
          [...consumedInYear].sort(
            (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
          )[0]
        )
      : null;

  // quotesInYear inherits the findByUser desc-by-createdAt ordering, so [0] is newest.
  const mostRecentQuote =
    quotesInYear.length > 0 ? quoteHighlight(quotesInYear[0]) : null;

  return { topRated, firstWatched, mostRecentQuote };
}

export async function getYearInReview(req, res, next) {
  try {
    const rawYear = req.params.year;
    const year = Number(rawYear);
    if (!Number.isInteger(year) || year < 1900 || year > 2100) {
      return res.status(400).json({
        error: `Invalid year "${rawYear}". Expected a 4-digit year between 1900 and 2100.`,
      });
    }

    const userId = req.user._id;
    const now = new Date();
    const currentYear = now.getUTCFullYear();
    const isCurrentYear = year === currentYear;

    // Fetch the user's full records across the three collections, then filter
    // by year in JS. With a single-user, typical-size corpus this is simpler
    // than adding new repository methods and fast enough — a power user with
    // ~800 total docs filters in ~1–2 ms.
    const [consumed, ratings, quotes] = await Promise.all([
      consumedRepository.findByUser(userId),
      ratingRepository.findByUser(userId),
      quoteRepository.findByUser(userId),
    ]);

    const { start, end } = yearBoundsUtc(year);
    const consumedInYear = consumed.filter((c) => inRange(c.createdAt, start, end));
    const ratingsInYear = ratings.filter((r) => inRange(r.createdAt, start, end));
    const quotesInYear = quotes.filter((q) => inRange(q.createdAt, start, end));

    const prevBounds = yearBoundsUtc(year - 1);
    const previousYearAvailable =
      consumed.some((c) => inRange(c.createdAt, prevBounds.start, prevBounds.end)) ||
      ratings.some((r) => inRange(r.createdAt, prevBounds.start, prevBounds.end)) ||
      quotes.some((q) => inRange(q.createdAt, prevBounds.start, prevBounds.end));

    res.json({
      year,
      isCurrentYear,
      isPartial: isCurrentYear,
      totals: computeTotals(consumedInYear, ratingsInYear, quotesInYear),
      monthlyBreakdown: buildMonthlyBreakdown(consumedInYear),
      highlights: computeHighlights(consumedInYear, ratingsInYear, quotesInYear),
      previousYearAvailable,
    });
  } catch (err) {
    next(err);
  }
}
