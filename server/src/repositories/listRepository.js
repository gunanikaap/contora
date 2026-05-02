import List from '../models/List.js';

const listRepository = {
  findByUser(userId, { publicOnly = false } = {}) {
    const filter = { userId };
    if (publicOnly) filter.isPublic = true;
    return List.find(filter).sort({ updatedAt: -1 });
  },

  findOneOwned(userId, listId) {
    return List.findOne({ _id: listId, userId });
  },

  findById(listId) {
    return List.findById(listId);
  },

  findByShareToken(token) {
    return List.findOne({ shareToken: token });
  },

  create({ userId, name, description, isPublic = false }) {
    return List.create({ userId, name, description, isPublic, items: [] });
  },

  updateMeta(userId, listId, fields) {
    const update = {};
    if (typeof fields.name === 'string') update.name = fields.name;
    if (typeof fields.description === 'string') update.description = fields.description;
    if (typeof fields.isPublic === 'boolean') update.isPublic = fields.isPublic;
    return List.findOneAndUpdate(
      { _id: listId, userId },
      update,
      { new: true, runValidators: true }
    );
  },

  delete(userId, listId) {
    return List.findOneAndDelete({ _id: listId, userId });
  },

  // Adds an item to the list. If the workType+workId combo already exists,
  // the existing entry is preserved (idempotent — adding the same work twice
  // is a no-op rather than producing duplicates or moving the addedAt date).
  async addItem(userId, listId, item) {
    const list = await List.findOne({ _id: listId, userId });
    if (!list) return null;
    const exists = list.items.some(
      (i) => i.workType === item.workType && i.workId === item.workId
    );
    if (!exists) {
      list.items.unshift({ ...item, addedAt: new Date() });
      await list.save();
    }
    return list;
  },

  async removeItem(userId, listId, workType, workId) {
    const list = await List.findOne({ _id: listId, userId });
    if (!list) return null;
    const before = list.items.length;
    list.items = list.items.filter(
      (i) => !(i.workType === workType && i.workId === workId)
    );
    if (list.items.length !== before) await list.save();
    return list;
  },

  setShareToken(userId, listId, token) {
    return List.findOneAndUpdate(
      { _id: listId, userId },
      { shareToken: token },
      { new: true }
    );
  },
};

export default listRepository;
