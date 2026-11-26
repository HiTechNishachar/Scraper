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

// DOM refs
const urlsInput = document.getElementById('urlsInput');
const chipBox = document.getElementById('chipBox');
const chipViewBtn = document.getElementById('chipViewBtn');
const manualViewBtn = document.getElementById('manualViewBtn');
const resetAllBtn = document.getElementById('resetAllBtn');
let inputMode = 'chips';

const queueStat = document.getElementById('queueStat');
const xCountStat = document.getElementById('xCountStat');
const liCountStat = document.getElementById('liCountStat');
const errCountStat = document.getElementById('errCountStat');
const progressFill = document.getElementById('progressFill');
const urlSummary = document.getElementById('urlSummary');

const startBtn = document.getElementById('startBtn');
const repollBtn = document.getElementById('repollBtn');
const pauseBtn = document.getElementById('pauseBtn');
const stopBtn = document.getElementById('stopBtn');
const concurrencyEl = document.getElementById('concurrency');
const minDelayEl = document.getElementById('minDelay');
const maxDelayEl = document.getElementById('maxDelay');
const blockMediaEl = document.getElementById('blockMedia');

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
    return p.length > 32 ? p.slice(0, 32) + '…' : (p || u.hostname);
  } catch {
    return url.slice(0, 32);
  }
}

function renderChips() {
  const valid = parseUrls(urlsInput.value);
  chipBox.innerHTML = '';
  if (valid.length === 0) {
    const ph = document.createElement('div');
    ph.className = 'chip-placeholder';
    ph.textContent = '📋 Tap here to paste X & LinkedIn links from clipboard';
    chipBox.appendChild(ph);
    return;
  }
  valid.forEach((url) => {
    const isX = /x\.com|twitter\.com|t\.co/i.test(url);
    const chip = document.createElement('span');
    chip.className = 'url-chip';

    const dot = document.createElement('span');
    dot.className = 'pf-dot ' + (isX ? 'x' : 'li');
    dot.textContent = isX ? 'X' : 'LI';

    const txt = document.createElement('span');
    txt.className = 'chip-text';
    txt.textContent = shortLabel(url);
    txt.title = url;

    const rm = document.createElement('button');
    rm.className = 'chip-rm';
    rm.type = 'button';
    rm.textContent = '×';
    rm.title = 'Remove URL';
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
  if (mode === 'chips') {
    chipBox.classList.remove('hidden');
    urlsInput.classList.add('hidden');
    chipViewBtn.classList.add('active');
    manualViewBtn.classList.remove('active');
    renderChips();
  } else {
    chipBox.classList.add('hidden');
    urlsInput.classList.remove('hidden');
    chipViewBtn.classList.remove('active');
    manualViewBtn.classList.add('active');
  }
}

chipViewBtn.onclick = () => setInputMode('chips');
manualViewBtn.onclick = () => setInputMode('manual');

// Clicking anywhere in Chip Box pastes from clipboard & appends unique valid URLs
chipBox.onclick = async () => {
  if (state === 'running') return;
  try {
    const clip = await navigator.clipboard.readText();
    if (!clip || !clip.trim()) return;
    const incoming = parseUrls(clip);
    if (incoming.length === 0) return;
    const existing = parseUrls(urlsInput.value);
    const merged = Array.from(new Set([...existing, ...incoming]));
    urlsInput.value = merged.join('\n');
    api.storage.local.set({ urlsText: urlsInput.value });
    updateUrlSummary();
    renderChips();
  } catch {
    // Fallback to manual text mode if browser blocks clipboard read
    setInputMode('manual');
    urlsInput.focus();
  }
};

resetAllBtn.onclick = async () => {
  if (!confirm('Reset everything (URLs, results, and queue) for a fresh batch?')) return;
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
};

function updateUrlSummary() {
  const valid = parseUrls(urlsInput.value);
  const xN = valid.filter(u => /x\.com|twitter\.com|t\.co/i.test(u)).length;
  const liN = valid.filter(u => /linkedin\.com|lnkd\.in/i.test(u)).length;
  urlSummary.textContent = `${valid.length} valid (${xN} X, ${liN} LI)`;
}

function renderColPicker(containerId, colState, onChange) {
  const el = document.getElementById(containerId);
  el.innerHTML = '';
  ALL_COLUMNS.forEach((col) => {
    const label = document.createElement('label');
    label.className = 'col-chip';
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = !!colState[col.key];
    cb.onchange = () => {
      colState[col.key] = cb.checked;
      onChange();
    };
    label.appendChild(cb);
    label.appendChild(document.createTextNode(col.label));
    el.appendChild(label);
  });
}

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

  repollBtn.textContent = `🔄 Repoll Missing (${missingRows.length})`;
  repollBtn.disabled = state === 'running' || missingRows.length === 0;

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
    resultsBody.innerHTML = '<tr><td colspan="8" style="text-align:center; color:var(--sub); padding:20px;">No matching results.</td></tr>';
    return;
  }

  resultsBody.innerHTML = filtered.map(r => {
    if (r.isError) {
      return `<tr class="err-row"><td>${r.platform}</td><td colspan="6">${r.errorReason || r.name}</td><td><a class="ext-link" href="${r.url}" target="_blank">Open →</a></td></tr>`;
    }
    const cls = isRowMissingData(r) ? ' class="warn-row"' : '';
    return `<tr${cls}>
      <td>${r.platform}</td>
      <td>${r.name || '-'}</td>
      <td>${r.handle || '-'}</td>
      <td class="num">${r.likes || '0'}</td>
      <td class="num">${r.comments || '0'}</td>
      <td class="num">${r.reposts || '0'}</td>
      <td class="num">${r.views || '0'}</td>
      <td><a class="ext-link" href="${r.url}" target="_blank">Open →</a></td>
    </tr>`;
  }).join('');
}

