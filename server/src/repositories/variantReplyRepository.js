import VariantReply from '../models/VariantReply.js';

const POPULATE_AUTHOR = { path: 'userId', select: 'username' };

// Mirrors commentRepository, with the cuts for VariantReply: no
// softDelete (single-level — no children to preserve), no like methods,
// no parentId-aware queries.

const variantReplyRepository = {
  create(doc) {
    return VariantReply.create(doc);
  },

  // Visibility filter mirrors the comment pattern: own replies (any state)
  // OR non-hidden others. Guests see only non-hidden.
  async findForVariant(variantId, viewerId, { page = 1, pageSize = 20 } = {}) {
    const visibility = viewerId
      ? { $or: [{ userId: viewerId }, { isHidden: { $ne: true } }] }
      : { isHidden: { $ne: true } };
    const filter = { variantId, ...visibility };
    const [items, total] = await Promise.all([
      VariantReply.find(filter)
        .sort({ createdAt: 1 })
        .skip((page - 1) * pageSize)
        .limit(pageSize)
        .populate(POPULATE_AUTHOR),
      VariantReply.countDocuments(filter),
    ]);
    return { items, total, page, pageSize };
  },

  // Activity-feed source. Returns non-hidden replies authored by any user
  // in `userIds`, optionally older than `cursor` for pagination. The
  // variantId populate carries enough context (workTitle/Type/Id + variant
  // author username) to render "@user replied to @author's variation on
  // {workTitle}" without a follow-up fetch.
  async findByUserIds(userIds, { cursor, limit = 20 } = {}) {
    const filter = { userId: { $in: userIds }, isHidden: { $ne: true } };
    if (cursor) filter.createdAt = { $lt: new Date(cursor) };
    return VariantReply.find(filter)
      .select('_id userId variantId body createdAt')
      .sort({ createdAt: -1 })
      .limit(limit)
      .populate({ path: 'userId', select: 'username' })
      .populate({
        path: 'variantId',
        select: 'workTitle workType workId userId',
        populate: { path: 'userId', select: 'username' },
      })
      .lean();
  },

  findById(id) {
    return VariantReply.findById(id).populate(POPULATE_AUTHOR);
  },

  // Unpopulated. Use for ownership / existence checks where author
  // username isn't needed — saves the join.
  findByIdRaw(id) {
    return VariantReply.findById(id);
  },

  remove(id) {
    return VariantReply.findByIdAndDelete(id);
  },

  // Atomic +1 on reportCount. Returns the post-increment doc so the
  // controller can read the new count and decide whether to auto-hide.
  incrementReportCount(id) {
    return VariantReply.findByIdAndUpdate(
      id,
      { $inc: { reportCount: 1 } },
      { new: true }
    );
  },

  setHidden(id, hidden) {
    return VariantReply.findByIdAndUpdate(
      id,
      { isHidden: hidden, hiddenAt: hidden ? new Date() : null },
      { new: true }
    ).populate(POPULATE_AUTHOR);
  },

  // Admin queue. Surfaces anything reported at least once OR currently
  // hidden. Sort puts hidden first, then most-reported, then newest.
  // Mirrors commentRepository.findFlagged.
  async findFlagged({ page = 1, pageSize = 20 } = {}) {
    const filter = {
      $or: [{ reportCount: { $gte: 1 } }, { isHidden: true }],
    };
    const skip = (page - 1) * pageSize;
    const [items, total] = await Promise.all([
      VariantReply.find(filter)
        .sort({ isHidden: -1, reportCount: -1, createdAt: -1 })
        .skip(skip)
        .limit(pageSize)
        .populate(POPULATE_AUTHOR),
      VariantReply.countDocuments(filter),
    ]);
    return { items, total };
  },
};

export default variantReplyRepository;
