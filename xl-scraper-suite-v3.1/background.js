const api = globalThis.browser?.runtime?.id ? globalThis.browser : globalThis.chrome;

const DEFAULT_SETTINGS = {
  concurrency: 3,
  minDelay: 1,
  maxDelay: 2,
  blockMedia: false,
  timeoutSec: 20,
  slowNet: false
};

let runState = 'idle';
let activeTabs = new Set();
let activeRuleIds = new Set();
let isLoopActive = false;
let ruleIdCounter = 1000;

function detectPlatform(url) {
  if (/linkedin\.com|lnkd\.in/i.test(url)) return 'LinkedIn';
  if (/x\.com|twitter\.com|t\.co/i.test(url)) return 'X';
  return 'Unknown';
}

function makeError(url, reason) {
  return {
    platform: detectPlatform(url),
    url,
    name: reason,
    handle: '',
    likes: '0',
    comments: '0',
    reposts: '0',
    views: '0',
    isError: true,
    errorReason: reason
  };
}

function isRowMissingData(r) {
  if (!r) return true;
  if (r.isError) return true;
  if (!r.name || r.name === 'Unknown' || !r.handle || r.handle === 'Unknown') return true;
  if (r.platform === 'X' && r.likes === '0' && r.comments === '0' && r.reposts === '0' && r.views === '0') return true;
  return false;
}

async function addMediaBlockRule(tabId) {
  if (!api.declarativeNetRequest?.updateSessionRules) return null;
  const ruleId = ++ruleIdCounter;
  try {
    await api.declarativeNetRequest.updateSessionRules({
      addRules: [{
        id: ruleId,
        priority: 1,
        action: { type: 'block' },
        condition: {
          tabIds: [tabId],
          resourceTypes: ['image', 'media', 'font']
        }
      }]
    });
    activeRuleIds.add(ruleId);
    return ruleId;
  } catch {
    return null;
  }
}

async function removeMediaBlockRule(ruleId) {
  if (!ruleId || !api.declarativeNetRequest?.updateSessionRules) return;
  try {
    await api.declarativeNetRequest.updateSessionRules({ removeRuleIds: [ruleId] });
  } catch {}
  activeRuleIds.delete(ruleId);
}

async function cleanupAll() {
  for (const tabId of activeTabs) {
    api.tabs.remove(tabId).catch(() => {});
  }
  activeTabs.clear();
  if (activeRuleIds.size > 0 && api.declarativeNetRequest?.updateSessionRules) {
    await api.declarativeNetRequest.updateSessionRules({ removeRuleIds: Array.from(activeRuleIds) }).catch(() => {});
    activeRuleIds.clear();
  }
}

function sleepInterruptible(ms) {
  return new Promise((resolve) => {
    const start = Date.now();
    const tick = () => {
      if (runState !== 'running' || Date.now() - start >= ms) return resolve();
      setTimeout(tick, 150);
    };
    tick();
  });
}

async function scrapeOne(rawUrl, settings) {
  const url = /^https?:\/\//i.test(rawUrl.trim()) ? rawUrl.trim() : `https://${rawUrl.trim()}`;
  let tab;
  try {
    tab = await api.tabs.create({ url, active: false });
  } catch (err) {
    return makeError(url, err?.message || 'Tab creation failed');
  }
  if (!tab?.id) return makeError(url, 'Tab creation failed');

  const tabId = tab.id;
  activeTabs.add(tabId);
  let ruleId = null;

  try {
    if (settings.blockMedia) {
      ruleId = await addMediaBlockRule(tabId);
    }

    const effTimeout = settings.slowNet ? Math.max(35, Number(settings.timeoutSec) || 20) : (Number(settings.timeoutSec) || 20);
    const maxAttempts = Math.max(25, Math.round((effTimeout * 1000) / 300));
    let lastReason = 'Waiting for page to load...';

    for (let i = 0; i < maxAttempts; i++) {
      await sleepInterruptible(300);
      if (runState !== 'running') return makeError(url, 'Stopped by user');

      try {
        const res = await api.tabs.sendMessage(tabId, { type: 'EXTRACT_METRICS' });
        if (!res) continue;
        if (res.pending) {
          lastReason = res.reason || 'Waiting for elements...';
          continue;
        }
        if (res.handle) res.handle = res.handle.replace(/^@/, '');
        return res;
      } catch {
        lastReason = 'Waiting for content script...';
      }
    }

    return makeError(url, `Timed out (${lastReason})`);
  } catch (err) {
    return makeError(url, err?.message || 'Extraction error');
  } finally {
    activeTabs.delete(tabId);
    await api.tabs.remove(tabId).catch(() => {});
    await removeMediaBlockRule(ruleId);
  }
}

