/**
 * One-time migration: Watchlist → savedforlaters, Watched → consumeds,
 * Rating backfill (workId + workType).
 *
 * Run: docker compose exec server node src/scripts/migrate-to-polymorphic.js
 * Safe to re-run — idempotent.
 */

import '../config/env.js';
import mongoose from 'mongoose';
import { env } from '../config/env.js';

// ---------------------------------------------------------------------------
// Bootstrap models directly so we can read the legacy collections without
// running through app.js. Using raw Mongoose schemas keeps this script
// self-contained and independent of model-file changes.
// ---------------------------------------------------------------------------

const watchlistSchema = new mongoose.Schema(
  {
    userId: mongoose.Schema.Types.ObjectId,
    movieId: Number,
    movieSnapshot: { title: String, posterPath: String, releaseDate: String },
  },
  { timestamps: true, collection: 'watchlists' }
);

const watchedSchema = new mongoose.Schema(
  {
    userId: mongoose.Schema.Types.ObjectId,
    movieId: Number,
    movieSnapshot: { title: String, posterPath: String, releaseDate: String },
  },
  { timestamps: true, collection: 'watcheds' }
);

const ratingSchema = new mongoose.Schema(
  {
    userId: mongoose.Schema.Types.ObjectId,
    movieId: Number,
    workId: String,
    workType: String,
    value: Number,
    movieSnapshot: { title: String, posterPath: String, releaseDate: String },
  },
  { timestamps: true, collection: 'ratings' }
);

const savedForLaterSchema = new mongoose.Schema(
  {
    userId: mongoose.Schema.Types.ObjectId,
    workId: String,
    workType: String,
    movieSnapshot: { title: String, posterPath: String, releaseDate: String },
  },
  { timestamps: true, collection: 'savedforlaters' }
);
savedForLaterSchema.index({ userId: 1, workType: 1, workId: 1 }, { unique: true });

const consumedSchema = new mongoose.Schema(
  {
    userId: mongoose.Schema.Types.ObjectId,
    workId: String,
    workType: String,
    movieSnapshot: { title: String, posterPath: String, releaseDate: String },
  },
  { timestamps: true, collection: 'consumeds' }
);
consumedSchema.index({ userId: 1, workType: 1, workId: 1 }, { unique: true });

const LegacyWatchlist = mongoose.model('LegacyWatchlist', watchlistSchema);
const LegacyWatched  = mongoose.model('LegacyWatched',  watchedSchema);
const LegacyRating   = mongoose.model('LegacyRating',   ratingSchema);
const SavedForLater  = mongoose.model('MigSavedForLater', savedForLaterSchema);
const Consumed       = mongoose.model('MigConsumed',      consumedSchema);

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function log(msg) { console.log(`[migrate] ${msg}`); }
function warn(msg) { console.warn(`[migrate] WARN: ${msg}`); }

async function migrateCollection(sourceDocs, TargetModel, label) {
  let skipped = 0;
  let inserted = 0;

  for (const doc of sourceDocs) {
    const workId = String(doc.movieId);
    const filter = { userId: doc.userId, workType: 'movie', workId };

    const existing = await TargetModel.findOne(filter).lean();
    if (existing) {
      skipped++;
      continue;
    }

    await TargetModel.create({
      userId: doc.userId,
      workId,
      workType: 'movie',
      movieSnapshot: doc.movieSnapshot ?? {},
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
    });
    inserted++;
  }

  log(`${label}: ${inserted} inserted, ${skipped} skipped (already existed)`);
  return inserted + skipped; // total migrated
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

async function run() {
  log('Connecting to MongoDB…');
  await mongoose.connect(env.MONGO_URI, { serverSelectionTimeoutMS: 10000 });
  log('Connected.');

  // Step a — count source documents
  const [wlCount, wdCount, rtCount] = await Promise.all([
    LegacyWatchlist.countDocuments(),
    LegacyWatched.countDocuments(),
    LegacyRating.countDocuments(),
  ]);
  log(`Source counts — watchlists: ${wlCount}, watcheds: ${wdCount}, ratings: ${rtCount}`);
  log('--- Plan ---');
  log(`  watchlists (${wlCount}) → savedforlaters`);
  log(`  watcheds   (${wdCount}) → consumeds`);
  log(`  ratings    (${rtCount}) → backfill workId + workType in place`);
  log('--- Executing ---');

  // Step b — watchlists → savedforlaters
  const watchlistDocs = await LegacyWatchlist.find().lean();
  const migratedSaved = await migrateCollection(watchlistDocs, SavedForLater, 'watchlists→savedforlaters');

  // Step c — watcheds → consumeds
  const watchedDocs = await LegacyWatched.find().lean();
  const migratedConsumed = await migrateCollection(watchedDocs, Consumed, 'watcheds→consumeds');

  // Step d — ratings: backfill workId + workType where missing
  const ratingDocs = await LegacyRating.find().lean();
  let ratingUpdated = 0;
  let ratingSkipped = 0;
  for (const r of ratingDocs) {
    if (r.workId && r.workType) {
      ratingSkipped++;
      continue;
    }
    await LegacyRating.updateOne(
      { _id: r._id },
      { $set: { workId: String(r.movieId), workType: 'movie' } }
    );
    ratingUpdated++;
  }
  log(`ratings backfill: ${ratingUpdated} updated, ${ratingSkipped} already had workId/workType`);

  // Step e — verify counts match
  const [savedCount, consumedCount] = await Promise.all([
    SavedForLater.countDocuments({ workType: 'movie' }),
    Consumed.countDocuments({ workType: 'movie' }),
  ]);

  log('--- Verification ---');
  log(`  watchlists source: ${wlCount}  →  savedforlaters(movie): ${savedCount}`);
  log(`  watcheds   source: ${wdCount}  →  consumeds(movie):      ${consumedCount}`);

  if (savedCount < wlCount) {
    console.error(`\n❌ Migration aborted: savedforlaters count (${savedCount}) is less than watchlists count (${wlCount}). NOT dropping old collections. Investigate before re-running.`);
    await mongoose.disconnect();
    process.exit(1);
  }
  if (consumedCount < wdCount) {
    console.error(`\n❌ Migration aborted: consumeds count (${consumedCount}) is less than watcheds count (${wdCount}). NOT dropping old collections. Investigate before re-running.`);
    await mongoose.disconnect();
    process.exit(1);
  }

  // Step f — drop old collections only after counts are verified
  log('Counts verified. Dropping watchlists and watcheds collections…');
  await mongoose.connection.db.dropCollection('watchlists').catch((e) => {
    if (e.codeName === 'NamespaceNotFound') warn('watchlists collection not found — already dropped?');
    else throw e;
  });
  await mongoose.connection.db.dropCollection('watcheds').catch((e) => {
    if (e.codeName === 'NamespaceNotFound') warn('watcheds collection not found — already dropped?');
    else throw e;
  });
  log('Old collections dropped.');

  console.log('\n✅ Migration complete.');
  log(`  savedforlaters: ${savedCount} documents`);
  log(`  consumeds:      ${consumedCount} documents`);
  log(`  ratings:        ${rtCount} documents (${ratingUpdated} backfilled, ${ratingSkipped} already migrated)`);

  await mongoose.disconnect();
}

run().catch((err) => {
  console.error(`\n❌ Migration aborted: ${err.message}`);
  console.error(err);
  mongoose.disconnect().finally(() => process.exit(1));
});
