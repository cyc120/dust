import { ICONS, QUESTION, GROUPS } from './memories-data.js?v=ch5-20261118';
import { readChapterFiveDetail } from './chapter-five-memories.js?v=ch5-20261118';
import { readChapterFourDetail } from './chapter-four-memories.js?v=cleanup-20261116';

const KEY = 'dust.memories.v1';
const FACT_PREFIX = 'dust.memory.fact.v1.';
const DAY = 24 * 60 * 60 * 1000;
const SEVEN_ROOMS = ['bedroom', 'hall', 'living', 'kitchen', 'balcony', 'parents', 'bath'];
const PROGRESS_FIELDS = ['rooms', 'roomLines', 'lines', 'words'];
const ITEMS = GROUPS.flatMap((group, groupIndex) => group.items.map(item => ({ ...item, _group: group, _groupIndex: groupIndex })));
const BY_ID = new Map(ITEMS.map(item => [item.id, item]));
ITEMS.forEach((item, index) => { item._index = index + 1; });
const TOTAL = ITEMS.length;

function blank() {
  return { v: 1, unlocked: Object.create(null), read: Object.create(null), lineTimes: Object.create(null), rooms: [], roomLines: [], lines: [], words: [], unread: false, lastSeen: 0 };
}

function timestamp(value) {
  const time = Number(value);
  return Number.isFinite(time) && time > 0 ? time : 0;
}

function validProgress(field, value) {
  if (typeof value !== 'string') return false;
  if (field === 'lines') return value.length > 0;
  if (field === 'words') return value === 'window' || value === 'alley';
  return SEVEN_ROOMS.includes(value);
}

function merge(data, incoming) {
  for (const [id, time] of Object.entries(incoming.unlocked)) {
    data.unlocked[id] = data.unlocked[id] ? Math.min(data.unlocked[id], time) : time;
  }
  for (const [id, time] of Object.entries(incoming.read)) {
    data.read[id] = Math.max(data.read[id] || 0, time);
  }
  for (const [line, time] of Object.entries(incoming.lineTimes)) {
    data.lineTimes[line] = Math.max(data.lineTimes[line] || 0, time);
  }
  for (const field of PROGRESS_FIELDS) {
    const values = [...new Set([...data[field], ...incoming[field]])];
    if (field === 'lines') {
      values.sort((a, b) => (data.lineTimes[a] || 0) - (data.lineTimes[b] || 0) || a.localeCompare(b));
      data.lines = values.slice(-80);
      // Keep only the current window in memory. Persisted per-line facts
      // remain available to recover a damaged or stale shared index.
      for (let i = 0; i < values.length - data.lines.length; i++) delete data.lineTimes[values[i]];
    } else data[field] = values.sort();
  }
  data.lastSeen = Math.max(data.lastSeen, incoming.lastSeen);
  data.unread = ITEMS.some(item => data.unlocked[item.id] && !data.read[item.id]);
  return data;
}

function normalize(value) {
  const data = blank();
  if (!value || value.v !== 1 || !value.unlocked || typeof value.unlocked !== 'object' || Array.isArray(value.unlocked)) return data;
  for (const field of ['unlocked', 'read']) {
    const entries = value[field];
    if (!entries || typeof entries !== 'object' || Array.isArray(entries)) continue;
    for (const [id, time] of Object.entries(entries)) {
      const at = timestamp(time);
      if (id && at) data[field][id] = at;
    }
  }
  // An old read snapshot only acknowledges the IDs that snapshot contained.
  if (!Object.hasOwn(value, 'read') && !value.unread) Object.assign(data.read, data.unlocked);
  for (const field of PROGRESS_FIELDS) {
    data[field] = Array.isArray(value[field]) ? value[field].filter(item => validProgress(field, item)) : [];
  }
  for (const [index, line] of data.lines.entries()) {
    data.lineTimes[line] = timestamp(value.lineTimes?.[line]) || index + 1;
  }
  data.lastSeen = timestamp(value.lastSeen);
  return merge(blank(), data);
}

function parse(value) {
  try { return normalize(JSON.parse(value)); } catch { return blank(); }
}

