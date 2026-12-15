import { INCIDENT_SEVERITIES, INCIDENT_STATUSES } from '../config/constants.js';
import { Incident } from '../models/Incident.js';
import { Service } from '../models/Service.js';

function initCountMap(keys) {
  return Object.fromEntries(keys.map((key) => [key, 0]));
}

/**
 * Aggregates incident volume, active severity breakdown, impacted services, and MTTR.
 */
export async function getAnalyticsSummary() {
  const [incidentFacetResult, services] = await Promise.all([
    Incident.aggregate([
      {
        $facet: {
          byStatus: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
          activeBySeverity: [
            { $match: { status: { $ne: 'resolved' } } },
            { $group: { _id: '$severity', count: { $sum: 1 } } },
          ],
          mttr: [
            {
              $match: {
                status: 'resolved',
                resolvedAt: { $ne: null },
                startedAt: { $ne: null },
              },
            },
            {
              $project: {
                durationMs: {
                  $max: [0, { $subtract: ['$resolvedAt', '$startedAt'] }],
                },
              },
            },
            {
              $group: {
                _id: null,
                count: { $sum: 1 },
                avgMs: { $avg: '$durationMs' },
              },
            },
          ],
        },
      },
    ]),
    Service.find()
      .select('_id name slug tier environment healthStatus')
      .sort({ healthStatus: -1, tier: 1, name: 1 })
      .lean(),
  ]);

  const facet = incidentFacetResult[0] ?? {};
  const byStatus = initCountMap(INCIDENT_STATUSES);
  for (const row of facet.byStatus ?? []) {
    if (row._id in byStatus) byStatus[row._id] = row.count;
  }

  const activeBySeverity = initCountMap(INCIDENT_SEVERITIES);
  for (const row of facet.activeBySeverity ?? []) {
    if (row._id in activeBySeverity) activeBySeverity[row._id] = row.count;
  }

  const activeTotal = byStatus.open + byStatus.investigating + byStatus.mitigated;
  const resolvedTotal = byStatus.resolved;
  const totalIncidents = activeTotal + resolvedTotal;
  const activeSev1Sev2 = activeBySeverity.sev1 + activeBySeverity.sev2;

  const mttrStats = facet.mttr?.[0];
  const resolvedSampleSize = mttrStats?.count ?? 0;
  const mttrMinutes =
    resolvedSampleSize > 0
      ? Math.round((mttrStats.avgMs / 60000) * 10) / 10
      : null;

  let operational = 0;
  let degraded = 0;
  let outage = 0;
  const impactedServices = [];

  for (const service of services) {
    if (service.healthStatus === 'operational') {
      operational += 1;
    } else if (service.healthStatus === 'degraded') {
      degraded += 1;
      impactedServices.push(service);
    } else if (service.healthStatus === 'outage') {
      outage += 1;
      impactedServices.push(service);
    }
  }

  return {
    incidents: {
      total: totalIncidents,
      activeTotal,
      activeSev1Sev2,
      resolvedTotal,
      byStatus,
      activeBySeverity,
    },
    services: {
      total: services.length,
      operational,
      degraded,
      outage,
      impactedCount: impactedServices.length,
      impactedServices,
    },
    mttrMinutes,
    resolvedSampleSize,
  };
}
