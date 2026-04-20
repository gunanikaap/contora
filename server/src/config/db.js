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