function updateStatusBorder() {
  document.body.classList.remove('status-idle', 'status-running', 'status-done', 'status-error');
  const { errRows } = getPlatformRows();
  if (state === 'running' || state === 'paused') {
    document.body.classList.add('status-running'); // Yellow
  } else if (state === 'finished') {
    if (errRows.length > 0) {
      document.body.classList.add('status-error'); // Red
    } else if (results.length > 0) {
      document.body.classList.add('status-done'); // Green
    } else {
      document.body.classList.add('status-idle'); // Black
    }
  } else {
    document.body.classList.add('status-idle'); // Black
  }
}

function updateStateUI() {
  startBtn.disabled = state === 'running';
  startBtn.textContent = state === 'paused' ? '▶ Resume' : '▶ Start Scraping';
  pauseBtn.disabled = state !== 'running';
  stopBtn.disabled = state === 'idle' || state === 'stopped' || state === 'finished';
  const { missingRows } = getPlatformRows();
  repollBtn.disabled = state === 'running' || missingRows.length === 0;
  queueStat.textContent = `${currentIdx} / ${totalUrls}`;
  progressFill.style.width = totalUrls > 0 ? `${Math.round((currentIdx / totalUrls) * 100)}%` : '0%';
  updateStatusBorder();
}

function saveSettings() {
  const settings = {
    concurrency: Number(concurrencyEl.value) || 3,
    minDelay: Number(minDelayEl.value) || 1,
    maxDelay: Number(maxDelayEl.value) || 2,
    blockMedia: blockMediaEl.checked
  };
  api.storage.local.set({ settings, xCols, liCols });
}

// Event Listeners
urlsInput.addEventListener('input', () => {
  api.storage.local.set({ urlsText: urlsInput.value });
  updateUrlSummary();
  renderChips();
});

[concurrencyEl, minDelayEl, maxDelayEl, blockMediaEl].forEach(el => el.addEventListener('change', saveSettings));
[xHeaderEl, liHeaderEl, xUnderscoreEl, liUnderscoreEl].forEach(el => el.addEventListener('change', refreshOutputs));
searchInput.addEventListener('input', renderTable);
filterPlatform.addEventListener('change', renderTable);

