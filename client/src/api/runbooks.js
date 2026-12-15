import { buildQuery, request } from './client.js';

export async function listRunbooks(params = {}, signal) {
  const res = await request(`/runbooks${buildQuery(params)}`, { signal });
  return {
    items: res.data,
    meta: res.meta || { page: 1, limit: 20, total: res.data.length, totalPages: 1, availableTags: [] },
  };
}

export async function getRunbook(id, signal) {
  const res = await request(`/runbooks/${id}`, { signal });
  return res.data;
}

export async function createRunbook(payload) {
  const res = await request('/runbooks', { method: 'POST', body: payload });
  return res.data;
}

export async function updateRunbook(id, payload) {
  const res = await request(`/runbooks/${id}`, { method: 'PATCH', body: payload });
  return res.data;
}

export async function deleteRunbook(id) {
  const res = await request(`/runbooks/${id}`, { method: 'DELETE' });
  return res.data;
}
