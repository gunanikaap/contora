import userRepository from '../repositories/userRepository.js';
import { signToken } from '../utils/jwt.js';
import { env } from '../config/env.js';

function safeUser(user) {
  const obj = user.toObject();
  delete obj.password;
  return obj;
}

export async function register(req, res, next) {
  try {
    const { email, username, password } = req.body;

    const [existingEmail, existingUsername] = await Promise.all([
      userRepository.findByEmail(email),
      userRepository.findByUsername(username),
    ]);

    if (existingEmail) {
      return res.status(409).json({ error: 'Email already in use' });
    }
    if (existingUsername) {
      return res.status(409).json({ error: 'Username already taken' });
    }

    const user = await userRepository.create({ email, username, password });
    const token = signToken({ id: user._id, role: user.role });

    res.status(201).json({ user: safeUser(user), token });
  } catch (err) {
    next(err);
  }
}

export async function login(req, res, next) {
  try {
    const { email, password } = req.body;

    const user = await userRepository.findByEmailWithPassword(email);
    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const match = await user.comparePassword(password);
    if (!match) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const token = signToken({ id: user._id, role: user.role });

    res.json({ user: safeUser(user), token });
  } catch (err) {
    next(err);
  }
}

export async function me(req, res) {
  res.json({ user: req.user });
}

export function googleCallback(req, res) {
  const token = signToken({ id: req.user._id, role: req.user.role });
  res.redirect(`${env.FRONTEND_URL}/auth/callback?token=${token}`);
}