function read() {
  let data = blank();
  const facts = blank();
  try {
    data = parse(localStorage.getItem(KEY));
    const length = localStorage.length;
    for (let index = 0; index < length; index++) {
      const key = localStorage.key(index);
      if (!key?.startsWith(FACT_PREFIX)) continue;
      try {
        const decoded = JSON.parse(decodeURIComponent(key.slice(FACT_PREFIX.length)));
        if (!Array.isArray(decoded) || decoded.length !== 2) continue;
        const [field, value] = decoded;
        const at = timestamp(localStorage.getItem(key));
        if (!at || typeof value !== 'string' || !value) continue;
        if (field === 'unlocked' || field === 'read') facts[field][value] = at;
        else if (PROGRESS_FIELDS.includes(field) && validProgress(field, value)) {
          facts[field].push(value);
          if (field === 'lines') facts.lineTimes[value] = at;
        }
      } catch { /* Decode each fact independently. */ }
    }
  } catch { /* Keep the current page usable when storage is unavailable. */ }
  return merge(data, facts);
}

function writeFact(field, value, time) {
  try {
    const key = FACT_PREFIX + encodeURIComponent(JSON.stringify([field, value]));
    const existing = timestamp(localStorage.getItem(key));
    let at = existing || time;
    if (field === 'unlocked' && existing) at = Math.min(existing, time);
    if (field === 'read' || field === 'lines') at = Math.max(existing, time);
    if (at !== existing) localStorage.setItem(key, String(at));
  } catch { /* The shared index remains a second persistence path. */ }
}

function persist(data) {
  merge(data, read());
  writeSnapshot(data);
}

// Call only after merging storage in the same synchronous operation.
function writeSnapshot(data) {
  for (const field of ['unlocked', 'read']) {
    for (const [id, at] of Object.entries(data[field])) writeFact(field, id, at);
  }
  const now = Date.now();
  for (const field of PROGRESS_FIELDS) {
    for (const value of data[field]) writeFact(field, value, field === 'lines' ? data.lineTimes[value] : now);
  }
  const record = {
    ...data,
    unlocked: Object.fromEntries(Object.entries(data.unlocked).sort(([a], [b]) => a.localeCompare(b))),
    read: Object.fromEntries(Object.entries(data.read).sort(([a], [b]) => a.localeCompare(b))),
    lineTimes: Object.fromEntries(data.lines.map(line => [line, data.lineTimes[line]])),
  };
  try {
    const json = JSON.stringify(record);
    if (localStorage.getItem(KEY) !== json) localStorage.setItem(KEY, json);
  } catch { /* Durable facts can rebuild an unavailable or damaged index. */ }
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
}

function paletteClass(char) {
  return { '#': 'dm-px-ink', o: 'dm-px-gold', '+': 'dm-px-light' }[char] || '';
}

function iconSVG(id, { size = 32, masked = false } = {}) {
  const rows = masked ? QUESTION : ICONS[id];
  if (!rows) return '';
  const rects = [];
  rows.forEach((row, y) => {
    for (let x = 0; x < Math.min(16, row.length); x += 1) {
      const cls = paletteClass(row.charAt(x));
      if (cls) rects.push(`<rect x="${x}" y="${y}" width="1" height="1" class="${cls}"/>`);
    }
  });
  return `<svg viewBox="0 0 16 16" width="${size}" height="${size}" shape-rendering="crispEdges" aria-hidden="true">${rects.join('')}</svg>`;
}

function chapterDone(chapter) {
  const key = chapter === 1 ? 'dust.chapter.one.v2' : 'dust.chapter.two.v1';
  try {
    const value = JSON.parse(localStorage.getItem(key) || 'null');
    return !!value?.completed;
  } catch { return false; }
}

