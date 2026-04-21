import { body, validationResult } from 'express-validator';
import watchlistRepository from '../repositories/watchlistRepository.js';

export const addToWatchlistValidation = [
  body('movieId').isInt({ min: 1 }).withMessage('movieId must be a positive integer'),
  body('movieSnapshot.title').notEmpty().withMessage('movieSnapshot.title is required'),
];

export async function addToWatchlist(req, res, next) {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const { movieId, movieSnapshot } = req.body;
    const entry = await watchlistRepository.add(req.user._id, Number(movieId), movieSnapshot);
    res.json({ entry });
  } catch (err) {
    next(err);
  }
}

export async function removeFromWatchlist(req, res, next) {
  try {
    await watchlistRepository.remove(req.user._id, Number(req.params.movieId));
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
}

export async function getMyWatchlist(req, res, next) {
  try {
    const entries = await watchlistRepository.findByUser(req.user._id);
    res.json({ entries });
  } catch (err) {
    next(err);
  }
}

export async function checkInWatchlist(req, res, next) {
  try {
    const inList = await watchlistRepository.exists(
      req.user._id,
      Number(req.params.movieId)
    );
    res.json({ inList });
  } catch (err) {
    next(err);
  }
}
