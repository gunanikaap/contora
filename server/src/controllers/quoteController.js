import { body, query, validationResult } from 'express-validator';
import quoteRepository from '../repositories/quoteRepository.js';
import { getWorkDetails } from '../services/workRegistry.js';

// Provider shapes differ: TMDB TV exposes `name`, everyone else `title`.
// anime/book providers normalize to `title` before returning.
function extractWorkTitle(workType, details) {
  if (!details) return null;
  if (workType === 'tv') return details.name ?? details.title ?? null;
  return details.title ?? null;
}

export const createQuoteValidation = [
  body('workType')
    .isIn(['movie', 'tv', 'anime', 'book'])
    .withMessage('workType must be movie, tv, anime, or book'),
  body('workId')
    .exists({ checkNull: true })
    .withMessage('workId is required')
    .bail()
    .customSanitizer((v) => String(v))
    .notEmpty()
    .withMessage('workId is required'),
  body('text')
    .isString()
    .withMessage('text is required')
    .bail()
    .trim()
    .notEmpty()
    .withMessage('text is required')
    .isLength({ max: 2000 })
    .withMessage('text must be 2000 chars or fewer'),
  body('context')
    .optional({ nullable: true })
    .isString()
    .isLength({ max: 200 })
    .withMessage('context must be 200 chars or fewer'),
  body('speaker')
    .optional({ nullable: true })
    .isString()
    .isLength({ max: 100 })
    .withMessage('speaker must be 100 chars or fewer'),
];

export const updateQuoteValidation = [
  body('text')
    .optional()
    .isString()
    .bail()
    .trim()
    .notEmpty()
    .withMessage('text must not be empty')
    .isLength({ max: 2000 })
    .withMessage('text must be 2000 chars or fewer'),
  body('context')
    .optional({ nullable: true })
    .isString()
    .isLength({ max: 200 })
    .withMessage('context must be 200 chars or fewer'),
  body('speaker')
    .optional({ nullable: true })
    .isString()
    .isLength({ max: 100 })
    .withMessage('speaker must be 100 chars or fewer'),
];

export const listMineValidation = [
  query('workType').optional().isIn(['movie', 'tv', 'anime', 'book']),
  query('workId').optional().isString(),
];

export async function createQuote(req, res, next) {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const { workType, workId, text, context = '', speaker = '' } = req.body;

    let details;
    try {
      details = await getWorkDetails({ workType, workId: String(workId) });
    } catch (err) {
      console.warn('[quotes] work lookup failed for save:', workType, workId, err.message);
      return res.status(502).json({
        error: 'work_lookup_failed',
        message: 'Could not verify the work title. Try again in a moment.',
      });
    }

    const workTitle = extractWorkTitle(workType, details);
    if (!workTitle) {
      console.warn('[quotes] work lookup returned no title:', workType, workId);
      return res.status(502).json({
        error: 'work_lookup_failed',
        message: 'Could not verify the work title. Try again in a moment.',
      });
    }

    const quote = await quoteRepository.create({
      userId: req.user._id,
      workType,
      workId: String(workId),
      workTitle,
      text,
      context,
      speaker,
    });

    res.status(201).json({ quote });
  } catch (err) {
    next(err);
  }
}

export async function getMyQuotes(req, res, next) {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const items = await quoteRepository.findByUser(req.user._id, {
      workType: req.query.workType,
      workId: req.query.workId,
    });

    res.json({ items, count: items.length });
  } catch (err) {
    next(err);
  }
}

export async function getQuote(req, res, next) {
  try {
    const quote = await quoteRepository.findById(req.params.id);
    if (!quote) return res.status(404).json({ error: 'Quote not found' });
    if (!quote.userId.equals(req.user._id)) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    res.json({ quote });
  } catch (err) {
    next(err);
  }
}

export async function updateQuote(req, res, next) {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const quote = await quoteRepository.findById(req.params.id);
    if (!quote) return res.status(404).json({ error: 'Quote not found' });
    if (!quote.userId.equals(req.user._id)) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    const updated = await quoteRepository.updateFields(quote, req.body);
    res.json({ quote: updated });
  } catch (err) {
    next(err);
  }
}

export async function deleteQuote(req, res, next) {
  try {
    const quote = await quoteRepository.findById(req.params.id);
    if (!quote) return res.status(404).json({ error: 'Quote not found' });
    if (!quote.userId.equals(req.user._id)) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    await quoteRepository.delete(quote);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
}
