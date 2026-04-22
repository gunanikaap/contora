import Quote from '../models/Quote.js';

const quoteRepository = {
  create(data) {
    return Quote.create(data);
  },

  findById(id) {
    return Quote.findById(id);
  },

  findByUser(userId, { workType, workId } = {}) {
    const filter = { userId };
    if (workType) filter.workType = workType;
    if (workId) filter.workId = String(workId);
    return Quote.find(filter).sort({ createdAt: -1 });
  },

  updateFields(quote, fields) {
    if (typeof fields.text === 'string') quote.text = fields.text;
    if (typeof fields.context === 'string') quote.context = fields.context;
    if (typeof fields.speaker === 'string') quote.speaker = fields.speaker;
    return quote.save();
  },

  delete(quote) {
    return quote.deleteOne();
  },
};

export default quoteRepository;
