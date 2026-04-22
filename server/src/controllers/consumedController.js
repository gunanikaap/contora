import { body, validationResult } from 'express-validator';
import consumedRepository from '../repositories/consumedRepository.js';
import savedForLaterRepository from '../repositories/savedForLaterRepository.js';
import ratingRepository from '../repositories/ratingRepository.js';

export const markConsumedValidation = [
  body('workId').isString().notEmpty().withMessage('workId must be a non-empty string'),
  body('workType')
    .isIn(['movie', 'tv', 'anime', 'book'])
    .withMessage('workType must be one of: movie, tv, anime, book'),
  body('movieSnapshot.runtime')
    .optional({ nullable: true })
    .isInt({ min: 0 })
    .withMessage('movieSnapshot.runtime must be a non-negative integer'),
];

export async function getMyList(req, res, next) {
  try {
    const entries = await consumedRepository.findByUser(req.user._id);
    res.json({ entries });
  } catch (err) {
    next(err);
  }
}

export async function add(req, res, next) {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const { workId, workType = 'movie', movieSnapshot } = req.body;
    const entry = await consumedRepository.add(req.user._id, workId, workType, movieSnapshot);
    // Auto-move: remove from saved-for-later when marking consumed
    await savedForLaterRepository.remove(req.user._id, workType, workId);
    res.json({ entry });
  } catch (err) {
    next(err);
  }
}

export async function remove(req, res, next) {
  try {
    const { workType, workId } = req.params;
    await consumedRepository.remove(req.user._id, workType, workId);
    // Preserve existing behavior: removing from consumed also removes the rating
    await ratingRepository.removeByWork(req.user._id, workType, workId);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

export async function checkConsumed(req, res, next) {
  try {
    const { workType, workId } = req.params;
    const isConsumed = await consumedRepository.exists(req.user._id, workType, workId);
    res.json({ isConsumed });
  } catch (err) {
    next(err);
  }
}
