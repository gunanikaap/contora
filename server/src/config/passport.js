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

        let user = await userRepository.findByGoogleId(googleId);
        if (user) return done(null, user);

        user = await userRepository.findByEmail(email);
        if (user) {
          user = await userRepository.linkGoogleAccount(user._id, { googleId, avatar });
          return done(null, user);
        }

        const username = await deriveUsername(email.split('@')[0]);
        // Random plaintext — the pre-save hook hashes it; OAuth users never use it to log in
        const placeholderPassword = Math.random().toString(36) + Math.random().toString(36);

        user = await userRepository.create({
          googleId,
          email,
          username,
          avatar,
          password: placeholderPassword,
        });

        done(null, user);
      } catch (err) {
        done(err, null);
      }
    }
  )
);

export default passport;
