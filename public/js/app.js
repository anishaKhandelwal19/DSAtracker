// app.js — Router, nav, stats, main controller

(function () {
  const PAGES = ['home', 'categories', 'weak'];
  let currentPage = 'home';

  function showPage(page) {
    currentPage = page;
    PAGES.forEach(p => {
      document.getElementById(`page-${p}`)?.classList.toggle('active', p === page);
    });
    document.querySelectorAll('.nav-item, .bottom-nav-item').forEach(el => {
      el.classList.toggle('active', el.dataset.page === page);
    });
    // Lazy-load page data
    if (page === 'home') CalendarView.refresh();
    if (page === 'categories') CategoriesView.init();
    if (page === 'weak') WeakView.init();
  }

  async function refreshStats() {
    try {
      const stats = await API.Stats.get();
      const el = id => document.getElementById(id);
      if (el('stat-streak'))  el('stat-streak').textContent  = stats.streak > 0 ? `${stats.streak}🔥` : '0';
      if (el('stat-total'))   el('stat-total').textContent   = stats.totalSolved;
      if (el('nav-badge-weak')) {
        el('nav-badge-weak').textContent = stats.weakCount || '';
        el('nav-badge-weak').style.display = stats.weakCount > 0 ? '' : 'none';
      }
      if (el('nav-badge-overdue')) {
        el('nav-badge-overdue').textContent = stats.overdueCount || '';
        el('nav-badge-overdue').style.display = stats.overdueCount > 0 ? '' : 'none';
      }
    } catch (err) {
      console.error('Stats refresh error:', err);
    }
  }

  async function refreshAll() {
    await Promise.all([
      refreshStats(),
      CalendarView.refresh(),
    ]);
    if (currentPage === 'categories') await CategoriesView.init();
    if (currentPage === 'weak')       await WeakView.init();
  }

  function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `<span>${type === 'success' ? '✅' : '❌'}</span> ${message}`;
    container.appendChild(toast);
    setTimeout(() => toast.remove(), 3200);
  }

  function boot() {
    // Hide auth, show app
    document.getElementById('auth-screen').classList.add('hidden');
    document.getElementById('loading-overlay').classList.remove('hidden');

    const user = JSON.parse(localStorage.getItem('dsabuddy_user') || '{}');
    if (user.email) {
      const el = document.getElementById('user-email-display');
      if (el) el.textContent = user.email;
      const av = document.getElementById('user-avatar');
      if (av) av.textContent = user.email[0].toUpperCase();
    }

    // Attach nav events
    document.querySelectorAll('.nav-item, .bottom-nav-item').forEach(el => {
      el.addEventListener('click', () => showPage(el.dataset.page));
    });

    // Logout
    document.getElementById('logout-btn')?.addEventListener('click', () => {
      API.clearToken();
      window.location.reload();
    });

    // FAB
    document.getElementById('fab-add')?.addEventListener('click', () => Modal.open());

    // Init modules
    Modal.init();
    CalendarView.init().then(async () => {
      document.getElementById('loading-overlay').classList.add('hidden');
      document.getElementById('app').classList.remove('hidden');
      await refreshStats();
      showPage('home');
    });
  }

  async function init() {
    const token = API.getToken();
    if (!token) {
      document.getElementById('loading-overlay').classList.add('hidden');
      document.getElementById('auth-screen').classList.remove('hidden');
      return;
    }
    // Verify token is still valid
    try {
      await API.Auth.me();
      boot();
    } catch {
      API.clearToken();
      document.getElementById('loading-overlay').classList.add('hidden');
      document.getElementById('auth-screen').classList.remove('hidden');
    }
  }

  window.App = { boot, init, showToast, refreshStats, refreshAll };
  document.addEventListener('DOMContentLoaded', init);
})();
