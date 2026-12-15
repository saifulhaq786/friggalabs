import { AppError } from './AppError.js';

/**
 * Ensures a referenced document exists before storing its ObjectId.
 */
export async function ensureReferenceExists(Model, id, field, label) {
  if (!id) return null;
  const doc = await Model.findById(id).lean();
  if (!doc) {
    throw new AppError(400, 'INVALID_REFERENCE', `Referenced ${label} does not exist`, {
      field,
      id: String(id),
    });
  }
  return doc;
}

/**
 * Fetches a document by ID or throws a consistent 404 NOT_FOUND error.
 */
export async function findByIdOrThrow(Model, id, label) {
  const doc = await Model.findById(id);
  if (!doc) {
    throw new AppError(404, 'NOT_FOUND', `${label} not found`);
  }
  return doc;
}

/**
 * Builds pagination metadata shared across list endpoints.
 */
export function buildPaginationMeta({ page, limit, total, ...extra }) {
  return {
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
    ...extra,
  };
}
