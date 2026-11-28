const api = globalThis.browser?.runtime?.id ? globalThis.browser : globalThis.chrome;

const ALL_COLUMNS = [
  { key: 'platform', label: 'Platform' },
  { key: 'name', label: 'Name' },
  { key: 'handle', label: 'Handle' },
  { key: 'likes', label: 'Likes' },
  { key: 'comments', label: 'Comments' },
  { key: 'reposts', label: 'Reposts' },
  { key: 'views', label: 'Views' },
  { key: 'url', label: 'URL' }
];

const DEFAULT_X_COLS = { platform: false, name: true, handle: true, likes: true, comments: true, reposts: true, views: true, url: true };
const DEFAULT_LI_COLS = { platform: false, name: true, handle: true, likes: true, comments: true, reposts: true, views: false, url: true };

let state = 'idle';
let results = [];
let xCols = { ...DEFAULT_X_COLS };
let liCols = { ...DEFAULT_LI_COLS };
let totalUrls = 0;
let currentIdx = 0;
let inputMode = 'chips';
let resetArmed = false;
let resetTimer = null;
let toastTimer = null;

// DOM refs
const settingsToggleBtn = document.getElementById('settingsToggleBtn');
const settingsDrawer = document.getElementById('scraperSettingsDrawer');
const checkerSettingsDrawer = document.getElementById('checkerSettingsDrawer');
let activeAppMode = 'scraper';
const settingsSummary = document.getElementById('settingsSummary');
const resetAllBtn = document.getElementById('resetAllBtn');
const resetAllLabel = document.getElementById('resetAllLabel');

const liveBanner = document.getElementById('liveBanner');
const liveStatusLabel = document.getElementById('liveStatusLabel');
const liveQueueLabel = document.getElementById('liveQueueLabel');
const progressFill = document.getElementById('progressFill');
const bannerPauseBtn = document.getElementById('bannerPauseBtn');
const bannerStopBtn = document.getElementById('bannerStopBtn');

const repollBanner = document.getElementById('repollBanner');
const repollBannerText = document.getElementById('repollBannerText');
const repollBtn = document.getElementById('repollBtn');
const repollBtnLabel = document.getElementById('repollBtnLabel');

const navTabs = document.querySelectorAll('.sc-tab');
const tabQueueBadge = document.getElementById('tabQueueBadge');
const tabExportBadge = document.getElementById('tabExportBadge');
const tabResultsBadge = document.getElementById('tabResultsBadge');

const urlsInput = document.getElementById('urlsInput');
const chipBox = document.getElementById('chipBox');
const chipViewBtn = document.getElementById('chipViewBtn');
const manualViewBtn = document.getElementById('manualViewBtn');
const urlSummary = document.getElementById('urlSummary');

const startBtn = document.getElementById('startBtn');
const startBtnLabel = document.getElementById('startBtnLabel');
const concurrencyEl = document.getElementById('concurrency');
const minDelayEl = document.getElementById('minDelay');
const maxDelayEl = document.getElementById('maxDelay');
const blockMediaEl = document.getElementById('blockMedia');
const slowNetEl = document.getElementById('slowNet');

const queueStat = document.getElementById('queueStat');
const xCountStat = document.getElementById('xCountStat');
const liCountStat = document.getElementById('liCountStat');
const errCountStat = document.getElementById('errCountStat');

const xPrintBox = document.getElementById('xPrintBox');
const liPrintBox = document.getElementById('liPrintBox');
const xHeaderEl = document.getElementById('xHeader');
const liHeaderEl = document.getElementById('liHeader');
const xUnderscoreEl = document.getElementById('xUnderscore');
const liUnderscoreEl = document.getElementById('liUnderscore');
const xRowCount = document.getElementById('xRowCount');
const liRowCount = document.getElementById('liRowCount');

const searchInput = document.getElementById('searchInput');
const filterPlatform = document.getElementById('filterPlatform');
const resultsBody = document.getElementById('resultsBody');
const toastEl = document.getElementById('toast');

function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2200);
}

// Tab Switching
function switchTab(tabName) {
  navTabs.forEach(btn => btn.classList.toggle('active', btn.dataset.tab === tabName));
  ['queue', 'export', 'results'].forEach(id => {
    document.getElementById(`tab-${id}`).classList.toggle('hidden', id !== tabName);
  });
}
navTabs.forEach(btn => btn.addEventListener('click', () => switchTab(btn.dataset.tab)));

// Settings Drawer
settingsToggleBtn.onclick = () => {
  const target = activeAppMode === 'scraper' ? settingsDrawer : checkerSettingsDrawer;
  const other = activeAppMode === 'scraper' ? checkerSettingsDrawer : settingsDrawer;
  other.classList.add('hidden');
  const isOpen = !target.classList.toggle('hidden');
  settingsToggleBtn.classList.toggle('active', isOpen);
};

function updateSettingsSummary() {
  if (activeAppMode === 'scraper') {
    const c = Number(concurrencyEl.value) || 3;
    const minD = Number(minDelayEl.value) || 1;
    const maxD = Number(maxDelayEl.value) || 2;
    settingsSummary.textContent = `${c} tabs · ${minD}–${maxD}s`;
  } else {
    const d = Number(document.getElementById('rcDelaySec')?.value) || 3;
    const m = Number(document.getElementById('rcMaxTweets')?.value) || 60;
    settingsSummary.textContent = `${d}s · ${m} tweets`;
  }
}

// Missing Row Detection
function isRowMissingData(r) {
  if (!r) return true;
  if (r.isError) return true;
  if (!r.name || r.name === 'Unknown' || !r.handle || r.handle === 'Unknown') return true;
  if (r.platform === 'X' && r.likes === '0' && r.comments === '0' && r.reposts === '0' && r.views === '0') return true;
  return false;
}

