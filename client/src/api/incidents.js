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

const API_BASE =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE_URL) || '/api';

function parseContentDispositionFilename(header) {
  if (!header) return null;
  const quoted = header.match(/filename="([^"]+)"/i);
  if (quoted?.[1]) return quoted[1];
  const plain = header.match(/filename=([^;]+)/i);
  return plain?.[1]?.trim().replace(/^"|"$/g, '') || null;
}

export async function downloadIncidentPostmortem(id, fallbackFilename) {
  let response;
  try {
    response = await fetch(`${API_BASE}/incidents/${id}/export`);
  } catch (err) {
    if (err?.name === 'AbortError') throw err;
    throw new ApiError('Unable to reach OpsLedger API. Confirm the server is running.', {
      status: 0,
      code: 'NETWORK_ERROR',
    });
  }

  const contentType = response.headers.get('content-type') || '';
  if (!response.ok || contentType.includes('application/json')) {
    let payload = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
    const errObj = payload?.error || {};
    throw new ApiError(errObj.message || `Request failed (${response.status})`, {
      status: response.status,
      code: errObj.code || `HTTP_${response.status}`,
      details: errObj.details ?? null,
    });
  }

  const blob = await response.blob();
  const filename =
    parseContentDispositionFilename(response.headers.get('content-disposition')) ||
    fallbackFilename ||
    'incident-postmortem.md';
  return { blob, filename };
}
