// background.js — Service worker: receives solve events, POSTs to API

const API_BASE = 'https://dsabuddy-1028927135091.us-central1.run.app/api';

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.action === 'questionSolved') {
    handleSolvedQuestion(msg.data, sendResponse);
    return true; // Keep message channel open for async response
  }
  if (msg.action === 'checkAuth') {
    chrome.storage.local.get(['token', 'user_email'], ({ token, user_email }) => {
      sendResponse({ loggedIn: !!token, email: user_email || null });
    });
    return true;
  }
  if (msg.action === 'openAppTab') {
    openDSABuddyTab(msg.questionId);
    return true;
  }
  return true;
});

// Safe notification helper that won't crash the script if notifications are blocked/fail
async function showNotification(id, options) {
  try {
    await chrome.notifications.create(id, options);
  } catch (err) {
    console.warn('[DSABuddy] Notification failed (may be blocked by browser/OS):', err.message);
  }
}

async function openDSABuddyTab(questionId) {
  try {
    const tabs = await chrome.tabs.query({ url: `${API_BASE.replace('/api', '')}/*` });
    if (tabs.length > 0) {
      await chrome.tabs.update(tabs[0].id, { active: true });
      if (questionId) {
        chrome.tabs.sendMessage(tabs[0].id, { action: 'openEdit', questionId }).catch(() => {});
      }
    } else {
      const targetUrl = questionId 
        ? `${API_BASE.replace('/api', '')}/#home` 
        : `${API_BASE.replace('/api', '')}/#home`;
      await chrome.tabs.create({ url: targetUrl });
    }
  } catch (err) {
    console.error('[DSABuddy] Failed to open/focus app tab:', err.message);
  }
}

async function handleSolvedQuestion(data, sendResponse) {
  try {
    const { token } = await chrome.storage.local.get(['token']);

    if (!token) {
      // Not logged in — open popup to log in
      await showNotification('dsabuddy-no-auth', {
        type: 'basic',
        iconUrl: 'icons/icon48.png',
        title: 'DSABuddy — Login Required',
        message: 'Click the DSABuddy extension icon to log in and start tracking!',
      });
      if (sendResponse) sendResponse({ success: false, error: 'User is not logged in inside the extension.' });
      return;
    }

    // POST to real API
    const res = await fetch(`${API_BASE}/questions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
      },
      body: JSON.stringify({
        name: data.name,
        leetcode_url: data.leetcode_url,
        difficulty: data.difficulty,
        topic: data.topic,
        date_solved: new Date().toISOString().split('T')[0],
      }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || `HTTP ${res.status}`);
    }

    const { question } = await res.json();

    // Show success notification
    await showNotification('dsabuddy-added-' + Date.now(), {
      type: 'basic',
      iconUrl: 'icons/icon48.png',
      title: `✅ ${data.name} Added!`,
      message: `${data.difficulty} · ${data.topic} · Revisions scheduled at +4, +8, +16 days. Click to pick algorithm →`,
    });

    // Store pending question ID for popup to show algorithm picker
    await chrome.storage.local.set({ pending_question_id: question.id });

    if (sendResponse) sendResponse({ success: true, question });

  } catch (err) {
    console.error('[DSABuddy] Failed to add question:', err.message);
    await showNotification('dsabuddy-error-' + Date.now(), {
      type: 'basic',
      iconUrl: 'icons/icon48.png',
      title: 'DSABuddy Error',
      message: `Failed to track "${data.name}": ${err.message}`,
    });
    if (sendResponse) sendResponse({ success: false, error: err.message });
  }
}

// Handle notification click
chrome.notifications.onClicked.addListener(async (notifId) => {
  const { pending_question_id } = await chrome.storage.local.get(['pending_question_id']);
  openDSABuddyTab(pending_question_id);
});