// URL Cleaning
function cleanUrl(raw) {
  let s = raw.trim();
  if (!s) return null;
  const m = s.match(/(?:https?:\/\/)?(?:www\.|mobile\.|m\.)?(x\.com|twitter\.com|t\.co|linkedin\.com|lnkd\.in)\/[^\s"'<>)]+/i);
  if (!m) return null;
  let u = m[0].replace(/[.,;:)>"']+$/, '');
  if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
  u = u.replace(/^https?:\/\/(mobile\.|www\.)?twitter\.com/i, 'https://x.com');
  u = u.replace(/^https?:\/\/mobile\.x\.com/i, 'https://x.com');
  u = u.replace(/^https?:\/\/m\.linkedin\.com/i, 'https://www.linkedin.com');
  try {
    const parsed = new URL(u);
    ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 's', 't', 'ref_src'].forEach(p => parsed.searchParams.delete(p));
    return parsed.toString();
  } catch {
    return null;
  }
}

function parseUrls(text) {
  const valid = [];
  const seen = new Set();
  for (const line of text.split('\n')) {
    const c = cleanUrl(line);
    if (c && !seen.has(c)) {
      seen.add(c);
      valid.push(c);
    }
  }
  return valid;
}

function shortLabel(url) {
  try {
    const u = new URL(url);
    const p = u.pathname.replace(/\/$/, '');
    return p.length > 34 ? p.slice(0, 34) + '…' : (p || u.hostname);
  } catch {
    return url.slice(0, 34);
  }
}

function renderChips() {
  const valid = parseUrls(urlsInput.value);
  chipBox.innerHTML = '';
  if (valid.length === 0) {
    chipBox.innerHTML = `
      <div class="chip-empty">
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect width="8" height="4" x="8" y="2" rx="1" ry="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/></svg>
        <strong>Tap here to paste links from clipboard</strong>
        <span>Mix X (Twitter) and LinkedIn post URLs together — auto-cleaned & deduplicated</span>
      </div>`;
    return;
  }

  valid.forEach((url) => {
    const isX = /x\.com|twitter\.com|t\.co/i.test(url);
    const chip = document.createElement('span');
    chip.className = 'url-chip';

    const dot = document.createElement('span');
    dot.className = 'pf-pill ' + (isX ? 'x' : 'li');
    dot.textContent = isX ? 'X' : 'LI';

    const txt = document.createElement('span');
    txt.className = 'chip-text';
    txt.textContent = shortLabel(url);
    txt.title = url;

    const rm = document.createElement('button');
    rm.className = 'chip-rm';
    rm.type = 'button';
    rm.textContent = '×';
    rm.title = 'Remove link';
    rm.onclick = (e) => {
      e.stopPropagation();
      const remaining = parseUrls(urlsInput.value).filter(u => u !== url);
      urlsInput.value = remaining.join('\n');
      api.storage.local.set({ urlsText: urlsInput.value });
      updateUrlSummary();
      renderChips();
    };

    chip.appendChild(dot);
    chip.appendChild(txt);
    chip.appendChild(rm);
    chipBox.appendChild(chip);
  });
}

function setInputMode(mode) {
  inputMode = mode;
  chipBox.classList.toggle('hidden', mode !== 'chips');
  urlsInput.classList.toggle('hidden', mode === 'chips');
  chipViewBtn.classList.toggle('active', mode === 'chips');
  manualViewBtn.classList.toggle('active', mode !== 'chips');
  if (mode === 'chips') renderChips();
}

chipViewBtn.onclick = () => setInputMode('chips');
manualViewBtn.onclick = () => setInputMode('manual');

chipBox.onclick = async () => {
  if (state === 'running') return;
  try {
    const clip = await navigator.clipboard.readText();
    if (!clip || !clip.trim()) {
      showToast('Clipboard is empty');
      return;
    }
    const incoming = parseUrls(clip);
    if (incoming.length === 0) {
      showToast('No X or LinkedIn URLs found in clipboard');
      return;
    }
    const existing = parseUrls(urlsInput.value);
    const merged = Array.from(new Set([...existing, ...incoming]));
    const added = merged.length - existing.length;
    urlsInput.value = merged.join('\n');
    api.storage.local.set({ urlsText: urlsInput.value });
    updateUrlSummary();
    renderChips();
    showToast(added > 0 ? `Added ${added} link${added > 1 ? 's' : ''} from clipboard` : 'Links already in queue');
  } catch {
    setInputMode('manual');
    urlsInput.focus();
    showToast('Switched to Manual mode — paste your links');
  }
};

function updateUrlSummary() {
  const valid = parseUrls(urlsInput.value);
  const xN = valid.filter(u => /x\.com|twitter\.com|t\.co/i.test(u)).length;
  const liN = valid.filter(u => /linkedin\.com|lnkd\.in/i.test(u)).length;
  urlSummary.textContent = valid.length
    ? `${valid.length} valid links (${xN} X · ${liN} LinkedIn)`
    : '0 valid links ready';
  tabQueueBadge.textContent = valid.length;
}

// Column Pill Toggles
function renderColPicker(containerId, colState, onChange) {
  const el = document.getElementById(containerId);
  el.innerHTML = '';
  ALL_COLUMNS.forEach((col) => {
    const pill = document.createElement('button');
    pill.type = 'button';
    pill.className = 'col-pill' + (colState[col.key] ? ' active' : '');
    pill.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg><span>${col.label}</span>`;
    pill.onclick = () => {
      colState[col.key] = !colState[col.key];
      pill.classList.toggle('active', colState[col.key]);
      onChange();
    };
    el.appendChild(pill);
  });
}

// Formatters
function escapeCsv(val) {
  const str = String(val ?? '');
  return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
}

function buildCsv(rows, colMap) {
  const cols = ALL_COLUMNS.filter(c => colMap[c.key]);
  const header = cols.map(c => escapeCsv(c.label)).join(',');
  const lines = rows.map(r => cols.map(c => escapeCsv(r[c.key] ?? '')).join(','));
  return [header, ...lines].join('\n');
}

function buildSpaceDelimited(rows, colMap, includeHeader, replaceSpaces) {
  const cols = ALL_COLUMNS.filter(c => colMap[c.key]);
  const fmt = (v) => {
    const s = String(v ?? '').trim();
    if (!s) return '-';
    return replaceSpaces ? s.replace(/\s+/g, '_') : s;
  };
  const lines = [];
  if (includeHeader && cols.length > 0) {
    lines.push(cols.map(c => c.label).join(' '));
  }
  for (const r of rows) {
    lines.push(cols.map(c => fmt(r[c.key])).join(' '));
  }
  return lines.join('\n');
}

function downloadFile(content, filename, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function getPlatformRows() {
  const xRows = results.filter(r => !r.isError && r.platform === 'X');
  const liRows = results.filter(r => !r.isError && r.platform === 'LinkedIn');
  const missingRows = results.filter(r => isRowMissingData(r));
  const errRows = results.filter(r => r.isError);
  return { xRows, liRows, missingRows, errRows };
}

function refreshOutputs() {
  const { xRows, liRows, missingRows } = getPlatformRows();
  xCountStat.textContent = xRows.length;
  liCountStat.textContent = liRows.length;
  errCountStat.textContent = missingRows.length;
  xRowCount.textContent = xRows.length;
  liRowCount.textContent = liRows.length;

  tabExportBadge.textContent = xRows.length + liRows.length;
  tabResultsBadge.textContent = results.length;
  tabResultsBadge.classList.toggle('has-err', missingRows.length > 0);

  // Repoll banner visibility
  const showRepoll = state !== 'running' && missingRows.length > 0;
  repollBanner.classList.toggle('hidden', !showRepoll);
  repollBannerText.textContent = `${missingRows.length} post${missingRows.length > 1 ? 's' : ''} had missing data or timed out.`;
  repollBtnLabel.textContent = `Repoll Missing (${missingRows.length})`;

  xPrintBox.value = xRows.length
    ? buildSpaceDelimited(xRows, xCols, xHeaderEl.checked, xUnderscoreEl.checked)
    : '';
  liPrintBox.value = liRows.length
    ? buildSpaceDelimited(liRows, liCols, liHeaderEl.checked, liUnderscoreEl.checked)
    : '';

  renderTable();
  updateStatusBorder();
}

function renderTable() {
  const q = searchInput.value.toLowerCase().trim();
  const pf = filterPlatform.value;
  const filtered = results.filter(r => {
    if (pf === 'X' && (r.isError || r.platform !== 'X')) return false;
    if (pf === 'LinkedIn' && (r.isError || r.platform !== 'LinkedIn')) return false;
    if (pf === 'missing' && !isRowMissingData(r)) return false;
    if (q) {
      const hay = `${r.name} ${r.handle} ${r.url} ${r.errorReason || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (filtered.length === 0) {
    resultsBody.innerHTML = '<tr><td colspan="8" style="text-align:center; color:var(--text-muted); padding:28px;">No matching results.</td></tr>';
    return;
  }

  resultsBody.innerHTML = filtered.map(r => {
    const pfBadge = `<span class="pf-pill ${r.platform === 'X' ? 'x' : 'li'}">${r.platform === 'X' ? 'X' : 'LI'}</span>`;
    if (r.isError) {
      return `<tr class="row-err"><td>${pfBadge}</td><td colspan="6">${r.errorReason || r.name}</td><td><a class="ext-link" href="${r.url}" target="_blank">Open ↗</a></td></tr>`;
    }
    const cls = isRowMissingData(r) ? ' class="row-warn"' : '';
    return `<tr${cls}>
      <td>${pfBadge}</td>
      <td>${r.name || '-'}</td>
      <td style="font-family:var(--font-mono); color:var(--text-muted);">${r.handle || '-'}</td>
      <td class="num">${r.likes || '0'}</td>
      <td class="num">${r.comments || '0'}</td>
      <td class="num">${r.reposts || '0'}</td>
      <td class="num">${r.views || '0'}</td>
      <td><a class="ext-link" href="${r.url}" target="_blank">Open ↗</a></td>
    </tr>`;
  }).join('');
}

function updateStatusBorder() {
  if (activeAppMode !== 'scraper') return;
  document.body.classList.remove('status-idle', 'status-running', 'status-done', 'status-error');
  const { errRows } = getPlatformRows();
  if (state === 'running' || state === 'paused') {
    document.body.classList.add('status-running');
  } else if (state === 'finished') {
    if (errRows.length > 0) {
      document.body.classList.add('status-error');
    } else if (results.length > 0) {
      document.body.classList.add('status-done');
    } else {
      document.body.classList.add('status-idle');
    }
  } else {
    document.body.classList.add('status-idle');
  }
}

function updateStateUI() {
  const isActive = state === 'running' || state === 'paused';
  liveBanner.classList.toggle('hidden', !isActive);
  liveStatusLabel.textContent = state === 'paused' ? 'Paused' : 'Scraping in progress…';
  liveQueueLabel.textContent = `${currentIdx} / ${totalUrls}`;
  bannerPauseBtn.textContent = state === 'paused' ? 'Resume' : 'Pause';

  startBtn.disabled = state === 'running';
  startBtnLabel.textContent = state === 'paused' ? 'Resume Scraping' : 'Start Scraping';

  queueStat.textContent = `${currentIdx}/${totalUrls}`;
  progressFill.style.width = totalUrls > 0 ? `${Math.round((currentIdx / totalUrls) * 100)}%` : '0%';
  updateStatusBorder();
}

function saveSettings() {
  const settings = {
    concurrency: Number(concurrencyEl.value) || 3,
    minDelay: Number(minDelayEl.value) || 1,
    maxDelay: Number(maxDelayEl.value) || 2,
    blockMedia: blockMediaEl.checked,
    slowNet: slowNetEl.checked
  };
  api.storage.local.set({ settings, xCols, liCols });
  updateSettingsSummary();
}

// Event Listeners
urlsInput.addEventListener('input', () => {
  api.storage.local.set({ urlsText: urlsInput.value });
  updateUrlSummary();
  renderChips();
});

[concurrencyEl, minDelayEl, maxDelayEl, blockMediaEl, slowNetEl].forEach(el => el.addEventListener('change', saveSettings));
[xHeaderEl, liHeaderEl, xUnderscoreEl, liUnderscoreEl].forEach(el => el.addEventListener('change', refreshOutputs));
searchInput.addEventListener('input', renderTable);
filterPlatform.addEventListener('change', renderTable);

document.getElementById('cleanBtn').onclick = () => {
  const cleaned = parseUrls(urlsInput.value);
  urlsInput.value = cleaned.join('\n');
  api.storage.local.set({ urlsText: urlsInput.value });
  updateUrlSummary();
  renderChips();
  showToast(`Cleaned: ${cleaned.length} unique valid links`);
};

document.getElementById('interleaveBtn').onclick = () => {
  const valid = parseUrls(urlsInput.value);
  const xs = valid.filter(u => /x\.com|twitter\.com|t\.co/i.test(u));
  const lis = valid.filter(u => /linkedin\.com|lnkd\.in/i.test(u));
  const out = [];
  const max = Math.max(xs.length, lis.length);
  for (let i = 0; i < max; i++) {
    if (i < xs.length) out.push(xs[i]);
    if (i < lis.length) out.push(lis[i]);
  }
  urlsInput.value = out.join('\n');
  api.storage.local.set({ urlsText: urlsInput.value });
  updateUrlSummary();
  renderChips();
  showToast('Interleaved X & LinkedIn links');
};

startBtn.onclick = async () => {
  const valid = parseUrls(urlsInput.value);
  if (valid.length === 0) {
    showToast('Add at least one X or LinkedIn URL first');
    return;
  }
  saveSettings();
  if (state === 'paused') {
    state = 'running';
    await api.storage.local.set({ state: 'running' });
  } else {
    state = 'running';
    results = [];
    currentIdx = 0;
    totalUrls = valid.length;
    await api.storage.local.set({ urls: valid, urlsText: urlsInput.value, currentIndex: 0, results: [], state: 'running' });
    refreshOutputs();
  }
  updateStateUI();
  api.runtime.sendMessage({ action: 'start' });
};

repollBtn.onclick = async () => {
  const { missingRows } = getPlatformRows();
  if (missingRows.length === 0) return;
  saveSettings();
  state = 'running';
  currentIdx = 0;
  totalUrls = missingRows.length;
  await api.storage.local.set({ state: 'running' });
  updateStateUI();
  refreshOutputs();
  api.runtime.sendMessage({ action: 'repoll' });
  showToast(`Repolling ${missingRows.length} missing post${missingRows.length > 1 ? 's' : ''}…`);
};

bannerPauseBtn.onclick = () => {
  if (state === 'paused') {
    state = 'running';
    api.storage.local.set({ state: 'running' });
    updateStateUI();
    api.runtime.sendMessage({ action: 'start' });
  } else {
    api.runtime.sendMessage({ action: 'pause' });
  }
};

bannerStopBtn.onclick = () => {
  api.runtime.sendMessage({ action: 'stop' });
  showToast('Scraping stopped');
};

document.getElementById('clearResultsBtn').onclick = () => {
  if (results.length === 0) return;
  results = [];
  currentIdx = 0;
  totalUrls = 0;
  state = 'idle';
  api.storage.local.set({ results: [], currentIndex: 0, state: 'idle' });
  refreshOutputs();
  updateStateUI();
  showToast('Results cleared');
};

// Two-tap safe Reset All (no jarring browser dialog)
resetAllBtn.onclick = async () => {
  if (!resetArmed) {
    resetArmed = true;
    resetAllBtn.classList.add('confirm-armed');
    resetAllLabel.textContent = 'Tap again?';
    clearTimeout(resetTimer);
    resetTimer = setTimeout(() => {
      resetArmed = false;
      resetAllBtn.classList.remove('confirm-armed');
      resetAllLabel.textContent = 'Reset';
    }, 3000);
    return;
  }
  resetArmed = false;
  clearTimeout(resetTimer);
  resetAllBtn.classList.remove('confirm-armed');
  resetAllLabel.textContent = 'Reset';

  if (activeAppMode === 'scraper') {
    urlsInput.value = '';
    results = [];
    currentIdx = 0;
    totalUrls = 0;
    state = 'idle';
    searchInput.value = '';
    filterPlatform.value = 'all';
    await api.runtime.sendMessage({ action: 'resetAll' });
    updateUrlSummary();
    renderChips();
    refreshOutputs();
    updateStateUI();
    switchTab('queue');
    showToast('Metrics Scraper reset');
  } else {
    window.resetRepostChecker();
  }
};

// Copy & Export Handlers
function wireCopy(btnId, textarea, label) {
  const btn = document.getElementById(btnId);
  btn.onclick = async () => {
    if (!textarea.value) {
      showToast(`No ${label} data to copy`);
      return;
    }
    await navigator.clipboard.writeText(textarea.value);
    const orig = btn.textContent;
    btn.textContent = 'Copied!';
    showToast(`Copied ${label} text to clipboard`);
    setTimeout(() => btn.textContent = orig, 1400);
  };
}
wireCopy('copyXBtn', xPrintBox, 'X');
wireCopy('copyLiBtn', liPrintBox, 'LinkedIn');

const today = () => new Date().toISOString().slice(0, 10);

document.getElementById('dlXCsvBtn').onclick = () => {
  const { xRows } = getPlatformRows();
  if (!xRows.length) return showToast('No X results to export');
  downloadFile(buildCsv(xRows, xCols), `xl_scraper_X_${today()}.csv`, 'text/csv;charset=utf-8;');
  showToast('Downloaded X CSV');
};
document.getElementById('dlXTxtBtn').onclick = () => {
  if (!xPrintBox.value) return showToast('No X results to export');
  downloadFile(xPrintBox.value, `xl_scraper_X_${today()}.txt`, 'text/plain;charset=utf-8;');
  showToast('Downloaded X TXT');
};
document.getElementById('dlLiCsvBtn').onclick = () => {
  const { liRows } = getPlatformRows();
  if (!liRows.length) return showToast('No LinkedIn results to export');
  downloadFile(buildCsv(liRows, liCols), `xl_scraper_LinkedIn_${today()}.csv`, 'text/csv;charset=utf-8;');
  showToast('Downloaded LinkedIn CSV');
};
document.getElementById('dlLiTxtBtn').onclick = () => {
  if (!liPrintBox.value) return showToast('No LinkedIn results to export');
  downloadFile(liPrintBox.value, `xl_scraper_LinkedIn_${today()}.txt`, 'text/plain;charset=utf-8;');
  showToast('Downloaded LinkedIn TXT');
};

document.getElementById('downloadBothBtn').onclick = () => {
  const fmt = document.getElementById('dualFormat').value;
  const { xRows, liRows } = getPlatformRows();
  if (!xRows.length && !liRows.length) return showToast('No results to export yet');
  const ext = fmt === 'txt' ? 'txt' : 'csv';
  const mime = fmt === 'txt' ? 'text/plain;charset=utf-8;' : 'text/csv;charset=utf-8;';

  if (xRows.length) {
    const content = fmt === 'txt' ? xPrintBox.value : buildCsv(xRows, xCols);
    downloadFile(content, `xl_scraper_X_${today()}.${ext}`, mime);
  }
  if (liRows.length) {
    setTimeout(() => {
      const content = fmt === 'txt' ? liPrintBox.value : buildCsv(liRows, liCols);
      downloadFile(content, `xl_scraper_LinkedIn_${today()}.${ext}`, mime);
    }, 250);
  }
  showToast(`Exported ${fmt.toUpperCase()} files`);
};

// Runtime Messages
api.runtime.onMessage.addListener((m) => {
  if (m.type === 'progress') {
    state = 'running';
    currentIdx = m.current;
    totalUrls = m.total;
    if (m.lastResult !== undefined && m.rowIdx !== undefined) {
      results[m.rowIdx] = m.lastResult;
    } else if (m.results) {
      results = m.results;
    }
    updateStateUI();
    refreshOutputs();
  } else if (m.type === 'stateChanged') {
    const prev = state;
    state = m.state;
    if (m.results) results = m.results;
    updateStateUI();
    refreshOutputs();
    if (prev === 'running' && state === 'finished') {
      showToast('Scraping finished!');
    }
  }
});

// Init
api.storage.local.get(['urlsText', 'urls', 'currentIndex', 'results', 'state', 'settings', 'xCols', 'liCols']).then((d) => {
  if (d.urlsText) urlsInput.value = d.urlsText;
  if (d.urls) totalUrls = d.urls.length;
  if (d.currentIndex !== undefined) currentIdx = d.currentIndex;
  if (d.results) results = d.results;
  if (d.state) state = d.state;
  if (d.settings) {
    concurrencyEl.value = d.settings.concurrency ?? 3;
    minDelayEl.value = d.settings.minDelay ?? 1;
    maxDelayEl.value = d.settings.maxDelay ?? 2;
    blockMediaEl.checked = d.settings.blockMedia ?? false;
    slowNetEl.checked = d.settings.slowNet ?? false;
  }
  if (d.xCols) xCols = { ...DEFAULT_X_COLS, ...d.xCols };
  if (d.liCols) liCols = { ...DEFAULT_LI_COLS, ...d.liCols };

  renderColPicker('xColPicker', xCols, () => { saveSettings(); refreshOutputs(); });
  renderColPicker('liColPicker', liCols, () => { saveSettings(); refreshOutputs(); });
  updateSettingsSummary();
  updateUrlSummary();
  setInputMode('chips');
  updateStateUI();
  refreshOutputs();
});



// =========================================================================
// MODE SWITCHER & X REPOST CHECKER MODULE
// =========================================================================
(() => {
  const modeScraperBtn = document.getElementById('modeScraperBtn');
  const modeCheckerBtn = document.getElementById('modeCheckerBtn');
  const wsScraper = document.getElementById('workspace-scraper');
  const wsChecker = document.getElementById('workspace-checker');

  const rcTabs = document.querySelectorAll('.rc-tab');
  const rcTabSetupBadge = document.getElementById('rcTabSetupBadge');
  const rcTabReportBadge = document.getElementById('rcTabReportBadge');

  const rcDelaySecEl = document.getElementById('rcDelaySec');
  const rcMaxTweetsEl = document.getElementById('rcMaxTweets');
  const rcFallbackHoursEl = document.getElementById('rcFallbackHours');
  const rcBlockMediaEl = document.getElementById('rcBlockMedia');
  const rcSlowNetEl = document.getElementById('rcSlowNet');

  const rcLiveBanner = document.getElementById('rcLiveBanner');
  const rcLiveLabel = document.getElementById('rcLiveLabel');
  const rcLiveCount = document.getElementById('rcLiveCount');
  const rcProgressFill = document.getElementById('rcProgressFill');
  const rcStopBtn = document.getElementById('rcStopBtn');

  const rcRepollBanner = document.getElementById('rcRepollBanner');
  const rcRepollText = document.getElementById('rcRepollText');
  const rcRepollBtn = document.getElementById('rcRepollBtn');
  const rcRepollBtnLabel = document.getElementById('rcRepollBtnLabel');

  const rcChipViewBtn = document.getElementById('rcChipViewBtn');
  const rcManualViewBtn = document.getElementById('rcManualViewBtn');
  const rcPostsChips = document.getElementById('rcPostsChips');
  const rcProfilesChips = document.getElementById('rcProfilesChips');
  const rcPostsInput = document.getElementById('rcPostsInput');
  const rcProfilesInput = document.getElementById('rcProfilesInput');
  const rcPostCount = document.getElementById('rcPostCount');
  const rcProfileCount = document.getElementById('rcProfileCount');

  const rcStartBtn = document.getElementById('rcStartBtn');
  const rcQuickCopyBtn = document.getElementById('rcQuickCopyBtn');
  const rcStatTotal = document.getElementById('rcStatTotal');
  const rcStatOk = document.getElementById('rcStatOk');
  const rcStatWarn = document.getElementById('rcStatWarn');
  const rcStatErr = document.getElementById('rcStatErr');

  const rcModeDetailed = document.getElementById('rcModeDetailed');
  const rcModeClean = document.getElementById('rcModeClean');
  const rcCopyReportBtn = document.getElementById('rcCopyReportBtn');
  const rcDlReportBtn = document.getElementById('rcDlReportBtn');
  const rcReportBox = document.getElementById('rcReportBox');
  const rcLogBox = document.getElementById('rcLogBox');
  const rcClearLogBtn = document.getElementById('rcClearLogBtn');

  let rcStopRequested = false;
  let rcRunning = false;
  let rcInputMode = 'chips';
  let rcReportMode = 'detailed';
  const rcStatuses = {};
  let rcLastPosts = [];
  let rcLastProfiles = [];
  let rcLastResults = {};

  function switchAppMode(mode) {
    activeAppMode = mode;
    modeScraperBtn.classList.toggle('active', mode === 'scraper');
    modeCheckerBtn.classList.toggle('active', mode === 'checker');
    wsScraper.classList.toggle('hidden', mode !== 'scraper');
    wsChecker.classList.toggle('hidden', mode !== 'checker');
    settingsDrawer.classList.add('hidden');
    checkerSettingsDrawer.classList.add('hidden');
    settingsToggleBtn.classList.remove('active');
    updateSettingsSummary();
    if (mode === 'scraper') {
      updateStatusBorder();
    } else {
      updateRcStatusBorder();
    }
    api.storage.local.set({ activeAppMode: mode });
  }

  modeScraperBtn.onclick = () => switchAppMode('scraper');
  modeCheckerBtn.onclick = () => switchAppMode('checker');

  function switchRcTab(tabName) {
    rcTabs.forEach(b => b.classList.toggle('active', b.dataset.rctab === tabName));
    ['setup', 'report', 'log'].forEach(id => {
      document.getElementById(`rctab-${id}`).classList.toggle('hidden', id !== tabName);
    });
  }
  rcTabs.forEach(b => b.addEventListener('click', () => switchRcTab(b.dataset.rctab)));

  function rcLog(msg) {
    const time = new Date().toLocaleTimeString();
    if (rcLogBox.textContent === 'Ready.') rcLogBox.innerHTML = '';
    rcLogBox.innerHTML += `[${time}] ${msg}<br>`;
    rcLogBox.scrollTop = rcLogBox.scrollHeight;
  }

  function parseRcPosts(raw) {
    const seen = new Set();
    const posts = [];
    for (const line of raw.split(/\r?\n/)) {
      const match = line.trim().match(/https?:\/\/(?:www\.)?(?:x|twitter)\.com\/([^/]+)\/status\/(\d+)/i);
      if (match && !seen.has(match[2])) {
        seen.add(match[2]);
        posts.push({
          id: match[2],
          author: match[1].toLowerCase(),
          url: `https://x.com/${match[1]}/status/${match[2]}`
        });
      }
    }
    return posts;
  }

  function parseRcProfiles(raw) {
    const skipWords = new Set(['account', 'accounts', 'url', 'urls', 'profile', 'profiles', 'handle', 'handles']);
    const seen = new Set();
    const result = [];
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      const urlMatch = trimmed.match(/(?:https?:\/\/)?(?:www\.)?(?:x|twitter)\.com\/([A-Za-z0-9_]{1,15})(?:[/?#\s]|$)/i);
      let handle = '';
      if (urlMatch) {
        handle = urlMatch[1];
      } else {
        const firstToken = trimmed.split(/[\t,\s]+/)[0].replace(/^@/, '');
        if (/^[A-Za-z0-9_]{1,15}$/.test(firstToken)) handle = firstToken;
      }
      const lower = handle.toLowerCase();
      if (lower && !skipWords.has(lower) && !seen.has(lower)) {
        seen.add(lower);
        result.push(lower);
      }
    }
    return result;
  }

  function saveRcInputs() {
    api.storage.local.set({
      rcPostsText: rcPostsInput.value,
      rcProfilesText: rcProfilesInput.value,
      rcSettings: {
        delaySec: Number(rcDelaySecEl.value) || 3,
        maxTweets: Number(rcMaxTweetsEl.value) || 60,
        fallbackHours: Number(rcFallbackHoursEl.value) || 18,
        blockMedia: rcBlockMediaEl.checked,
        slowNet: rcSlowNetEl.checked
      }
    });
    updateSettingsSummary();
  }

  function updateRcCounts() {
    const posts = parseRcPosts(rcPostsInput.value);
    const profiles = parseRcProfiles(rcProfilesInput.value);
    rcPostCount.textContent = `${posts.length} post${posts.length === 1 ? '' : 's'}`;
    rcProfileCount.textContent = `${profiles.length} profile${profiles.length === 1 ? '' : 's'}`;
    rcTabSetupBadge.textContent = profiles.length;
    rcStatTotal.textContent = profiles.length;
  }

  function renderRcChips() {
    const posts = parseRcPosts(rcPostsInput.value);
    const profiles = parseRcProfiles(rcProfilesInput.value);
    updateRcCounts();

    rcPostsChips.innerHTML = '';
    if (posts.length === 0) {
      rcPostsChips.innerHTML = `
        <div class="chip-empty">
          <strong>Tap to paste X post links</strong>
          <span>https://x.com/user/status/...</span>
        </div>`;
    } else {
      posts.forEach(p => {
        const chip = document.createElement('span');
        chip.className = 'url-chip';
        chip.title = p.url;
        chip.innerHTML = `<span class="pf-pill x">X</span><span class="chip-text">@${p.author} · …${p.id.slice(-5)}</span><button class="chip-rm" type="button">×</button>`;
        chip.querySelector('.chip-rm').onclick = (e) => {
          e.stopPropagation();
          rcPostsInput.value = posts.filter(x => x.id !== p.id).map(x => x.url).join('\n');
          saveRcInputs();
          renderRcChips();
        };
        rcPostsChips.appendChild(chip);
      });
    }

    rcProfilesChips.innerHTML = '';
    if (profiles.length === 0) {
      rcProfilesChips.innerHTML = `
        <div class="chip-empty">
          <strong>Tap to paste partner profiles</strong>
          <span>Handles, @handles, profile URLs, or Sheet columns</span>
        </div>`;
    } else {
      profiles.forEach(h => {
        const st = rcStatuses[h] ? ` rc-${rcStatuses[h]}` : '';
        const chip = document.createElement('span');
        chip.className = `url-chip${st}`;
        chip.dataset.handle = h;
        chip.innerHTML = `<span class="chip-text">@${h}</span><button class="chip-rm" type="button">×</button>`;
        chip.querySelector('.chip-rm').onclick = (e) => {
          e.stopPropagation();
          rcProfilesInput.value = profiles.filter(x => x !== h).join('\n');
          delete rcStatuses[h];
          delete rcLastResults[h];
          saveRcInputs();
          renderRcChips();
          updateRcStatsAndRepoll();
        };
        rcProfilesChips.appendChild(chip);
      });
    }
  }

  function setRcProfileStatus(handle, status) {
    rcStatuses[handle] = status;
    const chip = rcProfilesChips.querySelector(`.url-chip[data-handle="${handle}"]`);
    if (chip) chip.className = `url-chip rc-${status}`;
  }

  function setRcInputMode(mode) {
    rcInputMode = mode;
    const isChips = mode === 'chips';
    rcPostsChips.classList.toggle('hidden', !isChips);
    rcProfilesChips.classList.toggle('hidden', !isChips);
    rcPostsInput.classList.toggle('hidden', isChips);
    rcProfilesInput.classList.toggle('hidden', isChips);
    rcChipViewBtn.classList.toggle('active', isChips);
    rcManualViewBtn.classList.toggle('active', !isChips);
    if (isChips) renderRcChips();
  }

  rcChipViewBtn.onclick = () => setRcInputMode('chips');
  rcManualViewBtn.onclick = () => setRcInputMode('manual');

  // Tap-to-paste for Posts Chip Box
  rcPostsChips.onclick = async () => {
    if (rcRunning) return;
    try {
      const clip = await navigator.clipboard.readText();
      if (!clip?.trim()) return showToast('Clipboard is empty');
      const incoming = parseRcPosts(clip);
      if (!incoming.length) return showToast('No X post URLs found in clipboard');
      const existing = parseRcPosts(rcPostsInput.value);
      const merged = [...existing];
      const seen = new Set(existing.map(p => p.id));
      let added = 0;
      for (const p of incoming) {
        if (!seen.has(p.id)) { seen.add(p.id); merged.push(p); added++; }
      }
      rcPostsInput.value = merged.map(p => p.url).join('\n');
      saveRcInputs();
      renderRcChips();
      showToast(added ? `Added ${added} post link${added > 1 ? 's' : ''}` : 'Posts already added');
    } catch {
      setRcInputMode('manual');
      rcPostsInput.focus();
    }
  };

  // Tap-to-paste for Profiles Chip Box
  rcProfilesChips.onclick = async () => {
    if (rcRunning) return;
    try {
      const clip = await navigator.clipboard.readText();
      if (!clip?.trim()) return showToast('Clipboard is empty');
      const incoming = parseRcProfiles(clip);
      if (!incoming.length) return showToast('No X handles found in clipboard');
      const existing = parseRcProfiles(rcProfilesInput.value);
      const merged = Array.from(new Set([...existing, ...incoming]));
      const added = merged.length - existing.length;
      rcProfilesInput.value = merged.join('\n');
      saveRcInputs();
      renderRcChips();
      showToast(added ? `Added ${added} profile${added > 1 ? 's' : ''}` : 'Profiles already added');
    } catch {
      setRcInputMode('manual');
      rcProfilesInput.focus();
    }
  };

  rcPostsInput.addEventListener('input', () => { saveRcInputs(); updateRcCounts(); });
  rcProfilesInput.addEventListener('input', () => { saveRcInputs(); updateRcCounts(); });
  [rcDelaySecEl, rcMaxTweetsEl, rcFallbackHoursEl, rcBlockMediaEl, rcSlowNetEl].forEach(el => el.addEventListener('change', saveRcInputs));

  function getRcRepollTargets() {
    return rcLastProfiles.filter(h => {
      const r = rcLastResults[h];
      if (!r) return true;
      return r.status === 'error' || (r.missing && r.missing.length > 0);
    });
  }

  function updateRcStatusBorder() {
    if (activeAppMode !== 'checker') return;
    document.body.classList.remove('status-idle', 'status-running', 'status-done', 'status-error');
    if (rcRunning) {
      document.body.classList.add('status-running');
    } else if (Object.keys(rcLastResults).length > 0) {
      const repollCount = getRcRepollTargets().length;
      document.body.classList.add(repollCount > 0 ? 'status-error' : 'status-done');
    } else {
      document.body.classList.add('status-idle');
    }
  }

  function updateRcStatsAndRepoll() {
    let ok = 0, warn = 0, err = 0;
    for (const h of rcLastProfiles) {
      const r = rcLastResults[h];
      if (!r) continue;
      if (r.status === 'ok') ok++;
      else if (r.status === 'warn') warn++;
      else err++;
    }
    rcStatOk.textContent = ok;
    rcStatWarn.textContent = warn;
    rcStatErr.textContent = err;

    const doneTotal = Object.keys(rcLastResults).length;
    rcTabReportBadge.textContent = doneTotal;
    rcTabReportBadge.classList.toggle('has-err', err > 0);

    const repollCount = getRcRepollTargets().length;
    const showRepoll = !rcRunning && doneTotal > 0 && repollCount > 0;
    rcRepollBanner.classList.toggle('hidden', !showRepoll);
    rcRepollText.textContent = `${repollCount} profile${repollCount > 1 ? 's' : ''} had missing reposts or timed out.`;
    rcRepollBtnLabel.textContent = `Repoll Missing (${repollCount})`;
    updateRcStatusBorder();
  }

  function renderRcReport() {
    if (!rcLastProfiles.length || !rcLastPosts.length) {
      rcReportBox.value = '';
      return;
    }
    const lines = [];
    const failedProfiles = [];

    for (const h of rcLastProfiles) {
      const r = rcLastResults[h];
      if (!r) continue;

      if (r.status === 'error') {
        failedProfiles.push(`@${h}`);
        if (rcReportMode === 'detailed') {
          lines.push(`@${h} — ⚠️ FAILED / TIMED OUT (${r.debug || 'recheck manually'})`);
          lines.push('');
        }
        continue;
      }

      const exactCount = Object.keys(r.exactFound).length;
      const fbCount = r.fallbackMatches.length;
      const missCount = r.missing.length;

      if (rcReportMode === 'detailed') {
        const headerTag = missCount === 0
          ? (fbCount > 0 ? `All covered (${exactCount} exact, ${fbCount} fallback)` : `All reposted ✓`)
          : `Missing ${missCount}/${rcLastPosts.length}`;

        lines.push(`@${h} — ${headerTag} [scanned ${r.scanned} tweets]`);
        for (const p of rcLastPosts) {
          if (r.exactFound[p.id]) {
            lines.push(`  ✓ Found at #${r.exactFound[p.id]} — @${p.author} (${p.url})`);
          } else {
            const fb = r.fallbackMatches.find(m => m.target.id === p.id);
            if (fb) {
              lines.push(`  ↪ Thread/Author fallback at #${fb.found.position} (${fb.found.ageHrs}h ago) — Sent ${p.url} | Found ${fb.found.url}`);
            } else {
              lines.push(`  ✗ Missing — ${p.url}`);
            }
          }
        }
        lines.push('');
      } else {
        if (missCount === 0 && fbCount === 0) {
          lines.push(`@${h} — All reposted ✓ (${rcLastPosts.length}/${rcLastPosts.length})`);
        } else if (missCount === 0 && fbCount > 0) {
          lines.push(`@${h} — All covered (${exactCount} exact, ${fbCount} thread fallback):`);
          r.fallbackMatches.forEach(m => {
            lines.push(`  ↪ Sent ${m.target.url}, reposted ${m.found.url} (#${m.found.position}, ${m.found.ageHrs}h ago)`);
          });
        } else {
          lines.push(`@${h} — Missing (${missCount}/${rcLastPosts.length}):`);
          r.missing.forEach(p => lines.push(p.url));
          r.fallbackMatches.forEach(m => {
            lines.push(`  ↪ Note (Thread fallback): Sent ${m.target.url}, reposted ${m.found.url} (#${m.found.position})`);
          });
        }
        lines.push('');
      }
    }

    if (failedProfiles.length && rcReportMode === 'clean') {
      lines.push(`⚠️ Failed / Timed-out Profiles (${failedProfiles.length}) — Use Repoll Missing:`);
      failedProfiles.forEach(p => lines.push(p));
    }
    rcReportBox.value = lines.join('\n').trim();
  }

  rcModeDetailed.onclick = () => {
    rcReportMode = 'detailed';
    rcModeDetailed.classList.add('active');
    rcModeClean.classList.remove('active');
    renderRcReport();
  };
  rcModeClean.onclick = () => {
    rcReportMode = 'clean';
    rcModeClean.classList.add('active');
    rcModeDetailed.classList.remove('active');
    renderRcReport();
  };

  function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

  function waitForTabLoad(tabId, timeoutMs = 15000) {
    return new Promise(resolve => {
      const timer = setTimeout(() => {
        api.tabs.onUpdated.removeListener(listener);
        resolve();
      }, timeoutMs);
      function listener(id, info) {
        if (id === tabId && info.status === 'complete') {
          clearTimeout(timer);
          api.tabs.onUpdated.removeListener(listener);
          resolve();
        }
      }
      api.tabs.onUpdated.addListener(listener);
    });
  }

  // Adaptive, slow-network-safe in-tab scraper for https://x.com/<profile>/reposts
  async function scrapeProfileRepostsInTab(targetPostIds, targetAuthors, maxTweets = 60, fallbackHours = 18, slowNet = false) {
    const targetIdSet = new Set(targetPostIds);
    const targetAuthorSet = new Set(targetAuthors);
    const exactFound = {};
    const recentByAuthor = {};
    const seenAllIds = new Set();

    const cutoffMs = Date.now() - fallbackHours * 60 * 60 * 1000;
    const wait = ms => new Promise(r => setTimeout(r, ms));

    const initPolls = slowNet ? 80 : 50; // 40s on slowNet, 25s normal
    let loaded = false;
    for (let i = 0; i < initPolls; i++) {
      if (document.querySelector('article[data-testid="tweet"]')) {
        loaded = true;
        break;
      }
      const bodyText = (document.body.innerText || '').toLowerCase();
      if (bodyText.includes("hasn't reposted") || bodyText.includes('nothing to see here')) {
        return { exactFound: {}, recentByAuthor: {}, status: 'empty', scanned: 0 };
      }
      if (bodyText.includes('something went wrong') || bodyText.includes('rate limit')) {
        return { exactFound: {}, recentByAuthor: {}, status: 'rate_limited', scanned: 0 };
      }
      await wait(500);
    }

    if (!loaded) {
      return { exactFound: {}, recentByAuthor: {}, status: 'timeout', scanned: 0, debug: `Title: "${document.title}"` };
    }

    let stagnantTicks = 0;
    let lastSeenCount = 0;
    const maxStagnant = slowNet ? 5 : 4;
    const scrollWaitCapMs = slowNet ? 4200 : 2200;

    function scanVisible() {
      const articles = document.querySelectorAll('article[data-testid="tweet"]');
      let added = 0;
      for (const art of articles) {
        const timeEl = art.querySelector('time');
        const statusLink = timeEl ? timeEl.closest('a[href*="/status/"]') : art.querySelector('a[href*="/status/"]');
        if (!statusLink) continue;

        const match = statusLink.getAttribute('href').match(/\/([^/]+)\/status\/(\d+)/);
        if (!match) continue;

        const author = match[1].toLowerCase();
        const postId = match[2];
        if (seenAllIds.has(postId)) continue;
        seenAllIds.add(postId);
        added++;
        const position = seenAllIds.size;

        if (targetIdSet.has(postId)) {
          exactFound[postId] = position;
        } else if (targetAuthorSet.has(author) && timeEl && timeEl.dateTime) {
          const postTime = Date.parse(timeEl.dateTime);
          if (!isNaN(postTime) && postTime >= cutoffMs) {
            const ageHrs = Math.round(((Date.now() - postTime) / 3600000) * 10) / 10;
            if (!recentByAuthor[author]) recentByAuthor[author] = [];
            recentByAuthor[author].push({
              id: postId,
              url: `https://x.com/${match[1]}/status/${postId}`,
              ageHrs,
              position
            });
          }
        }
      }
      return added;
    }

    for (let tick = 0; tick < 70; tick++) {
      scanVisible();

      if (Object.keys(exactFound).length === targetIdSet.size) {
        return { exactFound, recentByAuthor, status: 'ok_early', scanned: seenAllIds.size };
      }
      if (seenAllIds.size >= maxTweets) {
        return { exactFound, recentByAuthor, status: 'ok_max', scanned: seenAllIds.size };
      }
      if (seenAllIds.size === lastSeenCount) {
        stagnantTicks++;
        if (stagnantTicks >= maxStagnant) break;
      } else {
        stagnantTicks = 0;
        lastSeenCount = seenAllIds.size;
      }

      window.scrollBy(0, 900);

      // Adaptive wait: advance as soon as new tweets mount, or patiently wait up to scrollWaitCapMs on slow networks
      const startWait = Date.now();
      while (Date.now() - startWait < scrollWaitCapMs) {
        await wait(200);
        if (scanVisible() > 0) break;
      }
    }

    return { exactFound, recentByAuthor, status: 'ok', scanned: seenAllIds.size };
  }

  async function runRcBatch(profilesToScan, isRepoll = false) {
    const baseDelay = Math.max(1, parseInt(rcDelaySecEl.value, 10) || 3) * 1000;
    const maxTweets = Math.max(15, parseInt(rcMaxTweetsEl.value, 10) || 60);
    const fallbackHours = Math.max(1, parseInt(rcFallbackHoursEl.value, 10) || 18);
    const blockMedia = rcBlockMediaEl.checked;
    const slowNet = rcSlowNetEl.checked;

    rcStopRequested = false;
    rcRunning = true;
    rcStartBtn.disabled = true;
    rcLiveBanner.classList.remove('hidden');
    rcRepollBanner.classList.add('hidden');
    rcProgressFill.style.width = '0%';
    rcLiveLabel.textContent = isRepoll ? 'Repolling missing profiles…' : 'Checking reposts…';
    rcLiveCount.textContent = `0 / ${profilesToScan.length}`;
    updateRcStatusBorder();

    const targetPostIds = rcLastPosts.map(p => p.id);
    const targetAuthors = [...new Set(rcLastPosts.map(p => p.author))];

    rcLog(`${isRepoll ? 'Repolling' : 'Starting scan'}: ${profilesToScan.length} profile(s) × ${rcLastPosts.length} post(s).`);

    for (let i = 0; i < profilesToScan.length; i++) {
      if (rcStopRequested) {
        rcLog('Stopped by user.');
        break;
      }

      const handle = profilesToScan[i];
      const profileUrl = `https://x.com/${handle}/reposts`;
      setRcProfileStatus(handle, 'scanning');
      rcLiveLabel.textContent = `Checking @${handle}…`;
      rcLog(`(${i + 1}/${profilesToScan.length}) Checking @${handle}/reposts ...`);

      let tab;
      let mediaRuleId = null;
      try {
        tab = await api.tabs.create({ url: profileUrl, active: true });
        if (blockMedia && tab?.id) {
          const r = await api.runtime.sendMessage({ action: 'blockTabMedia', tabId: tab.id }).catch(() => null);
          mediaRuleId = r?.ruleId || null;
        }
        await waitForTabLoad(tab.id, slowNet ? 25000 : 15000);
        await sleep(400);

        const [{ result }] = await api.scripting.executeScript({
          target: { tabId: tab.id },
          func: scrapeProfileRepostsInTab,
          args: [targetPostIds, targetAuthors, maxTweets, fallbackHours, slowNet]
        });

        if (result.status === 'timeout' || result.status === 'rate_limited') {
          setRcProfileStatus(handle, 'error');
          rcLastResults[handle] = { status: 'error', debug: result.debug || result.status, exactFound: {}, fallbackMatches: [], missing: rcLastPosts, scanned: 0 };
          rcLog(`⚠️ ${result.status} on @${handle}`);
        } else {
          const fallbackMatches = [];
          const missing = [];
          for (const p of rcLastPosts) {
            if (result.exactFound[p.id]) continue;
            const authorHits = result.recentByAuthor[p.author];
            if (authorHits && authorHits.length > 0) {
              fallbackMatches.push({ target: p, found: authorHits[0] });
            } else {
              missing.push(p);
            }
          }
          const st = missing.length > 0 ? 'missing' : (fallbackMatches.length > 0 ? 'warn' : 'ok');
          setRcProfileStatus(handle, st);
          rcLastResults[handle] = { status: st, exactFound: result.exactFound, fallbackMatches, missing, scanned: result.scanned || 0 };
          rcLog(`✓ @${handle} (${result.scanned || 0} scanned): ${Object.keys(result.exactFound).length} exact, ${fallbackMatches.length} fallback, ${missing.length} missing.`);
        }
      } catch (err) {
        setRcProfileStatus(handle, 'error');
        rcLastResults[handle] = { status: 'error', debug: err.message, exactFound: {}, fallbackMatches: [], missing: rcLastPosts, scanned: 0 };
        rcLog(`❌ Error on @${handle}: ${err.message}`);
      } finally {
        if (tab?.id) api.tabs.remove(tab.id).catch(() => {});
        if (mediaRuleId) api.runtime.sendMessage({ action: 'unblockTabMedia', ruleId: mediaRuleId }).catch(() => {});
      }

      const pct = Math.round(((i + 1) / profilesToScan.length) * 100);
      rcProgressFill.style.width = `${pct}%`;
      rcLiveCount.textContent = `${i + 1} / ${profilesToScan.length}`;
      api.storage.local.set({ rcLastPosts, rcLastProfiles, rcLastResults, rcStatuses });
      renderRcReport();
      updateRcStatsAndRepoll();

      if (i < profilesToScan.length - 1 && !rcStopRequested) {
        const jitter = Math.floor(Math.random() * 1500);
        await sleep(baseDelay + jitter);
      }
    }

    rcRunning = false;
    rcStartBtn.disabled = false;
    rcLiveBanner.classList.add('hidden');
    rcLog(isRepoll ? 'Repoll complete.' : 'Scan complete.');
    updateRcStatsAndRepoll();
    showToast(isRepoll ? 'Repost repoll complete!' : 'Repost check complete!');
  }

  rcStartBtn.onclick = async () => {
    rcLastPosts = parseRcPosts(rcPostsInput.value);
    rcLastProfiles = parseRcProfiles(rcProfilesInput.value);
    if (!rcLastPosts.length || !rcLastProfiles.length) {
      return showToast('Add at least 1 Post URL and 1 Partner Profile');
    }
    saveRcInputs();
    rcLastResults = {};
    rcLastProfiles.forEach(h => delete rcStatuses[h]);
    rcLogBox.innerHTML = '';
    rcReportBox.value = '';
    setRcInputMode('chips');
    await runRcBatch(rcLastProfiles, false);
  };

  rcRepollBtn.onclick = async () => {
    const targets = getRcRepollTargets();
    if (!targets.length) return;
    await runRcBatch(targets, true);
  };

  rcStopBtn.onclick = () => {
    rcStopRequested = true;
    rcLog('Stopping after current profile...');
    showToast('Stopping after current profile…');
  };

  const copyRcReport = async () => {
    if (!rcReportBox.value) return showToast('No report to copy yet');
    await navigator.clipboard.writeText(rcReportBox.value);
    showToast('Copied repost report to clipboard');
  };
  rcCopyReportBtn.onclick = copyRcReport;
  rcQuickCopyBtn.onclick = copyRcReport;

  rcDlReportBtn.onclick = () => {
    if (!rcReportBox.value) return showToast('No report to download yet');
    const date = new Date().toISOString().slice(0, 10);
    downloadFile(rcReportBox.value, `x_repost_report_${date}.txt`, 'text/plain;charset=utf-8;');
    showToast('Downloaded Repost Report TXT');
  };

  rcClearLogBtn.onclick = () => { rcLogBox.innerHTML = 'Ready.'; };

  window.resetRepostChecker = () => {
    rcStopRequested = true;
    rcRunning = false;
    rcPostsInput.value = '';
    rcProfilesInput.value = '';
    rcReportBox.value = '';
    rcLogBox.innerHTML = 'Ready.';
    rcProgressFill.style.width = '0%';
    rcLastPosts = [];
    rcLastProfiles = [];
    rcLastResults = {};
    Object.keys(rcStatuses).forEach(k => delete rcStatuses[k]);
    api.storage.local.set({ rcPostsText: '', rcProfilesText: '', rcLastPosts: [], rcLastProfiles: [], rcLastResults: {}, rcStatuses: {} });
    setRcInputMode('chips');
    updateRcStatsAndRepoll();
    switchRcTab('setup');
    showToast('Repost Checker reset');
  };

  // Init Repost Checker state (crash-proof restore)
  api.storage.local.get(['activeAppMode', 'rcPostsText', 'rcProfilesText', 'rcSettings', 'rcLastPosts', 'rcLastProfiles', 'rcLastResults', 'rcStatuses']).then((d) => {
    if (d.rcPostsText) rcPostsInput.value = d.rcPostsText;
    if (d.rcProfilesText) rcProfilesInput.value = d.rcProfilesText;
    if (d.rcSettings) {
      rcDelaySecEl.value = d.rcSettings.delaySec ?? 3;
      rcMaxTweetsEl.value = d.rcSettings.maxTweets ?? 60;
      rcFallbackHoursEl.value = d.rcSettings.fallbackHours ?? 18;
      rcBlockMediaEl.checked = d.rcSettings.blockMedia ?? true;
      rcSlowNetEl.checked = d.rcSettings.slowNet ?? false;
    }
    if (d.rcLastPosts) rcLastPosts = d.rcLastPosts;
    if (d.rcLastProfiles) rcLastProfiles = d.rcLastProfiles;
    if (d.rcLastResults) rcLastResults = d.rcLastResults;
    if (d.rcStatuses) Object.assign(rcStatuses, d.rcStatuses);

    setRcInputMode('chips');
    updateRcCounts();
    renderRcReport();
    updateRcStatsAndRepoll();
    if (d.activeAppMode === 'checker') switchAppMode('checker');
  });
})();
