// Legacy shim — translates old {movieId} shape to {workId, workType:'movie'}
// and delegates to consumedRepository / savedForLaterRepository.
// Kept so /api/watched/* routes continue to work during Phase 1.
import consumedRepository from '../repositories/consumedRepository.js';
import savedForLaterRepository from '../repositories/savedForLaterRepository.js';
import ratingRepository from '../repositories/ratingRepository.js';

// Kept for route import compatibility — legacy route spreads this array
export const markWatchedValidation = [];

export async function getMyWatched(req, res, next) {
  try {
    const entries = await consumedRepository.findByUser(req.user._id, 'movie');
    res.json({ entries });
  } catch (err) {
    next(err);
  }
}

export async function markWatched(req, res, next) {
  try {
    const { movieId, movieSnapshot } = req.body;
    if (!movieId) return res.status(400).json({ errors: [{ msg: 'movieId is required' }] });
    const workId = String(movieId);
    const entry = await consumedRepository.add(req.user._id, workId, 'movie', movieSnapshot);
    await savedForLaterRepository.remove(req.user._id, 'movie', workId);
    res.json({ entry });
  } catch (err) {
    next(err);
  }
}

export async function removeWatched(req, res, next) {
  try {
    const workId = String(req.params.movieId);
    await consumedRepository.remove(req.user._id, 'movie', workId);
    // Preserve existing behavior: removing from watched also removes the rating
    await ratingRepository.removeByWork(req.user._id, 'movie', workId);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

export async function checkInWatched(req, res, next) {
  try {
    const isConsumed = await consumedRepository.exists(
      req.user._id,
      'movie',
      String(req.params.movieId)
    );
    // Return legacy key name so old frontend code sees no change
    res.json({ isWatched: isConsumed });
  } catch (err) {
    next(err);
  }
}
