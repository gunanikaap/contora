import { validationResult } from 'express-validator';
import variantReplyRepository from '../repositories/variantReplyRepository.js';
import variantReplyReportRepository from '../repositories/variantReplyReportRepository.js';
import variantRepository from '../repositories/variantRepository.js';
import { AUTO_HIDE_THRESHOLD } from '../config/moderation.js';

// Public-facing wire shape. Strips Mongo internals; computes viewer-relative
// flags. admin=true exposes reportCount/hiddenAt for the future admin UI;
// hidden bodies stay redacted from non-admin non-owner viewers (own author
// always sees their own body so they can render an "under review" affordance).
function toWireFormat(reply, viewerId, { admin = false } = {}) {
  if (!reply) return null;
  const author = reply.userId;
  const ownerId = author?._id ? String(author._id) : String(author);
  const isMine = viewerId ? ownerId === String(viewerId) : false;
  const wire = {
    id: String(reply._id),
    variantId: String(reply.variantId),
    body: reply.isHidden && !isMine && !admin ? '' : reply.body,
    isHidden: reply.isHidden,
    isMine,
    author: author && author.username
      ? { id: ownerId, username: author.username }
      : { id: ownerId, username: null },
    createdAt: reply.createdAt,
    updatedAt: reply.updatedAt,
  };
  if (admin) {
    wire.reportCount = reply.reportCount;
    wire.hiddenAt = reply.hiddenAt;
  }
  return wire;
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

// ─── User-facing handlers ─────────────────────────────────────────

export async function listForVariant(req, res, next) {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const { variantId } = req.params;
    const page = Number(req.query.page) || 1;
    const pageSize = Math.min(Number(req.query.pageSize) || 20, 50);
    const viewerId = req.user?._id ?? null;

    const result = await variantReplyRepository.findForVariant(variantId, viewerId, {
      page,
      pageSize,
    });

    res.json({
      replies: result.items.map((r) => toWireFormat(r, viewerId)),
      total: result.total,
      page: result.page,
      pageSize: result.pageSize,
    });
  } catch (err) {
    next(err);
  }
}

export async function createReply(req, res, next) {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const { variantId } = req.params;
    const { body } = req.body;

    // Confirm the variant exists and is reply-able. Hidden / private
    // variants are 404 — same redaction as the per-work variant list.
    const variant = await variantRepository.findById(variantId);
    if (!variant || variant.isHidden || !variant.isPublic) {
      return res.status(404).json({ error: 'Variant not found.' });
    }

    const reply = await variantReplyRepository.create({
      userId: req.user._id,
      variantId,
      body,
    });
    const populated = await variantReplyRepository.findById(reply._id);
    res.status(201).json({ reply: toWireFormat(populated, req.user._id) });
  } catch (err) {
    next(err);
  }
}

export async function deleteReply(req, res, next) {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const { id } = req.params;
    const reply = await variantReplyRepository.findByIdRaw(id);
    if (!reply) return res.status(404).json({ error: 'Reply not found.' });
    if (String(reply.userId) !== String(req.user._id)) {
      return res.status(403).json({ error: "You can't delete someone else's reply." });
    }
    await variantReplyRepository.remove(id);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
}

export async function reportReply(req, res, next) {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const { id } = req.params;
    const { reason, note } = req.body;

    const existing = await variantReplyRepository.findByIdRaw(id);
    if (!existing) return res.status(404).json({ error: 'Reply not found.' });
    if (String(existing.userId) === String(req.user._id)) {
      return res.status(400).json({ error: "You can't report your own reply." });
    }

    try {
      await variantReplyReportRepository.create({
        replyId: existing._id,
        reporterId: req.user._id,
        reason,
        note: note ?? '',
      });
    } catch (err) {
      if (err?.code === 11000) {
        return res.status(409).json({ error: "You've already reported this reply." });
      }
      throw err;
    }

    // Two-step: bump count, then conditionally hide. Mirrors the Comment
    // and Variant patterns — idempotent under concurrent reports (last
    // write wins on the hide flag).
    const incremented = await variantReplyRepository.incrementReportCount(id);
    let autoHidden = false;
    if (incremented && incremented.reportCount >= AUTO_HIDE_THRESHOLD && !incremented.isHidden) {
      await variantReplyRepository.setHidden(id, true);
      autoHidden = true;
    }

    res.status(201).json({ reported: true, autoHidden });
  } catch (err) {
    next(err);
  }
}

// ─── Admin handlers (mounted under /api/admin) ────────────────────
// Endpoints ship now so the future admin-UI session has them ready.
// No frontend consumer in the current build.

export async function adminListFlaggedReplies(req, res, next) {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const page = Number(req.query.page ?? 1);
    const pageSize = Math.min(Number(req.query.pageSize ?? 20), 50);
    const { items, total } = await variantReplyRepository.findFlagged({ page, pageSize });

    // N+1 sub-query for the latest 5 reports per flagged reply, in
    // parallel. Mirrors the Comment admin pattern at admin-queue scale.
    const enriched = await Promise.all(
      items.map(async (reply) => {
        const reports = await variantReplyReportRepository.findRecentForReply(reply._id, 5);
        return {
          ...toWireFormat(reply, req.user._id, { admin: true }),
          reports: reports.map(toReportWireFormat),
        };
      })
    );

    res.json({ replies: enriched, total, page, pageSize });
  } catch (err) {
    next(err);
  }
}

export async function adminRestoreReply(req, res, next) {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const { id } = req.params;
    const reply = await variantReplyRepository.findByIdRaw(id);
    if (!reply) return res.status(404).json({ error: 'Reply not found.' });
    const restored = await variantReplyRepository.setHidden(id, false);
    await variantReplyReportRepository.resolveAllForReply(id, {
      resolution: 'restored',
      resolvedBy: req.user._id,
    });
    res.json({ reply: toWireFormat(restored, req.user._id, { admin: true }) });
  } catch (err) {
    next(err);
  }
}

export async function adminDeleteReply(req, res, next) {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const { id } = req.params;
    const reply = await variantReplyRepository.findByIdRaw(id);
    if (!reply) return res.status(404).json({ error: 'Reply not found.' });
    await variantReplyRepository.remove(id);
    await variantReplyReportRepository.resolveAllForReply(id, {
      resolution: 'deleted',
      resolvedBy: req.user._id,
    });
    res.status(204).end();
  } catch (err) {
    next(err);
  }
}
