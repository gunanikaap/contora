import User from '../models/User.js';
import Quote from '../models/Quote.js';
import Rating from '../models/Rating.js';
import savedForLaterRepository from '../repositories/savedForLaterRepository.js';
import consumedRepository from '../repositories/consumedRepository.js';
import ratingRepository from '../repositories/ratingRepository.js';
import quoteRepository from '../repositories/quoteRepository.js';
import listRepository from '../repositories/listRepository.js';
import { aggregateYearInReview } from './yearInReviewController.js';

// Public endpoints expose ONLY the shared content + the owner's display name
// (username). Email is never returned. No unrelated archive data is leaked.

function ownerDisplayName(user) {
  return user?.username ?? 'A reader';
}

// ─── Year-in-review ─────────────────────────────────────────────

export async function getPublicYear(req, res, next) {
  try {
    const { token } = req.params;
    const user = await User.findOne({ 'yearShareTokens.token': token });
    if (!user) return res.status(404).json({ error: 'Share link not found' });
    const entry = (user.yearShareTokens ?? []).find((e) => e.token === token);
    if (!entry) return res.status(404).json({ error: 'Share link not found' });
    const payload = await aggregateYearInReview(user._id, entry.year);
    res.json({ ownerDisplayName: ownerDisplayName(user), ...payload });
  } catch (err) {
    next(err);
  }
}

// ─── Quote ──────────────────────────────────────────────────────

export async function getPublicQuote(req, res, next) {
  try {
    const { token } = req.params;
    const quote = await Quote.findOne({ shareToken: token });
    if (!quote) return res.status(404).json({ error: 'Share link not found' });
    const owner = await User.findById(quote.userId);
    res.json({
      ownerDisplayName: ownerDisplayName(owner),
      quote: {
        text: quote.text,
        speaker: quote.speaker ?? '',
        context: quote.context ?? '',
        workTitle: quote.workTitle ?? '',
        workType: quote.workType,
        createdAt: quote.createdAt,
      },
    });
  } catch (err) {
    next(err);
  }
}

// ─── Rating ─────────────────────────────────────────────────────

export async function getPublicRating(req, res, next) {
  try {
    const { token } = req.params;
    const rating = await Rating.findOne({ shareToken: token });
    if (!rating) return res.status(404).json({ error: 'Share link not found' });
    const owner = await User.findById(rating.userId);
    res.json({
      ownerDisplayName: ownerDisplayName(owner),
      rating: {
        value: rating.value,
        workType: rating.workType,
        workId: rating.workId,
        movieSnapshot: rating.movieSnapshot ?? null,
        createdAt: rating.createdAt,
      },
    });
  } catch (err) {
    next(err);
  }
}

// ─── Watchlist ──────────────────────────────────────────────────

export async function getPublicWatchlist(req, res, next) {
  try {
    const { token } = req.params;
    const owner = await User.findOne({ watchlistShareToken: token });
    if (!owner) return res.status(404).json({ error: 'Share link not found' });
    const entries = await savedForLaterRepository.findByUser(owner._id);
    res.json({
      ownerDisplayName: ownerDisplayName(owner),
      entries: entries.map((e) => ({
        workType: e.workType,
        workId: e.workId,
        movieSnapshot: e.movieSnapshot ?? null,
        createdAt: e.createdAt,
      })),
    });
  } catch (err) {
    next(err);
  }
}

// ─── Watched ────────────────────────────────────────────────────

export async function getPublicWatched(req, res, next) {
  try {
    const { token } = req.params;
    const owner = await User.findOne({ watchedShareToken: token });
    if (!owner) return res.status(404).json({ error: 'Share link not found' });
    const entries = await consumedRepository.findByUser(owner._id);
    res.json({
      ownerDisplayName: ownerDisplayName(owner),
      entries: entries.map((e) => ({
        workType: e.workType,
        workId: e.workId,
        movieSnapshot: e.movieSnapshot ?? null,
        createdAt: e.createdAt,
      })),
    });
  } catch (err) {
    next(err);
  }
}

// ─── Quotes board ──────────────────────────────────────────────

export async function getPublicQuotesBoard(req, res, next) {
  try {
    const { token } = req.params;
    const owner = await User.findOne({ quotesBoardShareToken: token });
    if (!owner) return res.status(404).json({ error: 'Share link not found' });
    // findByUser already sorts createdAt desc — same order the auth /quotes
    // page consumes, so the public page's masonry reads top-to-bottom newest-
    // first identically.
    const quotes = await quoteRepository.findByUser(owner._id);
    // Explicit wire-format mapping. Don't return Mongoose docs — that would
    // leak `__v` and (more importantly) each Quote's per-quote `shareToken`,
    // letting viewers reshare individual quotes outside the owner's intent.
    res.json({
      ownerDisplayName: ownerDisplayName(owner),
      quotes: quotes.map((q) => ({
        id: String(q._id),
        text: q.text,
        speaker: q.speaker,
        context: q.context,
        workType: q.workType,
        workId: q.workId,
        workTitle: q.workTitle,
        createdAt: q.createdAt,
      })),
    });
  } catch (err) { next(err); }
}

