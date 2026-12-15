import request from 'supertest';
import { describe, expect, it } from 'vitest';
import app from '../src/app.js';
import { Runbook } from '../src/models/Runbook.js';
import {
  VALID_MISSING_OBJECT_ID,
  createIncidentFixture,
  createRunbookFixture,
  createServiceFixture,
} from './setup.js';

describe('Services API (/api/services)', () => {
  it('POST /api/services creates a service with auto-generated slug and defaults', async () => {
    const res = await request(app).post('/api/services').send({
      name: 'Billing Engine v2',
      owner: 'Revenue Platform',
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toMatchObject({
      name: 'Billing Engine v2',
      slug: 'billing-engine-v2',
      owner: 'Revenue Platform',
      tier: 'medium',
      environment: 'production',
      healthStatus: 'operational',
      description: '',
    });
  });

  it('POST /api/services returns 400 VALIDATION_ERROR with field details on invalid input', async () => {
    const res = await request(app).post('/api/services').send({
      name: 'A',
      owner: '',
      tier: 'p0',
    });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(Array.isArray(res.body.error.details)).toBe(true);
    const paths = res.body.error.details.map((d) => d.path);
    expect(paths).toEqual(expect.arrayContaining(['name', 'owner', 'tier']));
  });

  it('POST /api/services returns 409 DUPLICATE_RESOURCE when slug already exists', async () => {
    await createServiceFixture({ name: 'Checkout API', slug: 'checkout-api' });

    const res = await request(app).post('/api/services').send({
      name: 'Checkout API',
      owner: 'Duplicate Team',
    });

    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('DUPLICATE_RESOURCE');
  });

  it('GET /api/services filters safely (including regex metacharacters) and enriches openIncidentCount & runbookCount', async () => {
    const checkout = await createServiceFixture({
      name: 'Checkout API (v2)',
      slug: 'checkout-api-v2',
      tier: 'critical',
      healthStatus: 'outage',
      environment: 'production',
    });
    const staging = await createServiceFixture({
      name: 'Notification Hub',
      slug: 'notification-hub',
      tier: 'medium',
      healthStatus: 'operational',
      environment: 'staging',
    });

    await createRunbookFixture({
      title: 'Checkout Redis Recovery',
      serviceId: checkout._id,
    });
    const openInc = await createIncidentFixture(checkout._id, { severity: 'sev1' });
    const resolvedInc = await createIncidentFixture(checkout._id, {
      title: 'Old resolved outage',
      severity: 'sev3',
    });
    await request(app)
      .patch(`/api/incidents/${resolvedInc._id}/status`)
      .send({ status: 'resolved', author: 'Saiful' });

    const listRes = await request(app).get('/api/services');
    expect(listRes.status).toBe(200);
    const foundCheckout = listRes.body.data.find((s) => s._id === checkout._id);
    const foundStaging = listRes.body.data.find((s) => s._id === staging._id);
    expect(foundCheckout.openIncidentCount).toBe(1);
    expect(foundCheckout.runbookCount).toBe(1);
    expect(foundStaging.openIncidentCount).toBe(0);
    expect(foundStaging.runbookCount).toBe(0);

    const searchRes = await request(app).get('/api/services').query({
      healthStatus: 'outage',
      tier: 'critical',
      q: 'API (v2)',
    });
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data).toHaveLength(1);
    expect(searchRes.body.data[0]._id).toBe(checkout._id);
    expect(openInc.incidentKey).toBe('INC-101');
  });

  it('GET /api/services/:id returns activeIncidents & runbooks projections, 400 INVALID_ID, and 404 NOT_FOUND', async () => {
    const service = await createServiceFixture();
    await createRunbookFixture({ serviceId: service._id });
    const active = await createIncidentFixture(service._id);

    const detailRes = await request(app).get(`/api/services/${service._id}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.openIncidentCount).toBe(1);
    expect(detailRes.body.data.runbookCount).toBe(1);
    expect(detailRes.body.data.activeIncidents[0]).toMatchObject({
      _id: active._id,
      incidentKey: active.incidentKey,
      title: active.title,
      severity: active.severity,
      status: 'open',
    });
    expect(detailRes.body.data.runbooks[0]).toHaveProperty('estimatedMinutes');

    const badIdRes = await request(app).get('/api/services/not-a-valid-objectid');
    expect(badIdRes.status).toBe(400);
    expect(badIdRes.body.error.code).toBe('INVALID_ID');

    const missingRes = await request(app).get(`/api/services/${VALID_MISSING_OBJECT_ID}`);
    expect(missingRes.status).toBe(404);
    expect(missingRes.body.error.code).toBe('NOT_FOUND');
  });

  it('PATCH /api/services/:id updates fields and rejects empty payloads', async () => {
    const service = await createServiceFixture();

    const emptyRes = await request(app).patch(`/api/services/${service._id}`).send({});
    expect(emptyRes.status).toBe(400);
    expect(emptyRes.body.error.code).toBe('VALIDATION_ERROR');

    const patchRes = await request(app).patch(`/api/services/${service._id}`).send({
      healthStatus: 'degraded',
      owner: 'Core Reliability',
    });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data).toMatchObject({
      healthStatus: 'degraded',
      owner: 'Core Reliability',
    });
  });

  it('DELETE /api/services/:id enforces active incident guard (even with cascade=true) and resolved cascade workflow', async () => {
    const service = await createServiceFixture();
    const runbook = await createRunbookFixture({ serviceId: service._id });
    const incident = await createIncidentFixture(service._id);

    const activeGuardRes = await request(app).delete(`/api/services/${service._id}`);
    expect(activeGuardRes.status).toBe(409);
    expect(activeGuardRes.body.error.code).toBe('SERVICE_HAS_ACTIVE_INCIDENTS');
    expect(activeGuardRes.body.error.details).toEqual({
      activeIncidentCount: 1,
      incidentKeys: [incident.incidentKey],
    });

    const activeCascadeBlockedRes = await request(app).delete(
      `/api/services/${service._id}?cascade=true`
    );
    expect(activeCascadeBlockedRes.status).toBe(409);
    expect(activeCascadeBlockedRes.body.error.code).toBe('SERVICE_HAS_ACTIVE_INCIDENTS');

    await request(app)
      .patch(`/api/incidents/${incident._id}/status`)
      .send({ status: 'resolved', author: 'Saiful' });

    const resolvedGuardRes = await request(app).delete(`/api/services/${service._id}`);
    expect(resolvedGuardRes.status).toBe(409);
    expect(resolvedGuardRes.body.error.code).toBe('SERVICE_HAS_RESOLVED_INCIDENTS');
    expect(resolvedGuardRes.body.error.details).toEqual({
      resolvedIncidentCount: 1,
    });

    const cascadeRes = await request(app).delete(`/api/services/${service._id}?cascade=true`);
    expect(cascadeRes.status).toBe(200);
    expect(cascadeRes.body.data).toEqual({
      deletedId: service._id,
      unlinkedRunbooksCount: 1,
      deletedResolvedIncidentsCount: 1,
    });

    const serviceCheck = await request(app).get(`/api/services/${service._id}`);
    expect(serviceCheck.status).toBe(404);

    const incidentCheck = await request(app).get(`/api/incidents/${incident._id}`);
    expect(incidentCheck.status).toBe(404);

    const preservedRunbook = await Runbook.findById(runbook._id).lean();
    expect(preservedRunbook).not.toBeNull();
    expect(preservedRunbook.serviceId).toBeNull();
  });
});
