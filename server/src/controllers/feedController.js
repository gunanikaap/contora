import followRepository from '../repositories/followRepository.js';
import ratingRepository from '../repositories/ratingRepository.js';
import variantRepository from '../repositories/variantRepository.js';
import variantReplyRepository from '../repositories/variantReplyRepository.js';

// Activity feed for the logged-in user. Fans out to three sources in
// parallel — Ratings, Variants, VariantReplies — each filtered to the
// set of users the viewer follows, merges by createdAt desc, slices to
// the requested limit, and returns a single heterogeneous list.
//
// Cursor pagination: each fan-out passes the same `cursor` (ISO date
// string) to its repository, which applies createdAt < cursor. After the
// merge we slice to limit; nextCursor is the createdAt of the last item
// shown when the page is full, null otherwise.
//
// Why fan-out + in-memory merge rather than a $unionWith aggregation:
// the three collections have different shapes; a union would force a
// projection step on each side and complicate per-source filters
// (Variant's isPublic/isHidden, VariantReply's isHidden). Three small
// indexed queries + a sort over ≤3*limit items is the simpler call.

const DEFAULT_LIMIT = 20;

function ratingToWire(r) {
  const author = r.userId; // populated lean
  return {
    _feedType: 'rating',
    _id: String(r._id),
    createdAt: r.createdAt,
    author: {
      id: author?._id ? String(author._id) : null,
      username: author?.username ?? null,
    },
    workType: r.workType,
    workId: r.workId,
    value: r.value,
    movieSnapshot: r.movieSnapshot ?? null,
  };
}

// Mirrors the shape variantController.toWireFormat produces, since the
// frontend's existing VariantCard reads variant.id / variant.author /
// variant.isMine. isMine is hard-coded false — feed items belong to
// people the viewer follows, never the viewer themselves.
function variantToWire(v) {
  const author = v.userId;
  return {
    _feedType: 'variant',
    _id: String(v._id),
    createdAt: v.createdAt,
    author: {
      id: author?._id ? String(author._id) : null,
      username: author?.username ?? null,
    },
    id: String(v._id),
    workType: v.workType,
    workId: v.workId,
    workTitle: v.workTitle,
    prompt: v.prompt,
    content: v.content,
    isPublic: v.isPublic,
    isHidden: false,
    isMine: false,
  };
}

function replyToWire(reply) {
  const author = reply.userId;
  const variant = reply.variantId;
  const variantAuthor = variant?.userId;
  return {
    _feedType: 'reply',
    _id: String(reply._id),
    createdAt: reply.createdAt,
    author: {
      id: author?._id ? String(author._id) : null,
      username: author?.username ?? null,
    },
    body: reply.body,
    variant: variant
      ? {
          id: String(variant._id),
          workType: variant.workType,
          workId: variant.workId,
          workTitle: variant.workTitle,
          author: {
            id: variantAuthor?._id ? String(variantAuthor._id) : null,
            username: variantAuthor?.username ?? null,
          },
        }
      : null,
  };
}

export async function getFeed(req, res, next) {
  try {
    const cursor = req.query.cursor; // undefined or ISO string (validated)
    // Coerce explicitly: express-validator's .toInt() mutator doesn't
    // persist on req.query under Express 5 (the property is a getter), so
    // the validated value still arrives here as a string. The strict
    // equality check `sliced.length === limit` later relies on this being
    // a real number, otherwise nextCursor falls to null on every paged
    // request.
    const limit = Number(req.query.limit) || DEFAULT_LIMIT;

    const followingIds = await followRepository.getFollowingIds(req.user._id);
    if (followingIds.length === 0) {
      // isEmpty: true is the explicit "you don't follow anyone" signal.
      // Distinct from items=[] with isEmpty=false, which means "your
      // followees just haven't posted in the cursor window" (frontend
      // can render the same empty copy or a different one).
      return res.json({ items: [], nextCursor: null, isEmpty: true });
    }

    const [ratings, variants, replies] = await Promise.all([
      ratingRepository.findByUserIds(followingIds, { cursor, limit }),
      variantRepository.findByUserIds(followingIds, { cursor, limit }),
      variantReplyRepository.findByUserIds(followingIds, { cursor, limit }),
    ]);

    const merged = [
      ...ratings.map(ratingToWire),
      ...variants.map(variantToWire),
      ...replies.map(replyToWire),
    ];

    merged.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    const sliced = merged.slice(0, limit);
    // Next cursor only when we hit the limit — a short page means the
    // followees' activity in this window is exhausted across all three
    // sources and there's nothing further to load.
    const nextCursor =
      sliced.length === limit
        ? new Date(sliced[sliced.length - 1].createdAt).toISOString()
        : null;

    res.json({ items: sliced, nextCursor, isEmpty: false });
  } catch (err) {
    next(err);
  }
}
