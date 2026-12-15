import mongoose from 'mongoose';
import { env, getMongoUri } from './env.js';

/**
 * Connects Mongoose to MongoDB unless already connected.
 */
export async function connectDB(uri = getMongoUri()) {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 5000,
  });

  if (env.NODE_ENV !== 'test') {
    console.log(`[db] Connected to MongoDB (${mongoose.connection.name})`);
  }

  return mongoose.connection;
}

/**
 * Gracefully disconnects Mongoose.
 */
export async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

/**
 * Checks whether Mongoose reports an active connection.
 */
export function isDbConnected() {
  return mongoose.connection.readyState === 1;
}
