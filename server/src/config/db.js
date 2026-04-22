import mongoose from 'mongoose';
import { env } from './env.js';

let connection = null;

const MAX_RETRIES = 10;
const RETRY_DELAY_MS = 3000;

export async function connectDB() {
  if (connection) return connection;

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      connection = await mongoose.connect(env.MONGO_URI, {
        serverSelectionTimeoutMS: 5000,
      });
      console.log(`MongoDB connected: ${mongoose.connection.host}`);
      await dropLegacyRatingIndex();
      return connection;
    } catch (err) {
      if (attempt === MAX_RETRIES) {
        console.error(`MongoDB connection failed after ${MAX_RETRIES} attempts: ${err.message}`);
        process.exit(1);
      }
      console.warn(`MongoDB connection attempt ${attempt}/${MAX_RETRIES} failed. Retrying in ${RETRY_DELAY_MS / 1000}s...`);
      await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
    }
  }
}

// Idempotent cleanup: the ratings collection carried a stale Phase-0 unique
// index on (userId, movieId) that broke non-movie rating inserts past the first
// per user (E11000 on movieId:null). Drops it on every boot; silent no-op once
// it's gone. Safe to remove this hook after a few releases.
async function dropLegacyRatingIndex() {
  try {
    await mongoose.connection.db.collection('ratings').dropIndex('userId_1_movieId_1');
    console.log('[db-migration] dropped legacy index userId_1_movieId_1 from ratings');
  } catch (err) {
    if (err.code === 27 || /index not found/i.test(err.message)) return;
    console.warn(`[db-migration] could not drop userId_1_movieId_1: ${err.message}`);
  }
}
