import request from 'supertest';
import { describe, expect, it } from 'vitest';
import app from '../src/app.js';
import { Service } from '../src/models/Service.js';
import {
  VALID_MISSING_OBJECT_ID,
  createIncidentFixture,
  createRunbookFixture,
  createServiceFixture,
} from './setup.js';

describe('Incidents API (/api/incidents)', () => {
  it('POST /api/incidents allocates sequential INC-xxx keys, logs initial timeline, and updates service health when requested', async () => {
    const service = await createServiceFixture({ healthStatus: 'operational' });
    const runbook = await createRunbookFixture({ serviceId: service._id });

    const firstRes = await request(app).post('/api/incidents').send({
      title: 'Payment API 503 spike',
      summary: 'Redis pool exhausted',
      severity: 'sev1',
      serviceId: service._id,
      runbookId: runbook._id,
      assignee: 'Saiful Haq',
      author: 'Saiful Haq',
      updateServiceHealth: 'outage',
    });

    expect(firstRes.status).toBe(201);
    expect(firstRes.body.data.incidentKey).toBe('INC-101');
    expect(firstRes.body.data.status).toBe('open');
    expect(firstRes.body.data.resolutionMinutes).toBeNull();
    expect(firstRes.body.data.timeline).toHaveLength(2);
    expect(firstRes.body.data.timeline[0]).toMatchObject({
      type: 'status_change',
      meta: { fromStatus: null, toStatus: 'open' },
    });
    expect(firstRes.body.data.timeline[1]).toMatchObject({
      type: 'runbook_applied',
      meta: { runbookId: runbook._id, runbookTitle: runbook.title },
    });

    const refreshedService = await Service.findById(service._id).lean();
    expect(refreshedService.healthStatus).toBe('outage');

    const secondRes = await request(app).post('/api/incidents').send({
      title: 'Secondary latency alert',
      severity: 'sev3',
      serviceId: service._id,
    });
    expect(secondRes.status).toBe(201);
    expect(secondRes.body.data.incidentKey).toBe('INC-102');
  });

  it('POST /api/incidents returns 400 VALIDATION_ERROR on invalid enum before mutating and 400 INVALID_REFERENCE for missing refs', async () => {
    const service = await createServiceFixture({ healthStatus: 'operational' });

    const badHealthRes = await request(app).post('/api/incidents').send({
      title: 'Invalid health update attempt',
      severity: 'sev2',
      serviceId: service._id,
      updateServiceHealth: 'broken',
    });
    expect(badHealthRes.status).toBe(400);
    expect(badHealthRes.body.error.code).toBe('VALIDATION_ERROR');

    const serviceAfterBad = await Service.findById(service._id).lean();
    expect(serviceAfterBad.healthStatus).toBe('operational');

    const missingServiceRes = await request(app).post('/api/incidents').send({
      title: 'Missing service incident',
      severity: 'sev2',
      serviceId: VALID_MISSING_OBJECT_ID,
    });
    expect(missingServiceRes.status).toBe(400);
    expect(missingServiceRes.body.error.code).toBe('INVALID_REFERENCE');

    const missingRunbookRes = await request(app).post('/api/incidents').send({
      title: 'Missing runbook incident',
      severity: 'sev2',
      serviceId: service._id,
      runbookId: VALID_MISSING_OBJECT_ID,
    });
    expect(missingRunbookRes.status).toBe(400);
    expect(missingRunbookRes.body.error.code).toBe('INVALID_REFERENCE');
  });

  it('GET /api/incidents filters by CSV status/severity, sorts multi-field, paginates, and rejects invalid tokens', async () => {
    const service = await createServiceFixture();
    const runbook = await createRunbookFixture({ serviceId: service._id });

    const sev3 = await createIncidentFixture(service._id, {
      title: 'Minor cache miss',
      severity: 'sev3',
      startedAt: '2026-12-15T09:00:00.000Z',
    });
    const sev1 = await createIncidentFixture(service._id, {
      title: 'Checkout hard outage',
      severity: 'sev1',
      assignee: 'Maya Chen',
      runbookId: runbook._id,
      startedAt: '2026-12-15T10:00:00.000Z',
    });
    const sev2 = await createIncidentFixture(service._id, {
      title: 'Auth latency degradation',
      severity: 'sev2',
      assignee: 'Saiful Haq',
      startedAt: '2026-12-15T11:00:00.000Z',
    });
    await request(app)
      .patch(`/api/incidents/${sev2._id}/status`)
      .send({ status: 'investigating', author: 'Saiful' });
    await request(app)
      .patch(`/api/incidents/${sev3._id}/status`)
      .send({ status: 'resolved', author: 'Saiful' });

    const listRes = await request(app).get(
      '/api/incidents?status=open,investigating&severity=sev1,sev2&sort=severity,-startedAt&page=1&limit=10'
    );
    expect(listRes.status).toBe(200);
    expect(listRes.body.meta).toEqual({
      page: 1,
      limit: 10,
      total: 2,
      totalPages: 1,
    });
    expect(listRes.body.data.map((i) => i._id)).toEqual([sev1._id, sev2._id]);
    expect(listRes.body.data[0].runbook.stepsMarkdown).toBeUndefined();

    const searchByKey = await request(app).get(`/api/incidents?q=${sev1.incidentKey}`);
    expect(searchByKey.status).toBe(200);
    expect(searchByKey.body.data).toHaveLength(1);
    expect(searchByKey.body.data[0]._id).toBe(sev1._id);

    const filterByAssignee = await request(app).get('/api/incidents?assignee=maya');
    expect(filterByAssignee.status).toBe(200);
    expect(filterByAssignee.body.data).toHaveLength(1);
    expect(filterByAssignee.body.data[0]._id).toBe(sev1._id);

    const detailRes = await request(app).get(`/api/incidents/${sev1._id}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.runbook.stepsMarkdown).toBe(runbook.stepsMarkdown);

    const badCsvStatus = await request(app).get('/api/incidents?status=open,bogus');
    expect(badCsvStatus.status).toBe(400);
    expect(badCsvStatus.body.error.code).toBe('VALIDATION_ERROR');

    const badSort = await request(app).get('/api/incidents?sort=unknownField');
    expect(badSort.status).toBe(400);
    expect(badSort.body.error.code).toBe('VALIDATION_ERROR');

    const badQueryId = await request(app).get('/api/incidents?serviceId=not-hex');
    expect(badQueryId.status).toBe(400);
    expect(badQueryId.body.error.code).toBe('INVALID_ID');

    const badParamId = await request(app).get('/api/incidents/not-hex');
    expect(badParamId.status).toBe(400);
    expect(badParamId.body.error.code).toBe('INVALID_ID');

    const missingId = await request(app).get(`/api/incidents/${VALID_MISSING_OBJECT_ID}`);
    expect(missingId.status).toBe(404);
    expect(missingId.body.error.code).toBe('NOT_FOUND');
  });

  it('PATCH /api/incidents/:id blocks direct status edits and updates postmortem + runbook link cleanly', async () => {
    const service = await createServiceFixture();
    const runbook = await createRunbookFixture({ serviceId: service._id });
    const incident = await createIncidentFixture(service._id);

    const statusRejected = await request(app)
      .patch(`/api/incidents/${incident._id}`)
      .send({ status: 'resolved' });
    expect(statusRejected.status).toBe(400);
    expect(statusRejected.body.error.code).toBe('USE_STATUS_ENDPOINT');

    const missingRefPatch = await request(app)
      .patch(`/api/incidents/${incident._id}`)
      .send({ runbookId: VALID_MISSING_OBJECT_ID });
    expect(missingRefPatch.status).toBe(400);
    expect(missingRefPatch.body.error.code).toBe('INVALID_REFERENCE');

    const patchRes = await request(app)
      .patch(`/api/incidents/${incident._id}`)
      .send({
        assignee: 'Maya Chen',
        rootCause: 'Connection pool exhaustion due to missing idle timeout',
        actionItems: [
          { text: 'Set Redis idleTimeoutMillis to 5000', owner: 'Maya Chen', done: true },
        ],
        runbookId: runbook._id,
        author: 'Maya Chen',
      });

    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.rootCause).toBe(
      'Connection pool exhaustion due to missing idle timeout'
    );
    expect(patchRes.body.data.actionItems).toHaveLength(1);
    expect(patchRes.body.data.actionItems[0]).toMatchObject({
      text: 'Set Redis idleTimeoutMillis to 5000',
      owner: 'Maya Chen',
      done: true,
    });
    expect(patchRes.body.data.timeline.at(-1)).toMatchObject({
      type: 'runbook_applied',
      meta: { runbookId: runbook._id, runbookTitle: runbook.title },
    });
  });

  it('PATCH /api/incidents/:id/status enforces state machine, MTTR timestamps, regression/reopen clearing, and blocks invalid transitions', async () => {
    const service = await createServiceFixture({ healthStatus: 'outage' });
    const startedAt = new Date(Date.now() - 30 * 60_000).toISOString();
    const incident = await createIncidentFixture(service._id, { startedAt });

    const selfTransition = await request(app)
      .patch(`/api/incidents/${incident._id}/status`)
      .send({ status: 'open', author: 'Saiful' });
    expect(selfTransition.status).toBe(409);
    expect(selfTransition.body.error.code).toBe('INVALID_STATUS_TRANSITION');

    const invRes = await request(app)
      .patch(`/api/incidents/${incident._id}/status`)
      .send({ status: 'investigating', author: 'Saiful', note: 'Checking pool metrics' });
    expect(invRes.status).toBe(200);
    expect(invRes.body.data.status).toBe('investigating');

    const backToOpen = await request(app)
      .patch(`/api/incidents/${incident._id}/status`)
      .send({ status: 'open', author: 'Saiful' });
    expect(backToOpen.status).toBe(409);
    expect(backToOpen.body.error.code).toBe('INVALID_STATUS_TRANSITION');

    const mitRes = await request(app)
      .patch(`/api/incidents/${incident._id}/status`)
      .send({ status: 'mitigated', author: 'Saiful', note: 'Enabled fallback' });
    expect(mitRes.status).toBe(200);
    expect(mitRes.body.data.mitigatedAt).not.toBeNull();

    const regressRes = await request(app)
      .patch(`/api/incidents/${incident._id}/status`)
      .send({ status: 'investigating', author: 'Saiful', note: 'Error rate spiked again' });
    expect(regressRes.status).toBe(200);
    expect(regressRes.body.data.mitigatedAt).toBeNull();

    const resolveRes = await request(app)
      .patch(`/api/incidents/${incident._id}/status`)
      .send({
        status: 'resolved',
        author: 'Saiful',
        note: 'Rolled back release',
        updateServiceHealth: 'operational',
      });
    expect(resolveRes.status).toBe(200);
    expect(resolveRes.body.data.status).toBe('resolved');
    expect(resolveRes.body.data.resolvedAt).not.toBeNull();
    expect(resolveRes.body.data.resolutionMinutes).toBeGreaterThanOrEqual(29);
    expect(resolveRes.body.data.service.healthStatus).toBe('operational');

    const timelineCountBeforeInvalid = resolveRes.body.data.timeline.length;
    const resolvedToOpen = await request(app)
      .patch(`/api/incidents/${incident._id}/status`)
      .send({ status: 'open', author: 'Saiful' });
    expect(resolvedToOpen.status).toBe(409);
    expect(resolvedToOpen.body.error.code).toBe('INVALID_STATUS_TRANSITION');

    const afterInvalidCheck = await request(app).get(`/api/incidents/${incident._id}`);
    expect(afterInvalidCheck.body.data.timeline).toHaveLength(timelineCountBeforeInvalid);

    const reopenRes = await request(app)
      .patch(`/api/incidents/${incident._id}/status`)
      .send({ status: 'investigating', author: 'Saiful', note: 'Reopened after regression' });
    expect(reopenRes.status).toBe(200);
    expect(reopenRes.body.data.status).toBe('investigating');
    expect(reopenRes.body.data.resolvedAt).toBeNull();
    expect(reopenRes.body.data.resolutionMinutes).toBeNull();
  });

  it('POST /api/incidents/:id/timeline & DELETE /api/incidents/:id handle audit entries, guards, and deletion', async () => {
    const service = await createServiceFixture();
    const runbook = await createRunbookFixture({ serviceId: service._id });
    const incident = await createIncidentFixture(service._id);

    const noteRes = await request(app)
      .post(`/api/incidents/${incident._id}/timeline`)
      .send({ type: 'note', author: 'Saiful', message: 'Observed pool saturation at 98%' });
    expect(noteRes.status).toBe(201);
    expect(noteRes.body.data.timeline.at(-1)).toMatchObject({
      type: 'note',
      author: 'Saiful',
      message: 'Observed pool saturation at 98%',
    });

    const rbTimelineRes = await request(app)
      .post(`/api/incidents/${incident._id}/timeline`)
      .send({
        type: 'runbook_applied',
        author: 'Saiful',
        runbookId: runbook._id,
        message: 'Executed steps 1-3 from Redis runbook',
      });
    expect(rbTimelineRes.status).toBe(201);
    expect(rbTimelineRes.body.data.runbookId).toBe(runbook._id);
    expect(rbTimelineRes.body.data.timeline.at(-1).meta).toMatchObject({
      runbookId: runbook._id,
      runbookTitle: runbook.title,
    });

    const badTypeRes = await request(app)
      .post(`/api/incidents/${incident._id}/timeline`)
      .send({ type: 'status_change', author: 'Saiful', message: 'Sneaky status' });
    expect(badTypeRes.status).toBe(400);
    expect(badTypeRes.body.error.code).toBe('VALIDATION_ERROR');

    const badRefRes = await request(app)
      .post(`/api/incidents/${incident._id}/timeline`)
      .send({
        type: 'runbook_applied',
        author: 'Saiful',
        runbookId: VALID_MISSING_OBJECT_ID,
        message: 'Missing runbook',
      });
    expect(badRefRes.status).toBe(400);
    expect(badRefRes.body.error.code).toBe('INVALID_REFERENCE');

    const delRes = await request(app).delete(`/api/incidents/${incident._id}`);
    expect(delRes.status).toBe(200);
    expect(delRes.body.data).toEqual({ deletedId: incident._id });

    const getDeleted = await request(app).get(`/api/incidents/${incident._id}`);
    expect(getDeleted.status).toBe(404);
  });

  it('GET /api/incidents/:id/export returns markdown postmortem download with timeline, root cause, and action items', async () => {
    const service = await createServiceFixture();
    const incident = await createIncidentFixture(service._id, {
      title: 'Exportable outage',
    });
    await request(app)
      .patch(`/api/incidents/${incident._id}`)
      .send({
        rootCause: 'Pool exhaustion',
        actionItems: [{ text: 'Fix pool timeout', owner: 'Maya Chen', done: false }],
        author: 'Maya Chen',
      });

    const res = await request(app).get(`/api/incidents/${incident._id}/export`);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/markdown');
    expect(res.headers['content-disposition']).toBe(
      `attachment; filename="${incident.incidentKey}-postmortem.md"`
    );
    expect(res.text).toContain(`# Incident ${incident.incidentKey}`);
    expect(res.text).toContain('**Title:** Exportable outage');
    expect(res.text).toContain('Incident declared with status open');
    expect(res.text).toContain('Pool exhaustion');
    expect(res.text).toContain('Fix pool timeout');
  });

  it('GET /api/incidents/:id/export returns 400 INVALID_ID for a malformed id and 404 NOT_FOUND for a missing incident', async () => {
    const badIdRes = await request(app).get('/api/incidents/not-hex/export');
    expect(badIdRes.status).toBe(400);
    expect(badIdRes.body.success).toBe(false);
    expect(badIdRes.body.error.code).toBe('INVALID_ID');

    const missingRes = await request(app).get(
      `/api/incidents/${VALID_MISSING_OBJECT_ID}/export`
    );
    expect(missingRes.status).toBe(404);
    expect(missingRes.body.success).toBe(false);
    expect(missingRes.body.error.code).toBe('NOT_FOUND');
  });
});