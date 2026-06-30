// calendar.js — Full month calendar with dots + side panel

(function () {
  const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];

  let currentYear, currentMonth;
  let calendarData = {}; // { 'YYYY-MM-DD': { solved, due, overdue, weak } }

  async function loadCalendarData(year, month) {
    try {
      // Solved questions this month
      const { questions } = await API.Questions.getAll();
      // Revisions this month
      const { revisions } = await API.Revisions.getCalendar(year, month);

      calendarData = {};

      // Mark solved days
      questions.forEach(q => {
        const d = q.date_solved ? q.date_solved.split('T')[0] : null;
        if (!d) return;
        if (!calendarData[d]) calendarData[d] = { solved: 0, due: 0, overdue: 0, weak: false };
        calendarData[d].solved++;
        if (q.is_weak) calendarData[d].weak = true;
      });

      // Mark revision days
      revisions.forEach(r => {
        const d = r.revision_date ? r.revision_date.split('T')[0] : null;
        if (!d) return;
        if (!calendarData[d]) calendarData[d] = { solved: 0, due: 0, overdue: 0, weak: false };
        if (r.is_overdue && !r.is_completed) calendarData[d].overdue++;
        else if (!r.is_completed) calendarData[d].due++;
        if (r.is_weak) calendarData[d].weak = true;
      });

    } catch (err) {
      console.error('Failed to load calendar data:', err);
    }
  }

  function renderCalendar() {
    const grid = document.getElementById('cal-grid');
    const label = document.getElementById('cal-month-label');
    if (!grid || !label) return;

    label.textContent = `${MONTHS[currentMonth]} ${currentYear}`;

    // Clear existing cells (keep headers)
    const headers = grid.querySelectorAll('.cal-day-header');
    grid.innerHTML = '';
    DAYS.forEach(d => {
      const h = document.createElement('div');
      h.className = 'cal-day-header';
      h.textContent = d;
      grid.appendChild(h);
    });

    const today = new Date();
    const todayStr = today.toISOString().split('T')[0];
    const firstDay = new Date(currentYear, currentMonth, 1).getDay();
    const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
    const prevDays = new Date(currentYear, currentMonth, 0).getDate();

    // Prev month filler
    for (let i = firstDay - 1; i >= 0; i--) {
      const cell = createCell(prevDays - i, currentYear, currentMonth - 1, true);
      grid.appendChild(cell);
    }

    // Current month
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${currentYear}-${String(currentMonth + 1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
      const isToday = dateStr === todayStr;
      const cell = createCell(d, currentYear, currentMonth, false, dateStr, isToday, calendarData[dateStr]);
      grid.appendChild(cell);
    }

    // Next month filler
    const total = firstDay + daysInMonth;
    const remaining = total % 7 === 0 ? 0 : 7 - (total % 7);
    for (let d = 1; d <= remaining; d++) {
      const cell = createCell(d, currentYear, currentMonth + 1, true);
      grid.appendChild(cell);
    }
  }

  function createCell(day, year, month, otherMonth, dateStr, isToday, data) {
    const cell = document.createElement('div');
    cell.className = 'cal-cell' + (otherMonth ? ' other-month' : '') + (isToday ? ' today' : '');

    const num = document.createElement('div');
    num.className = 'cal-day-num';
    num.textContent = day;
    cell.appendChild(num);

    if (data && !otherMonth) {
      const dots = document.createElement('div');
      dots.className = 'cal-dots';
      for (let i = 0; i < Math.min(data.solved, 3); i++) {
        const dot = document.createElement('div');
        dot.className = 'cal-dot solved';
        dots.appendChild(dot);
      }
      for (let i = 0; i < Math.min(data.due, 3); i++) {
        const dot = document.createElement('div');
        dot.className = 'cal-dot due';
        dots.appendChild(dot);
      }
      for (let i = 0; i < Math.min(data.overdue, 3); i++) {
        const dot = document.createElement('div');
        dot.className = 'cal-dot overdue';
        dots.appendChild(dot);
      }
      if (data.weak) {
        const dot = document.createElement('div');
        dot.className = 'cal-dot weak';
        dots.appendChild(dot);
      }
      cell.appendChild(dots);
    }

    if (!otherMonth && dateStr) {
      cell.addEventListener('click', () => openPanel(dateStr));
    }
    return cell;
  }

  async function openPanel(dateStr) {
    const overlay = document.getElementById('panel-overlay');
    const panel   = document.getElementById('side-panel');
    const panelDate = document.getElementById('panel-date');

    const d = new Date(dateStr + 'T00:00:00');
    panelDate.textContent = d.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

    overlay.classList.add('open');
    panel.classList.add('open');

    const body = document.getElementById('panel-body');
    body.innerHTML = '<div class="loading-text" style="padding:40px;text-align:center;color:var(--text-muted)">Loading…</div>';

    try {
      const [{ questions }, { revisions }] = await Promise.all([
        API.Questions.getByDate(dateStr),
        API.Revisions.getByDate(dateStr),
      ]);

      body.innerHTML = '';

      // Solved Today section
      if (questions.length > 0) {
        const sec = document.createElement('div');
        sec.innerHTML = `<div class="panel-section-title">✅ Solved Today</div>`;
        questions.forEach(q => {
          sec.appendChild(buildQuestionCard(q));
        });
        body.appendChild(sec);
      }

      // Revisions Due section
      if (revisions.length > 0) {
        const sec = document.createElement('div');
        sec.innerHTML = `<div class="panel-section-title">📅 Revisions Due</div>`;
        revisions.forEach(r => {
          sec.appendChild(buildRevisionCard(r));
        });
        body.appendChild(sec);
      }

      if (questions.length === 0 && revisions.length === 0) {
        body.innerHTML = `<div class="empty-panel"><div class="empty-panel-icon">📭</div><p>Nothing on this day</p></div>`;
      }
    } catch (err) {
      body.innerHTML = `<div class="empty-panel"><div class="empty-panel-icon">⚠️</div><p>${err.message}</p></div>`;
    }
  }

  function buildQuestionCard(q) {
    const card = document.createElement('div');
    card.className = 'question-card';
    const url = q.leetcode_url ? `<a href="${q.leetcode_url}" target="_blank" rel="noopener">${q.name}</a>` : q.name;
    card.innerHTML = `
      <div class="question-card-header">
        <div class="question-name">${url}</div>
        <span class="difficulty-badge ${(q.difficulty || 'medium').toLowerCase()}">${q.difficulty}</span>
      </div>
      <div class="question-meta">
        <span class="meta-tag">${q.topic}</span>
        ${q.algorithm ? `<span>→</span><span class="meta-tag accent">${q.algorithm}</span>` : ''}
        ${q.is_weak ? '<span class="meta-tag" style="color:#f39c12">⭐ Weak</span>' : ''}
      </div>
      ${q.notes ? `<div class="question-card-notes" style="margin-top:8px">${q.notes}</div>` : ''}
    `;
    return card;
  }

  function buildRevisionCard(r) {
    const card = document.createElement('div');
    card.className = 'question-card';
    const solvedDate = r.date_solved ? new Date(r.date_solved + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '';
    card.innerHTML = `
      <div class="question-card-header">
        <div class="question-name">${r.name}</div>
        <span class="difficulty-badge ${(r.difficulty || 'medium').toLowerCase()}">${r.difficulty}</span>
      </div>
      <div class="question-meta">
        <span class="meta-tag">${r.topic}</span>
        ${r.algorithm ? `<span>→</span><span class="meta-tag accent">${r.algorithm}</span>` : ''}
        ${solvedDate ? `<span class="meta-tag">Solved ${solvedDate}</span>` : ''}
        ${r.is_overdue ? '<span class="meta-tag" style="color:var(--red)">⚠️ Overdue</span>' : ''}
      </div>
      <div class="revision-actions" id="rev-actions-${r.id}">
        <button class="btn-sm ${r.is_completed ? 'done' : ''}" id="rev-done-${r.id}" onclick="CalendarView.toggleRevision('${r.id}', ${r.is_completed})">
          ${r.is_completed ? '✓ Done' : '☐ Mark Done'}
        </button>
        <button class="btn-sm weak" onclick="CalendarView.toggleWeak('${r.question_id}', ${r.is_weak})">
          ${r.is_weak ? '⭐ Weak' : '☆ Flag Weak'}
        </button>
      </div>
    `;
    return card;
  }

  function closePanel() {
    document.getElementById('panel-overlay').classList.remove('open');
    document.getElementById('side-panel').classList.remove('open');
  }

  async function toggleRevision(id, isCompleted) {
    try {
      if (isCompleted) {
        await API.Revisions.markUncomplete(id);
      } else {
        await API.Revisions.markComplete(id);
      }
      window.App.showToast('Revision updated ✓', 'success');
      await loadCalendarData(currentYear, currentMonth);
      renderCalendar();
    } catch (err) {
      window.App.showToast(err.message, 'error');
    }
  }

  async function toggleWeak(questionId, isWeak) {
    try {
      await API.Questions.update(questionId, { is_weak: !isWeak });
      window.App.showToast(isWeak ? 'Weak flag removed' : '⭐ Marked as weak', 'success');
      await loadCalendarData(currentYear, currentMonth);
      renderCalendar();
    } catch (err) {
      window.App.showToast(err.message, 'error');
    }
  }

  async function init() {
    const now = new Date();
    currentYear = now.getFullYear();
    currentMonth = now.getMonth();

    document.getElementById('cal-prev').addEventListener('click', async () => {
      currentMonth--;
      if (currentMonth < 0) { currentMonth = 11; currentYear--; }
      await loadCalendarData(currentYear, currentMonth + 1);
      renderCalendar();
    });
    document.getElementById('cal-next').addEventListener('click', async () => {
      currentMonth++;
      if (currentMonth > 11) { currentMonth = 0; currentYear++; }
      await loadCalendarData(currentYear, currentMonth + 1);
      renderCalendar();
    });

    document.getElementById('panel-close').addEventListener('click', closePanel);
    document.getElementById('panel-overlay').addEventListener('click', closePanel);

    await loadCalendarData(currentYear, currentMonth + 1);
    renderCalendar();
  }

  window.CalendarView = { init, refresh: async () => {
    await loadCalendarData(currentYear, currentMonth + 1);
    renderCalendar();
  }, toggleRevision, toggleWeak };
})();
