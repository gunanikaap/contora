import { validationResult } from 'express-validator';
import variantRepository from '../repositories/variantRepository.js';
import userRepository from '../repositories/userRepository.js';
import reportRepository from '../repositories/reportRepository.js';
import { AUTO_HIDE_THRESHOLD } from '../config/moderation.js';

// Per-request shape for the wire. `isMine` is computed against the calling
// user, not stored on the document — hence not part of the model.
//
// `isHidden` is always exposed (the owner needs it to render the "hidden
// pending review" banner). `reportCount` and `hiddenAt` only flow when
// admin=true — exposing them on the public feed would leak metadata about
// other users' moderation activity.
function toWireFormat(variant, currentUserId, { admin = false } = {}) {
  const author = variant.userId;
  const authorId = author?._id?.toString() ?? String(author);
  const authorUsername = author?.username ?? null;
  const out = {
    id: variant._id.toString(),
    workType: variant.workType,
    workId: variant.workId,
    workTitle: variant.workTitle,
    prompt: variant.prompt,
    content: variant.content,
    isPublic: variant.isPublic,
    isHidden: Boolean(variant.isHidden),
    createdAt: variant.createdAt,
    updatedAt: variant.updatedAt,
    author: { id: authorId, username: authorUsername },
    isMine: authorId === String(currentUserId),
  };
  if (admin) {
    out.reportCount = variant.reportCount ?? 0;
    out.hiddenAt = variant.hiddenAt ?? null;
  }
  return out;
}

