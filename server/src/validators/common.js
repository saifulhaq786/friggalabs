import mongoose from 'mongoose';
import { z } from 'zod';

const HEX_OBJECT_ID_REGEX = /^[a-fA-F0-9]{24}$/;

export const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * Checks whether a value is a strict 24-hex MongoDB ObjectId string.
 */
export function isValidHexObjectId(value) {
  return typeof value === 'string' && HEX_OBJECT_ID_REGEX.test(value) && mongoose.isValidObjectId(value);
}

/**
 * Validates a 24-hex ObjectId string and tags failure with INVALID_ID metadata.
 */
export const objectIdSchema = z
  .string()
  .trim()
  .superRefine((value, ctx) => {
    if (!isValidHexObjectId(value)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Invalid ObjectId format',
        params: { code: 'INVALID_ID' },
      });
    }
  });

export const idParamSchema = z.object({
  id: objectIdSchema,
});

export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(SLUG_REGEX, 'Slug must contain only lowercase letters, numbers, and hyphens');

/**
 * Builds a Zod schema for comma-separated enum query filters (e.g. ?status=open,investigating).
 */
export function csvEnumQuery(allowedValues, fieldName) {
  return z
    .union([z.string(), z.array(z.string())])
    .optional()
    .transform((raw, ctx) => {
      if (raw === undefined) return undefined;

      const joined = Array.isArray(raw) ? raw.join(',') : raw;
      if (joined.trim() === '') return undefined;

      const parts = joined.split(',').map((token) => token.trim());
      if (parts.some((token) => token.length === 0)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Empty token in ${fieldName} query parameter`,
        });
        return z.NEVER;
      }

      const invalid = parts.filter((token) => !allowedValues.includes(token));
      if (invalid.length > 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Invalid ${fieldName} value(s): ${invalid.join(', ')}. Expected one of: ${allowedValues.join(', ')}`,
        });
        return z.NEVER;
      }

      return [...new Set(parts)];
    });
}

/**
 * Builds a Zod schema that parses whitelisted CSV sort tokens into a Mongoose sort object.
 */
export function csvSortQuery(allowedFields, defaultSortToken) {
  return z
    .string()
    .optional()
    .transform((raw, ctx) => {
      const source = raw && raw.trim() !== '' ? raw : defaultSortToken;
      const tokens = source.split(',').map((token) => token.trim());

      if (tokens.some((token) => token.length === 0)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Empty token in sort query parameter',
        });
        return z.NEVER;
      }

      const sortObj = {};
      for (const token of tokens) {
        const desc = token.startsWith('-');
        const field = desc ? token.slice(1) : token;
        if (!allowedFields.includes(field)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `Invalid sort field "${field}". Allowed: ${allowedFields.join(', ')}`,
          });
          return z.NEVER;
        }
        sortObj[field] = desc ? -1 : 1;
      }

      return sortObj;
    });
}

export const paginationQueryFields = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
};
