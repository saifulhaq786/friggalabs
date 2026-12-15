import { z } from 'zod';
import { RUNBOOK_CATEGORIES, RUNBOOK_SORT_FIELDS } from '../config/constants.js';
import { slugify } from '../utils/slugify.js';
import {
  csvSortQuery,
  isValidHexObjectId,
  objectIdSchema,
  paginationQueryFields,
  SLUG_REGEX,
  slugSchema,
} from './common.js';

const tagsSchema = z
  .array(z.string().trim().min(1).max(32))
  .max(10)
  .transform((tags) => [...new Set(tags.map((t) => t.toLowerCase()))]);

const stepsMarkdownSchema = z
  .string()
  .max(20000)
  .refine((value) => value.trim().length >= 10, {
    message: 'Runbook steps must contain at least 10 non-whitespace characters',
  });

export const createRunbookSchema = z
  .object({
    title: z.string().trim().min(3, 'Runbook title must be at least 3 characters').max(120),
    slug: slugSchema.optional(),
    category: z.enum(RUNBOOK_CATEGORIES).default('incident-response'),
    serviceId: objectIdSchema.nullable().optional().default(null),
    tags: tagsSchema.optional().default([]),
    stepsMarkdown: stepsMarkdownSchema,
    estimatedMinutes: z.coerce.number().int().min(1).max(1440).default(15),
    lastVerifiedAt: z.coerce.date().nullable().optional().default(null),
  })
  .superRefine((data, ctx) => {
    const resolvedSlug = data.slug ?? slugify(data.title);
    if (!SLUG_REGEX.test(resolvedSlug)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['title'],
        message: 'Runbook title must contain alphanumeric characters to form a valid slug',
      });
    }
  });

export const updateRunbookSchema = z
  .object({
    title: z.string().trim().min(3).max(120).optional(),
    slug: slugSchema.optional(),
    category: z.enum(RUNBOOK_CATEGORIES).optional(),
    serviceId: objectIdSchema.nullable().optional(),
    tags: tagsSchema.optional(),
    stepsMarkdown: stepsMarkdownSchema.optional(),
    estimatedMinutes: z.coerce.number().int().min(1).max(1440).optional(),
    lastVerifiedAt: z.coerce.date().nullable().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

const serviceFilterSchema = z
  .string()
  .trim()
  .optional()
  .superRefine((value, ctx) => {
    if (value === undefined || value === '' || value === 'null' || value === 'unassigned') {
      return;
    }
    if (!isValidHexObjectId(value)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Invalid serviceId ObjectId format',
        params: { code: 'INVALID_ID' },
      });
    }
  })
  .transform((value) => {
    if (value === undefined || value === '') return undefined;
    if (value === 'null' || value === 'unassigned') return null;
    return value;
  });

export const listRunbooksQuerySchema = z.object({
  serviceId: serviceFilterSchema,
  category: z.enum(RUNBOOK_CATEGORIES).optional(),
  tag: z.string().trim().toLowerCase().min(1).max(32).optional(),
  tags: z
    .string()
    .optional()
    .transform((raw) => {
      if (!raw || raw.trim() === '') return undefined;
      const list = raw
        .split(',')
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean);
      return list.length > 0 ? [...new Set(list)] : undefined;
    }),
  q: z.string().trim().max(120).optional(),
  sort: csvSortQuery(RUNBOOK_SORT_FIELDS, '-updatedAt'),
  ...paginationQueryFields,
});
