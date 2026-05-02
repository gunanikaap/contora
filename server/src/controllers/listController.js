import listRepository from '../repositories/listRepository.js';

const VALID_WORK_TYPES = new Set(['movie', 'tv', 'anime', 'book']);

function sanitiseName(raw) {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (trimmed.length === 0) return null;
  if (trimmed.length > 80) return null;
  return trimmed;
}

function sanitiseDescription(raw) {
  if (raw === undefined || raw === null) return '';
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (trimmed.length > 280) return null;
  return trimmed;
}

// Lightweight list shape returned by GET /api/lists. Each list carries
// itemKeys (array of "workType:workId") rather than full snapshots — enough
// for the AddToListMenu's containment checks and the detail-page badge,
// without paying the bandwidth cost of every snapshot for the hub.
function toMetadata(list) {
  return {
    _id: String(list._id),
    name: list.name,
    description: list.description ?? '',
    isPublic: !!list.isPublic,
    itemCount: list.items?.length ?? 0,
    itemKeys: (list.items ?? []).map((i) => `${i.workType}:${i.workId}`),
    shareToken: list.shareToken ?? null,
    createdAt: list.createdAt,
    updatedAt: list.updatedAt,
  };
}

function toFull(list) {
  return {
    _id: String(list._id),
    name: list.name,
    description: list.description ?? '',
    isPublic: !!list.isPublic,
    items: (list.items ?? []).map((i) => ({
      workType: i.workType,
      workId: i.workId,
      snapshot: i.snapshot ?? null,
      addedAt: i.addedAt,
    })),
    shareToken: list.shareToken ?? null,
    createdAt: list.createdAt,
    updatedAt: list.updatedAt,
  };
}

export async function listLists(req, res, next) {
  try {
    const publicOnly = req.query.publicOnly === 'true';
    const lists = await listRepository.findByUser(req.user._id, { publicOnly });
    res.json({ lists: lists.map(toMetadata) });
  } catch (err) {
    next(err);
  }
}

export async function createList(req, res, next) {
  try {
    const name = sanitiseName(req.body?.name);
    if (!name) return res.status(400).json({ error: 'Name is required (1–80 characters).' });
    const description = sanitiseDescription(req.body?.description);
    if (description === null) {
      return res.status(400).json({ error: 'Description must be 280 characters or fewer.' });
    }
    const isPublic = typeof req.body?.isPublic === 'boolean' ? req.body.isPublic : false;
    const list = await listRepository.create({
      userId: req.user._id,
      name,
      description,
      isPublic,
    });
    res.status(201).json({ list: toFull(list) });
  } catch (err) {
    next(err);
  }
}

export async function getList(req, res, next) {
  try {
    const list = await listRepository.findOneOwned(req.user._id, req.params.listId);
    if (!list) return res.status(404).json({ error: 'List not found' });
    res.json({ list: toFull(list) });
  } catch (err) {
    next(err);
  }
}

export async function updateList(req, res, next) {
  try {
    const fields = {};
    if (req.body?.name !== undefined) {
      const name = sanitiseName(req.body.name);
      if (!name) return res.status(400).json({ error: 'Name is required (1–80 characters).' });
      fields.name = name;
    }
    if (req.body?.description !== undefined) {
      const description = sanitiseDescription(req.body.description);
      if (description === null) {
        return res.status(400).json({ error: 'Description must be 280 characters or fewer.' });
      }
      fields.description = description;
    }
    if (typeof req.body?.isPublic === 'boolean') {
      fields.isPublic = req.body.isPublic;
    }
    const list = await listRepository.updateMeta(req.user._id, req.params.listId, fields);
    if (!list) return res.status(404).json({ error: 'List not found' });
    res.json({ list: toFull(list) });
  } catch (err) {
    next(err);
  }
}

export async function deleteList(req, res, next) {
  try {
    const removed = await listRepository.delete(req.user._id, req.params.listId);
    if (!removed) return res.status(404).json({ error: 'List not found' });
    res.status(204).end();
  } catch (err) {
    next(err);
  }
}

export async function addItem(req, res, next) {
  try {
    const { workType, workId, snapshot } = req.body ?? {};
    if (!VALID_WORK_TYPES.has(workType)) {
      return res.status(400).json({ error: 'workType must be movie, tv, anime, or book.' });
    }
    if (typeof workId !== 'string' || workId.trim().length === 0) {
      return res.status(400).json({ error: 'workId is required.' });
    }
    const cleanSnapshot = {
      title: typeof snapshot?.title === 'string' ? snapshot.title : '',
      posterUrl: typeof snapshot?.posterUrl === 'string' ? snapshot.posterUrl : null,
      year: Number.isFinite(snapshot?.year) ? Number(snapshot.year) : null,
    };
    const list = await listRepository.addItem(req.user._id, req.params.listId, {
      workType,
      workId: String(workId),
      snapshot: cleanSnapshot,
    });
    if (!list) return res.status(404).json({ error: 'List not found' });
    res.json({ list: toFull(list) });
  } catch (err) {
    next(err);
  }
}

export async function removeItem(req, res, next) {
  try {
    const { workType, workId } = req.params;
    if (!VALID_WORK_TYPES.has(workType)) {
      return res.status(400).json({ error: 'workType must be movie, tv, anime, or book.' });
    }
    const list = await listRepository.removeItem(req.user._id, req.params.listId, workType, workId);
    if (!list) return res.status(404).json({ error: 'List not found' });
    res.json({ list: toFull(list) });
  } catch (err) {
    next(err);
  }
}
