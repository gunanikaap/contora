// Legacy shim — translates old {movieId} shape to {workId, workType:'movie'}
// and delegates to savedForLaterRepository.
// Kept so /api/watchlist/* routes continue to work during Phase 1.
import savedForLaterRepository from '../repositories/savedForLaterRepository.js';

// Kept for route import compatibility — legacy route spreads this array
export const addToWatchlistValidation = [];

export async function addToWatchlist(req, res, next) {
  try {
    const { movieId, movieSnapshot } = req.body;
    if (!movieId) return res.status(400).json({ errors: [{ msg: 'movieId is required' }] });
    const entry = await savedForLaterRepository.add(
      req.user._id,
      String(movieId),
      'movie',
      movieSnapshot
    );
    res.json({ entry });
  } catch (err) {
    next(err);
  }
}

export async function removeFromWatchlist(req, res, next) {
  try {
    await savedForLaterRepository.remove(req.user._id, 'movie', String(req.params.movieId));
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
}

export async function getMyWatchlist(req, res, next) {
  try {
    const entries = await savedForLaterRepository.findByUser(req.user._id, 'movie');
    res.json({ entries });
  } catch (err) {
    next(err);
  }
}

export async function checkInWatchlist(req, res, next) {
  try {
    const inList = await savedForLaterRepository.exists(
      req.user._id,
      'movie',
      String(req.params.movieId)
    );
    res.json({ inList });
  } catch (err) {
    next(err);
  }
}
