export const BACKEND_URL = (
  import.meta.env.VITE_API_URL || 'https://settle-smart-z9lk.onrender.com'
).replace(/\/+$/, '');

const API_BASE = `${BACKEND_URL}/api`;

export function getToken() {
  return localStorage.getItem('settle_smart_token') || '';
}

export function setToken(token) {
  if (token) {
    localStorage.setItem('settle_smart_token', token);
  } else {
    localStorage.removeItem('settle_smart_token');
  }
}

export async function apiRequest(path, options = {}) {
  const token = getToken();
  const isFormData = options.body instanceof FormData;

  const headers = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    body: isFormData
      ? options.body
      : options.body !== undefined && typeof options.body !== 'string'
      ? JSON.stringify(options.body)
      : options.body,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.details = data.details;
    throw err;
  }
  return data;
}
