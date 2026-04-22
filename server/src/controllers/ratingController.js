import { body, validationResult } from 'express-validator';
import ratingRepository from '../repositories/ratingRepository.js';
import consumedRepository from '../repositories/consumedRepository.js';
import savedForLaterRepository from '../repositories/savedForLaterRepository.js';

// Accepts { workId, workType, value, movieSnapshot }
// OR legacy  { movieId, value, movieSnapshot } — treated as workType='movie'
export const rateMovieValidation = [
  body('value').isInt({ min: 1, max: 5 }).withMessage('value must be 1–5'),
  body('movieSnapshot.title').notEmpty().withMessage('movieSnapshot.title is required'),
  body('movieSnapshot.runtime')
    .optional({ nullable: true })
    .isInt({ min: 0 })
    .withMessage('movieSnapshot.runtime must be a non-negative integer'),
  body('note')
    .optional()
    .isString().withMessage('note must be a string')
    .isLength({ max: 500 }).withMessage('note must be 500 characters or fewer'),
];

export const updateNoteValidation = [
  body('note')
    .exists({ checkNull: false }).withMessage('note is required')
    .isString().withMessage('note must be a string')
    .trim()
    .isLength({ max: 500 }).withMessage('note must be 500 characters or fewer'),
];

function resolveWork(body) {
  if (body.workId != null) {
    return { workId: String(body.workId), workType: body.workType ?? 'movie' };
  }
  if (body.movieId != null) {
    return { workId: String(body.movieId), workType: 'movie' };
  }
  return null;
}

export async function rateMovie(req, res, next) {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const work = resolveWork(req.body);
    if (!work) {
      return res.status(400).json({ errors: [{ msg: 'workId or movieId is required' }] });
    }

    const { workId, workType } = work;
    const { value, movieSnapshot } = req.body;
    // Distinguish "note key absent" (preserve existing) from "note: ''" (clear).
    const noteProvided = Object.prototype.hasOwnProperty.call(req.body, 'note');
    const note = noteProvided ? req.body.note : undefined;

    const rating = await ratingRepository.upsert(
      req.user._id,
      workId,
      workType,
      Number(value),
      movieSnapshot,
      note
    );

    // Auto-move: upsert consumed, remove from saved-for-later
    await consumedRepository.add(req.user._id, workId, workType, movieSnapshot);
    await savedForLaterRepository.remove(req.user._id, workType, workId);

    res.json({ rating });
  } catch (err) {
    next(err);
  }
}

// PATCH /api/ratings/:workType/:workId/note — update only the note field
// on an existing rating. 404 if no rating exists for this work.
export async function updateNote(req, res, next) {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const { workType, workId } = req.params;
    const { note } = req.body;

    const updated = await ratingRepository.updateNote(
      req.user._id,
      workType,
      String(workId),
      note
    );

    if (!updated) {
      return res.status(404).json({ error: 'Rating not found' });
    }

    res.json({ rating: updated });
  } catch (err) {
    next(err);
  }
}

// New canonical delete: DELETE /api/ratings/:workType/:workId
export async function unrateByWork(req, res, next) {
  try {
    const { workType, workId } = req.params;
    await ratingRepository.removeByWork(req.user._id, workType, workId);
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
}

// Legacy delete: DELETE /api/ratings/:movieId — kept for backward compat
export async function unrateMovie(req, res, next) {
  try {
    await ratingRepository.remove(req.user._id, req.params.movieId);
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
}

export async function getMyRatings(req, res, next) {
  try {
    const ratings = await ratingRepository.findByUser(req.user._id);
    // Additive: include tmdbId alias so any frontend code still reading it doesn't break
    const shaped = ratings.map((r) => ({
      ...r.toObject(),
      tmdbId: r.movieId ?? (r.workId ? Number(r.workId) : undefined),
    }));
    res.json({ ratings: shaped });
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

// Polymorphic: GET /api/ratings/:workType/:workId
export async function getWorkRating(req, res, next) {
  try {
    const { workType, workId } = req.params;
    const { average, count } = await ratingRepository.getAverageByWork(
      workType,
      String(workId)
    );

    let myRating = null;
    if (req.user) {
      const r = await ratingRepository.findOneByWork(
        req.user._id,
        workType,
        String(workId)
      );
      myRating = r?.value ?? null;
    }

    res.json({ average, count, myRating });
  } catch (err) {
    next(err);
  }
}

// Polymorphic: GET /api/ratings/:workType/:workId/mine
export async function getMyRatingForWork(req, res, next) {
  try {
    const { workType, workId } = req.params;
    const rating = await ratingRepository.findOneByWork(
      req.user._id,
      workType,
      String(workId)
    );
    res.json({ rating: rating ?? null });
  } catch (err) {
    next(err);
  }
}
