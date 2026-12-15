import { AppError } from '../utils/AppError.js';

/**
 * Validates params, query, and body against Zod schemas and writes clean outputs to req.validated.
 */
export function validate(schemas = {}) {
  return function validateMiddleware(req, _res, next) {
    const validated = {};

    for (const part of ['params', 'query', 'body']) {
      const schema = schemas[part];
      if (!schema) continue;

      const parsed = schema.safeParse(req[part] ?? {});
      if (!parsed.success) {
        const issues = parsed.error.issues;
        const details = issues.map((issue) => ({
          path: issue.path.join('.') || part,
          message: issue.message,
        }));

        const allInvalidIds =
          part === 'params' ||
          (part === 'query' &&
            issues.length > 0 &&
            issues.every((issue) => issue.params?.code === 'INVALID_ID'));

        const code = allInvalidIds ? 'INVALID_ID' : 'VALIDATION_ERROR';
        const message = allInvalidIds ? 'Invalid ObjectId parameter' : 'Request validation failed';

        return next(new AppError(400, code, message, details));
      }

      validated[part] = parsed.data;
    }

    req.validated = validated;
    return next();
  };
}
