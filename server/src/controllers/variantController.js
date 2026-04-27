import { validationResult } from 'express-validator';
import variantRepository from '../repositories/variantRepository.js';
import userRepository from '../repositories/userRepository.js';

// Per-request shape for the wire. `isMine` is computed against the calling
// user, not stored on the document — hence not part of the model.
function toWireFormat(variant, currentUserId) {
  const author = variant.userId;
  const authorId = author?._id?.toString() ?? String(author);
  const authorUsername = author?.username ?? null;
  return {
    id: variant._id.toString(),
    workType: variant.workType,
    workId: variant.workId,
    workTitle: variant.workTitle,
    prompt: variant.prompt,
    content: variant.content,
    isPublic: variant.isPublic,
    createdAt: variant.createdAt,
    updatedAt: variant.updatedAt,
    author: { id: authorId, username: authorUsername },
    isMine: authorId === String(currentUserId),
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
