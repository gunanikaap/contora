import { body, validationResult } from 'express-validator';
import watchedRepository from '../repositories/watchedRepository.js';
import watchlistRepository from '../repositories/watchlistRepository.js';
import ratingRepository from '../repositories/ratingRepository.js';

export const markWatchedValidation = [
  body('movieId').isInt({ min: 1 }).withMessage('movieId must be a positive integer'),
  body('movieSnapshot.title').notEmpty().withMessage('movieSnapshot.title is required'),
];

export async function getMyWatched(req, res, next) {
  try {
    const entries = await watchedRepository.findByUser(req.user._id);
    res.json({ entries });
  } catch (err) {
    next(err);
  }
}

export async function markWatched(req, res, next) {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const { movieId, movieSnapshot } = req.body;
    const numericId = Number(movieId);
    const entry = await watchedRepository.add(req.user._id, numericId, movieSnapshot);
    await watchlistRepository.remove(req.user._id, numericId);
    res.json({ entry });
  } catch (err) {
    next(err);
  }
}

export async function removeWatched(req, res, next) {
  try {
    const movieId = Number(req.params.movieId);
    await watchedRepository.remove(req.user._id, movieId);
    await ratingRepository.remove(req.user._id, movieId);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

export async function checkInWatched(req, res, next) {
  try {
    const isWatched = await watchedRepository.exists(
      req.user._id,
      Number(req.params.movieId)
    );
    res.json({ isWatched });
  } catch (err) {
    next(err);
  }
}
