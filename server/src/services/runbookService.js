import { Incident } from '../models/Incident.js';
import { Runbook } from '../models/Runbook.js';
import { Service } from '../models/Service.js';
import {
  buildPaginationMeta,
  ensureReferenceExists,
  findByIdOrThrow,
} from '../utils/queryHelpers.js';
import { buildSearchRegex } from '../utils/regex.js';

const RUNBOOK_SERVICE_POPULATE = {
  path: 'service',
  select: '_id name slug tier environment healthStatus',
};

/**
 * Lists runbooks with service, category, tag, and full-text substring filters plus available tags.
 */
export async function listRunbooks(query) {
  const filter = {};
  if (query.serviceId !== undefined) {
    filter.serviceId = query.serviceId;
  }
  if (query.category) {
    filter.category = query.category;
  }

  const mergedTags = [
    ...(query.tags ?? []),
    ...(query.tag ? [query.tag] : []),
  ];
  if (mergedTags.length > 0) {
    filter.tags = { $in: [...new Set(mergedTags)] };
  }

  if (query.q) {
    const regex = buildSearchRegex(query.q);
    filter.$or = [
      { title: regex },
      { slug: regex },
      { stepsMarkdown: regex },
      { tags: regex },
    ];
  }

  const skip = (query.page - 1) * query.limit;

  const [items, total, rawTags] = await Promise.all([
    Runbook.find(filter)
      .populate(RUNBOOK_SERVICE_POPULATE)
      .sort(query.sort)
      .skip(skip)
      .limit(query.limit),
    Runbook.countDocuments(filter),
    Runbook.distinct('tags'),
  ]);

  const availableTags = rawTags
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b));

  return {
    items,
    meta: buildPaginationMeta({
      page: query.page,
      limit: query.limit,
      total,
      availableTags,
    }),
  };
}

/**
 * Fetches a single runbook by ID with populated service metadata.
 */
export async function getRunbookById(id) {
  const runbook = await findByIdOrThrow(Runbook, id, 'Runbook');
  await runbook.populate(RUNBOOK_SERVICE_POPULATE);
  return runbook;
}

/**
 * Creates a runbook after verifying an optional referenced service exists.
 */
export async function createRunbook(data) {
  if (data.serviceId) {
    await ensureReferenceExists(Service, data.serviceId, 'serviceId', 'Service');
  }
  const runbook = await Runbook.create(data);
  await runbook.populate(RUNBOOK_SERVICE_POPULATE);
  return runbook;
}

/**
 * Updates an existing runbook after verifying any updated service reference.
 */
export async function updateRunbook(id, data) {
  const runbook = await findByIdOrThrow(Runbook, id, 'Runbook');
  if (data.serviceId) {
    await ensureReferenceExists(Service, data.serviceId, 'serviceId', 'Service');
  }
  Object.assign(runbook, data);
  await runbook.save();
  await runbook.populate(RUNBOOK_SERVICE_POPULATE);
  return runbook;
}

/**
 * Deletes a runbook and unlinks it from any referencing incidents while preserving timeline text.
 */
export async function deleteRunbook(id) {
  await findByIdOrThrow(Runbook, id, 'Runbook');
  const unlinkResult = await Incident.updateMany(
    { runbookId: id },
    { $set: { runbookId: null } }
  );
  await Runbook.deleteOne({ _id: id });

  return {
    deletedId: String(id),
    unlinkedIncidentsCount: unlinkResult.modifiedCount ?? 0,
  };
}
