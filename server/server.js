import './src/config/env.js';
import { env } from './src/config/env.js';
import { connectDB } from './src/config/db.js';
import express from 'express';
import cors from 'cors';
import authRoutes from './src/routes/authRoutes.js';
import movieRoutes from './src/routes/movieRoutes.js';
import tvRoutes from './src/routes/tvRoutes.js';
import animeRoutes from './src/routes/animeRoutes.js';
import booksRoutes from './src/routes/booksRoutes.js';
import ratingRoutes from './src/routes/ratingRoutes.js';
import quoteRoutes from './src/routes/quoteRoutes.js';
import savedRoutes from './src/routes/savedRoutes.js';
import consumedRoutes from './src/routes/consumedRoutes.js';
import watchlistRoutes from './src/routes/watchlistRoutes.js';
import watchedRoutes from './src/routes/watchedRoutes.js';
import recommendRoutes from './src/routes/recommendRoutes.js';
import statsRoutes from './src/routes/statsRoutes.js';
import personRoutes from './src/routes/personRoutes.js';
import exportRoutes from './src/routes/exportRoutes.js';
import yearInReviewRoutes from './src/routes/yearInReviewRoutes.js';
import userRoutes from './src/routes/userRoutes.js';
import followRoutes from './src/routes/followRoutes.js';
import userProfileRoutes from './src/routes/userProfileRoutes.js';
import streamingRoutes from './src/routes/streamingRoutes.js';
import shareRoutes from './src/routes/shareRoutes.js';
import publicRoutes from './src/routes/publicRoutes.js';
import commentRoutes from './src/routes/commentRoutes.js';
import listRoutes from './src/routes/listRoutes.js';
import variantRoutes from './src/routes/variantRoutes.js';
import variantReplyRoutes from './src/routes/variantReplyRoutes.js';
import feedRoutes from './src/routes/feedRoutes.js';
import adminRoutes from './src/routes/adminRoutes.js';
import passport from './src/config/passport.js';
import { notFoundHandler, errorHandler } from './src/middleware/errorHandler.js';
import Variant from './src/models/Variant.js';
import User from './src/models/User.js';
import Rating from './src/models/Rating.js';

const app = express();

app.use(cors({ origin: env.CLIENT_ORIGINS, credentials: true }));
app.use(express.json());
app.use(passport.initialize());

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'cineverse-server' });
});

app.use('/api/auth', authRoutes);
app.use('/api/movies', movieRoutes);
app.use('/api/tv', tvRoutes);
app.use('/api/anime', animeRoutes);
app.use('/api/books', booksRoutes);
app.use('/api/ratings', ratingRoutes);
app.use('/api/quotes', quoteRoutes);

// New canonical routes (Phase 1+)
app.use('/api/saved', savedRoutes);
app.use('/api/consumed', consumedRoutes);

// Legacy shim routes — delegate to new controllers; kept so un-migrated callers don't 404
app.use('/api/watchlist', watchlistRoutes);
app.use('/api/watched', watchedRoutes);

app.use('/api/recommend', recommendRoutes);
app.use('/api/stats', statsRoutes);
app.use('/api/person', personRoutes);
app.use('/api/export', exportRoutes);
app.use('/api/year-in-review', yearInReviewRoutes);
app.use('/api/users', userRoutes);
// Follow routes share the /api/users mount with userRoutes. Express tries
// the routers in order, so the /me family (handled by userRoutes) resolves
// first; only paths like /api/users/<other-username>/* fall through to
// followRoutes. Mount order matters here.
app.use('/api/users', followRoutes);
// Public profile-by-username endpoint. Same /api/users mount; same mount-
// order rules — userRoutes' /me must resolve before either of the
// :username routers tries to match.
app.use('/api/users', userProfileRoutes);
app.use('/api/streaming', streamingRoutes);
app.use('/api/share', shareRoutes);
app.use('/api/public', publicRoutes);
app.use('/api/comments', commentRoutes);
app.use('/api/lists', listRoutes);
app.use('/api/variants', variantRoutes);
// Mounted at /api so the router's two URL families (/variants/:id/replies
// and /replies/:id) sit at their natural addresses without colliding with
// /api/variants above.
app.use('/api', variantReplyRoutes);
app.use('/api/feed', feedRoutes);
app.use('/api/admin', adminRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

// One-time backfill for the moderation fields added to the Variant schema in
// the moderation session (reportCount / isHidden / hiddenAt). Mongoose
// applies schema defaults only at insert time, so any document created before
// the schema change is missing these keys entirely. The aggregation-pipeline
// update form ($set + $ifNull, wrapped in an array) preserves any value that
// already exists and only fills in the absent ones — idempotent on re-run.
async function backfillVariantModerationFields() {
  const result = await Variant.updateMany(
    {
      $or: [
        { reportCount: { $exists: false } },
        { isHidden:    { $exists: false } },
        { hiddenAt:    { $exists: false } },
      ],
    },
    [
      {
        $set: {
          reportCount: { $ifNull: ['$reportCount', 0] },
          isHidden:    { $ifNull: ['$isHidden', false] },
          hiddenAt:    { $ifNull: ['$hiddenAt', null] },
        },
      },
    ],
    { updatePipeline: true }
  );
  if (result.modifiedCount > 0) {
    console.log(`[migration] backfilled moderation fields on ${result.modifiedCount} variants`);
  }
}

// Grandfather every account created before email verification existed:
// any User document missing the `emailVerified` field is treated as a
// trusted pre-existing account and flipped to true. Idempotent — once
// the field is present (true OR false) the document is skipped, so
// re-running this on later boots is a no-op for already-migrated users.
async function backfillEmailVerified() {
  const result = await User.updateMany(
    { emailVerified: { $exists: false } },
    { $set: { emailVerified: true } }
  );
  if (result.modifiedCount > 0) {
    console.log(`[migration] grandfathered ${result.modifiedCount} existing users (emailVerified=true)`);
  }
}

// One-time removal of the `note` field from all rating documents.
// Phase B of the rating-note removal — the feature was removed from the
// frontend in commit 3fcb0b4; this migration drops the field from
// Mongoose's tracked surface and from existing documents. Idempotent —
// once $unset has run on a document, the $exists filter no longer matches.
//
// strict: false is load-bearing. The first iteration of this migration
// silently failed because Mongoose's default strict mode strips operators
// targeting schema-removed fields from updates ($unset on `note` was
// dropped, but timestamps: true auto-bumped updatedAt, producing a
// misleading modifiedCount that masked the real no-op). Bypassing strict
// is the documented escape hatch for exactly this case — destructive ops
// on fields the schema no longer knows about.
async function dropRatingNotes() {
  const result = await Rating.updateMany(
    { note: { $exists: true } },
    { $unset: { note: '' } },
    { strict: false }
  );
  if (result.modifiedCount > 0) {
    console.log(`[migration] dropped \`note\` field from ${result.modifiedCount} rating documents`);
  }
}

connectDB()
  .then(async () => {
    await backfillVariantModerationFields();
    await backfillEmailVerified();
    await dropRatingNotes();
    app.listen(env.PORT, () => {
      console.log(`Server running on port ${env.PORT} [${env.NODE_ENV}]`);
    });
  })
  .catch((err) => {
    console.error('Failed to connect to MongoDB:', err.message);
    process.exit(1);
  });
