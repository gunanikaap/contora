import mongoose from 'mongoose';
import { env } from './env.js';

let connection = null;

export async function connectDB() {
  if (connection) return connection;

  connection = await mongoose.connect(env.MONGO_URI, {
    serverSelectionTimeoutMS: 5000,
  });

  console.log(`MongoDB connected: ${mongoose.connection.host}`);
  return connection;
}
