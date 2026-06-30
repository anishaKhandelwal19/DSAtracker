// weak.js — Weak Questions view

(function () {
  async function init() {
    await render();
  }

  async function render() {
    const container = document.getElementById('weak-list');
    if (!container) return;
    container.innerHTML = '<div style="color:var(--text-muted);padding:40px;text-align:center">Loading…</div>';

    try {
      const { questions } = await API.Questions.getAll();
      const weak = questions.filter(q => q.is_weak);
      container.innerHTML = '';

      if (weak.length === 0) {
        container.innerHTML = `
          <div class="empty-state">
            <div class="empty-state-icon">⭐</div>
            <h3>No weak questions yet</h3>
            <p>Flag questions you struggle with from the calendar view.<br>They'll appear here for frequent revision.</p>
          </div>
        `;
        return;
      }

      const grid = document.createElement('div');
      grid.className = 'weak-grid';

      weak.forEach(q => {
        const card = document.createElement('div');
        card.className = 'weak-card';
        const solvedDate = q.date_solved
          ? new Date(q.date_solved + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
          : '';

        card.innerHTML = `
          <div class="weak-card-title">
            <span class="weak-star">⭐</span>
            ${q.leetcode_url
              ? `<a href="${q.leetcode_url}" target="_blank" rel="noopener" style="transition:color 0.2s" onmouseover="this.style.color='var(--accent)'" onmouseout="this.style.color=''">${q.name}</a>`
              : q.name
            }
          </div>
          <div class="weak-card-meta">
            <span class="difficulty-badge ${(q.difficulty || 'medium').toLowerCase()}">${q.difficulty}</span>
            <span class="meta-tag">${q.topic}</span>
            ${q.algorithm ? `<span class="meta-tag accent">${q.algorithm}</span>` : ''}
            ${solvedDate ? `<span class="meta-tag">Solved ${solvedDate}</span>` : ''}
          </div>
          ${q.notes ? `<div class="weak-card-notes">${q.notes}</div>` : ''}
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button class="btn-unflag" onclick="WeakView.unflag('${q.id}', this)">✕ Remove Flag</button>
            <button class="btn-sm" onclick="Modal.openEdit(${JSON.stringify(q).replace(/"/g, '&quot;')})" style="font-size:12px">✏️ Edit</button>
          </div>
        `;
        grid.appendChild(card);
      });

      container.appendChild(grid);
    } catch (err) {
      container.innerHTML = `<div class="empty-state"><div class="empty-state-icon">⚠️</div><h3>Error</h3><p>${err.message}</p></div>`;
    }
  }

  async function unflag(questionId, btn) {
    btn.disabled = true;
    btn.textContent = 'Removing…';
    try {
      await API.Questions.update(questionId, { is_weak: false });
      window.App.showToast('Weak flag removed', 'success');
      await render();
      await window.App.refreshStats();
    } catch (err) {
      window.App.showToast(err.message, 'error');
      btn.disabled = false;
      btn.textContent = '✕ Remove Flag';
    }
  }

  window.WeakView = { init, render, unflag };
})();
