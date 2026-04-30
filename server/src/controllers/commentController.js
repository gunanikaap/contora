import { validationResult } from 'express-validator';
import commentRepository from '../repositories/commentRepository.js';
import commentLikeRepository from '../repositories/commentLikeRepository.js';
import commentReportRepository from '../repositories/commentReportRepository.js';
import { AUTO_HIDE_THRESHOLD } from '../config/moderation.js';

const EDIT_WINDOW_MS = 5 * 60 * 1000;

// Public-facing shape. Strips Mongo internals, computes viewer-relative flags.
// admin=true exposes reportCount/hiddenAt for the admin queue surface only —
// exposing them on the public feed would leak moderation metadata about
// other users' reports.
function toWireFormat(doc, viewerId, likedSet, { admin = false } = {}) {
  const ownerId = String(doc.userId._id ?? doc.userId);
  const id = String(doc._id);
  return {
    id,
    workType: doc.workType,
    workId: doc.workId,
    parentId: doc.parentId ? String(doc.parentId) : null,
    body: doc.body,
    edited: doc.edited,
    isDeleted: doc.isDeleted,
    likeCount: doc.likeCount,
    likedByMe: likedSet ? likedSet.has(id) : false,
    isMine: viewerId ? ownerId === String(viewerId) : false,
    // isHidden is exposed unconditionally because the owner needs it to render
    // a "hidden pending review" banner on their own comment. Non-owners only
    // see hidden comments via the admin surface (which sets admin: true).
    isHidden: doc.isHidden,
    author: {
      id: ownerId,
      username: doc.userId.username ?? null,
    },
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
    ...(admin
      ? { reportCount: doc.reportCount, hiddenAt: doc.hiddenAt }
      : {}),
  };
}

function toReportWireFormat(report) {
  const reporter = report.reporterId;
  return {
    id: String(report._id),
    reason: report.reason,
    note: report.note ?? '',
    status: report.status,
    createdAt: report.createdAt,
    reporter: {
      id: reporter?._id?.toString() ?? null,
      username: reporter?.username ?? null,
    },
  };
}

// ─── User-facing handlers ──────────────────────────────────────────

export async function createComment(req, res, next) {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const { workType, workId, body, parentId } = req.body;

    // Reply validation: parent must exist, be top-level, target the same work.
    // Replies-to-replies and cross-work injection are both 400s here.
    if (parentId) {
      const parent = await commentRepository.findByIdRaw(parentId);
      if (!parent) {
        return res.status(400).json({ error: 'Parent comment does not exist.' });
      }
      if (parent.parentId !== null) {
        return res.status(400).json({ error: 'Replies can only be made on top-level comments.' });
      }
      if (parent.workType !== workType || parent.workId !== String(workId)) {
        return res.status(400).json({ error: 'Reply must be on the same work as its parent.' });
      }
    }

    const created = await commentRepository.create({
      userId: req.user._id,
      workType,
      workId: String(workId),
      body,
      parentId: parentId ?? null,
    });
    const populated = await commentRepository.findById(created._id);
    res.status(201).json({ comment: toWireFormat(populated, req.user._id, null) });
  } catch (err) {
    next(err);
  }
}

export async function listCommentsForWork(req, res, next) {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const { workType, workId, cursor } = req.query;
    // Mounted with optionalAuth — req.user is undefined for guests.
    const viewerId = req.user?._id ?? null;
    const pageSize = 20;

    const { topLevel, replies } = await commentRepository.findForWorkPaginated(
      workType,
      workId,
      viewerId,
      { cursor, pageSize }
    );

    // Hydrate viewer's like-state across the whole returned set in one query.
    // Empty for guests (repo short-circuits) and for empty result sets.
    const allIds = [...topLevel, ...replies].map((c) => String(c._id));
    const likes = await commentLikeRepository.findByUserForComments(viewerId, allIds);
    const likedSet = new Set(likes.map((l) => String(l.commentId)));

    // Cursor only continues when the page was full — a short page means we've
    // hit the tail and the client should stop requesting.
    const nextCursor = topLevel.length === pageSize
      ? topLevel[topLevel.length - 1].createdAt.toISOString()
      : null;

    res.json({
      topLevel: topLevel.map((c) => toWireFormat(c, viewerId, likedSet)),
      replies: replies.map((c) => toWireFormat(c, viewerId, likedSet)),
      nextCursor,
    });
  } catch (err) {
    next(err);
  }
}

export async function updateComment(req, res, next) {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const existing = await commentRepository.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Comment not found' });

    const ownerId = String(existing.userId._id ?? existing.userId);
    if (ownerId !== String(req.user._id)) {
      return res.status(403).json({ error: 'Not your comment' });
    }

    if (Date.now() - existing.createdAt.getTime() > EDIT_WINDOW_MS) {
      return res.status(403).json({
        error: 'Edit window expired. Comments can only be edited within 5 minutes of posting.',
      });
    }

    if (existing.isDeleted) {
      return res.status(400).json({ error: "A deleted comment can't be edited." });
    }

    const updated = await commentRepository.update(req.params.id, {
      body: req.body.body,
      edited: true,
    });

    const likes = await commentLikeRepository.findByUserForComments(
      req.user._id,
      [String(updated._id)]
    );
    const likedSet = new Set(likes.map((l) => String(l.commentId)));

    res.json({ comment: toWireFormat(updated, req.user._id, likedSet) });
  } catch (err) {
    next(err);
  }
}

