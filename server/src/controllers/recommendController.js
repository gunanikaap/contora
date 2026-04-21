import { validationResult } from 'express-validator';
import ratingRepository from '../repositories/ratingRepository.js';
import savedForLaterRepository from '../repositories/savedForLaterRepository.js';
import consumedRepository from '../repositories/consumedRepository.js';
import tmdbService from '../services/tmdbService.js';

const MOODS = {
  'funny':        { label: 'Funny',        genreIds: [35] },
  'feel_good':    { label: 'Feel-good',    genreIds: [35, 10751, 10402, 16] },
  'chill':        { label: 'Chill',        genreIds: [18, 35, 10749] },
  'romantic':     { label: 'Romantic',     genreIds: [10749, 18] },
  'thrilling':    { label: 'Thrilling',    genreIds: [28, 53, 80] },
  'scary':        { label: 'Scary',        genreIds: [27] },
  'mind_bending': { label: 'Mind-bending', genreIds: [878, 9648] },
  'adventure':    { label: 'Adventure',    genreIds: [12, 14, 28] },
};

const GENRE_NAMES = {
  28: 'Action', 12: 'Adventure', 36: 'History', 80: 'Crime',
  99: 'Documentary', 18: 'Drama', 10751: 'Family', 14: 'Fantasy',
  10402: 'Music', 9648: 'Mystery', 10749: 'Romance', 878: 'Science Fiction',
  27: 'Horror', 53: 'Thriller', 16: 'Animation',
};

// Module-scope cache: tmdbId (Number) → genre ID array.
// Clears on process restart. Avoids N repeated TMDB calls for the same movie.
const movieGenreCache = new Map();

async function fetchMovieGenres(tmdbId) {
  if (movieGenreCache.has(tmdbId)) return movieGenreCache.get(tmdbId);
  console.log(`[recommend] genre cache miss for tmdbId ${tmdbId} — fetching from TMDB`);
  const data = await tmdbService.getMovieGenres(tmdbId);
  const ids = (data.genres ?? []).map((g) => g.id);
  movieGenreCache.set(tmdbId, ids);
  return ids;
}

async function getUserFavoriteGenres(userId) {
  // Only movies contribute to genre affinity in Phase 1
  const allRatings = await ratingRepository.findByUser(userId);
  const highRated = allRatings.filter((r) => r.value >= 4 && r.workType === 'movie');
  if (highRated.length === 0) return [];

  const tallies = new Map();
  await Promise.all(
    highRated.map(async (r) => {
      // workId is a String; TMDB expects a Number
      const tmdbId = Number(r.workId);
      const genreIds = await fetchMovieGenres(tmdbId);
      for (const id of genreIds) {
        tallies.set(id, (tallies.get(id) ?? 0) + 1);
      }
    })
  );

  return [...tallies.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([id]) => id);
}

async function getUserEngagedIds(userId) {
  // Filter to movies only for Phase 1 — future phases broaden this
  const [ratings, saved, consumed] = await Promise.all([
    ratingRepository.findByUser(userId),
    savedForLaterRepository.findByUser(userId, 'movie'),
    consumedRepository.findByUser(userId, 'movie'),
  ]);
  const ids = new Set();
  // workId is String; TMDB discover returns numeric ids — convert for comparison
  for (const r of ratings)  if (r.workType === 'movie') ids.add(Number(r.workId));
  for (const s of saved)    ids.add(Number(s.workId));
  for (const c of consumed) ids.add(Number(c.workId));
  return ids;
}

function buildReasoning(moodLabel, favoriteGenres, moodGenreIds, usedFavorites) {
  if (favoriteGenres.length === 0) {
    return `Popular ${moodLabel} pick for you`;
  }
  if (usedFavorites) {
    const overlap = moodGenreIds.find((id) => favoriteGenres.includes(id));
    const genreName = overlap ? (GENRE_NAMES[overlap] ?? 'your favorites') : 'your favorites';
    return `Matches your ${moodLabel} mood and your love of ${genreName}`;
  }
  return `A top ${moodLabel} pick — rate more movies to unlock personalized recommendations`;
}

async function discoverPage(targetGenreIds, page) {
  const data = await tmdbService.discoverByGenres({ genreIds: targetGenreIds, page });
  return data.results ?? [];
}

export async function getMoodRecommendation(req, res, next) {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const { mood } = req.body;
    const userId = req.user._id;
    const { label: moodLabel, genreIds: moodGenreIds } = MOODS[mood];

    const [favoriteGenres, engagedIds] = await Promise.all([
      getUserFavoriteGenres(userId),
      getUserEngagedIds(userId),
    ]);

    const intersection = moodGenreIds.filter((id) => favoriteGenres.includes(id));
    const targetGenreIds = intersection.length > 0 ? intersection : moodGenreIds;
    const usedFavorites = intersection.length > 0;

    let candidates = await discoverPage(targetGenreIds, 1);
    let filtered = candidates.filter((m) => !engagedIds.has(m.id));

    if (filtered.length === 0) {
      candidates = await discoverPage(targetGenreIds, 2);
      filtered = candidates.filter((m) => !engagedIds.has(m.id));
    }

    if (filtered.length === 0) {
      return res.json({
        empty: true,
        message: "You've seen everything in this mood! Try a different mood.",
      });
    }

    const pick = filtered[Math.floor(Math.random() * filtered.length)];
    const reasoning = buildReasoning(moodLabel, favoriteGenres, moodGenreIds, usedFavorites);

    res.json({
      empty: false,
      movie: {
        tmdbId: pick.id,
        title: pick.title,
        overview: pick.overview,
        posterPath: pick.poster_path,
        releaseDate: pick.release_date,
        voteAverage: pick.vote_average,
        genreIds: pick.genre_ids ?? [],
      },
      reasoning,
    });
  } catch (err) {
    next(err);
  }
}
