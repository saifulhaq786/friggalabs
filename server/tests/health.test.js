import mongoose from 'mongoose';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import app from '../src/app.js';

describe('Health & Error Envelope API', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('GET /api/health returns 200 with connected db metadata', async () => {
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toMatchObject({
      status: 'ok',
      service: 'opsledger-api',
      db: 'connected',
    });
    expect(typeof res.body.data.uptimeSeconds).toBe('number');
    expect(Number.isNaN(Date.parse(res.body.data.timestamp))).toBe(false);
  });

  it('GET /api/health returns 503 DB_UNAVAILABLE when database ping fails', async () => {
    vi.spyOn(mongoose.connection.db, 'admin').mockReturnValueOnce({
      ping: vi.fn().mockRejectedValueOnce(new Error('Simulated ping failure')),
    });

    const res = await request(app).get('/api/health');

    expect(res.status).toBe(503);
    expect(res.body).toEqual({
      success: false,
      error: {
        code: 'DB_UNAVAILABLE',
        message: 'Database ping failed',
      },
    });
  });

  it('returns 404 ROUTE_NOT_FOUND for unknown API paths', async () => {
    const res = await request(app).get('/api/does-not-exist');

    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('ROUTE_NOT_FOUND');
  });

  it('returns 400 INVALID_JSON for malformed JSON payloads', async () => {
    const res = await request(app)
      .post('/api/services')
      .set('Content-Type', 'application/json')
      .send('{"name": "broken-json"');

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      success: false,
      error: {
        code: 'INVALID_JSON',
        message: 'Malformed JSON request body',
      },
    });
  });
});
