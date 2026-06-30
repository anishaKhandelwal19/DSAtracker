// content.js — Watches LeetCode DOM for "Accepted" submission (Optimized, Lag-free)

(function () {
  let lastDetected = null;
  let observer = null;
  let debugWidget = null;
  let checkTimeout = null;

  // Selectors that indicate a successful submission on LeetCode
  const ACCEPTED_SELECTORS = [
    '[data-e2e-locator="submission-result"]',
    '.text-green-s',
    '[class*="accepted"]',
  ];

  function getPageData() {
    // Problem title
    const titleEl = document.querySelector('[data-cy="question-title"]')
      || document.querySelector('div[class*="title__3Egv"]')
      || document.querySelector('title');
    const rawTitle = titleEl ? (titleEl.textContent || titleEl.innerText || '').trim() : '';
    // Remove "- LeetCode" suffix from <title>
    const name = rawTitle.replace(/\s*[-|]\s*(LeetCode|Easy|Medium|Hard).*$/i, '').trim();

    // Difficulty
    const diffEl = document.querySelector('[diff]')
      || document.querySelector('div[class*="difficulty"]')
      || document.querySelector('[data-difficulty]');
    let difficulty = 'Medium';
    if (diffEl) {
      const t = (diffEl.textContent || diffEl.getAttribute('diff') || '').toLowerCase();
      if (t.includes('easy')) difficulty = 'Easy';
      else if (t.includes('hard')) difficulty = 'Hard';
      else difficulty = 'Medium';
    }

    // Topic tags
    const tagEls = document.querySelectorAll('a[href*="/tag/"], [class*="topic-tag"], [class*="Tag"]');
    const tags = Array.from(tagEls)
      .map(el => el.textContent.trim())
      .filter(t => t.length > 0 && t.length < 40);

    // Map first tag to our topic list
    const topicMap = {
      'array': 'Array', 'string': 'String', 'dynamic-programming': 'DP', 'dp': 'DP',
      'tree': 'Tree', 'binary-tree': 'Tree', 'graph': 'Graph', 'backtracking': 'Backtracking',
      'heap': 'Heap', 'priority-queue': 'Heap', 'binary-search': 'Binary Search',
      'two-pointers': 'Array', 'sliding-window': 'Array', 'prefix-sum': 'Array',
      'trie': 'String', 'depth-first-search': 'Graph', 'breadth-first-search': 'Graph',
    };
    let topic = 'Array';
    for (const tag of tags) {
      const mapped = topicMap[tag.toLowerCase().replace(/\s+/g, '-')];
      if (mapped) { topic = mapped; break; }
    }

    return { name, difficulty, topic, leetcode_url: window.location.href };
  }

  function isAccepted(node) {
    const text = (node.textContent || '').toLowerCase();
    return text.includes('accepted') && !text.includes('not accepted') && !text.includes('wrong');
  }

  function createDebugWidget() {
    if (!document.body) return;
    if (document.getElementById('dsabuddy-debug-widget')) return;
    
    debugWidget = document.createElement('div');
    debugWidget.id = 'dsabuddy-debug-widget';
    debugWidget.style.cssText = `
      position: fixed;
      bottom: 20px;
      right: 20px;
      width: 320px;
      max-height: 250px;
      background: rgba(13, 17, 23, 0.95);
      border: 1px solid rgba(0, 229, 160, 0.4);
      border-radius: 8px;
      color: #e6edf3;
      font-family: monospace;
      font-size: 11px;
      padding: 12px;
      z-index: 999999;
      box-shadow: 0 4px 20px rgba(0,0,0,0.5);
      display: flex;
      flex-direction: column;
      gap: 6px;
      pointer-events: auto;
    `;

    debugWidget.innerHTML = `
      <div style="display:flex;justify-content:space-between;border-bottom:1px solid rgba(255,255,255,0.1);padding-bottom:4px;font-weight:bold;color:#00e5a0">
        <span>🧠 DSABuddy Debugger</span>
        <span id="dsabuddy-db-close" style="cursor:pointer;color:#ff4757">✕</span>
      </div>
      <div>Auth: <span id="dsabuddy-db-auth" style="color:#ff4757">Checking...</span></div>
      <div>Page Scan: <span id="dsabuddy-db-scan">Scanning...</span></div>
      <div style="flex:1;overflow-y:auto;background:rgba(0,0,0,0.3);padding:4px;border-radius:4px;max-height:120px;margin-top:4px;" id="dsabuddy-db-logs">
      </div>
    `;

    document.body.appendChild(debugWidget);

    document.getElementById('dsabuddy-db-close').addEventListener('click', () => {
      debugWidget.style.display = 'none';
    });

    // Check Auth Status immediately
    try {
      chrome.runtime.sendMessage({ action: 'checkAuth' }, (res) => {
        const authEl = document.getElementById('dsabuddy-db-auth');
        if (res && res.loggedIn) {
          authEl.textContent = `Logged In (${res.email.split('@')[0]})`;
          authEl.style.color = '#00e5a0';
          addDebugLog('Extension linked & authenticated');
        } else {
          authEl.textContent = 'NOT Logged In inside extension';
          authEl.style.color = '#ff4757';
          addDebugLog('⚠️ Please sign in inside the toolbar extension icon!');
        }
      });
    } catch (e) {
      document.getElementById('dsabuddy-db-auth').textContent = 'Context Error (Refresh)';
      addDebugLog('⚠️ Extension context error. Please reload extension & refresh this tab.');
    }
  }

  function addDebugLog(msg) {
    const logsEl = document.getElementById('dsabuddy-db-logs');
    if (!logsEl) return;
    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const line = document.createElement('div');
    line.style.marginBottom = '2px';
    line.innerHTML = `<span style="color:#8b949e">[${time}]</span> ${msg}`;
    logsEl.appendChild(line);
    logsEl.scrollTop = logsEl.scrollHeight;
  }

  function getNormalizedUrl(url) {
    if (!url) return '';
    return url.split('/submissions/')[0].split('/description/')[0].replace(/\/+$/, '');
  }

  function showOpenPrompt(question) {
    // Remove existing prompt if any
    const existing = document.getElementById('dsabuddy-open-prompt');
    if (existing) existing.remove();

    const promptDiv = document.createElement('div');
    promptDiv.id = 'dsabuddy-open-prompt';
    promptDiv.style.cssText = `
      position: fixed;
      top: 24px;
      left: 50%;
      transform: translateX(-50%);
      width: 380px;
      background: rgba(22, 27, 34, 0.95);
      border: 1px solid rgba(0, 229, 160, 0.5);
      border-radius: 12px;
      color: #e6edf3;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      padding: 16px;
      z-index: 9999999;
      box-shadow: 0 8px 32px rgba(0,0,0,0.6);
      display: flex;
      flex-direction: column;
      gap: 12px;
    `;

    promptDiv.innerHTML = `
      <div style="display:flex;align-items:center;gap:8px;font-weight:700;color:#00e5a0;font-size:14px;">
        <span>🧠 DSABuddy Solve Tracked!</span>
      </div>
      <div style="font-size:13px;line-height:1.4;">
        Successfully tracked <strong>"${question.name}"</strong>. Would you like to open the DSABuddy app now to pick the algorithm tag and add notes?
      </div>
      <label style="display:flex;align-items:center;gap:8px;font-size:11px;color:#8b949e;cursor:pointer;user-select:none;">
        <input type="checkbox" id="dsabuddy-prompt-remember" style="width:auto;cursor:pointer;margin:0;">
        Remember my choice
      </label>
      <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:4px;">
        <button id="dsabuddy-prompt-no" style="padding:6px 14px;background:#21262d;border:1px solid rgba(255,255,255,0.08);border-radius:6px;color:#c9d1d9;font-size:12px;font-weight:600;cursor:pointer;">Not Now</button>
        <button id="dsabuddy-prompt-yes" style="padding:6px 14px;background:linear-gradient(135deg,#00e5a0,#00c896);border:none;border-radius:6px;color:#0d1117;font-size:12px;font-weight:700;cursor:pointer;">Open App</button>
      </div>
    `;

    document.body.appendChild(promptDiv);

    const handleChoice = async (shouldOpen) => {
      const remember = document.getElementById('dsabuddy-prompt-remember').checked;
      if (remember) {
        const prefValue = shouldOpen ? 'always' : 'never';
        await chrome.storage.local.set({ auto_open_pref: prefValue });
        addDebugLog(`Saved preference: ${prefValue}`);
      }
      promptDiv.remove();
      if (shouldOpen) {
        chrome.runtime.sendMessage({ action: 'openAppTab', questionId: question.id });
      }
    };

    document.getElementById('dsabuddy-prompt-yes').addEventListener('click', () => handleChoice(true));
    document.getElementById('dsabuddy-prompt-no').addEventListener('click', () => handleChoice(false));
  }

  function handleAccepted(data) {
    const normUrl = getNormalizedUrl(data.leetcode_url);
    if (lastDetected === normUrl) return; // Deduplicate solves of the same question!
    lastDetected = normUrl;

    console.log('[DSABuddy] Detected Accepted:', data);
    addDebugLog(`🎯 Detected solved: "${data.name}"`);
    addDebugLog('Sending to server...');

    try {
      chrome.runtime.sendMessage({ action: 'questionSolved', data: { ...data, leetcode_url: normUrl } }, (res) => {
        if (res && res.success) {
          addDebugLog(`🎉 Success! Scheduled revisions for ${data.name}`);
          
          // Check opening preference
          chrome.storage.local.get(['auto_open_pref'], ({ auto_open_pref }) => {
            const pref = auto_open_pref || 'ask'; // 'ask', 'always', 'never'
            if (pref === 'always') {
              chrome.runtime.sendMessage({ action: 'openAppTab', questionId: res.question.id });
            } else if (pref === 'ask') {
              showOpenPrompt(res.question);
            } else {
              addDebugLog('Notification shown (auto-open disabled by choice)');
            }
          });
        } else {
          addDebugLog(`❌ Failed: ${res ? res.error : 'No response from background'}`);
          // Reset detection to allow retry if it failed
          lastDetected = null;
        }
      });
    } catch (err) {
      console.warn('[DSABuddy] Failed to send solve message:', err.message);
      addDebugLog('❌ Error: context invalidated. Refresh page.');
      lastDetected = null;
    }
  }

  function checkCurrentDOM() {
    // Only build debug widget and check DOM on problem/submission pages
    if (!window.location.href.includes('/problems/')) return false;

    createDebugWidget();

    // BUG FIX: Only trigger solve detection if we are on a real submission details URL.
    // Clicking "Run" stays on the base problem URL (does not contain "/submissions/").
    // Clicking "Submit" redirects to a URL containing "/submissions/[id]/".
    const isSubmissionPage = window.location.href.includes('/submissions/');
    if (!isSubmissionPage) {
      const scanEl = document.getElementById('dsabuddy-db-scan');
      if (scanEl) scanEl.innerHTML = '<span style="color:#8b949e">Ready (Monitoring Submissions...)</span>';
      return false;
    }

    let detected = false;
    for (const sel of ACCEPTED_SELECTORS) {
      const elements = document.querySelectorAll(sel);
      for (const el of elements) {
        if (isAccepted(el)) {
          detected = true;
          document.getElementById('dsabuddy-db-scan').innerHTML = '<span style="color:#00e5a0">Accepted Detected</span>';
          const data = getPageData();
          if (data.name) {
            handleAccepted(data);
            return true;
          }
        }
      }
    }
    
    // Also try scanning document text as a backup on submission pages
    const text = document.body ? (document.body.textContent || '') : '';
    if (text.includes('Accepted') && window.location.href.includes('/submissions/')) {
       const data = getPageData();
       if (data.name && !detected) {
         detected = true;
         document.getElementById('dsabuddy-db-scan').innerHTML = '<span style="color:#00e5a0">Accepted (Text Match)</span>';
         handleAccepted(data);
         return true;
       }
    }

    const scanEl = document.getElementById('dsabuddy-db-scan');
    if (scanEl) scanEl.textContent = 'No solves detected on screen';
    return false;
  }

  // Debounced scan function to prevent lag (max once per 750ms)
  function debouncedCheck() {
    if (checkTimeout) return;
    checkTimeout = setTimeout(() => {
      checkTimeout = null;
      checkCurrentDOM();
    }, 750);
  }

  function startObserver() {
    if (observer) observer.disconnect();
    if (!document.body || !window.location.href.includes('/problems/')) return;

    // Observe child additions/removals
    observer = new MutationObserver(() => {
      debouncedCheck();
    });

    observer.observe(document.body, { childList: true, subtree: true });
    console.log('[DSABuddy] Observer started on', window.location.href);
  }

  // Init
  function init() {
    startObserver();
    debouncedCheck();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  // Poll for SPA URL changes (once per second)
  let lastUrl = location.href;
  setInterval(() => {
    if (location.href !== lastUrl) {
      const prevNorm = getNormalizedUrl(lastUrl);
      const newNorm = getNormalizedUrl(location.href);
      
      lastUrl = location.href;
      
      // Clear duplicate prevention only if they navigate to a completely different problem!
      if (prevNorm !== newNorm) {
        lastDetected = null;
      }
      
      // Clean up old widgets on navigation away from problems
      if (!lastUrl.includes('/problems/')) {
        const widget = document.getElementById('dsabuddy-debug-widget');
        if (widget) widget.remove();
        const prompt = document.getElementById('dsabuddy-open-prompt');
        if (prompt) prompt.remove();
        if (observer) observer.disconnect();
      } else {
        init();
      }
    }
  }, 1000);

})();