async function runWorkerPool() {
  if (isLoopActive) return;
  isLoopActive = true;

  try {
    const stored = await api.storage.local.get(['urls', 'currentIndex', 'results', 'settings']);
    const urls = stored.urls || [];
    let nextIdx = stored.currentIndex || 0;
    let completed = nextIdx;
    const results = stored.results || [];
    const settings = { ...DEFAULT_SETTINGS, ...(stored.settings || {}) };

    if (urls.length === 0 || nextIdx >= urls.length) {
      runState = 'finished';
      await api.storage.local.set({ state: 'finished' });
      api.runtime.sendMessage({ type: 'stateChanged', state: 'finished', results }).catch(() => {});
      return;
    }

    const concurrency = Math.max(1, Math.min(15, Number(settings.concurrency) || 3));

    const worker = async () => {
      while (runState === 'running') {
        const idx = nextIdx++;
        if (idx >= urls.length) break;

        const targetUrl = urls[idx];
        const res = await scrapeOne(targetUrl, settings);
        if (runState !== 'running') break;

        const rowIdx = results.length;
        results.push(res);
        completed++;

        await api.storage.local.set({ currentIndex: completed, results });
        api.runtime.sendMessage({
          type: 'progress',
          current: completed,
          total: urls.length,
          lastResult: res,
          rowIdx
        }).catch(() => {});

        const minD = Math.max(0, Number(settings.minDelay) || 1);
        const maxD = Math.max(minD, Number(settings.maxDelay) || 2);
        const delayMs = (minD + Math.random() * (maxD - minD)) * 1000;
        if (nextIdx < urls.length && delayMs > 0) {
          await sleepInterruptible(delayMs);
        }
      }
    };

    const workers = Array.from({ length: Math.min(concurrency, urls.length - nextIdx) }, () => worker());
    await Promise.all(workers);

    if (runState === 'running' && completed >= urls.length) {
      runState = 'finished';
      await api.storage.local.set({ state: 'finished', currentIndex: completed, results });
      api.runtime.sendMessage({ type: 'stateChanged', state: 'finished', results }).catch(() => {});
    }
  } finally {
    isLoopActive = false;
  }
}

async function runRepollMissing() {
  if (isLoopActive) return;
  isLoopActive = true;

  try {
    const stored = await api.storage.local.get(['results', 'settings']);
    const results = stored.results || [];
    const baseS = { ...DEFAULT_SETTINGS, ...(stored.settings || {}) };
    const settings = { ...baseS, timeoutSec: baseS.slowNet ? 40 : Math.max(25, Number(baseS.timeoutSec) || 20) };

    const missingIndices = [];
    results.forEach((r, i) => {
      if (isRowMissingData(r) && r?.url) missingIndices.push(i);
    });

    if (missingIndices.length === 0) {
      runState = 'finished';
      await api.storage.local.set({ state: 'finished' });
      api.runtime.sendMessage({ type: 'stateChanged', state: 'finished', results }).catch(() => {});
      return;
    }

    let ptr = 0;
    let doneCount = 0;
    const concurrency = Math.max(1, Math.min(2, Number(settings.concurrency) || 2));

    const worker = async () => {
      while (runState === 'running') {
        const myPtr = ptr++;
        if (myPtr >= missingIndices.length) break;

        const rowIdx = missingIndices[myPtr];
        const targetUrl = results[rowIdx].url;
        const fresh = await scrapeOne(targetUrl, settings);
        if (runState !== 'running') break;

        if (!fresh.isError || results[rowIdx].isError) {
          results[rowIdx] = fresh;
        }
        doneCount++;

        await api.storage.local.set({ results });
        api.runtime.sendMessage({
          type: 'progress',
          current: doneCount,
          total: missingIndices.length,
          lastResult: results[rowIdx],
          rowIdx
        }).catch(() => {});

        const minD = Math.max(1, Number(settings.minDelay) || 1);
        const maxD = Math.max(minD, Number(settings.maxDelay) || 2);
        const delayMs = (minD + Math.random() * (maxD - minD)) * 1000;
        if (ptr < missingIndices.length && delayMs > 0) {
          await sleepInterruptible(delayMs);
        }
      }
    };

    const workers = Array.from({ length: Math.min(concurrency, missingIndices.length) }, () => worker());
    await Promise.all(workers);

    if (runState === 'running') {
      runState = 'finished';
      await api.storage.local.set({ state: 'finished', results });
      api.runtime.sendMessage({ type: 'stateChanged', state: 'finished', results }).catch(() => {});
    }
  } finally {
    isLoopActive = false;
  }
}

api.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg.action === 'blockTabMedia' && msg.tabId) {
    addMediaBlockRule(msg.tabId).then(ruleId => sendResponse({ ruleId }));
    return true;
  }
  if (msg.action === 'unblockTabMedia' && msg.ruleId) {
    removeMediaBlockRule(msg.ruleId).then(() => sendResponse({ ok: true }));
    return true;
  }
  if (msg.action === 'start') {
    runState = 'running';
    api.storage.local.set({ state: 'running' }).then(() => runWorkerPool());
    sendResponse({ ok: true });
    return true;
  }
  if (msg.action === 'repoll') {
    runState = 'running';
    api.storage.local.set({ state: 'running' }).then(() => runRepollMissing());
    sendResponse({ ok: true });
    return true;
  }
  if (msg.action === 'pause') {
    runState = 'paused';
    api.storage.local.set({ state: 'paused' });
    api.runtime.sendMessage({ type: 'stateChanged', state: 'paused' }).catch(() => {});
    sendResponse({ ok: true });
    return true;
  }
  if (msg.action === 'resetAll') {
    runState = 'idle';
    cleanupAll();
    api.storage.local.set({ state: 'idle', urls: [], urlsText: '', currentIndex: 0, results: [] });
    api.runtime.sendMessage({ type: 'stateChanged', state: 'idle', results: [] }).catch(() => {});
    sendResponse({ ok: true });
    return true;
  }
  if (msg.action === 'stop') {
    runState = 'stopped';
    cleanupAll();
    api.storage.local.set({ state: 'stopped', currentIndex: 0 });
    api.runtime.sendMessage({ type: 'stateChanged', state: 'stopped' }).catch(() => {});
    sendResponse({ ok: true });
    return true;
  }
});

api.action.onClicked.addListener(async () => {
  const dashUrl = api.runtime.getURL('dashboard.html');
  const existing = await api.tabs.query({ url: dashUrl });
  if (existing && existing.length > 0 && existing[0].id) {
    await api.tabs.update(existing[0].id, { active: true });
  } else {
    await api.tabs.create({ url: dashUrl });
  }
});
