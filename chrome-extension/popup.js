// popup.js — Extension popup logic

const API_BASE = 'https://dsabuddy-1028927135091.us-central1.run.app/api';

async function getToken() {
  const { token } = await chrome.storage.local.get(['token']);
  return token || null;
}

async function apiFetch(path, opts = {}) {
  const token = await getToken();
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
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

async function init() {
  const token = await getToken();

  if (!token) {
    showLoggedOut();
    return;
  }

  try {
    // Verify token
    await apiFetch('/auth/me');
    const stats = await apiFetch('/stats');
    showLoggedIn(stats);
  } catch {
    await chrome.storage.local.remove(['token', 'user_email']);
    showLoggedOut();
  }
}

function showLoggedOut() {
  document.getElementById('login-section').style.display = 'block';
  document.getElementById('loggedin-section').style.display = 'none';
}

function showLoggedIn(stats) {
  document.getElementById('login-section').style.display = 'none';
  document.getElementById('loggedin-section').style.display = 'block';

  document.getElementById('p-streak').textContent = stats.streak > 0 ? `${stats.streak}🔥` : '0';
  document.getElementById('p-total').textContent  = stats.totalSolved;
  document.getElementById('p-due').textContent    = stats.revisionsDueToday;

  chrome.storage.local.get(['user_email'], ({ user_email }) => {
    if (user_email) document.getElementById('p-user-email').textContent = user_email;
  });
}

// Login
document.getElementById('p-login-btn').addEventListener('click', async () => {
  const email = document.getElementById('p-email').value.trim();
  const password = document.getElementById('p-password').value;
  const errEl = document.getElementById('p-error');
  const btn = document.getElementById('p-login-btn');

  errEl.classList.remove('show');
  btn.disabled = true; btn.textContent = 'Signing in…';

  try {
    const { token, user } = await apiFetch('/auth/login', {
      method: 'POST',
      body: { email, password },
    });
    await chrome.storage.local.set({ token, user_email: user.email });
    const stats = await apiFetch('/stats');
    showLoggedIn(stats);
  } catch (err) {
    errEl.textContent = err.message;
    errEl.classList.add('show');
  } finally {
    btn.disabled = false; btn.textContent = 'Sign In';
  }
});

// Open register in main app tab
document.getElementById('p-open-register').addEventListener('click', () => {
  chrome.tabs.create({ url: API_BASE.replace('/api', '') + '/#register' });
});

// Open main app
document.getElementById('p-open-app').addEventListener('click', () => {
  const baseUrl = API_BASE.replace('/api', '');
  chrome.tabs.query({ url: `${baseUrl}/*` }, (tabs) => {
    if (tabs.length > 0) {
      chrome.tabs.update(tabs[0].id, { active: true });
    } else {
      chrome.tabs.create({ url: baseUrl });
    }
  });
});

// Logout
document.getElementById('p-logout').addEventListener('click', async () => {
  await chrome.storage.local.remove(['token', 'user_email', 'pending_question_id']);
  showLoggedOut();
});

// Init
init();
