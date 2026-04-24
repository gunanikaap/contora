import savedForLaterRepository from '../repositories/savedForLaterRepository.js';
import consumedRepository from '../repositories/consumedRepository.js';
import ratingRepository from '../repositories/ratingRepository.js';
import quoteRepository from '../repositories/quoteRepository.js';
import { toCsv } from '../utils/csv.js';

const VALID_CATEGORIES = ['watchlist', 'watched', 'ratings', 'quotes'];
const VALID_FORMATS = ['json', 'csv'];

// Fixed column order per category so CSVs from different users collapse to the
// same shape and can be diffed or concatenated. Columns are chosen for
// spreadsheet-first use — human-readable fields up front, metadata timestamps
// at the end.
const CSV_COLUMNS = {
  watchlist: ['workType', 'workId', 'title', 'posterPath', 'releaseDate', 'runtime', 'addedAt'],
  watched:   ['workType', 'workId', 'title', 'posterPath', 'releaseDate', 'runtime', 'addedAt'],
  ratings:   ['workType', 'workId', 'title', 'rating', 'note', 'ratedAt'],
  quotes:    ['workType', 'workId', 'title', 'text', 'context', 'speaker', 'createdAt'],
};

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function setDownloadHeaders(res, category, format) {
  const filename = `cineverse-${category}-${todayIso()}.${format}`;
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.setHeader(
    'Content-Type',
    format === 'json' ? 'application/json; charset=utf-8' : 'text/csv; charset=utf-8'
  );
}

async function fetchEntries(category, userId) {
  if (category === 'watchlist') return savedForLaterRepository.findByUser(userId);
  if (category === 'watched')   return consumedRepository.findByUser(userId);
  if (category === 'ratings')   return ratingRepository.findByUser(userId);
  if (category === 'quotes')    return quoteRepository.findByUser(userId);
  return [];
}

function toPlain(doc) {
  return doc?.toObject ? doc.toObject() : doc;
}

function flattenEntry(category, entry) {
  if (category === 'watchlist' || category === 'watched') {
    const s = entry.movieSnapshot ?? {};
    return {
      workType: entry.workType,
      workId: entry.workId,
      title: s.title ?? '',
      posterPath: s.posterPath ?? '',
      releaseDate: s.releaseDate ?? '',
      runtime: s.runtime ?? '',
      addedAt: entry.createdAt ? new Date(entry.createdAt).toISOString() : '',
    };
  }
  if (category === 'ratings') {
    const s = entry.movieSnapshot ?? {};
    return {
      workType: entry.workType,
      workId: entry.workId,
      title: s.title ?? '',
      rating: entry.value,
      note: entry.note ?? '',
      ratedAt: entry.createdAt ? new Date(entry.createdAt).toISOString() : '',
    };
  }
  if (category === 'quotes') {
    return {
      workType: entry.workType,
      workId: entry.workId,
      title: entry.workTitle ?? '',
      text: entry.text,
      context: entry.context ?? '',
      speaker: entry.speaker ?? '',
      createdAt: entry.createdAt ? new Date(entry.createdAt).toISOString() : '',
    };
  }
  return entry;
}

export async function exportCategory(req, res, next) {
  const { category, format } = req.params;
  try {
    if (!VALID_CATEGORIES.includes(category)) {
      return res.status(400).json({
        error: `Unknown category '${category}'. Must be one of: ${VALID_CATEGORIES.join(', ')}.`,
      });
    }
    if (!VALID_FORMATS.includes(format)) {
      return res.status(400).json({
        error: `Unknown format '${format}'. Must be one of: ${VALID_FORMATS.join(', ')}.`,
      });
    }

    const rawEntries = await fetchEntries(category, req.user._id);
    const entries = rawEntries.map(toPlain);

    setDownloadHeaders(res, category, format);

    if (format === 'json') {
      const envelope = {
        exportedAt: new Date().toISOString(),
        category,
        user: { id: String(req.user._id), email: req.user.email },
        count: entries.length,
        entries,
      };
      return res.send(JSON.stringify(envelope, null, 2));
    }

    const rows = entries.map((e) => flattenEntry(category, e));
    return res.send(toCsv(rows, { headers: CSV_COLUMNS[category] }));
  } catch (err) {
    next(err);
  }
}
