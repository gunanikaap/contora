import Variant from '../models/Variant.js';

const POPULATE_AUTHOR = { path: 'userId', select: 'username' };

const variantRepository = {
  create(doc) {
    return Variant.create(doc);
  },

  // Detail-page query: variants for a specific work, the requesting user's
  // own (any privacy) plus everyone else's public ones, newest first.
  async findForWork(userId, workType, workId, limit = 50) {
    return Variant.find({
      workType,
      workId: String(workId),
      $or: [{ userId }, { isPublic: true }],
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
  // a single author. Pagination via skip/limit; total via countDocuments —
  // O(n) per page-load, acceptable at capstone scale.
  async findCommunity({ authorId, page = 1, pageSize = 20 } = {}) {
    const filter = { isPublic: true };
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
