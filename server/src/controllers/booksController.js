import booksService from '../services/booksService.js';
import booksProvider, { normalizeBook } from '../services/booksProvider.js';
import ratingRepository from '../repositories/ratingRepository.js';

function normalizeList(payload) {
  if (!payload || !Array.isArray(payload.items)) {
    return { items: [], totalItems: payload?.totalItems ?? 0 };
  }
  return {
    items: payload.items.map(normalizeBook).filter(Boolean),
    totalItems: payload.totalItems ?? 0,
  };
}

export async function getNewReleases(req, res, next) {
  try {
    const data = await booksService.getNewReleases();
    res.json(normalizeList(data));
  } catch (err) {
    next(err);
  }
}

export async function getPopular(req, res, next) {
  try {
    const data = await booksService.getPopular();
    res.json(normalizeList(data));
  } catch (err) {
    next(err);
  }
}

export async function searchBooks(req, res, next) {
  try {
    const { q } = req.query;
    if (!q || !q.trim()) {
      return res.json({ items: [], totalItems: 0 });
    }
    const data = await booksService.search(q.trim());
    res.json(normalizeList(data));
  } catch (err) {
    next(err);
  }
}

export async function getBookDetails(req, res, next) {
  try {
    const { volumeId } = req.params;
    const [details, { average, count }] = await Promise.all([
      booksProvider.getDetails(volumeId),
      ratingRepository.getAverageByWork('book', String(volumeId)),
    ]);
    if (!details) {
      return res.status(404).json({ error: 'Book not found' });
    }
    const authors = Array.isArray(details.authors) ? details.authors : [];
    const credits = {
      cast: [],
      crew: authors
        .filter((a) => typeof a === 'string' && a.trim())
        .map((author) => ({
          provider: 'book',
          id: author,
          name: author,
          role: 'Author',
          profileUrl: null,
        })),
    };
    res.json({
      ...details,
      cineVerseRating: average !== null ? Math.round(average * 10) / 10 : null,
      cineVerseRatingCount: count,
      credits,
    });
  } catch (err) {
    next(err);
  }
}

// Google Books has no native recommendations endpoint, so similarity is
// approximated in two phases:
//   PRIMARY — same author: search inauthor:"{name}" for each author on
//     the source book, merge/dedupe, sort by averageRating desc then
//     ratingsCount desc. Produces tight results for authors with an
//     indexed body of work (Tolkien → LotR/Silmarillion, Herbert →
//     Dune sequels).
//   FALLBACK — category leaves: if the author lookup yields nothing
//     (no authors field, or none of the authors have other indexed
//     titles with ratings), walk the source book's category leaves
//     ("YA Fiction / Fantasy / Epic" → "Epic") and run subject:
//     searches in order. Google Books' subject search is picky —
//     marketing-flavoured leaves like "Performing Arts" or "Film"
//     often return 0 — so we try up to MAX_SUBJECT_TRIES distinct
//     leaves before giving up. Items with null averageRating are
//     dropped throughout (matches the D4 recommender decision) so
//     results always carry real signal.
const MAX_SUBJECT_TRIES = 5;

export async function getBookSimilar(req, res) {
  const { volumeId } = req.params;

  let source;
  try {
    source = await booksService.getDetails(volumeId);
  } catch (err) {
    console.warn('[books-similar] source fetch failed:', err.message);
    return res.json({ items: [] });
  }

  // PRIMARY: same-author lookup
  const authors = Array.isArray(source?.volumeInfo?.authors)
    ? source.volumeInfo.authors.filter((a) => typeof a === 'string' && a.trim())
    : [];
  if (authors.length > 0) {
    const pool = new Map(); // volumeId -> normalized book
    for (const author of authors) {
      let searchResult;
      try {
        searchResult = await booksService.getByAuthor(author);
      } catch (err) {
        console.warn(`[books-similar] author:"${author}" failed:`, err.message);
        continue;
      }
      const raw = Array.isArray(searchResult?.items) ? searchResult.items : [];
      for (const item of raw) {
        const norm = normalizeBook(item);
        if (!norm) continue;
        if (norm.id === volumeId) continue;
        if (norm.vote_average === null) continue;
        if (!pool.has(norm.id)) pool.set(norm.id, norm);
      }
    }
    if (pool.size > 0) {
      const sorted = [...pool.values()].sort((a, b) => {
        const rating = (b.vote_average ?? 0) - (a.vote_average ?? 0);
        if (rating !== 0) return rating;
        return (b.vote_count ?? 0) - (a.vote_count ?? 0);
      });
      const items = sorted.slice(0, 6).map((b) => ({ ...b, workType: 'book' }));
      console.warn(`[books-similar] used author:"${authors[0]}" for volumeId ${volumeId}`);
      return res.json({ items });
    }
  }

  // FALLBACK: category leaves
  const categories = source?.volumeInfo?.categories;
  if (!Array.isArray(categories) || categories.length === 0) {
    return res.json({ items: [] });
  }

  const subjects = [];
  for (const cat of categories) {
    const segs = cat.split('/').map((s) => s.trim()).filter(Boolean);
    const leaf = segs[segs.length - 1];
    if (leaf && !subjects.includes(leaf)) subjects.push(leaf);
    if (subjects.length >= MAX_SUBJECT_TRIES) break;
  }

  for (const subject of subjects) {
    let searchResult;
    try {
      searchResult = await booksService.getBySubject(subject);
    } catch (err) {
      console.warn(`[books-similar] subject:${subject} failed:`, err.message);
      continue;
    }
    const rawItems = Array.isArray(searchResult?.items) ? searchResult.items : [];
    const items = rawItems
      .map(normalizeBook)
      .filter(Boolean)
      .filter((b) => b.id !== volumeId)
      .filter((b) => b.vote_average !== null)
      .slice(0, 6)
      .map((b) => ({ ...b, workType: 'book' }));
    if (items.length > 0) {
      console.warn(`[books-similar] fell back to category:${subject} for volumeId ${volumeId}`);
      return res.json({ items });
    }
  }

  res.json({ items: [] });
}
