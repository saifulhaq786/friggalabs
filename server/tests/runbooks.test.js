import request from 'supertest';
import { describe, expect, it } from 'vitest';
import app from '../src/app.js';
import { Incident } from '../src/models/Incident.js';
import {
  VALID_MISSING_OBJECT_ID,
  createIncidentFixture,
  createRunbookFixture,
  createServiceFixture,
} from './setup.js';

describe('Runbooks API (/api/runbooks)', () => {
  it('POST /api/runbooks creates service-linked and global runbooks with normalized deduplicated tags', async () => {
    const service = await createServiceFixture();

    const res = await request(app).post('/api/runbooks').send({
      title: 'Edge Cache Purge Checklist',
      category: 'networking',
      serviceId: service._id,
      tags: ['CDN', 'cdn', ' Edge-Cache '],
      estimatedMinutes: 12,
      stepsMarkdown: '## Steps\n- [ ] Purge edge keys\n- [ ] Confirm cache hit ratio',
    });

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      title: 'Edge Cache Purge Checklist',
      slug: 'edge-cache-purge-checklist',
      category: 'networking',
      serviceId: service._id,
      tags: ['cdn', 'edge-cache'],
      estimatedMinutes: 12,
    });
    expect(res.body.data.service).toMatchObject({
      _id: service._id,
      name: service.name,
      slug: service.slug,
    });

    const globalRes = await request(app).post('/api/runbooks').send({
      title: 'SEV1 Triage Protocol',
      serviceId: null,
      tags: ['triage', 'sev1'],
      stepsMarkdown: '## Protocol\n- [ ] Assign incident commander',
    });

    expect(globalRes.status).toBe(201);
    expect(globalRes.body.data.serviceId).toBeNull();
    expect(globalRes.body.data.service).toBeNull();
  });

  it('POST /api/runbooks returns 400 INVALID_REFERENCE for nonexistent serviceId and 400 VALIDATION_ERROR for short markdown', async () => {
    const missingRefRes = await request(app).post('/api/runbooks').send({
      title: 'Orphaned Runbook',
      serviceId: VALID_MISSING_OBJECT_ID,
      stepsMarkdown: '## Steps\n- [ ] Valid markdown length here',
    });

    expect(missingRefRes.status).toBe(400);
    expect(missingRefRes.body.error.code).toBe('INVALID_REFERENCE');

    const shortMdRes = await request(app).post('/api/runbooks').send({
      title: 'Too Short Markdown',
      stepsMarkdown: '   short  ',
    });

    expect(shortMdRes.status).toBe(400);
    expect(shortMdRes.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('GET /api/runbooks filters by serviceId=null, category, tag/tags, q and keeps complete meta.availableTags', async () => {
    const service = await createServiceFixture();
    const linked = await createRunbookFixture({
      title: 'Redis Connection Recovery',
      category: 'database',
      serviceId: service._id,
      tags: ['redis', 'cache'],
      stepsMarkdown: '## Redis Steps\n- [ ] Inspect CLIENT LIST\n- [ ] Restart pods',
    });
    const globalRb = await createRunbookFixture({
      title: 'Cross-Service Triage',
      category: 'incident-response',
      serviceId: null,
      tags: ['triage', 'sev1'],
      stepsMarkdown: '## Triage\n- [ ] Notify stakeholders',
    });

    const globalOnly = await request(app).get('/api/runbooks?serviceId=null');
    expect(globalOnly.status).toBe(200);
    expect(globalOnly.body.data).toHaveLength(1);
    expect(globalOnly.body.data[0]._id).toBe(globalRb._id);

    const tagFiltered = await request(app).get('/api/runbooks?tag=redis&category=database&q=CLIENT');
    expect(tagFiltered.status).toBe(200);
    expect(tagFiltered.body.data).toHaveLength(1);
    expect(tagFiltered.body.data[0]._id).toBe(linked._id);
    expect(tagFiltered.body.meta.availableTags).toEqual(['cache', 'redis', 'sev1', 'triage']);

    const badServiceQuery = await request(app).get('/api/runbooks?serviceId=invalid-id');
    expect(badServiceQuery.status).toBe(400);
    expect(badServiceQuery.body.error.code).toBe('INVALID_ID');
  });

  it('PATCH /api/runbooks/:id updates verification timestamp and validates references', async () => {
    const runbook = await createRunbookFixture();
    const verifiedIso = '2026-12-15T10:00:00.000Z';

    const patchRes = await request(app)
      .patch(`/api/runbooks/${runbook._id}`)
      .send({ lastVerifiedAt: verifiedIso, estimatedMinutes: 30 });

    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.lastVerifiedAt).toBe(verifiedIso);
    expect(patchRes.body.data.estimatedMinutes).toBe(30);

    const invalidRefPatch = await request(app)
      .patch(`/api/runbooks/${runbook._id}`)
      .send({ serviceId: VALID_MISSING_OBJECT_ID });

    expect(invalidRefPatch.status).toBe(400);
    expect(invalidRefPatch.body.error.code).toBe('INVALID_REFERENCE');

    const notFoundGet = await request(app).get(`/api/runbooks/${VALID_MISSING_OBJECT_ID}`);
    expect(notFoundGet.status).toBe(404);
    expect(notFoundGet.body.error.code).toBe('NOT_FOUND');
  });

  it('DELETE /api/runbooks/:id unlinks referencing incidents while preserving incident documents', async () => {
    const service = await createServiceFixture();
    const runbook = await createRunbookFixture({ serviceId: service._id });
    const incident = await createIncidentFixture(service._id, { runbookId: runbook._id });

    const delRes = await request(app).delete(`/api/runbooks/${runbook._id}`);
    expect(delRes.status).toBe(200);
    expect(delRes.body.data).toEqual({
      deletedId: runbook._id,
      unlinkedIncidentsCount: 1,
    });

    const updatedIncident = await Incident.findById(incident._id).lean();
    expect(updatedIncident).not.toBeNull();
    expect(updatedIncident.runbookId).toBeNull();
    expect(updatedIncident.timeline.some((entry) => entry.type === 'runbook_applied')).toBe(true);
  });
});