export async function deleteComment(req, res, next) {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const existing = await commentRepository.findByIdRaw(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Comment not found' });
    if (String(existing.userId) !== String(req.user._id)) {
      return res.status(403).json({ error: 'Not your comment' });
    }

    const hasReplies = await commentRepository.hasReplies(req.params.id);
    if (hasReplies) {
      // Soft-delete: tombstone preserves reply threading. Body becomes
      // "[deleted]", isDeleted flips true, row stays.
      const tombstone = await commentRepository.softDelete(req.params.id);
      return res.json({ comment: toWireFormat(tombstone, req.user._id, null) });
    }

    // Leaf comment — hard delete with cascade on likes (no orphans).
    await commentLikeRepository.removeAllForComment(req.params.id);
    await commentRepository.remove(req.params.id);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
}

// ─── Likes ─────────────────────────────────────────────────────────

export async function likeComment(req, res, next) {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const existing = await commentRepository.findByIdRaw(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Comment not found' });
    if (existing.isDeleted) {
      return res.status(400).json({ error: "Can't like a deleted comment." });
    }
    if (existing.isHidden) {
      return res.status(400).json({ error: "Can't like a hidden comment." });
    }

    try {
      await commentLikeRepository.create({
        commentId: existing._id,
        userId: req.user._id,
      });
    } catch (err) {
      if (err?.code === 11000) {
        // E11000 on (commentId, userId) unique — already liked. Idempotent
        // success without bumping the count.
        return res.json({ liked: true, likeCount: existing.likeCount });
      }
      throw err;
    }

    const incremented = await commentRepository.incrementLikeCount(req.params.id, +1);
    res.json({ liked: true, likeCount: incremented.likeCount });
  } catch (err) {
    next(err);
  }
}

export async function unlikeComment(req, res, next) {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const removed = await commentLikeRepository.remove({
      commentId: req.params.id,
      userId: req.user._id,
    });

    if (!removed) {
      // Wasn't liked — idempotent unlike. Surface current count without a
      // decrement so the UI can sync state.
      const existing = await commentRepository.findByIdRaw(req.params.id);
      if (!existing) return res.status(404).json({ error: 'Comment not found' });
      return res.json({ liked: false, likeCount: existing.likeCount });
    }

    const decremented = await commentRepository.incrementLikeCount(req.params.id, -1);
    res.json({ liked: false, likeCount: decremented.likeCount });
  } catch (err) {
    next(err);
  }
}

// ─── Reporting ─────────────────────────────────────────────────────

export async function reportComment(req, res, next) {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const existing = await commentRepository.findByIdRaw(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Comment not found' });

    if (String(existing.userId) === String(req.user._id)) {
      return res.status(400).json({ error: "You can't report your own comment." });
    }

    try {
      await commentReportRepository.create({
        commentId: existing._id,
        reporterId: req.user._id,
        reason: req.body.reason,
        note: req.body.note ?? '',
      });
    } catch (err) {
      if (err?.code === 11000) {
        return res.status(409).json({ error: "You've already reported this comment." });
      }
      throw err;
    }

    // Two-step: bump count, then conditionally hide. Idempotent — two reports
    // landing simultaneously may both attempt the hide, last write wins.
    const incremented = await commentRepository.incrementReportCount(req.params.id);
    let autoHidden = false;
    if (incremented && incremented.reportCount >= AUTO_HIDE_THRESHOLD && !incremented.isHidden) {
      await commentRepository.setHidden(req.params.id, true);
      autoHidden = true;
    }

    res.status(201).json({ reported: true, autoHidden });
  } catch (err) {
    next(err);
  }
}

// ─── Admin moderation surface (mounted under /api/admin) ──────────

export async function adminListFlaggedComments(req, res, next) {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const page = Number(req.query.page ?? 1);
    const pageSize = Math.min(Number(req.query.pageSize ?? 20), 50);
    const { items, total } = await commentRepository.findFlagged({ page, pageSize });

    // N+1 sub-query for the latest 5 reports per flagged comment, in parallel.
    // Per Variant precedent: at admin-queue sizes (single digits typically),
    // N+1 is the simpler and clearer pattern.
    const enriched = await Promise.all(
      items.map(async (comment) => {
        const reports = await commentReportRepository.findRecentForComment(comment._id, 5);
        return {
          ...toWireFormat(comment, req.user._id, null, { admin: true }),
          reports: reports.map(toReportWireFormat),
        };
      })
    );

    res.json({
      comments: enriched,
      page,
      pageSize,
      total,
      hasMore: (page - 1) * pageSize + items.length < total,
    });
  } catch (err) {
    next(err);
  }
}

export async function adminRestoreComment(req, res, next) {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const existing = await commentRepository.findByIdRaw(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Comment not found' });

    const updated = await commentRepository.setHidden(req.params.id, false);
    await commentReportRepository.resolveAllForComment(req.params.id, {
      resolution: 'restored',
      resolvedBy: req.user._id,
    });

    res.json({ comment: toWireFormat(updated, req.user._id, null, { admin: true }) });
  } catch (err) {
    next(err);
  }
}

export async function adminDeleteComment(req, res, next) {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const existing = await commentRepository.findByIdRaw(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Comment not found' });

    const hasReplies = await commentRepository.hasReplies(req.params.id);
    if (hasReplies) {
      // Same tombstone preservation as the user-delete path.
      await commentRepository.softDelete(req.params.id);
    } else {
      await commentLikeRepository.removeAllForComment(req.params.id);
      await commentRepository.remove(req.params.id);
    }

    await commentReportRepository.resolveAllForComment(req.params.id, {
      resolution: 'deleted',
      resolvedBy: req.user._id,
    });

    res.status(204).end();
  } catch (err) {
    next(err);
  }
}
