import { connectDB, disconnectDB } from '../config/db.js';
import { env } from '../config/env.js';
import { Counter } from '../models/Counter.js';
import { Incident } from '../models/Incident.js';
import { Runbook } from '../models/Runbook.js';
import { Service } from '../models/Service.js';
import { buildSeedDataset } from './seedData.js';

async function runSeed() {
  const force = process.argv.includes('--force');
  if (env.NODE_ENV === 'production' && !force) {
    console.error('[seed] Refusing to drop and reseed in production without --force');
    process.exit(1);
  }

  await connectDB();

  await Promise.all([
    Incident.deleteMany({}),
    Runbook.deleteMany({}),
    Service.deleteMany({}),
    Counter.deleteMany({}),
  ]);

  const { services, runbooks, incidents } = buildSeedDataset();

  const createdServices = await Service.insertMany(services);
  const serviceBySlug = new Map(createdServices.map((svc) => [svc.slug, svc]));

  const runbookDocs = runbooks.map(({ serviceSlug, ...rest }) => ({
    ...rest,
    serviceId: serviceSlug ? serviceBySlug.get(serviceSlug)._id : null,
  }));
  const createdRunbooks = await Runbook.insertMany(runbookDocs);
  const runbookBySlug = new Map(createdRunbooks.map((rb) => [rb.slug, rb]));

  const incidentDocs = incidents.map(({ serviceSlug, runbookSlug, timeline, ...rest }) => {
    const service = serviceBySlug.get(serviceSlug);
    const runbook = runbookSlug ? runbookBySlug.get(runbookSlug) : null;

    const hydratedTimeline = timeline.map((entry) => {
      if (entry.type === 'runbook_applied' && entry.meta?.runbookSlug) {
        const refRb = runbookBySlug.get(entry.meta.runbookSlug);
        return {
          ...entry,
          meta: refRb
            ? { runbookId: refRb._id, runbookTitle: refRb.title }
            : entry.meta,
        };
      }
      return entry;
    });

    return {
      ...rest,
      serviceId: service._id,
      runbookId: runbook ? runbook._id : null,
      timeline: hydratedTimeline,
    };
  });

  await Incident.insertMany(incidentDocs);
  await Counter.create({ _id: 'incident', seq: incidentDocs.length });

  console.log(
    `[seed] Seeded ${createdServices.length} services, ${createdRunbooks.length} runbooks, ${incidentDocs.length} incidents (next key: INC-${100 + incidentDocs.length + 1})`
  );
}

runSeed()
  .then(async () => {
    await disconnectDB();
    process.exit(0);
  })
  .catch(async (err) => {
    console.error('[seed] Failed to seed OpsLedger database:', err);
    await disconnectDB();
    process.exit(1);
  });
