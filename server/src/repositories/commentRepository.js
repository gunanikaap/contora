import Comment from '../models/Comment.js';

const POPULATE_AUTHOR = { path: 'userId', select: 'username' };

// Build the visibility predicate: own comments (any state) OR non-hidden
// others. Guests see only non-hidden; no owner-banner exception.
function visibilityPredicate(viewerId) {
  if (viewerId) {
    return { $or: [{ userId: viewerId }, { isHidden: { $ne: true } }] };
  }
  return { isHidden: { $ne: true } };
}

const commentRepository = {
  create(doc) {
    return Comment.create(doc);
  },

  // Detail-page query: top-level (parentId=null) newest first, then replies
  // for those top-level ids oldest-first within each thread. Two separate
  // queries by design — the alternative ($graphLookup or a single sorted
  // pull) makes pagination of top-level comments harder later.
  async findForWork(workType, workId, viewerId) {
    const baseFilter = { workType, workId: String(workId) };
    const visibility = visibilityPredicate(viewerId);

    const topLevel = await Comment.find({
      ...baseFilter,
      parentId: null,
      ...visibility,
    })
      .sort({ createdAt: -1 })
      .populate(POPULATE_AUTHOR);

    if (topLevel.length === 0) {
      return { topLevel, replies: [] };
    }

    const topLevelIds = topLevel.map((c) => c._id);
    const replies = await Comment.find({
      ...baseFilter,
      parentId: { $in: topLevelIds },
      ...visibility,
    })
      .sort({ createdAt: 1 })
      .populate(POPULATE_AUTHOR);

    return { topLevel, replies };
  },

  // Paginated public read. Returns top-level comments older than the cursor
  // (or newest 20 if no cursor), plus all replies for those top-level
  // comments. Cursor is an ISO date string of the last item's createdAt
  // from the prior page; the controller computes nextCursor from the last
  // returned item.
  async findForWorkPaginated(workType, workId, viewerId, { cursor, pageSize = 20 } = {}) {
    const visibility = visibilityPredicate(viewerId);

    const topLevelQuery = {
      workType,
      workId: String(workId),
      parentId: null,
      ...visibility,
    };
    if (cursor) {
      topLevelQuery.createdAt = { $lt: new Date(cursor) };
    }

    const topLevel = await Comment.find(topLevelQuery)
      .sort({ createdAt: -1 })
      .limit(pageSize)
      .populate(POPULATE_AUTHOR);

    // Implicit reply-cascade: when no top-level comments survive the
    // visibility filter (e.g. all hidden), we return without querying
    // replies. This is what keeps replies under hidden parents invisible
    // to guests — the visibility predicate itself doesn't traverse parent
    // state. If this early return is ever removed, hidden-parent replies
    // will leak through and a parent-state filter must be added to the
    // reply query below.
    if (topLevel.length === 0) {
      return { topLevel: [], replies: [] };
    }

    const topLevelIds = topLevel.map((c) => c._id);
    const replies = await Comment.find({
      parentId: { $in: topLevelIds },
      ...visibility,
    })
      .sort({ createdAt: 1 })
      .populate(POPULATE_AUTHOR);

    return { topLevel, replies };
  },

  findById(id) {
    return Comment.findById(id).populate(POPULATE_AUTHOR);
  },

  // Unpopulated variant. Use for ownership checks where author username
  // isn't needed — saves the join.
  findByIdRaw(id) {
    return Comment.findById(id);
  },

  update(id, patch) {
    return Comment.findByIdAndUpdate(id, patch, { new: true, runValidators: true })
      .populate(POPULATE_AUTHOR);
  },

  // Soft-delete: leaves the row, replaces body with placeholder, flips flag.
  // Caller decides between this and remove() based on hasReplies(id).
  softDelete(id) {
    return Comment.findByIdAndUpdate(
      id,
      { isDeleted: true, body: '[deleted]' },
      { new: true }
    ).populate(POPULATE_AUTHOR);
  },

  remove(id) {
    return Comment.findByIdAndDelete(id);
  },

  async hasReplies(id) {
    const found = await Comment.exists({ parentId: id });
    return Boolean(found);
  },

  // Atomic +1 on reportCount; mirrors variantRepository.incrementReportCount.
  // Returns the post-increment doc so the controller can read the new count.
  incrementReportCount(id) {
    return Comment.findByIdAndUpdate(
      id,
      { $inc: { reportCount: 1 } },
      { new: true }
    );
  },

  setHidden(id, hidden) {
    return Comment.findByIdAndUpdate(
      id,
      { isHidden: hidden, hiddenAt: hidden ? new Date() : null },
      { new: true }
    ).populate(POPULATE_AUTHOR);
  },

  // Atomic ±1 on likeCount, paired with a CommentLike insert/delete by the
  // controller. Aggregation-pipeline form so we can floor the result at 0
  // in the same atomic write — defensive against any race that could
  // otherwise produce a negative count. Mongoose 7+ requires
  // updatePipeline: true to opt into the array-as-update form; same flag
  // the variant moderation backfill in server.js uses.
  async incrementLikeCount(id, delta) {
    return Comment.findByIdAndUpdate(
      id,
      [
        {
          $set: {
            likeCount: {
              $max: [0, { $add: ['$likeCount', delta] }],
            },
          },
        },
      ],
      { new: true, updatePipeline: true }
    );
  },

  // Admin queue. Surfaces anything reported at least once OR currently
  // hidden. Sort puts hidden first, then most-reported, then newest.
  async findFlagged({ page = 1, pageSize = 20 } = {}) {
    const filter = {
      $or: [{ reportCount: { $gte: 1 } }, { isHidden: true }],
    };
    const skip = (page - 1) * pageSize;
    const [items, total] = await Promise.all([
      Comment.find(filter)
        .sort({ isHidden: -1, reportCount: -1, createdAt: -1 })
        .skip(skip)
        .limit(pageSize)
        .populate(POPULATE_AUTHOR),
      Comment.countDocuments(filter),
    ]);
    return { items, total };
  },
};

export default commentRepository;
