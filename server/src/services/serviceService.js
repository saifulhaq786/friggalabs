import { Incident } from '../models/Incident.js';
import { Runbook } from '../models/Runbook.js';
import { Service } from '../models/Service.js';
import { AppError } from '../utils/AppError.js';
import { findByIdOrThrow } from '../utils/queryHelpers.js';
import { buildSearchRegex } from '../utils/regex.js';

/**
 * Lists services filtered by query criteria and enriched with open incident & runbook counts.
 */
export async function listServices(query) {
  const filter = {};
  if (query.healthStatus) filter.healthStatus = query.healthStatus;
  if (query.tier) filter.tier = query.tier;
  if (query.environment) filter.environment = query.environment;
  if (query.q) {
    const regex = buildSearchRegex(query.q);
    filter.$or = [
      { name: regex },
      { slug: regex },
      { owner: regex },
      { description: regex },
    ];
  }

  const [services, openCounts, runbookCounts] = await Promise.all([
    Service.find(filter).sort(query.sort).lean(),
    Incident.aggregate([
      { $match: { status: { $ne: 'resolved' } } },
      { $group: { _id: '$serviceId', count: { $sum: 1 } } },
    ]),
    Runbook.aggregate([
      { $match: { serviceId: { $ne: null } } },
      { $group: { _id: '$serviceId', count: { $sum: 1 } } },
    ]),
  ]);

  const openMap = new Map(openCounts.map((row) => [String(row._id), row.count]));
  const runbookMap = new Map(runbookCounts.map((row) => [String(row._id), row.count]));

  return services.map((service) => {
    const id = String(service._id);
    return {
      ...service,
      openIncidentCount: openMap.get(id) ?? 0,
      runbookCount: runbookMap.get(id) ?? 0,
    };
  });
}

/**
 * Returns a single service with nested active incidents and related runbooks.
 */
export async function getServiceById(id) {
  const service = await Service.findById(id).lean();
  if (!service) {
    throw new AppError(404, 'NOT_FOUND', 'Service not found');
  }

  const [activeIncidents, runbooks] = await Promise.all([
    Incident.find({ serviceId: id, status: { $ne: 'resolved' } })
      .select('_id incidentKey title severity status startedAt assignee')
      .sort({ severity: 1, startedAt: -1 })
      .lean(),
    Runbook.find({ serviceId: id })
      .select('_id title slug category estimatedMinutes lastVerifiedAt tags')
      .sort({ updatedAt: -1 })
      .lean(),
  ]);

  return {
    ...service,
    openIncidentCount: activeIncidents.length,
    runbookCount: runbooks.length,
    activeIncidents,
    runbooks,
  };
}

/**
 * Creates a new service.
 */
export async function createService(data) {
  return Service.create(data);
}

/**
 * Updates an existing service.
 */
export async function updateService(id, data) {
  const service = await findByIdOrThrow(Service, id, 'Service');
  Object.assign(service, data);
  await service.save();
  return service;
}

/**
 * Deletes a service while enforcing active-incident and resolved-history guards.
 */
export async function deleteService(id, { cascade = false } = {}) {
  await findByIdOrThrow(Service, id, 'Service');

  const activeIncidents = await Incident.find({
    serviceId: id,
    status: { $ne: 'resolved' },
  })
    .select('incidentKey')
    .sort({ incidentKey: 1 })
    .lean();

  if (activeIncidents.length > 0) {
    throw new AppError(
      409,
      'SERVICE_HAS_ACTIVE_INCIDENTS',
      'Cannot delete service with active incidents',
      {
        activeIncidentCount: activeIncidents.length,
        incidentKeys: activeIncidents.map((inc) => inc.incidentKey),
      }
    );
  }

  const resolvedIncidentCount = await Incident.countDocuments({
    serviceId: id,
    status: 'resolved',
  });

  if (resolvedIncidentCount > 0 && !cascade) {
    throw new AppError(
      409,
      'SERVICE_HAS_RESOLVED_INCIDENTS',
      'Service has resolved incident history. Retry with ?cascade=true to remove historical incidents.',
      { resolvedIncidentCount }
    );
  }

  const [unlinkResult, deleteIncidentsResult] = await Promise.all([
    Runbook.updateMany({ serviceId: id }, { $set: { serviceId: null } }),
    resolvedIncidentCount > 0
      ? Incident.deleteMany({ serviceId: id, status: 'resolved' })
      : Promise.resolve({ deletedCount: 0 }),
  ]);

  await Service.deleteOne({ _id: id });

  return {
    deletedId: String(id),
    unlinkedRunbooksCount: unlinkResult.modifiedCount ?? 0,
    deletedResolvedIncidentsCount: deleteIncidentsResult.deletedCount ?? 0,
  };
}
