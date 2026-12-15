import { z } from 'zod';
import {
  INCIDENT_SEVERITIES,
  INCIDENT_SORT_FIELDS,
  INCIDENT_STATUSES,
  SERVICE_HEALTH_STATUSES,
} from '../config/constants.js';
import { AppError } from '../utils/AppError.js';
import {
  csvEnumQuery,
  csvSortQuery,
  objectIdSchema,
  paginationQueryFields,
} from './common.js';

const actionItemInputSchema = z.object({
  _id: objectIdSchema.optional(),
  text: z.string().trim().min(1, 'Action item text is required').max(300),
  owner: z.string().trim().max(80).optional().default(''),
  done: z.boolean().optional().default(false),
});

export const createIncidentSchema = z.object({
  title: z.string().trim().min(3, 'Incident title must be at least 3 characters').max(140),
  summary: z.string().trim().max(2000).optional().default(''),
  severity: z.enum(INCIDENT_SEVERITIES).default('sev3'),
  serviceId: objectIdSchema,
  runbookId: objectIdSchema.nullable().optional().default(null),
  assignee: z.string().trim().max(80).optional().default(''),
  startedAt: z.coerce.date().optional(),
  author: z.string().trim().min(1).max(80).optional(),
  updateServiceHealth: z.enum(SERVICE_HEALTH_STATUSES).optional(),
});

export const updateIncidentSchema = z
  .object({
    title: z.string().trim().min(3).max(140).optional(),
    summary: z.string().trim().max(2000).optional(),
    severity: z.enum(INCIDENT_SEVERITIES).optional(),
    serviceId: objectIdSchema.optional(),
    runbookId: objectIdSchema.nullable().optional(),
    assignee: z.string().trim().max(80).optional(),
    rootCause: z.string().trim().max(4000).optional(),
    actionItems: z.array(actionItemInputSchema).max(50).optional(),
    author: z.string().trim().min(1).max(80).optional(),
  })
  .refine(
    (data) => Object.keys(data).some((key) => key !== 'author' && data[key] !== undefined),
    { message: 'At least one incident field must be provided for update' }
  );

/**
 * Blocks direct status mutation on PATCH /api/incidents/:id so transitions always record audit trails.
 */
export function rejectStatusOnUpdate(req, _res, next) {
  if (
    req.body &&
    Object.prototype.hasOwnProperty.call(req.body, 'status') &&
    req.body.status !== undefined
  ) {
    return next(
      new AppError(
        400,
        'USE_STATUS_ENDPOINT',
        'Use PATCH /api/incidents/:id/status to change incident status',
        [{ path: 'status', message: 'Status must be changed via PATCH /api/incidents/:id/status' }]
      )
    );
  }
  return next();
}

export const transitionStatusSchema = z.object({
  status: z.enum(INCIDENT_STATUSES),
  author: z.string().trim().min(1).max(80).optional(),
  note: z.string().trim().max(2000).optional(),
  updateServiceHealth: z.enum(SERVICE_HEALTH_STATUSES).optional(),
});

export const appendTimelineSchema = z.object({
  type: z.enum(['note', 'runbook_applied']),
  message: z.string().trim().min(1, 'Timeline message is required').max(2000),
  author: z.string().trim().min(1, 'Author is required').max(80),
  runbookId: objectIdSchema.nullable().optional(),
});

export const listIncidentsQuerySchema = z.object({
  status: csvEnumQuery(INCIDENT_STATUSES, 'status'),
  severity: csvEnumQuery(INCIDENT_SEVERITIES, 'severity'),
  serviceId: objectIdSchema.optional(),
  runbookId: objectIdSchema.optional(),
  assignee: z.string().trim().max(80).optional(),
  q: z.string().trim().max(120).optional(),
  sort: csvSortQuery(INCIDENT_SORT_FIELDS, '-startedAt'),
  ...paginationQueryFields,
});