document.getElementById('cleanBtn').onclick = () => {
  const cleaned = parseUrls(urlsInput.value).join('\n');
  urlsInput.value = cleaned;
  api.storage.local.set({ urlsText: cleaned });
  updateUrlSummary();
  renderChips();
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
};

startBtn.onclick = async () => {
  const valid = parseUrls(urlsInput.value);
  if (valid.length === 0) return alert('Paste at least one valid X or LinkedIn URL.');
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
  api.runtime.sendMessage({ action: 'repoll' });
};

pauseBtn.onclick = () => api.runtime.sendMessage({ action: 'pause' });
stopBtn.onclick = () => api.runtime.sendMessage({ action: 'stop' });

document.getElementById('clearResultsBtn').onclick = () => {
  if (!confirm('Clear all scraped results?')) return;
  results = [];
  currentIdx = 0;
  totalUrls = 0;
  state = 'idle';
  api.storage.local.set({ results: [], currentIndex: 0, state: 'idle' });
  refreshOutputs();
  updateStateUI();
};

function wireCopy(btnId, textarea) {
  const btn = document.getElementById(btnId);
  btn.onclick = async () => {
    if (!textarea.value) return;
    await navigator.clipboard.writeText(textarea.value);
    const orig = btn.textContent;
    btn.textContent = '✓ Copied!';
    setTimeout(() => btn.textContent = orig, 1500);
  };
}
wireCopy('copyXBtn', xPrintBox);
wireCopy('copyLiBtn', liPrintBox);

const today = () => new Date().toISOString().slice(0, 10);

document.getElementById('dlXCsvBtn').onclick = () => {
  const { xRows } = getPlatformRows();
  if (!xRows.length) return alert('No X results to export.');
  downloadFile(buildCsv(xRows, xCols), `xl_scraper_X_${today()}.csv`, 'text/csv;charset=utf-8;');
};
document.getElementById('dlXTxtBtn').onclick = () => {
  if (!xPrintBox.value) return alert('No X results to export.');
  downloadFile(xPrintBox.value, `xl_scraper_X_${today()}.txt`, 'text/plain;charset=utf-8;');
};
document.getElementById('dlLiCsvBtn').onclick = () => {
  const { liRows } = getPlatformRows();
  if (!liRows.length) return alert('No LinkedIn results to export.');
  downloadFile(buildCsv(liRows, liCols), `xl_scraper_LinkedIn_${today()}.csv`, 'text/csv;charset=utf-8;');
};
document.getElementById('dlLiTxtBtn').onclick = () => {
  if (!liPrintBox.value) return alert('No LinkedIn results to export.');
  downloadFile(liPrintBox.value, `xl_scraper_LinkedIn_${today()}.txt`, 'text/plain;charset=utf-8;');
};

document.getElementById('downloadBothBtn').onclick = () => {
  const fmt = document.getElementById('dualFormat').value;
  const { xRows, liRows } = getPlatformRows();
  if (!xRows.length && !liRows.length) return alert('No results to export yet.');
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
};

api.runtime.onMessage.addListener((m) => {
  if (m.type === 'progress') {
    state = 'running';
    currentIdx = m.current;
    totalUrls = m.total;
    if (m.results) results = m.results;
    updateStateUI();
    refreshOutputs();
  } else if (m.type === 'stateChanged') {
    state = m.state;
    if (m.results) results = m.results;
    updateStateUI();
    refreshOutputs();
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
  }
  if (d.xCols) xCols = { ...DEFAULT_X_COLS, ...d.xCols };
  if (d.liCols) liCols = { ...DEFAULT_LI_COLS, ...d.liCols };

  renderColPicker('xColPicker', xCols, () => { saveSettings(); refreshOutputs(); });
  renderColPicker('liColPicker', liCols, () => { saveSettings(); refreshOutputs(); });
  updateUrlSummary();
  setInputMode('chips');
  updateStateUI();
  refreshOutputs();
});
