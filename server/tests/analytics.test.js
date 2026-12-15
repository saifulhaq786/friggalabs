import request from 'supertest';
import { describe, expect, it } from 'vitest';
import app from '../src/app.js';
import { Counter } from '../src/models/Counter.js';
import { Incident } from '../src/models/Incident.js';
import { Runbook } from '../src/models/Runbook.js';
import { Service } from '../src/models/Service.js';
import { buildSeedDataset } from '../src/seed/seedData.js';
import { createServiceFixture } from './setup.js';

describe('Analytics Summary API (/api/analytics/summary)', () => {
  it('returns zero counts and mttrMinutes: null when database is empty', async () => {
    const res = await request(app).get('/api/analytics/summary');

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({
      incidents: {
        total: 0,
        activeTotal: 0,
        activeSev1Sev2: 0,
        resolvedTotal: 0,
        byStatus: { open: 0, investigating: 0, mitigated: 0, resolved: 0 },
        activeBySeverity: { sev1: 0, sev2: 0, sev3: 0, sev4: 0 },
      },
      services: {
        total: 0,
        operational: 0,
        degraded: 0,
        outage: 0,
        impactedCount: 0,
        impactedServices: [],
      },
      mttrMinutes: null,
      resolvedSampleSize: 0,
    });
  });

  it('computes exact MTTR across resolved incidents and recalculates when an incident is reopened', async () => {
    const checkout = await createServiceFixture({
      name: 'Checkout API',
      slug: 'checkout-api',
      tier: 'critical',
      healthStatus: 'outage',
    });
    const auth = await createServiceFixture({
      name: 'Auth Gateway',
      slug: 'auth-gateway',
      tier: 'critical',
      healthStatus: 'degraded',
    });
    await createServiceFixture({
      name: 'Billing Worker',
      slug: 'billing-worker',
      tier: 'high',
      healthStatus: 'operational',
    });

    const now = Date.now();
    const resolvedMinutes = [28, 45, 72, 15];
    const resolvedDocs = await Incident.insertMany(
      resolvedMinutes.map((mins, idx) => {
        const resolvedAt = new Date(now - (idx + 1) * 3_600_000);
        const startedAt = new Date(resolvedAt.getTime() - mins * 60_000);
        return {
          incidentKey: `INC-${101 + idx}`,
          title: `Resolved Incident ${idx + 1}`,
          severity: 'sev2',
          status: 'resolved',
          serviceId: auth._id,
          startedAt,
          resolvedAt,
        };
      })
    );

    await Incident.insertMany([
      {
        incidentKey: 'INC-105',
        title: 'Active SEV1',
        severity: 'sev1',
        status: 'open',
        serviceId: checkout._id,
      },
      {
        incidentKey: 'INC-106',
        title: 'Active SEV2',
        severity: 'sev2',
        status: 'investigating',
        serviceId: auth._id,
      },
      {
        incidentKey: 'INC-107',
        title: 'Active SEV3',
        severity: 'sev3',
        status: 'mitigated',
        serviceId: auth._id,
      },
    ]);

    const res = await request(app).get('/api/analytics/summary');
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      incidents: {
        total: 7,
        activeTotal: 3,
        activeSev1Sev2: 2,
        resolvedTotal: 4,
        byStatus: { open: 1, investigating: 1, mitigated: 1, resolved: 4 },
        activeBySeverity: { sev1: 1, sev2: 1, sev3: 1, sev4: 0 },
      },
      services: {
        total: 3,
        operational: 1,
        degraded: 1,
        outage: 1,
        impactedCount: 2,
      },
      mttrMinutes: 40,
      resolvedSampleSize: 4,
    });
    expect(res.body.data.services.impactedServices.map((s) => s.slug)).toEqual(
      expect.arrayContaining(['checkout-api', 'auth-gateway'])
    );

    await request(app)
      .patch(`/api/incidents/${resolvedDocs[1]._id}/status`)
      .send({ status: 'investigating', author: 'Saiful', note: 'Reopened for verification' });

    const afterReopen = await request(app).get('/api/analytics/summary');
    expect(afterReopen.status).toBe(200);
    expect(afterReopen.body.data.incidents.activeTotal).toBe(4);
    expect(afterReopen.body.data.resolvedSampleSize).toBe(3);
    expect(afterReopen.body.data.mttrMinutes).toBe(38.3);
  });

  it('matches deterministic seed dataset KPIs (6 services, 3 impacted, 7 incidents, 40m MTTR)', async () => {
    const dataset = buildSeedDataset(new Date('2026-12-15T12:00:00.000Z'));
    const createdServices = await Service.insertMany(dataset.services);
    const serviceBySlug = new Map(createdServices.map((s) => [s.slug, s._id]));

    const createdRunbooks = await Runbook.insertMany(
      dataset.runbooks.map(({ serviceSlug, ...rest }) => ({
        ...rest,
        serviceId: serviceSlug ? serviceBySlug.get(serviceSlug) : null,
      }))
    );
    const runbookBySlug = new Map(createdRunbooks.map((r) => [r.slug, r._id]));

    await Incident.insertMany(
      dataset.incidents.map(({ serviceSlug, runbookSlug, ...rest }) => ({
        ...rest,
        serviceId: serviceBySlug.get(serviceSlug),
        runbookId: runbookSlug ? runbookBySlug.get(runbookSlug) : null,
      }))
    );
    await Counter.create({ _id: 'incident', seq: dataset.incidents.length });

    const res = await request(app).get('/api/analytics/summary');
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      incidents: {
        total: 7,
        activeTotal: 3,
        activeSev1Sev2: 2,
        resolvedTotal: 4,
      },
      services: {
        total: 6,
        operational: 3,
        degraded: 2,
        outage: 1,
        impactedCount: 3,
      },
      mttrMinutes: 40,
      resolvedSampleSize: 4,
    });
  });
});
