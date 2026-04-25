import userRepository from '../repositories/userRepository.js';

const MAX_SUBSCRIPTIONS = 20;

function sanitiseSubscriptions(input) {
  if (!Array.isArray(input)) return null;
  const cleaned = [];
  const seen = new Set();
  for (const item of input) {
    if (!item || typeof item !== 'object') continue;
    const providerId = Number(item.providerId);
    const providerName = typeof item.providerName === 'string' ? item.providerName.trim() : '';
    if (!Number.isInteger(providerId) || providerId <= 0) continue;
    if (!providerName) continue;
    if (seen.has(providerId)) continue;
    seen.add(providerId);
    cleaned.push({ providerId, providerName });
    if (cleaned.length >= MAX_SUBSCRIPTIONS) break;
  }
  return cleaned;
}

export async function updateSubscriptions(req, res, next) {
  try {
    const subs = sanitiseSubscriptions(req.body?.subscriptions);
    if (subs === null) {
      return res.status(400).json({
        error: 'Expected body.subscriptions to be an array of { providerId, providerName }.',
      });
    }
    const updated = await userRepository.updateSubscriptions(req.user._id, subs);
    if (!updated) return res.status(404).json({ error: 'User not found' });
    res.json({ user: updated });
  } catch (err) {
    next(err);
  }
}
