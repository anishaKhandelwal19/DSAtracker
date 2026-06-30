// modal.js — Add / Edit Question Modal

(function () {
  const TOPIC_ALGOS = {
    'Array':         ['Kadane\'s Algorithm', 'Sliding Window', 'Two Pointer', 'Prefix Sum', 'Binary Search on Array'],
    'Graph':         ['BFS', 'DFS', 'Dijkstra', 'Topological Sort', 'Union Find', 'Floyd Warshall', 'Bellman Ford'],
    'Tree':          ['Inorder/Preorder/Postorder', 'LCA', 'Diameter', 'Morris Traversal', 'Segment Tree'],
    'DP':            ['0/1 Knapsack', 'LCS', 'LIS', 'Matrix Chain', 'Digit DP', 'Partition DP'],
    'String':        ['KMP', 'Z-Algorithm', 'Rabin Karp', 'Trie'],
    'Backtracking':  ['Subset Pattern', 'Permutation Pattern', 'N-Queens Pattern'],
    'Heap':          ['Top K Elements', 'Merge K Lists', 'Sliding Window Maximum'],
    'Binary Search': ['Classic Binary Search', 'Binary Search on Answer', 'Rotated Array Search'],
  };

  let editingId = null;
  let selectedDifficulty = 'Medium';
  let selectedAlgo = '';

  function getEl(id) { return document.getElementById(id); }

  function open(prefill = {}) {
    editingId = prefill.id || null;
    selectedDifficulty = prefill.difficulty || 'Medium';
    selectedAlgo = prefill.algorithm || '';

    getEl('modal-title').textContent = editingId ? 'Edit Question' : 'Add Question';
    getEl('modal-name').value = prefill.name || '';
    getEl('modal-url').value = prefill.leetcode_url || '';
    getEl('modal-date').value = prefill.date_solved ? prefill.date_solved.split('T')[0] : new Date().toISOString().split('T')[0];
    getEl('modal-notes').value = prefill.notes || '';
    getEl('modal-topic').value = prefill.topic || 'Array';

    renderDifficulty();
    renderAlgos();
    renderWeakToggle(prefill.is_weak || false);

    getEl('modal-overlay').classList.add('open');
  }

  function openEdit(q) { open(q); }

  function openAlgoList(topic, algo, questions) {
    // Show a read-only list of questions under a topic/algo in the modal
    getEl('modal-overlay').classList.add('open');
    const modal = document.querySelector('.modal');
    modal.innerHTML = `
      <div class="modal-header">
        <div class="modal-title">${topic} → ${algo}</div>
        <button class="modal-close" onclick="Modal.close()">✕</button>
      </div>
      <div class="modal-body" style="max-height:60vh;overflow-y:auto">
        ${questions.length === 0
          ? '<div class="empty-panel" style="padding:40px"><div class="empty-panel-icon">📭</div><p>No questions solved with this algorithm yet</p></div>'
          : questions.map(q => `
            <div class="question-card" style="margin-bottom:10px">
              <div class="question-card-header">
                <div class="question-name">
                  ${q.leetcode_url ? `<a href="${q.leetcode_url}" target="_blank">${q.name}</a>` : q.name}
                </div>
                <span class="difficulty-badge ${(q.difficulty||'medium').toLowerCase()}">${q.difficulty}</span>
              </div>
              <div class="question-meta">
                ${q.date_solved ? `<span class="meta-tag">Solved ${new Date(q.date_solved+'T00:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'})}</span>` : ''}
                ${q.is_weak ? '<span class="meta-tag" style="color:#f39c12">⭐ Weak</span>' : ''}
              </div>
              ${q.notes ? `<div class="question-card-notes" style="margin-top:8px">${q.notes}</div>` : ''}
            </div>
          `).join('')}
      </div>
    `;
  }

  function close() {
    getEl('modal-overlay').classList.remove('open');
    // Restore modal to default state
    setTimeout(() => {
      document.querySelector('.modal').innerHTML = getDefaultModalHTML();
      attachEvents();
    }, 200);
  }

  function renderDifficulty() {
    ['Easy','Medium','Hard'].forEach(d => {
      const el = getEl(`diff-${d.toLowerCase()}`);
      if (el) el.classList.toggle('selected', d === selectedDifficulty);
    });
  }

  function renderAlgos() {
    const topic = getEl('modal-topic').value;
    const algos = TOPIC_ALGOS[topic] || [];
    const container = getEl('modal-algos');
    if (!container) return;
    container.innerHTML = algos.map(a => `
      <button class="algo-btn ${a === selectedAlgo ? 'selected' : ''}"
              onclick="Modal.selectAlgo('${a}')">${a}</button>
    `).join('');
  }

  function renderWeakToggle(isWeak) {
    const toggle = getEl('weak-toggle');
    const check  = getEl('toggle-check');
    if (!toggle) return;
    toggle.classList.toggle('active', isWeak);
    check.textContent = isWeak ? '★' : '';
    getEl('modal-weak').checked = isWeak;
  }

  function selectAlgo(algo) {
    selectedAlgo = algo;
    renderAlgos();
  }

  async function save() {
    const name = getEl('modal-name').value.trim();
    const topic = getEl('modal-topic').value;
    if (!name) { window.App.showToast('Question name is required', 'error'); return; }

    const payload = {
      name,
      leetcode_url: getEl('modal-url').value.trim(),
      difficulty:   selectedDifficulty,
      topic,
      algorithm:    selectedAlgo,
      date_solved:  getEl('modal-date').value,
      notes:        getEl('modal-notes').value.trim(),
      is_weak:      getEl('modal-weak').checked,
    };

    const btn = getEl('modal-save-btn');
    btn.disabled = true; btn.textContent = 'Saving…';

    try {
      if (editingId) {
        await API.Questions.update(editingId, payload);
        window.App.showToast('Question updated ✓', 'success');
      } else {
        await API.Questions.add(payload);
        window.App.showToast(`"${name}" added ✅ Revisions scheduled!`, 'success');
      }
      close();
      await window.App.refreshAll();
    } catch (err) {
      window.App.showToast(err.message, 'error');
    } finally {
      btn.disabled = false; btn.textContent = 'Save Question';
    }
  }

  function getDefaultModalHTML() {
    const topics = Object.keys(TOPIC_ALGOS);
    return `
      <div class="modal-header">
        <div class="modal-title" id="modal-title">Add Question</div>
        <button class="modal-close" id="modal-close-btn">✕</button>
      </div>
      <div class="modal-body">
        <div class="form-group">
          <label class="form-label" for="modal-name">Question Name</label>
          <input type="text" id="modal-name" placeholder="e.g. Maximum Subarray" autocomplete="off">
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label" for="modal-url">LeetCode URL</label>
            <input type="url" id="modal-url" placeholder="https://leetcode.com/problems/...">
          </div>
          <div class="form-group">
            <label class="form-label" for="modal-date">Date Solved</label>
            <input type="date" id="modal-date">
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Difficulty</label>
          <div class="difficulty-selector">
            <div class="diff-pill easy" id="diff-easy" onclick="Modal.setDiff('Easy')">Easy</div>
            <div class="diff-pill medium" id="diff-medium" onclick="Modal.setDiff('Medium')">Medium</div>
            <div class="diff-pill hard" id="diff-hard" onclick="Modal.setDiff('Hard')">Hard</div>
          </div>
        </div>
        <div class="form-group">
          <label class="form-label" for="modal-topic">Topic</label>
          <select id="modal-topic" onchange="Modal.onTopicChange()">
            ${topics.map(t => `<option value="${t}">${t}</option>`).join('')}
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Algorithm Used</label>
          <div class="algo-buttons" id="modal-algos"></div>
        </div>
        <div class="form-group">
          <label class="form-label" for="modal-notes">Notes (optional)</label>
          <textarea id="modal-notes" placeholder="Key observations, edge cases, approach…"></textarea>
        </div>
        <label class="weak-toggle" id="weak-toggle" onclick="Modal.toggleWeak()">
          <input type="checkbox" id="modal-weak">
          <div class="toggle-check" id="toggle-check"></div>
          <div class="toggle-label">
            Mark as Weak Question ⭐
            <span>Will appear in Weak Questions for frequent revision</span>
          </div>
        </label>
      </div>
      <div class="modal-footer">
        <button class="btn-cancel" onclick="Modal.close()">Cancel</button>
        <button class="btn-save" id="modal-save-btn" onclick="Modal.save()">Save Question</button>
      </div>
    `;
  }

  function attachEvents() {
    const closeBtn = getEl('modal-close-btn');
    if (closeBtn) closeBtn.addEventListener('click', close);
    renderDifficulty();
    renderAlgos();
    renderWeakToggle(false);
  }

  function setDiff(d) {
    selectedDifficulty = d;
    renderDifficulty();
  }

  function onTopicChange() {
    selectedAlgo = '';
    renderAlgos();
  }

  function toggleWeak() {
    const cb = getEl('modal-weak');
    cb.checked = !cb.checked;
    renderWeakToggle(cb.checked);
  }

  // Init: set default modal HTML and attach events
  function init() {
    const modal = document.querySelector('.modal');
    if (modal) {
      modal.innerHTML = getDefaultModalHTML();
      attachEvents();
      // Overlay close
      getEl('modal-overlay').addEventListener('click', (e) => {
        if (e.target === getEl('modal-overlay')) close();
      });
    }
  }

  window.Modal = { init, open, openEdit, openAlgoList, close, save, setDiff, selectAlgo, onTopicChange, toggleWeak };
})();
