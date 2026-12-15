import { ApiError, buildQuery, request } from './client.js';

export async function listIncidents(params = {}, signal) {
  const res = await request(`/incidents${buildQuery(params)}`, { signal });
  return {
    items: res.data,
    meta: res.meta || { page: 1, limit: 20, total: res.data.length, totalPages: 1 },
  };
}

export async function getIncident(id, signal) {
  const res = await request(`/incidents/${id}`, { signal });
  return res.data;
}

export async function createIncident(payload) {
  const res = await request('/incidents', { method: 'POST', body: payload });
  return res.data;
}

export async function updateIncident(id, payload) {
  const res = await request(`/incidents/${id}`, { method: 'PATCH', body: payload });
  return res.data;
}

export async function deleteIncident(id) {
  const res = await request(`/incidents/${id}`, { method: 'DELETE' });
  return res.data;
}

export async function transitionIncidentStatus(id, payload) {
  const res = await request(`/incidents/${id}/status`, { method: 'PATCH', body: payload });
  return res.data;
}

export async function appendIncidentTimeline(id, payload) {
  const res = await request(`/incidents/${id}/timeline`, { method: 'POST', body: payload });
  return res.data;
}
