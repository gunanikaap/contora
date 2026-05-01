import { validationResult } from 'express-validator';
import userRepository from '../repositories/userRepository.js';

const MAX_SUBSCRIPTIONS = 20;

// Mirrors authController's safeUser — strips password/internal fields before
// the user object hits the wire. Kept local rather than imported so a future
// auth refactor can't accidentally drift the two response shapes apart
// without us noticing.
function safeUser(user) {
  const obj = typeof user.toObject === 'function' ? user.toObject() : { ...user };
  delete obj.password;
  return obj;
}

export async function getMe(req, res) {
  res.json({ user: safeUser(req.user) });
}

export async function updateMe(req, res, next) {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    if (req.body.username !== undefined) {
      const trimmed = String(req.body.username).trim();
      // Uniqueness check excludes the requesting user so saving an
      // unchanged username doesn't 409 against itself.
      const existing = await userRepository.findByUsernameExcluding(trimmed, req.user._id);
      if (existing) {
        return res.status(409).json({
          error: 'That username is already taken. Try another.',
        });
      }
      req.user.username = trimmed;
    }

    if (req.body.region !== undefined) {
      // Explicit null clears the field, falling the client back to its
      // localStorage / DEFAULT_REGION resolution chain.
      req.user.region = req.body.region === null ? null : String(req.body.region).toUpperCase();
    }

    await req.user.save();
    res.json({ user: safeUser(req.user) });
  } catch (err) {
    next(err);
  }
}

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
