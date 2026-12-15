import mongoose from 'mongoose';
import { isDbConnected } from '../config/db.js';
import { AppError } from '../utils/AppError.js';

/**
 * Reports Express liveness and MongoDB connectivity.
 */
export async function getHealth(_req, res, next) {
  if (!isDbConnected() || !mongoose.connection.db) {
    return next(
      new AppError(503, 'DB_UNAVAILABLE', 'Database connection is unavailable')
    );
  }

  try {
    await mongoose.connection.db.admin().ping();
  } catch {
    return next(
      new AppError(503, 'DB_UNAVAILABLE', 'Database ping failed')
    );
  }

  return res.status(200).json({
    success: true,
    data: {
      status: 'ok',
      service: 'opsledger-api',
      db: 'connected',
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
    },
  });
}