export function initMemories(options = {}) {
  if (window.__dustMemoriesInstance) return window.__dustMemoriesInstance;
  const data = read();
  let open = false;
  let detailId = null;
  let listScroll = 0;
  let lastFocus = null;
  let toastTimer = null;
  let toastCooling = false;
  let chimeContext = null;
  let renderedUnlocks = '';
  let renderedDetailSignature = '';
  const toastQueue = [];

  function chime() {
    if (typeof options.isMuted === 'function' && options.isMuted()) return;
    if (typeof options.playChime === 'function') {
      options.playChime();
      return;
    }
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    try {
      chimeContext ??= new Audio();
      const context = chimeContext;
      if (context.state === 'suspended') context.resume().catch(() => {});
      const start = context.currentTime + 0.02;
      const master = context.createGain();
      master.connect(context.destination);
      [[1568, .07, 0, 1.05], [3136, .016, 0, .5], [2349, .05, .16, .85]].forEach(([freq, peak, delay, tail]) => {
        const at = start + delay;
        const osc = context.createOscillator();
        const gain = context.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(.0001, at);
        gain.gain.exponentialRampToValueAtTime(peak, at + .015);
        gain.gain.exponentialRampToValueAtTime(.0001, at + tail);
        osc.connect(gain);
        gain.connect(master);
        osc.start(at);
        osc.stop(at + tail + .05);
        osc.onended = () => { osc.disconnect(); gain.disconnect(); };
      });
      setTimeout(() => master.disconnect(), 2000);
    } catch { /* 音频受限时依旧保留文字提示 */ }
  }

  const overlay = document.createElement('div');
  overlay.id = 'dust-memories';
  overlay.hidden = true;
  overlay.innerHTML = `
    <button class="dm-close" type="button" aria-label="收起尘走过">收起 ×</button>
    <div class="dm-shell" role="dialog" aria-modal="true" aria-label="尘走过，风记住的痕迹">
      <header class="dm-head">
        <div class="dm-ornament" aria-hidden="true"></div>
        <div class="dm-title-row"><span class="dm-rule" aria-hidden="true"></span><h2>尘走过</h2><span class="dm-rule" aria-hidden="true"></span></div>
        <p class="dm-count"></p>
        <div class="dm-progress" aria-hidden="true"></div>
      </header>
      <div class="dm-list-view">
        <div class="dm-groups"></div>
        <p class="dm-foot">${TOTAL}道痕迹，都是走过的地方。<i></i>风会记得你停下来的地方。</p>
      </div>
      <div class="dm-detail-view" hidden>
        <button class="dm-back" type="button">← 回到全部痕迹</button>
        <div class="dm-detail-body"></div>
      </div>
    </div>`;
  document.body.append(overlay);

  const toast = document.createElement('div');
  toast.id = 'dust-memory-toast';
  toast.setAttribute('role', 'status');
  toast.setAttribute('aria-live', 'polite');
  document.body.append(toast);

  const shell = overlay.querySelector('.dm-shell');
  const closeBtn = overlay.querySelector('.dm-close');
  const countEl = overlay.querySelector('.dm-count');
  const progressEl = overlay.querySelector('.dm-progress');
  const groupsEl = overlay.querySelector('.dm-groups');
  const listView = overlay.querySelector('.dm-list-view');
  const detailView = overlay.querySelector('.dm-detail-view');
  const detailBody = overlay.querySelector('.dm-detail-body');
  const backBtn = overlay.querySelector('.dm-back');

  const isUnlocked = id => !!data.unlocked[id];
  const isMasked = item => item.hidden && !isUnlocked(item.id);
  const unlockedCount = () => ITEMS.filter(item => isUnlocked(item.id)).length;
  const unlockSignature = () => ITEMS.filter(item => isUnlocked(item.id)).map(item => item.id).join('|');

  function status(item) {
    if (isMasked(item)) return '风还没有说';
    if (!isUnlocked(item.id)) return '还没有被这阵风经过';
    return item.hidden ? '风的私语' : '已记得';
  }

  function shortName(item) {
    return isMasked(item) ? '风还没有说出口' : item.name;
  }

  function updateBadge() {
    document.querySelectorAll('.memories-dot').forEach(dot => dot.classList.toggle('is-on', !!data.unread));
  }

  function updateCounters() {
    const count = unlockedCount();
    document.querySelectorAll('[data-memory-count]').forEach(el => { el.textContent = String(count); });
    document.querySelectorAll('[data-memory-total]').forEach(el => { el.textContent = String(TOTAL); });
  }

  function toastName(name) {
    toastQueue.push(name);
    pumpToast();
  }

  function pumpToast() {
    if (toastTimer || toastCooling || !toastQueue.length || open) return;
    const name = toastQueue.shift();
    const dot = document.createElement('i');
    dot.setAttribute('aria-hidden', 'true');
    const label = document.createElement('span');
    label.textContent = '尘走过';
    const text = document.createElement('em');
    text.textContent = name;
    toast.replaceChildren(dot, label, text);
    toast.classList.add('is-visible');
    chime();
    toastTimer = setTimeout(() => {
      toast.classList.remove('is-visible');
      toastCooling = true;
      toastTimer = setTimeout(() => {
        toastTimer = null;
        toastCooling = false;
        pumpToast();
      }, 460);
    }, 2700);
  }

  function recordUnlock(id) {
    if (data.unlocked[id]) return false;
    data.unlocked[id] = Date.now();
    if (open && !document.hidden) data.read[id] = data.unlocked[id];
    else data.unread = true;
    return true;
  }

  function unlock(id, { silent = false } = {}) {
    const item = BY_ID.get(id);
    if (!item) return false;
    merge(data, read());
    const added = recordUnlock(id);
    if (added) {
      writeSnapshot(data);
      if (!silent && !open) toastName(item.name);
    }
    refreshBook();
    return added;
  }

  function noteRoom(room) {
    if (!SEVEN_ROOMS.includes(room) || data.rooms.includes(room)) return;
    data.rooms.push(room);
    persist(data);
    if (SEVEN_ROOMS.every(r => data.rooms.includes(r))) unlock('seven');
  }

  function noteRoomLine(room, text) {
    let changed = false;
    if (SEVEN_ROOMS.includes(room) && !data.roomLines.includes(room)) {
      data.roomLines.push(room);
      changed = true;
    }
    if (text && !data.lines.includes(text)) {
      data.lines.push(text);
      data.lineTimes[text] = Math.max(Date.now(), ...data.lines.map(line => data.lineTimes[line] || 0)) + 0.001;
      changed = true;
    }
    if (!changed) return;
    persist(data);
    if (SEVEN_ROOMS.every(r => data.roomLines.includes(r))) unlock('rooms');
    if (data.lines.length >= 20) unlock('listen');
  }

  function noteWord(word) {
    if (word !== 'window' && word !== 'alley') return;
    if (!data.words.includes(word)) {
      data.words.push(word);
      persist(data);
    }
    if (data.words.includes('window') && data.words.includes('alley')) unlock('words');
  }

  function noteChapterComplete() {
    if (chapterDone(1) && chapterDone(2)) unlock('twoHomes');
  }

  function cardHTML(item) {
    const masked = isMasked(item);
    const lit = isUnlocked(item.id);
    return `<button class="dm-card${lit ? ' is-unlocked' : ''}" type="button" data-id="${item.id}" aria-label="${escapeHTML(shortName(item))}，${escapeHTML(status(item))}">
      <span class="dm-icon${lit ? '' : ' is-locked'}">${iconSVG(item.id, { masked })}</span>
      <span class="dm-card-text">
        <span class="dm-name${masked ? ' is-masked' : ''}">${escapeHTML(shortName(item))}</span>
        <span class="dm-meta"><i class="${lit ? 'is-lit' : ''}"></i>${escapeHTML(status(item))}</span>
      </span>
    </button>`;
  }

  function renderList() {
    renderedUnlocks = unlockSignature();
    const count = unlockedCount();
    countEl.innerHTML = `<b>${count}</b> 道痕迹已留下<i></i><span>${TOTAL - count}</span> 道还在风里`;
    progressEl.innerHTML = ITEMS.map(item => `<i class="${isUnlocked(item.id) ? 'is-lit' : ''}"></i>`).join('');
    groupsEl.innerHTML = GROUPS.map((group, groupIndex) => {
      const lit = group.items.filter(item => isUnlocked(item.id)).length;
      return `<section class="dm-group">
        <div class="dm-group-head">
          <span class="dm-index">${String(groupIndex + 1).padStart(2, '0')}</span>
          <h3>${escapeHTML(group.title)}</h3>
          <span class="dm-group-rule" aria-hidden="true"></span>
          <span class="dm-group-count">${lit} / ${group.items.length}</span>
        </div>
        <p class="dm-group-desc">${escapeHTML(group.desc)}</p>
        <div class="dm-cards">${group.items.map(cardHTML).join('')}</div>
      </section>`;
    }).join('');
    updateCounters();
    updateBadge();
  }

  function renderDetail(id) {
    const item = BY_ID.get(id);
    if (!item) return;
    const masked = isMasked(item);
    const lit = isUnlocked(item.id);
    const detail = memoryDetail(id);
    renderedDetailSignature = detailSignature(id, detail);
    let line = `“${detail?.description || item.line}”`;
    let how = detail?.encounter || item.how;
    if (masked) {
      line = '风还没有把这件事说出来。';
      how = '风还没有把这件事说出来。';
    } else if (!lit) {
      line = '还没有被这阵风经过。';
      how = '这道痕迹还藏在路上。';
    }
    const litStatus = item.hidden ? '风的私语 · 已记得' : '已记得';
    detailBody.innerHTML = `<div class="dm-detail">
      <div class="dm-preview-wrap">
        <div class="dm-preview${lit ? '' : ' is-locked'}">${iconSVG(item.id, { size: 192, masked })}</div>
        <label class="dm-grid-toggle"><input type="checkbox" checked><span>显示网格</span></label>
        <span class="dm-preview-size">16 × 16</span>
      </div>
      <div class="dm-detail-copy">
        <p class="dm-kicker">第 ${String(item._index).padStart(2, '0')} 道 · ${escapeHTML(item._group.title)}</p>
        <h3>${escapeHTML(masked ? '风还没有把这件事说出来' : item.name)}</h3>
        <p class="dm-line${masked ? ' is-masked' : ''}">${escapeHTML(line)}</p>
        <div class="dm-how"><span>怎么遇见</span><p>${escapeHTML(how)}</p></div>
        <div class="dm-detail-meta">
          <span class="dm-badge${lit ? ' is-lit' : ''}">${escapeHTML(masked ? '风还没有说' : lit ? litStatus : '还没有被这阵风经过')}</span>
          <span class="dm-key"><i class="dm-swatch is-ink"></i>世界<i class="dm-swatch is-gold"></i>被记住的部分</span>
        </div>
      </div>
    </div>`;
    detailBody.querySelector('.dm-grid-toggle input').addEventListener('change', event => {
      detailBody.querySelector('.dm-preview').classList.toggle('no-grid', !event.target.checked);
    });
    detailView.hidden = false;
    listView.hidden = true;
    shell.scrollTop = 0;
  }

  function openDetail(id) {
    detailId = id;
    listScroll = shell.scrollTop;
    renderDetail(id);
    backBtn.focus({ preventScroll: true });
  }

  function memoryDetail(id) {
    let detail = null;
    try { detail = options.detailFor?.(id); } catch { /* A chapter provider may still be initializing. */ }
    return detail || readChapterFiveDetail(id) || readChapterFourDetail(id);
  }

  function detailSignature(id, detail = memoryDetail(id)) {
    return JSON.stringify([isUnlocked(id), detail?.description, detail?.encounter, detail?.signature]);
  }

  function refreshBook() {
    updateCounters();
    updateBadge();
    if (!open) return;
    const listChanged = renderedUnlocks !== unlockSignature();
    const detailChanged = detailId && renderedDetailSignature !== detailSignature(detailId);
    if (!listChanged && !detailChanged) return;
    const scroll = shell.scrollTop;
    const focusedCard = document.activeElement?.closest?.('.dm-card')?.dataset.id;
    if (listChanged) renderList();
    if (detailChanged) {
      const toggle = detailBody.querySelector('.dm-grid-toggle input');
      const grid = toggle?.checked ?? true;
      const focusedToggle = document.activeElement === toggle;
      renderDetail(detailId);
      const nextToggle = detailBody.querySelector('.dm-grid-toggle input');
      nextToggle.checked = grid;
      detailBody.querySelector('.dm-preview').classList.toggle('no-grid', !grid);
      if (focusedToggle) nextToggle.focus({ preventScroll: true });
    } else if (!detailId && focusedCard) {
      groupsEl.querySelector(`[data-id="${focusedCard}"]`)?.focus({ preventScroll: true });
    }
    shell.scrollTop = scroll;
  }

  function backToList() {
    const id = detailId;
    detailId = null;
    detailView.hidden = true;
    listView.hidden = false;
    shell.scrollTop = listScroll;
    const card = id ? groupsEl.querySelector(`[data-id="${id}"]`) : null;
    if (card) card.focus({ preventScroll: true });
    else closeBtn.focus({ preventScroll: true });
  }

  function openBook() {
    if (open) return;
    merge(data, read());
    open = true;
    lastFocus = document.activeElement;
    detailId = null;
    listView.hidden = false;
    detailView.hidden = true;
    overlay.hidden = false;
    document.body.classList.add('dm-open');
    markRead();
    writeSnapshot(data);
    renderList();
    shell.scrollTop = 0;
    if (typeof options.onOpen === 'function') options.onOpen();
    closeBtn.focus({ preventScroll: true });
  }

  function closeBook() {
    if (!open) return;
    open = false;
    overlay.hidden = true;
    document.body.classList.remove('dm-open');
    const restore = typeof options.onClose === 'function' ? options.onClose() : undefined;
    if (restore !== false && lastFocus && typeof lastFocus.focus === 'function' && document.contains(lastFocus)) {
      lastFocus.focus({ preventScroll: true });
    }
    lastFocus = null;
  }

  closeBtn.addEventListener('click', closeBook);
  overlay.addEventListener('click', event => { if (event.target === overlay) closeBook(); });
  backBtn.addEventListener('click', backToList);
  groupsEl.addEventListener('click', event => {
    const card = event.target.closest('.dm-card');
    if (card) openDetail(card.dataset.id);
  });
  window.addEventListener('keydown', event => {
    if (!open) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      if (detailId) backToList();
      else closeBook();
    }
    if (event.key === 'Tab') return;
    event.stopImmediatePropagation();
  }, true);
  overlay.addEventListener('keydown', event => {
    if (event.key !== 'Tab') return;
    const nodes = [...overlay.querySelectorAll('button, input, [href], [tabindex]:not([tabindex="-1"])')].filter(node => !node.disabled && node.offsetParent !== null);
    if (!nodes.length) return;
    const first = nodes[0];
    const last = nodes[nodes.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  });

  document.querySelectorAll('[data-memories-open]').forEach(button => {
    button.addEventListener('click', openBook);
  });

  function markRead() {
    for (const item of ITEMS) {
      if (data.unlocked[item.id] && !data.read[item.id]) data.read[item.id] = Date.now();
    }
    data.unread = false;
  }

  function syncShared(incoming = null) {
    merge(data, read());
    if (incoming) merge(data, incoming);
    // Derive the complete set before publishing. Other tabs should not
    // have to process an intermediate index for each new achievement.
    if (SEVEN_ROOMS.every(room => data.rooms.includes(room))) recordUnlock('seven');
    if (SEVEN_ROOMS.every(room => data.roomLines.includes(room))) recordUnlock('rooms');
    if (data.lines.length >= 20) recordUnlock('listen');
    if (data.words.includes('window') && data.words.includes('alley')) recordUnlock('words');
    if (chapterDone(1) && chapterDone(2)) recordUnlock('twoHomes');
    if (open && !document.hidden) markRead();
    writeSnapshot(data);
    refreshBook();
  }

  window.addEventListener('storage', event => {
    if (event.storageArea && event.storageArea !== localStorage) return;
    if (event.key === KEY) syncShared(parse(event.newValue));
    else if (event.key === null || event.key?.startsWith(FACT_PREFIX)) syncShared();
    else if (event.key?.startsWith('dust.memory.evidence.v1.')) refreshBook();
  });

  let clock = null;
  function startClock() {
    if (clock !== null) return;
    clock = setInterval(() => {
      data.lastSeen = Date.now();
      syncShared();
    }, 60000);
  }
  window.addEventListener('pagehide', () => {
    data.lastSeen = Date.now();
    persist(data);
    clearInterval(clock);
    clock = null;
  });
  window.addEventListener('pageshow', () => {
    syncShared();
    startClock();
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) syncShared();
  });

  const now = Date.now();
  if (data.lastSeen && now - data.lastSeen > DAY) unlock('remembered', { silent: true });
  data.lastSeen = now;
  syncShared();
  startClock();

  const api = {
    unlock,
    noteRoom,
    noteRoomLine,
    noteWord,
    noteMapRoute: () => unlock('route'),
    noteRevisit: () => unlock('back'),
    noteChapterComplete,
    open: openBook,
    close: closeBook,
    refresh: refreshBook,
    snapshot: () => ({
      unlocked: Object.keys(data.unlocked),
      count: unlockedCount(),
      total: TOTAL,
      rooms: data.rooms.slice(),
      roomLines: data.roomLines.slice(),
      lines: data.lines.length,
      words: data.words.slice(),
      unread: data.unread,
    }),
  };
  window.__dustMemoriesInstance = api;
  window.__dustMemories = { snapshot: api.snapshot, open: api.open, close: api.close };
  return api;
}