function toReportWireFormat(report) {
  const reporter = report.reporterId;
  return {
    id: report._id.toString(),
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

export async function createVariant(req, res, next) {
  try {
    const { workType, workId, workTitle, prompt, content, isPublic } = req.body;
    const variant = await variantRepository.create({
      userId: req.user._id,
      workType,
      workId: String(workId),
      workTitle,
      prompt,
      content,
      isPublic: isPublic ?? true,
    });
    const populated = await variantRepository.findById(variant._id);
    res.status(201).json({ variant: toWireFormat(populated, req.user._id) });
  } catch (err) {
    next(err);
  }
}

export async function listVariantsForWork(req, res, next) {
  try {
    const { workType, workId } = req.query;
    const variants = await variantRepository.findForWork(req.user._id, workType, workId);
    res.json({ variants: variants.map((v) => toWireFormat(v, req.user._id)) });
  } catch (err) {
    next(err);
  }
}

export async function listMyVariants(req, res, next) {
  try {
    const page = Number(req.query.page ?? 1);
    const pageSize = Number(req.query.pageSize ?? 20);
    const { items, total } = await variantRepository.findByUser(req.user._id, { page, pageSize });
    res.json({
      variants: items.map((v) => toWireFormat(v, req.user._id)),
      page,
      pageSize,
      total,
      hasMore: page * pageSize < total,
    });
  } catch (err) {
    next(err);
  }
}

// Community feed: all public variants newest first, optionally filtered to
// a single author by username. Username lookup happens in the controller
// (not the repo) so a missing user can short-circuit to an empty result
// without a Variants query.
export async function listCommunity(req, res, next) {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const page = Number(req.query.page ?? 1);
    const pageSize = Math.min(Number(req.query.pageSize ?? 20), 50);
    const author = req.query.author ?? null;

    let authorId = null;
    if (author) {
      const user = await userRepository.findByUsername(author);
      if (!user) {
        return res.json({
          variants: [],
          page,
          pageSize,
          total: 0,
          hasMore: false,
        });
      }
      authorId = user._id;
    }

    const { items, total } = await variantRepository.findCommunity({
      authorId,
      page,
      pageSize,
    });

    res.json({
      variants: items.map((v) => toWireFormat(v, req.user._id)),
      page,
      pageSize,
      total,
      hasMore: (page - 1) * pageSize + items.length < total,
    });
  } catch (err) {
    next(err);
  }
}

export async function updateVariant(req, res, next) {
  try {
    const existing = await variantRepository.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Variant not found' });
    if (String(existing.userId._id ?? existing.userId) !== String(req.user._id)) {
      return res.status(403).json({ error: 'Not your variation' });
    }
    const patch = {};
    if (req.body.prompt !== undefined)   patch.prompt = req.body.prompt;
    if (req.body.content !== undefined)  patch.content = req.body.content;
    if (req.body.isPublic !== undefined) patch.isPublic = req.body.isPublic;
    const updated = await variantRepository.update(req.params.id, patch);
    res.json({ variant: toWireFormat(updated, req.user._id) });
  } catch (err) {
    next(err);
  }
}

export async function deleteVariant(req, res, next) {
  try {
    const existing = await variantRepository.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Variant not found' });
    if (String(existing.userId._id ?? existing.userId) !== String(req.user._id)) {
      return res.status(403).json({ error: 'Not your variation' });
    }
    await variantRepository.remove(req.params.id);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
}

// ───────────────────────────────────────────────────────────────
// Reporting
// ───────────────────────────────────────────────────────────────

export async function reportVariant(req, res, next) {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const existing = await variantRepository.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Variant not found' });

    const ownerId = String(existing.userId._id ?? existing.userId);
    if (ownerId === String(req.user._id)) {
      return res.status(400).json({ error: "You can't report your own variation." });
    }

    try {
      await reportRepository.create({
        variantId: existing._id,
        reporterId: req.user._id,
        reason: req.body.reason,
        note: req.body.note ?? '',
      });
    } catch (err) {
      // E11000: duplicate key on the (variantId, reporterId) unique index.
      // Surface as 409 so the client can show "already reported" inline.
      if (err?.code === 11000) {
        return res.status(409).json({ error: "You've already reported this variation." });
      }
      throw err;
    }

    // Two-step: bump the count, then conditionally hide. Idempotent — two
    // reports landing simultaneously may both attempt the hide, last write
    // wins, no harm.
    const incremented = await variantRepository.incrementReportCount(req.params.id);
    let autoHidden = false;
    if (incremented && incremented.reportCount >= AUTO_HIDE_THRESHOLD && !incremented.isHidden) {
      await variantRepository.setHidden(req.params.id, true);
      autoHidden = true;
    }

    res.status(201).json({ reported: true, autoHidden });
  } catch (err) {
    next(err);
  }
}

// ───────────────────────────────────────────────────────────────
// Admin moderation surface (mounted under /api/admin)
// ───────────────────────────────────────────────────────────────

export async function adminListFlaggedVariants(req, res, next) {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const page = Number(req.query.page ?? 1);
    const pageSize = Math.min(Number(req.query.pageSize ?? 20), 50);
    const { items, total } = await variantRepository.findFlagged({ page, pageSize });

    // Per-variant sub-query for the latest 5 reports, in parallel. At the
    // sizes this admin queue runs at (single digits typically), N+1 is the
    // simpler and clearer pattern.
    const enriched = await Promise.all(
      items.map(async (variant) => {
        const reports = await reportRepository.findRecentForVariant(variant._id, 5);
        return {
          ...toWireFormat(variant, req.user._id, { admin: true }),
          reports: reports.map(toReportWireFormat),
        };
      })
    );

    res.json({
      variants: enriched,
      page,
      pageSize,
      total,
      hasMore: (page - 1) * pageSize + items.length < total,
    });
  } catch (err) {
    next(err);
  }
}

export async function adminRestoreVariant(req, res, next) {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const existing = await variantRepository.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Variant not found' });

    const updated = await variantRepository.setHidden(req.params.id, false);
    await reportRepository.resolveAllForVariant(req.params.id, {
      resolution: 'restored',
      resolvedBy: req.user._id,
    });

    res.json({ variant: toWireFormat(updated, req.user._id, { admin: true }) });
  } catch (err) {
    next(err);
  }
}

export async function adminDeleteVariant(req, res, next) {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const existing = await variantRepository.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Variant not found' });

    await variantRepository.remove(req.params.id);
    await reportRepository.resolveAllForVariant(req.params.id, {
      resolution: 'deleted',
      resolvedBy: req.user._id,
    });

    res.status(204).end();
  } catch (err) {
    next(err);
  }
}
