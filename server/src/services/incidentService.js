import { ALLOWED_TRANSITIONS } from '../config/constants.js';
import { Counter } from '../models/Counter.js';
import { Incident } from '../models/Incident.js';
import { Runbook } from '../models/Runbook.js';
import { Service } from '../models/Service.js';
import { AppError } from '../utils/AppError.js';
import {
  buildPaginationMeta,
  ensureReferenceExists,
  findByIdOrThrow,
} from '../utils/queryHelpers.js';
import { buildSearchRegex } from '../utils/regex.js';

const SERVICE_POPULATE_SELECT = '_id name slug healthStatus tier environment';
const RUNBOOK_LIST_SELECT = '_id title slug category estimatedMinutes';
const RUNBOOK_DETAIL_SELECT =
  '_id title slug category estimatedMinutes lastVerifiedAt tags stepsMarkdown';

function getIncidentPopulateOptions(includeSteps = true) {
  return [
    { path: 'service', select: SERVICE_POPULATE_SELECT },
    {
      path: 'runbook',
      select: includeSteps ? RUNBOOK_DETAIL_SELECT : RUNBOOK_LIST_SELECT,
    },
  ];
}

/**
 * Lists incidents with CSV status/severity filters, search, sorting, and pagination.
 */
export async function listIncidents(query) {
  const filter = {};
  if (query.status?.length) {
    filter.status = { $in: query.status };
  }
  if (query.severity?.length) {
    filter.severity = { $in: query.severity };
  }
  if (query.serviceId) {
    filter.serviceId = query.serviceId;
  }
  if (query.runbookId) {
    filter.runbookId = query.runbookId;
  }
  if (query.assignee) {
    filter.assignee = buildSearchRegex(query.assignee);
  }
  if (query.q) {
    const regex = buildSearchRegex(query.q);
    filter.$or = [
      { incidentKey: regex },
      { title: regex },
      { summary: regex },
      { assignee: regex },
      { rootCause: regex },
    ];
  }

  const skip = (query.page - 1) * query.limit;

  const [items, total] = await Promise.all([
    Incident.find(filter)
      .populate(getIncidentPopulateOptions(false))
      .sort(query.sort)
      .skip(skip)
      .limit(query.limit),
    Incident.countDocuments(filter),
  ]);

  return {
    items,
    meta: buildPaginationMeta({
      page: query.page,
      limit: query.limit,
      total,
    }),
  };
}

/**
 * Fetches a single incident with full populated service and runbook markdown details.
 */
export async function getIncidentById(id) {
  const incident = await findByIdOrThrow(Incident, id, 'Incident');
  await incident.populate(getIncidentPopulateOptions(true));
  return incident;
}

/**
 * Creates an open incident, allocates an atomic INC-xxx key, and records initial timeline events.
 */
export async function createIncident(data) {
  await ensureReferenceExists(Service, data.serviceId, 'serviceId', 'Service');
  const linkedRunbook = data.runbookId
    ? await ensureReferenceExists(Runbook, data.runbookId, 'runbookId', 'Runbook')
    : null;

  const incidentKey = await Counter.getNextIncidentKey();
  const startedAt = data.startedAt ?? new Date();
  const actor = data.author || data.assignee || 'System';

  const timeline = [
    {
      author: actor,
      type: 'status_change',
      message: 'Incident declared with status open',
      meta: { fromStatus: null, toStatus: 'open' },
      createdAt: startedAt,
    },
  ];

  if (linkedRunbook) {
    timeline.push({
      author: actor,
      type: 'runbook_applied',
      message: `Linked runbook: ${linkedRunbook.title}`,
      meta: { runbookId: linkedRunbook._id, runbookTitle: linkedRunbook.title },
      createdAt: startedAt,
    });
  }

  const incident = await Incident.create({
    incidentKey,
    title: data.title,
    summary: data.summary ?? '',
    severity: data.severity,
    status: 'open',
    serviceId: data.serviceId,
    runbookId: data.runbookId ?? null,
    assignee: data.assignee ?? '',
    startedAt,
    timeline,
  });

  if (data.updateServiceHealth) {
    await Service.findByIdAndUpdate(data.serviceId, {
      healthStatus: data.updateServiceHealth,
    });
  }

  await incident.populate(getIncidentPopulateOptions(true));
  return incident;
}

