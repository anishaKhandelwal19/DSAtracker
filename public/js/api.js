// api.js — Centralized fetch wrapper with JWT auth

const API_BASE = '/api';

function getToken() {
  return localStorage.getItem('dsabuddy_token');
}

function setToken(token) {
  localStorage.setItem('dsabuddy_token', token);
}

function clearToken() {
  localStorage.removeItem('dsabuddy_token');
  localStorage.removeItem('dsabuddy_user');
}

async function apiFetch(path, opts = {}) {
  const token = getToken();
  const res = await fetch(API_BASE + path, {
    ...opts,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
      ...(opts.headers || {}),
    },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    if (res.status === 401) {
      clearToken();
      window.location.reload();
    }
    throw new Error(data.error || `API error ${res.status}`);
  }
  return data;
}

// ── Auth ──────────────────────────────────────────────
const Auth = {
  register: (email, password) => apiFetch('/auth/register', { method: 'POST', body: { email, password } }),
  login:    (email, password) => apiFetch('/auth/login',    { method: 'POST', body: { email, password } }),
  me:       ()                => apiFetch('/auth/me'),
};

// ── Questions ─────────────────────────────────────────
const Questions = {
  getAll:    ()     => apiFetch('/questions'),
  getByDate: (date) => apiFetch(`/questions/by-date/${date}`),
  add:       (data) => apiFetch('/questions', { method: 'POST', body: data }),
  update:    (id, data) => apiFetch(`/questions/${id}`, { method: 'PUT', body: data }),
  delete:    (id)   => apiFetch(`/questions/${id}`, { method: 'DELETE' }),
};

// ── Revisions ─────────────────────────────────────────
const Revisions = {
  getByDate:     (date)  => apiFetch(`/revisions/by-date/${date}`),
  getOverdue:    ()      => apiFetch('/revisions/overdue'),
  getCalendar:   (year, month) => apiFetch(`/revisions/calendar/${year}/${month}`),
  markComplete:  (id)    => apiFetch(`/revisions/${id}/complete`,   { method: 'PUT' }),
  markUncomplete:(id)    => apiFetch(`/revisions/${id}/uncomplete`, { method: 'PUT' }),
};

// ── Stats ─────────────────────────────────────────────
const Stats = {
  get: () => apiFetch('/stats'),
};

window.API = { Auth, Questions, Revisions, Stats, getToken, setToken, clearToken };
