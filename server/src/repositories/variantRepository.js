import Variant from '../models/Variant.js';

const POPULATE_AUTHOR = { path: 'userId', select: 'username' };

const variantRepository = {
  create(doc) {
    return Variant.create(doc);
  },

  // Detail-page query: variants for a specific work, the requesting user's
  // own (any privacy, including hidden — owner sees their own with banner)
  // plus everyone else's public, non-hidden ones, newest first.
  async findForWork(userId, workType, workId, limit = 50) {
    return Variant.find({
      workType,
      workId: String(workId),
      $or: [
        { userId },
        { isPublic: true, isHidden: { $ne: true } },
      ],
    })
      .sort({ createdAt: -1 })
      .limit(limit)
      .populate(POPULATE_AUTHOR);
  },

  // Hub query: all variants by the requesting user, paginated.
  async findByUser(userId, { page = 1, pageSize = 20 } = {}) {
    const skip = (page - 1) * pageSize;
    const [items, total] = await Promise.all([
      Variant.find({ userId })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(pageSize)
        .populate(POPULATE_AUTHOR),
      Variant.countDocuments({ userId }),
    ]);
    return { items, total };
  },

  // Community feed: all public variants newest first, optionally filtered to
  // a single author. Hidden variants (auto-hidden by report threshold or
  // hidden by admin action) are excluded; their owners still see them in
  // findByUser with a banner.
  async findCommunity({ authorId, page = 1, pageSize = 20 } = {}) {
    const filter = { isPublic: true, isHidden: { $ne: true } };
    if (authorId) filter.userId = authorId;
    const skip = (page - 1) * pageSize;
    const [items, total] = await Promise.all([
      Variant.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(pageSize)
        .populate(POPULATE_AUTHOR),
      Variant.countDocuments(filter),
    ]);
    return { items, total };
  },

  // Admin queue. Surfaces anything with at least one report OR currently
  // hidden. Sort puts hidden first, then most-reported, then newest.
  async findFlagged({ page = 1, pageSize = 20 } = {}) {
    const filter = {
      $or: [{ reportCount: { $gte: 1 } }, { isHidden: true }],
    };
    const skip = (page - 1) * pageSize;
    const [items, total] = await Promise.all([
      Variant.find(filter)
        .sort({ isHidden: -1, reportCount: -1, createdAt: -1 })
        .skip(skip)
        .limit(pageSize)
        .populate(POPULATE_AUTHOR),
      Variant.countDocuments(filter),
    ]);
    return { items, total };
  },

  // Atomic +1 on reportCount; the auto-hide flip is a separate (idempotent)
  // call by the caller when the new count crosses the threshold. Returns
  // the post-increment doc so the controller can read the new count.
  async incrementReportCount(id) {
    return Variant.findByIdAndUpdate(
      id,
      { $inc: { reportCount: 1 } },
      { new: true }
    );
  },

  // Used by the auto-hide trigger and by admin restore. Setting hidden=true
  // also stamps hiddenAt; setting false clears it.
  async setHidden(id, hidden) {
    return Variant.findByIdAndUpdate(
      id,
      {
        isHidden: hidden,
        hiddenAt: hidden ? new Date() : null,
      },
      { new: true }
    ).populate(POPULATE_AUTHOR);
  },

  // Activity-feed source. Returns public, non-hidden variants authored by
  // any user in `userIds`, optionally older than `cursor` for pagination.
  // Lean so the feed controller can build a uniform wire shape without
  // hydrating Mongoose documents — drops .populate's chained methods,
  // controller projects fields off the populated author plain object.
  async findByUserIds(userIds, { cursor, limit = 20 } = {}) {
    const filter = {
      userId: { $in: userIds },
      isPublic: true,
      isHidden: { $ne: true },
    };
    if (cursor) filter.createdAt = { $lt: new Date(cursor) };
    return Variant.find(filter)
      .sort({ createdAt: -1 })
      .limit(limit)
      .populate(POPULATE_AUTHOR)
      .lean();
  },

  findById(id) {
    return Variant.findById(id).populate(POPULATE_AUTHOR);
  },

  update(id, patch) {
    return Variant.findByIdAndUpdate(id, patch, { new: true, runValidators: true })
      .populate(POPULATE_AUTHOR);
  },

  remove(id) {
    return Variant.findByIdAndDelete(id);
  },
};

export default variantRepository;