/**
 * Updates incident metadata and postmortem details without mutating lifecycle status.
 */
export async function updateIncident(id, data) {
  const incident = await findByIdOrThrow(Incident, id, 'Incident');

  if (data.serviceId) {
    await ensureReferenceExists(Service, data.serviceId, 'serviceId', 'Service');
  }

  const prevRunbookId = incident.runbookId ? String(incident.runbookId) : null;
  let linkedRunbook = null;
  if (data.runbookId) {
    linkedRunbook = await ensureReferenceExists(Runbook, data.runbookId, 'runbookId', 'Runbook');
  }

  const { author, ...updates } = data;
  Object.assign(incident, updates);

  if (linkedRunbook && prevRunbookId !== String(linkedRunbook._id)) {
    incident.timeline.push({
      author: author || incident.assignee || 'System',
      type: 'runbook_applied',
      message: `Linked runbook: ${linkedRunbook.title}`,
      meta: { runbookId: linkedRunbook._id, runbookTitle: linkedRunbook.title },
      createdAt: new Date(),
    });
  }

  await incident.save();
  await incident.populate(getIncidentPopulateOptions(true));
  return incident;
}

/**
 * Enforces ALLOWED_TRANSITIONS, updates lifecycle timestamps, and records an audit timeline entry.
 */
export async function transitionIncidentStatus(
  id,
  { status: nextStatus, author, note, updateServiceHealth }
) {
  const incident = await findByIdOrThrow(Incident, id, 'Incident');
  const prevStatus = incident.status;
  const allowed = ALLOWED_TRANSITIONS[prevStatus] ?? [];

  if (!allowed.includes(nextStatus)) {
    throw new AppError(
      409,
      'INVALID_STATUS_TRANSITION',
      `Cannot transition incident from '${prevStatus}' to '${nextStatus}'`,
      {
        currentStatus: prevStatus,
        requestedStatus: nextStatus,
        allowedTransitions: allowed,
      }
    );
  }

  const now = new Date();
  incident.status = nextStatus;

  if (nextStatus === 'mitigated' && !incident.mitigatedAt) {
    incident.mitigatedAt = now;
  } else if (nextStatus === 'resolved') {
    incident.resolvedAt =
      now.getTime() < incident.startedAt.getTime() ? incident.startedAt : now;
  } else if (prevStatus === 'resolved' && nextStatus === 'investigating') {
    incident.resolvedAt = null;
  } else if (prevStatus === 'mitigated' && nextStatus === 'investigating') {
    incident.mitigatedAt = null;
  }

  incident.timeline.push({
    author: author || 'System',
    type: 'status_change',
    message: note?.trim() || `Status changed from ${prevStatus} to ${nextStatus}`,
    meta: { fromStatus: prevStatus, toStatus: nextStatus },
    createdAt: now,
  });

  await incident.save();

  if (updateServiceHealth) {
    await Service.findByIdAndUpdate(incident.serviceId, {
      healthStatus: updateServiceHealth,
    });
  }

  await incident.populate(getIncidentPopulateOptions(true));
  return incident;
}

/**
 * Appends a note or runbook_applied audit event to an incident timeline.
 */
export async function appendTimelineEntry(id, { type, message, author, runbookId }) {
  const incident = await findByIdOrThrow(Incident, id, 'Incident');

  let meta;
  if (type === 'runbook_applied' && runbookId) {
    const runbook = await ensureReferenceExists(Runbook, runbookId, 'runbookId', 'Runbook');
    incident.runbookId = runbook._id;
    meta = { runbookId: runbook._id, runbookTitle: runbook.title };
  }

  incident.timeline.push({
    author,
    type,
    message,
    ...(meta ? { meta } : {}),
    createdAt: new Date(),
  });

  await incident.save();
  await incident.populate(getIncidentPopulateOptions(true));
  return incident;
}

/**
 * Deletes an incident permanently.
 */
export async function deleteIncident(id) {
  await findByIdOrThrow(Incident, id, 'Incident');
  await Incident.deleteOne({ _id: id });
  return { deletedId: String(id) };
}
