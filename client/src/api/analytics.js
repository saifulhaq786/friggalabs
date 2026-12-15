import { request } from './client.js';

export async function getHealth(signal) {
  const res = await request('/health', { signal });
  return res.data;
}

export async function getAnalyticsSummary(signal) {
  const res = await request('/analytics/summary', { signal });
  return res.data;
}
