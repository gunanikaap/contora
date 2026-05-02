import { env } from '../config/env.js';
import User from '../models/User.js';
import Quote from '../models/Quote.js';
import Rating from '../models/Rating.js';
import listRepository from '../repositories/listRepository.js';
import { generateShareToken } from '../utils/shareToken.js';

// Build the public URL the owner shares. CLIENT_URL is the same origin used
// for OAuth redirects; falling back to a relative path keeps things working
// even when CLIENT_URL is unset in dev.
function buildShareUrl(path) {
  const base = (env.CLIENT_URL ?? '').replace(/\/$/, '');
  return `${base}${path}`;
}

// ─── Year-in-review ─────────────────────────────────────────────

export async function generateYear(req, res, next) {
  try {
    const year = Number(req.params.year);
    if (!Number.isInteger(year) || year < 1900 || year > 2100) {
      return res.status(400).json({ error: 'Invalid year' });
    }
    const token = generateShareToken();
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ error: 'User not found' });
    const others = (user.yearShareTokens ?? []).filter((entry) => entry.year !== year);
    user.yearShareTokens = [...others, { year, token, createdAt: new Date() }];
    await user.save();
    res.json({ token, url: buildShareUrl(`/share/year/${token}`) });
  } catch (err) {
    next(err);
  }
}

export async function revokeYear(req, res, next) {
  try {
    const year = Number(req.params.year);
    if (!Number.isInteger(year)) {
      return res.status(400).json({ error: 'Invalid year' });
    }
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ error: 'User not found' });
    user.yearShareTokens = (user.yearShareTokens ?? []).filter((entry) => entry.year !== year);
    await user.save();
    res.status(204).end();
  } catch (err) {
    next(err);
  }
}

// ─── Per-item: quotes and ratings ───────────────────────────────

async function setItemToken(Model, itemId, userId, token) {
  // ownership-checked update — only the owning user can set a token. Returns
  // null if the item doesn't exist or doesn't belong to this user.
  //
  // On revoke (token === null), $unset the field rather than $set: null.
  // Setting an explicit null would re-introduce the document into the
  // sparse-unique index — fine alone, but two such revoked docs collide
  // on null === null. $unset removes the field entirely so the sparse
  // index excludes it. Mirrors the User-share factory's behavior.
  const update = token === null
    ? { $unset: { shareToken: '' } }
    : { $set: { shareToken: token } };
  return Model.findOneAndUpdate(
    { _id: itemId, userId },
    update,
    { new: true }
  );
}

export async function generateQuote(req, res, next) {
  try {
    const token = generateShareToken();
    const updated = await setItemToken(Quote, req.params.quoteId, req.user._id, token);
    if (!updated) return res.status(404).json({ error: 'Quote not found' });
    res.json({ token, url: buildShareUrl(`/share/quote/${token}`) });
  } catch (err) {
    next(err);
  }
}

export async function revokeQuote(req, res, next) {
  try {
    const updated = await setItemToken(Quote, req.params.quoteId, req.user._id, null);
    if (!updated) return res.status(404).json({ error: 'Quote not found' });
    res.status(204).end();
  } catch (err) {
    next(err);
  }
}

export async function generateRating(req, res, next) {
  try {
    const token = generateShareToken();
    const updated = await setItemToken(Rating, req.params.ratingId, req.user._id, token);
    if (!updated) return res.status(404).json({ error: 'Rating not found' });
    res.json({ token, url: buildShareUrl(`/share/rating/${token}`) });
  } catch (err) {
    next(err);
  }
}

export async function revokeRating(req, res, next) {
  try {
    const updated = await setItemToken(Rating, req.params.ratingId, req.user._id, null);
    if (!updated) return res.status(404).json({ error: 'Rating not found' });
    res.status(204).end();
  } catch (err) {
    next(err);
  }
}

// ─── User-level: watchlist / watched / profile ──────────────────

async function setUserToken(userId, field, token) {
  return User.findByIdAndUpdate(userId, { [field]: token }, { new: true });
}

function makeUserTokenHandlers(field, pathPrefix) {
  return {
    async generate(req, res, next) {
      try {
        const token = generateShareToken();
        const updated = await setUserToken(req.user._id, field, token);
        if (!updated) return res.status(404).json({ error: 'User not found' });
        res.json({ token, url: buildShareUrl(`${pathPrefix}/${token}`) });
      } catch (err) { next(err); }
    },
    async revoke(req, res, next) {
      try {
        const updated = await setUserToken(req.user._id, field, null);
        if (!updated) return res.status(404).json({ error: 'User not found' });
        res.status(204).end();
      } catch (err) { next(err); }
    },
  };
}

const watchlist = makeUserTokenHandlers('watchlistShareToken', '/share/watchlist');
const watched = makeUserTokenHandlers('watchedShareToken', '/share/watched');
const ratings = makeUserTokenHandlers('ratingsShareToken', '/share/ratings');
const profile = makeUserTokenHandlers('profileShareToken', '/share/profile');
const quotesBoard = makeUserTokenHandlers('quotesBoardShareToken', '/share/quotes');

export const generateWatchlist = watchlist.generate;
export const revokeWatchlist = watchlist.revoke;
export const generateWatched = watched.generate;
export const revokeWatched = watched.revoke;
export const generateRatings = ratings.generate;
export const revokeRatings = ratings.revoke;
export const generateProfile = profile.generate;
export const revokeProfile = profile.revoke;
export const generateQuotesBoard = quotesBoard.generate;
export const revokeQuotesBoard = quotesBoard.revoke;

// ─── Lists ──────────────────────────────────────────────────────

export async function generateList(req, res, next) {
  try {
    const token = generateShareToken();
    const updated = await listRepository.setShareToken(
      req.user._id,
      req.params.listId,
      token
    );
    if (!updated) return res.status(404).json({ error: 'List not found' });
    res.json({ token, url: buildShareUrl(`/share/list/${token}`) });
  } catch (err) {
    next(err);
  }
}

export async function revokeList(req, res, next) {
  try {
    const updated = await listRepository.setShareToken(
      req.user._id,
      req.params.listId,
      null
    );
    if (!updated) return res.status(404).json({ error: 'List not found' });
    res.status(204).end();
  } catch (err) {
    next(err);
  }
}
