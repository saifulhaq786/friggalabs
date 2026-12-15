const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

/**
 * Structured API error preserving backend status, error code, and validation/guard details.
 */
export class ApiError extends Error {
  constructor(message, { status = 500, code = 'REQUEST_FAILED', details = null } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

/**
 * Extracts a field-keyed map from an ApiError when `details` is a validation issue array.
 */
export function mapValidationErrors(error) {
  if (!error || !Array.isArray(error.details)) {
    return {};
  }
  const fieldErrors = {};
  for (const item of error.details) {
    if (!item || !item.path || !item.message) continue;
    const key = String(item.path).replace(/^body\./, '');
    if (!fieldErrors[key]) {
      fieldErrors[key] = item.message;
    }
  }
  return fieldErrors;
}

/**
 * Serializes defined, non-empty parameters into a URL query string.
 */
export function buildQuery(params = {}) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue;
    search.set(key, String(value));
  }
  const qs = search.toString();
  return qs ? `?${qs}` : '';
}

/**
 * Performs an API request against the Express backend and unwraps `{ success, data, meta }`.
 */
export async function request(path, options = {}) {
  const { method = 'GET', body, signal, headers = {} } = options;

  const fetchOptions = {
    method,
    signal,
    headers: {
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  };

  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, fetchOptions);
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw err;
    }
    throw new ApiError('Unable to reach OpsLedger API. Confirm the server is running.', {
      status: 0,
      code: 'NETWORK_ERROR',
    });
  }

  let payload = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
  }

  if (!response.ok || (payload && payload.success === false)) {
    const errObj = payload?.error || {};
    throw new ApiError(errObj.message || `Request failed (${response.status})`, {
      status: response.status,
      code: errObj.code || `HTTP_${response.status}`,
      details: errObj.details ?? null,
    });
  }

  return payload;
}
