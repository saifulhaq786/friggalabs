import { z } from 'zod';
import {
  SERVICE_ENVIRONMENTS,
  SERVICE_HEALTH_STATUSES,
  SERVICE_SORT_FIELDS,
  SERVICE_TIERS,
} from '../config/constants.js';
import { slugify } from '../utils/slugify.js';
import { csvSortQuery, SLUG_REGEX, slugSchema } from './common.js';

const serviceFields = {
  name: z.string().trim().min(2, 'Service name must be at least 2 characters').max(80),
  slug: slugSchema.optional(),
  owner: z.string().trim().min(1, 'Service owner is required').max(80),
  tier: z.enum(SERVICE_TIERS).default('medium'),
  environment: z.enum(SERVICE_ENVIRONMENTS).default('production'),
  healthStatus: z.enum(SERVICE_HEALTH_STATUSES).default('operational'),
  description: z.string().trim().max(500).default(''),
};

export const createServiceSchema = z
  .object(serviceFields)
  .superRefine((data, ctx) => {
    const resolvedSlug = data.slug ?? slugify(data.name);
    if (!SLUG_REGEX.test(resolvedSlug)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['name'],
        message: 'Service name must contain alphanumeric characters to form a valid slug',
      });
    }
  });

export const updateServiceSchema = z
  .object({
    name: serviceFields.name.optional(),
    slug: slugSchema.optional(),
    owner: serviceFields.owner.optional(),
    tier: z.enum(SERVICE_TIERS).optional(),
    environment: z.enum(SERVICE_ENVIRONMENTS).optional(),
    healthStatus: z.enum(SERVICE_HEALTH_STATUSES).optional(),
    description: z.string().trim().max(500).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

export const listServicesQuerySchema = z.object({
  healthStatus: z.enum(SERVICE_HEALTH_STATUSES).optional(),
  tier: z.enum(SERVICE_TIERS).optional(),
  environment: z.enum(SERVICE_ENVIRONMENTS).optional(),
  q: z.string().trim().max(120).optional(),
  sort: csvSortQuery(SERVICE_SORT_FIELDS, 'name'),
});

export const deleteServiceQuerySchema = z.object({
  cascade: z
    .enum(['true', 'false'])
    .optional()
    .transform((value) => value === 'true'),
});
