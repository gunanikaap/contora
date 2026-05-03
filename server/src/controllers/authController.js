import crypto from 'crypto';
import userRepository from '../repositories/userRepository.js';
import ratingRepository from '../repositories/ratingRepository.js';
import { signToken } from '../utils/jwt.js';
import { env } from '../config/env.js';
import { sendVerificationEmail } from '../services/emailService.js';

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

    // Branch on the env flag rather than wrapping individual fields:
    // verification-on still needs the token + email send pipeline,
    // verification-off creates the account already-verified and skips
    // both. Keeps the create payload tight in each branch.
    let user;
    if (env.REQUIRE_EMAIL_VERIFICATION) {
      const verificationToken = crypto.randomBytes(32).toString('hex');
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

      user = await userRepository.create({
        email,
        username,
        password,
        emailVerified: false,
        emailVerificationToken: verificationToken,
        emailVerificationTokenExpiresAt: expiresAt,
        lastVerificationEmailSentAt: new Date(),
      });

      // Email-send failures don't block account creation — the account
      // exists, and the user can request a fresh link via
      // /api/auth/resend-verification. Logging the error gives operators a
      // signal without surfacing internal failure to the client.
      try {
        await sendVerificationEmail(user.email, user.username, verificationToken);
      } catch (err) {
        console.error('[auth.register] sendVerificationEmail failed:', err.message);
      }
    } else {
      user = await userRepository.create({
        email,
        username,
        password,
        emailVerified: true,
      });
    }

    res.status(201).json({
      message: 'Account created — check your email to verify.',
      email: user.email,
      // Surfaced to the client so the post-register navigate can branch
      // between /verify-email-sent (flag on) and /login (flag off).
      // Without this, the frontend can't tell which mode the server is
      // running in and falls through to the verify-sent page even when
      // the account is already verified.
      requiresVerification: env.REQUIRE_EMAIL_VERIFICATION,
    });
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

    // Block sign-in for unverified local accounts. The frontend uses the
    // `code` discriminator to render an inline resend panel rather than a
    // generic "invalid credentials" message — so the email travels with
    // the response body for the resend button to use.
    // Skipped entirely when REQUIRE_EMAIL_VERIFICATION is off — every
    // account is treated as verified at login.
    if (env.REQUIRE_EMAIL_VERIFICATION && !user.emailVerified) {
      return res.status(403).json({ code: 'EMAIL_NOT_VERIFIED', email: user.email });
    }

    const token = signToken({ id: user._id, role: user.role });

    res.json({ user: safeUser(user), token });
  } catch (err) {
    next(err);
  }
}

export async function me(req, res, next) {
  try {
    // ratingCount is a sibling field — kept off req.user to avoid muddying
    // the safeUser shape for callers that consume it elsewhere. The
    // bulk-privacy confirmation modal on the Profile page is the primary
    // consumer.
    const ratingCount = await ratingRepository.countByUser(req.user._id);
    res.json({ user: req.user, ratingCount });
  } catch (err) {
    next(err);
  }
}

export function googleCallback(req, res) {
  const token = signToken({ id: req.user._id, role: req.user.role });
  res.redirect(`${env.FRONTEND_URL}/auth/callback?token=${token}`);
}

export async function verifyEmail(req, res, next) {
  try {
    if (!env.REQUIRE_EMAIL_VERIFICATION) {
      return res.status(404).json({ error: 'Email verification is disabled' });
    }
    const { token } = req.query;
    if (!token || typeof token !== 'string') {
      return res.status(400).json({ error: 'INVALID' });
    }

    const user = await userRepository.findByVerificationToken(token);
    if (!user) {
      // Covers token-not-found, already-used (cleared), and expired.
      // Plan: do NOT differentiate — both surface "request a new link".
      return res.status(400).json({ error: 'INVALID' });
    }

    user.emailVerified = true;
    user.emailVerificationToken = null;
    user.emailVerificationTokenExpiresAt = null;
    user.lastVerificationEmailSentAt = null;
    await user.save();

    res.json({ success: true });
  } catch (err) {
    next(err);
  }
}

// Constant generic body — used regardless of outcome (no account, already
// verified, cooldown hit, send failure) so the response leaks nothing
// about whether an email matches an account.
const RESEND_GENERIC = {
  message: 'If that email matches an unverified account, a new link has been sent.',
};
const RESEND_COOLDOWN_MS = 60 * 1000;

export async function resendVerification(req, res, next) {
  try {
    if (!env.REQUIRE_EMAIL_VERIFICATION) {
      return res.status(404).json({ error: 'Email verification is disabled' });
    }
    const { email } = req.body;

    const user = await userRepository.findByEmailWithVerificationFields(email);
    if (!user || user.emailVerified) {
      return res.json(RESEND_GENERIC);
    }

    if (
      user.lastVerificationEmailSentAt &&
      Date.now() - user.lastVerificationEmailSentAt.getTime() < RESEND_COOLDOWN_MS
    ) {
      return res.json(RESEND_GENERIC);
    }

    const newToken = crypto.randomBytes(32).toString('hex');
    user.emailVerificationToken = newToken;
    user.emailVerificationTokenExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    user.lastVerificationEmailSentAt = new Date();
    await user.save();

    try {
      await sendVerificationEmail(user.email, user.username, newToken);
    } catch (err) {
      console.error('[auth.resendVerification] sendVerificationEmail failed:', err.message);
    }

    res.json(RESEND_GENERIC);
  } catch (err) {
    next(err);
  }
}
