import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

/**
 * Handles unmatched API routes with a structured 404 envelope.
 */
export function notFoundHandler(req, _res, next) {
  next(new AppError(404, 'ROUTE_NOT_FOUND', `Route not found: ${req.method} ${req.originalUrl}`));
}

/**
 * Normalizes operational, Mongoose, and unexpected errors into the standard JSON error envelope.
 */
export function errorHandler(err, _req, res, _next) {
  let statusCode = 500;
  let code = 'INTERNAL_ERROR';
  let message = 'An unexpected internal error occurred';
  let details;

  if (err instanceof AppError) {
    statusCode = err.statusCode;
    code = err.code;
    message = err.message;
    details = err.details;
  } else if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    statusCode = 400;
    code = 'INVALID_JSON';
    message = 'Malformed JSON request body';
  } else if (err?.name === 'CastError') {
    statusCode = 400;
    code = 'INVALID_ID';
    message = `Invalid ${err.path || 'id'} format`;
    details = [{ path: err.path || 'id', message: 'Invalid ObjectId format' }];
  } else if (err?.name === 'ValidationError' && err.errors) {
    statusCode = 400;
    code = 'VALIDATION_ERROR';
    message = 'Mongoose validation failed';
    details = Object.values(err.errors).map((item) => ({
      path: item.path,
      message: item.message,
    }));
  } else if (err?.code === 11000) {
    statusCode = 409;
    code = 'DUPLICATE_RESOURCE';
    const field = Object.keys(err.keyValue || err.keyPattern || {})[0] || 'unique';
    message = `A resource with this ${field} already exists`;
    details = [{ path: field, message: `Duplicate value for ${field}` }];
  } else if (env.NODE_ENV !== 'production' && err?.message) {
    message = err.message;
  }

  if (statusCode >= 500 && env.NODE_ENV !== 'test') {
    console.error('[errorHandler]', err);
  }

  const errorPayload = { code, message };
  if (details !== undefined) {
    errorPayload.details = details;
  }

  res.status(statusCode).json({
    success: false,
    error: errorPayload,
  });
}
