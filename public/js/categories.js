// categories.js — Topic → Algorithm accordion tree

(function () {
  const TOPIC_MAP = {
    'Array':         { icon: '📊', color: '#4f9cf9', algos: ['Kadane\'s Algorithm', 'Sliding Window', 'Two Pointer', 'Prefix Sum', 'Binary Search on Array'] },
    'Graph':         { icon: '🕸️',  color: '#9b59b6', algos: ['BFS', 'DFS', 'Dijkstra', 'Topological Sort', 'Union Find', 'Floyd Warshall', 'Bellman Ford'] },
    'Tree':          { icon: '🌳', color: '#00e5a0', algos: ['Inorder/Preorder/Postorder', 'LCA', 'Diameter', 'Morris Traversal', 'Segment Tree'] },
    'DP':            { icon: '💡', color: '#f0a500', algos: ['0/1 Knapsack', 'LCS', 'LIS', 'Matrix Chain', 'Digit DP', 'Partition DP'] },
    'String':        { icon: '🔤', color: '#ff6b9d', algos: ['KMP', 'Z-Algorithm', 'Rabin Karp', 'Trie'] },
    'Backtracking':  { icon: '🔄', color: '#e67e22', algos: ['Subset Pattern', 'Permutation Pattern', 'N-Queens Pattern'] },
    'Heap':          { icon: '⛰️',  color: '#e74c3c', algos: ['Top K Elements', 'Merge K Lists', 'Sliding Window Maximum'] },
    'Binary Search': { icon: '🔍', color: '#1abc9c', algos: ['Classic Binary Search', 'Binary Search on Answer', 'Rotated Array Search'] },
  };

  let allQuestions = [];

  function getCountsMap(questions) {
    const map = {}; // { 'Topic': { total: N, 'Algo': M } }
    questions.forEach(q => {
      if (!map[q.topic]) map[q.topic] = { total: 0 };
      map[q.topic].total++;
      if (q.algorithm) {
        if (!map[q.topic][q.algorithm]) map[q.topic][q.algorithm] = 0;
        map[q.topic][q.algorithm]++;
      }
    });
    return map;
  }

  function render(questions) {
    allQuestions = questions;
    const container = document.getElementById('categories-list');
    if (!container) return;
    container.innerHTML = '';

    const counts = getCountsMap(questions);

    Object.entries(TOPIC_MAP).forEach(([topic, { icon, color, algos }]) => {
      const topicCount = counts[topic]?.total || 0;
      const accordion = document.createElement('div');
      accordion.className = 'topic-accordion';

      accordion.innerHTML = `
        <div class="topic-header" role="button" aria-expanded="false">
          <div class="topic-icon" style="background:${color}22; color:${color}">${icon}</div>
          <div class="topic-name">${topic}</div>
          <div class="topic-count">${topicCount} solved</div>
          <span class="topic-chevron">▶</span>
        </div>
        <div class="algo-list">
          ${algos.map(algo => {
            const algoCount = counts[topic]?.[algo] || 0;
            return `
              <div class="algo-row" onclick="CategoriesView.showAlgoQuestions('${topic}', '${algo}')">
                <span class="algo-tree-icon">├──</span>
                <span class="algo-name">${algo}</span>
                ${algoCount > 0 ? `<span class="algo-count">${algoCount}</span>` : ''}
              </div>
            `;
          }).join('')}
          ${topicCount === 0 ? '<div style="padding:12px 8px;font-size:12px;color:var(--text-muted)">No questions solved yet in this topic</div>' : ''}
        </div>
      `;

      const header = accordion.querySelector('.topic-header');
      header.addEventListener('click', () => {
        const isOpen = accordion.classList.contains('open');
        // Close all
        document.querySelectorAll('.topic-accordion').forEach(a => a.classList.remove('open'));
        if (!isOpen) accordion.classList.add('open');
      });

      container.appendChild(accordion);
    });
  }

  function showAlgoQuestions(topic, algo) {
    const filtered = allQuestions.filter(q => q.topic === topic && q.algorithm === algo);
    window.Modal.openAlgoList(topic, algo, filtered);
  }

  async function init() {
    try {
      const { questions } = await API.Questions.getAll();
      render(questions);
    } catch (err) {
      console.error('Categories load error:', err);
    }
  }

  window.CategoriesView = { init, render, showAlgoQuestions };
})();
