import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach } from 'vitest';
import app from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { Counter } from '../src/models/Counter.js';
import { Incident } from '../src/models/Incident.js';
import { Runbook } from '../src/models/Runbook.js';
import { Service } from '../src/models/Service.js';

if (!process.env.NODE_ENV) {
  process.env.NODE_ENV = 'test';
}

beforeAll(async () => {
  await connectDB();
  await Promise.all([
    Service.syncIndexes(),
    Runbook.syncIndexes(),
    Incident.syncIndexes(),
    Counter.syncIndexes(),
  ]);
});

beforeEach(async () => {
  await Promise.all([
    Incident.deleteMany({}),
    Runbook.deleteMany({}),
    Service.deleteMany({}),
    Counter.deleteMany({}),
  ]);
});

afterAll(async () => {
  if (mongoose.connection.readyState === 1) {
    await Promise.all([
      Incident.deleteMany({}),
      Runbook.deleteMany({}),
      Service.deleteMany({}),
      Counter.deleteMany({}),
    ]);
  }
  await disconnectDB();
});

export const VALID_MISSING_OBJECT_ID = '675a00000000000000000099';

/**
 * Creates a Service via the HTTP API and returns its parsed data payload.
 */
export async function createServiceFixture(overrides = {}) {
  const payload = {
    name: 'Checkout API',
    owner: 'Platform Payments',
    tier: 'critical',
    environment: 'production',
    healthStatus: 'operational',
    description: 'Core payment authorization service',
    ...overrides,
  };
  const res = await request(app).post('/api/services').send(payload);
  if (res.status !== 201) {
    throw new Error(`Expected 201 creating service fixture, got ${res.status}: ${JSON.stringify(res.body)}`);
  }
  return res.body.data;
}

/**
 * Creates a Runbook via the HTTP API and returns its parsed data payload.
 */
export async function createRunbookFixture(overrides = {}) {
  const payload = {
    title: 'Redis Pool Exhaustion Recovery',
    category: 'database',
    serviceId: null,
    tags: ['redis', 'payments'],
    estimatedMinutes: 15,
    stepsMarkdown: '## Steps\n- [ ] Check active Redis connections\n- [ ] Restart saturated pods',
    ...overrides,
  };
  const res = await request(app).post('/api/runbooks').send(payload);
  if (res.status !== 201) {
    throw new Error(`Expected 201 creating runbook fixture, got ${res.status}: ${JSON.stringify(res.body)}`);
  }
  return res.body.data;
}

/**
 * Creates an Incident via the HTTP API and returns its parsed data payload.
 */
export async function createIncidentFixture(serviceId, overrides = {}) {
  const payload = {
    title: 'Elevated checkout 503 responses',
    summary: 'Redis connection pool timeout errors in us-east-1',
    severity: 'sev1',
    serviceId,
    assignee: 'Saiful Haq',
    author: 'Saiful Haq',
    ...overrides,
  };
  const res = await request(app).post('/api/incidents').send(payload);
  if (res.status !== 201) {
    throw new Error(`Expected 201 creating incident fixture, got ${res.status}: ${JSON.stringify(res.body)}`);
  }
  return res.body.data;
}
