import passport from 'passport';
import { Strategy as GoogleStrategy } from 'passport-google-oauth20';
import { env } from './env.js';
import userRepository from '../repositories/userRepository.js';

async function deriveUsername(emailPrefix) {
  let username = emailPrefix.replace(/[^a-zA-Z0-9_]/g, '').slice(0, 20) || 'user';
  let candidate = username;
  let suffix = 1;
  while (await userRepository.findByUsername(candidate)) {
    candidate = `${username}${suffix++}`;
  }
  return candidate;
}

passport.use(
  new GoogleStrategy(
    {
      clientID: env.GOOGLE_CLIENT_ID,
      clientSecret: env.GOOGLE_CLIENT_SECRET,
      callbackURL: env.GOOGLE_CALLBACK_URL,
    },
    async (_accessToken, _refreshToken, profile, done) => {
      try {
        const googleId = profile.id;
        const email = profile.emails[0].value;
        const avatar = profile.photos?.[0]?.value;

        // Branch 1: returning Google user. Defensively flip emailVerified
        // to true if it isn't already — handles the rare case where the
        // grandfather migration didn't apply (e.g. a row created between
        // schema deploy and migration run).
        let user = await userRepository.findByGoogleId(googleId);
        if (user) {
          if (!user.emailVerified) {
            user.emailVerified = true;
            await user.save();
          }
          return done(null, user);
        }

        // Branch 2: existing local account proves Google ownership of the
        // same address. linkGoogleAccount also flips emailVerified — the
        // Google-vouched email is treated as proof, even if the local
        // signup never completed verification.
        user = await userRepository.findByEmail(email);
        if (user) {
          user = await userRepository.linkGoogleAccount(user._id, { googleId, avatar });
          return done(null, user);
        }

        const username = await deriveUsername(email.split('@')[0]);
        // Random plaintext — the pre-save hook hashes it; OAuth users never use it to log in
        const placeholderPassword = Math.random().toString(36) + Math.random().toString(36);

        // Branch 3: brand-new user via Google. Email is Google-vouched, so
        // there's nothing to verify.
        user = await userRepository.create({
          googleId,
          email,
          username,
          avatar,
          password: placeholderPassword,
          emailVerified: true,
        });

        done(null, user);
      } catch (err) {
        done(err, null);
      }
    }
  )
);

export default passport;