// ─── Ratings list ──────────────────────────────────────────────

export async function getPublicRatingsList(req, res, next) {
  try {
    const { token } = req.params;
    const owner = await User.findOne({ ratingsShareToken: token });
    if (!owner) return res.status(404).json({ error: 'Share link not found' });

    const ratings = await Rating.find({ userId: owner._id })
      .sort({ createdAt: -1 });

    res.json({
      ownerDisplayName: ownerDisplayName(owner),
      ratings: ratings.map((r) => ({
        workId: r.workId,
        workType: r.workType,
        value: r.value,
        movieSnapshot: r.movieSnapshot ?? null,
        ratedAt: r.createdAt,
      })),
    });
  } catch (err) {
    next(err);
  }
}

// ─── Profile (aggregate stats only — never email, never lists) ──

const VALID_WORK_TYPES = ['movie', 'tv', 'anime', 'book'];

function workTypeBucket(workType) {
  if (workType === 'movie') return 'films';
  if (workType === 'tv') return 'series';
  if (workType === 'anime') return 'anime';
  if (workType === 'book') return 'books';
  return null;
}

// ─── List ───────────────────────────────────────────────────────

export async function getPublicList(req, res, next) {
  try {
    const { token } = req.params;
    const list = await listRepository.findByShareToken(token);
    if (!list) return res.status(404).json({ error: 'Share link not found' });
    const owner = await User.findById(list.userId);
    res.json({
      ownerDisplayName: ownerDisplayName(owner),
      list: {
        name: list.name,
        description: list.description ?? '',
        items: (list.items ?? []).map((i) => ({
          workType: i.workType,
          workId: i.workId,
          snapshot: i.snapshot ?? null,
          addedAt: i.addedAt,
        })),
        createdAt: list.createdAt,
        updatedAt: list.updatedAt,
      },
    });
  } catch (err) {
    next(err);
  }
}

// Aggregates the public-safe profile stats for a user. Shared between the
// token-based getPublicProfile (legacy) and the by-username getProfileByUsername
// (Phase 2 of the follow feature). Both surfaces compute the same totals,
// counts, and lists preview from the same source data — extracting prevents
// the contracts from drifting if either is edited later.
//
// Public-lists preview is intentionally projected to a thin shape (no items
// array, no shareToken, no userId). Callers that don't render lists can simply
// ignore publicListsCount / publicListsPreview.
export async function aggregateProfileStats(userId) {
  const [consumed, ratings, quotes, publicLists] = await Promise.all([
    consumedRepository.findByUser(userId),
    ratingRepository.findByUser(userId),
    quoteRepository.findByUser(userId),
    listRepository.findByUser(userId, { publicOnly: true }),
  ]);

  const totals = { films: 0, series: 0, anime: 0, books: 0 };
  for (const c of consumed) {
    const bucket = workTypeBucket(c.workType);
    if (bucket) totals[bucket]++;
  }

  const averageRating =
    ratings.length > 0
      ? Math.round(
          (ratings.reduce((acc, r) => acc + (r.value || 0), 0) / ratings.length) * 10
        ) / 10
      : null;

  return {
    totals,
    ratingsCount: ratings.length,
    quotesCount: quotes.length,
    averageRating,
    publicListsCount: publicLists.length,
    publicListsPreview: publicLists.slice(0, 3).map((l) => ({
      id: String(l._id),
      name: l.name,
      itemCount: l.items?.length ?? 0,
      updatedAt: l.updatedAt,
    })),
  };
}

export async function getPublicProfile(req, res, next) {
  try {
    const { token } = req.params;
    const owner = await User.findOne({ profileShareToken: token });
    if (!owner) return res.status(404).json({ error: 'Share link not found' });

    const stats = await aggregateProfileStats(owner._id);

    // Sanity barrier preserved — token-based response shape unchanged.
    // We deliberately do NOT spread publicListsCount/publicListsPreview
    // into this response. Those fields exist for the by-username
    // endpoint, which is a different surface with different semantics.
    res.json({
      ownerDisplayName: ownerDisplayName(owner),
      displayName: owner.username,
      memberSince: owner.createdAt,
      totals: stats.totals,
      ratingsCount: stats.ratingsCount,
      quotesCount: stats.quotesCount,
      averageRating: stats.averageRating,
    });
  } catch (err) {
    next(err);
  }
}
