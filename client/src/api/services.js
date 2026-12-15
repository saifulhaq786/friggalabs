import { buildQuery, request } from './client.js';

export async function listServices(params = {}, signal) {
  const res = await request(`/services${buildQuery(params)}`, { signal });
  return res.data;
}

export async function getService(id, signal) {
  const res = await request(`/services/${id}`, { signal });
  return res.data;
}

export async function createService(payload) {
  const res = await request('/services', { method: 'POST', body: payload });
  return res.data;
}

export async function updateService(id, payload) {
  const res = await request(`/services/${id}`, { method: 'PATCH', body: payload });
  return res.data;
}

export async function deleteService(id, { cascade = false } = {}) {
  const qs = cascade ? '?cascade=true' : '';
  const res = await request(`/services/${id}${qs}`, { method: 'DELETE' });
  return res.data;
}
