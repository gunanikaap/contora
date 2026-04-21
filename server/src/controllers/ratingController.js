import { body, param, validationResult } from 'express-validator';
import ratingRepository from '../repositories/ratingRepository.js';
import watchedRepository from '../repositories/watchedRepository.js';
import watchlistRepository from '../repositories/watchlistRepository.js';

export const rateMovieValidation = [
  body('movieId').isInt({ min: 1 }).withMessage('movieId must be a positive integer'),
  body('value').isInt({ min: 1, max: 5 }).withMessage('value must be 1–5'),
  body('movieSnapshot.title').notEmpty().withMessage('movieSnapshot.title is required'),
];

export async function rateMovie(req, res, next) {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const { movieId, value, movieSnapshot } = req.body;
    const numericId = Number(movieId);
    const rating = await ratingRepository.upsert(
      req.user._id,
      numericId,
      Number(value),
      movieSnapshot
    );
    await watchedRepository.add(req.user._id, numericId, movieSnapshot);
    await watchlistRepository.remove(req.user._id, numericId);
    res.json({ rating });
  } catch (err) {
    next(err);
  }
}

export async function unrateMovie(req, res, next) {
  try {
    await ratingRepository.remove(req.user._id, Number(req.params.movieId));
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
}

export async function getMyRatings(req, res, next) {
  try {
    const ratings = await ratingRepository.findByUser(req.user._id);
    res.json({ ratings });
  } catch (err) {
    next(err);
  }
}

export async function getMovieRating(req, res, next) {
  try {
    const movieId = Number(req.params.movieId);
    const { average, count } = await ratingRepository.getAverage(movieId);

    let myRating = null;
    if (req.user) {
      const r = await ratingRepository.findOne(req.user._id, movieId);
      myRating = r?.value ?? null;
    }

    res.json({ average, count, myRating });
  } catch (err) {
    next(err);
  }
}

export async function getMyRatingForMovie(req, res, next) {
  try {
    const rating = await ratingRepository.findOne(
      req.user._id,
      Number(req.params.movieId)
    );
    res.json({ rating: rating ?? null });
  } catch (err) {
    next(err);
  }
}
