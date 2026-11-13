import { ACTS, EXTRA_MEMORIES, HEART_LINE } from './chapter-three-story.js?v=pacing-20261113';
import { ChapterThreeSound } from './chapter-three-sound.js?v=full-audit-20261112';
import { drawThreeScene } from './chapter-three-scenes.js?v=contact-20261113';
import { positionHotspots } from './chapter-three-ui.js?v=chapter-three-continuity-20261112';
import { COLLIDERS } from './chapter-three-geometry.js?v=full-audit-20261112';
import { initMemories } from './memories.js?v=memories-sync-20261113';

const $ = id => document.getElementById(id);
const canvas = $('home-world');
const ctx = canvas.getContext('2d', { alpha: false });
const W = 768, H = 432, KEY = 'dust.chapter.three.v1';
const nums = ['一', '二', '三', '四', '五', '六'];
const BOUNDS = { left: 24, right: 744, top: 24, bottom: 406 };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const momentKey = (a, m) => `${a.id}:${m.id}`;
const MOMENT_KEYS = new Set(ACTS.flatMap(a => a.moments.map(m => momentKey(a, m))));
const MOMENT_BY_KEY = new Map(ACTS.flatMap(a => a.moments.map(m => [momentKey(a, m), { act: a, moment: m }])));
const ALL_KEYS = new Set([...MOMENT_KEYS, ...Object.keys(EXTRA_MEMORIES)]);
const WAIT_RATE = 5;
const MOMENT_MEMORIES = {
  'act1:pack': 'suitcase',
  'act1:marks': 'lastMark',
  'act3:outlet': 'firstKey',
  'act3:bunk': 'bunkBar',
  'act4:lamp': 'lampIn',
  'act4:alarm': 'alarmThree',
  'act5:coat': 'wetCoat',
};
const PANEL_MEMORIES = { 'home-station': 'platform', 'hard-seat-night': 'sealedWindow', 'city-bus': 'rightStop' };
const CALL_MOMENTS = ['act5:phone', 'act5:confide', 'act5:meal'];
const WIND = [[3, 1.4], [13, -1.2], [2.6, 1.5], [1, -1], [-2, 1.6], [5, -1.2]];
const GUST = [[34, -7], [50, -4], [30, -8], [24, -6], [28, -3], [38, -8]];
const TRANSITION_TIME = [3.6, 2.8, 3, 3, 3.2, 3.6];
const WIND_LABEL = ['窗缝 · 有风', '草原 · 晨风', '走廊 · 穿堂风', '门框 · 夜风', '窗外 · 雨风', '门口 · 晨风'];
const PHASE_TIME = {
  0: { night: '初秋 · 离家前一晚', morning: '初秋 · 出发日清晨' },
  3: { night: '夜里 · 23:10', morning: '次晨 · 07:10', weekend: '周末 · 10:20' },
};
const TRAVEL_LOCATION = {
  station: { place: '小镇车站', time: '出发日 · 进站口' },
  train: { place: '硬座车厢', time: '夜里 · 途中' },
  arrival: { place: '车站广场', time: '次日清晨 · 候车' },
  bus: { place: '首班公交', time: '清晨 · 去学校' },
  checkin: { place: '校门与值班处', time: '上午 · 报到' },
  stairs: { place: '宿舍楼', time: '上午 · 三楼' },
};
const q = new URLSearchParams(location.search);
const PREVIEW = q.has('act') || q.has('ending');
const SAVE_VERSION = 2;
const eventAt = (moment, index) => Number.isFinite(moment.at) ? Math.max(0, moment.at) : 4 + index * 14;
const advanceAt = act => Number.isFinite(act.advanceAt) ? Math.max(0, act.advanceAt)
  : Math.max(0, ...act.moments.map(eventAt)) + 12;
const initialPhase = index => ACTS[index].phase || (index === 0 || index === 3 ? 'night' : index === 4 ? 'evening' : index === 2 ? 'day' : 'morning');
const gazeDuration = () => Number(ACTS[1].gazeDuration) || 60;
const qualified = (act, id) => id.includes(':') ? id : `${act.id}:${id}`;
const validKeys = values => Array.isArray(values) ? values.filter(key => MOMENT_KEYS.has(key)) : [];
function flagsFor(occurred, untilAct) {
  const flags = {};
  const last = clamp(untilAct, 0, ACTS.length - 1);
  for (let index = 0; index <= last; index++) {
    const act = ACTS[index];
    Object.assign(flags, act.initialEffects || act.initialFlags || {});
    for (const moment of act.moments) {
      if (occurred.has(momentKey(act, moment))) Object.assign(flags, moment.effects || {});
    }
    if (index < last) Object.assign(flags, act.leave?.effects || {});
  }
  return flags;
}
function validContinuation(value, actIndex) {
  if (!value || typeof value !== 'object') return null;
  let lines;
  if (value.kind === 'panel') {
    const panel = (ACTS[actIndex].outroPanels || []).find(item => item.id === value.panelId);
    if (!panel) return null;
    lines = panel.lines;
  } else if (value.kind === 'heart' && actIndex === 1) lines = ACTS[1].heart.lines;
  else if (value.kind === 'story') {
    const moment = ACTS[actIndex].moments.find(item => item.id === value.momentId);
    if (!moment) return null;
    lines = moment.lines;
  }
  else return null;
  if (!Array.isArray(lines) || !lines.length) return null;
  return {
    kind: value.kind,
    ...(value.kind === 'panel' ? { panelId: value.panelId } : {}),
    ...(value.kind === 'story' ? { momentId: value.momentId } : {}),
    index: clamp(Number.isInteger(value.index) ? value.index : 0, 0, lines.length - 1),
    elapsed: Number.isFinite(value.elapsed) ? clamp(value.elapsed, 0, 3600) : 0,
  };
}
function migrateSave(value) {
  if (!value || !Number.isInteger(value.act) || value.act < 0 || value.act >= ACTS.length) return null;
  const witnessed = Array.isArray(value.witnessed) ? value.witnessed.filter(key => ALL_KEYS.has(key)) : [];
  const legacy = value.version !== SAVE_VERSION;
  const occurred = new Set(legacy ? validKeys(witnessed) : validKeys(value.occurred));
  if (legacy) for (let i = 0; i < value.act; i++) {
    for (const moment of ACTS[i].moments) occurred.add(momentKey(ACTS[i], moment));
  }
  let phase = initialPhase(value.act);
  for (const moment of [...ACTS[value.act].moments].sort((a, b) => eventAt(a, 0) - eventAt(b, 0))) {
    if (occurred.has(momentKey(ACTS[value.act], moment)) && moment.phase) phase = moment.phase;
  }
  let actTime = Number.isFinite(Number(value.actTime)) ? Math.max(0, Number(value.actTime)) : 0;
  if (legacy && ACTS[value.act].moments.every(moment => occurred.has(momentKey(ACTS[value.act], moment)))) {
    actTime = Math.max(actTime, advanceAt(ACTS[value.act]));
  }
  const continuation = legacy ? null : validContinuation(value.continuation, value.act);
  const sceneFlags = { ...(legacy ? {} : value.sceneFlags || {}), ...flagsFor(occurred, value.act) };
  if (continuation?.kind === 'panel' || (value.completed && value.act === ACTS.length - 1)) {
    Object.assign(sceneFlags, ACTS[value.act].leave?.effects || {});
  }
  return {
    ...value, version: SAVE_VERSION, witnessed, occurred: [...occurred],
    missed: legacy ? [...occurred].filter(key => !witnessed.includes(key)) : validKeys(value.missed),
    acknowledged: validKeys(value.acknowledged), heard: legacy ? validKeys(witnessed) : validKeys(value.heard),
    restedPhases: legacy ? [...occurred].filter(key => ACTS.flatMap(a => a.moments.map(m => ({ a, m }))).some(({ a, m }) => m.restRequired && momentKey(a, m) === key)) : validKeys(value.restedPhases), actTime,
    sceneFlags, continuation,
    phase,
    completed: !!value.completed && value.act === ACTS.length - 1,
    gazeComplete: legacy ? !!value.heartSeen : !!value.gazeComplete,
    gazeTime: Math.max(0, Math.min(gazeDuration(), Number(value.gazeTime) || 0)),
    gazeActive: !legacy && !!value.gazeActive,
  };
}

let saved = null;
try {
  saved = migrateSave(JSON.parse(localStorage.getItem(KEY)));
} catch { /* A broken save should never keep the page from opening. */ }

const s = {
  started: false,
  act: 0,
  unlocked: 0,
  actTime: 0,
  world: 0,
  ambientIndex: 0,
  paused: false,
  menu: false,
  memoriesOpen: false,
  completed: false,
  heartSeen: !!(saved?.heartSeen || saved?.witnessed?.includes('heart')),
  muted: saved?.muted ?? false,
  witnessed: new Set(saved?.witnessed || []),
  occurred: new Set(),
  missed: new Set(),
  acknowledged: new Set(),
  heard: new Set(),
  restedPhases: new Set(),
  phaseRestPending: null,
  sceneFlags: {},
  phase: initialPhase(0),
  replaying: false,
  replayMain: null,
  previewing: PREVIEW,
  gaze: null,
  gazeTime: 0,
  gazeComplete: false,
  attention: null,
  panel: null,
  transition: null,
  dialogue: null,
  pendingOpening: null,
  auto: null,
  gust: 0,
  trail: [],
  toastTime: 0,
  poemTime: 0,
  poemText: '',
};
const dust = { x: ACTS[0].start.x, y: ACTS[0].start.y, vx: 0, vy: 0 };
const keys = new Set();
const pointer = { active: false, id: null, x: 0, y: 0 };
const stick = { active: false, id: null, x: 0, y: 0, mag: 0 };

let audio = null;
let last = performance.now();
let saveClock = 0;
let hotspotSignature = '';
let memories = null;
let memoryWasPlaying = false;
const hotNodes = new Map();
const gazeEnd = document.createElement('button');
gazeEnd.id = 'home-gaze-end';
gazeEnd.className = 'ch3-gaze-end';
gazeEnd.type = 'button';
gazeEnd.hidden = true;
gazeEnd.textContent = '让这一刻停在这里';
gazeEnd.addEventListener('click', () => endGaze());
$('home-stage').append(gazeEnd);
const returnMain = document.createElement('button');
returnMain.id = 'home-return-main';
returnMain.className = 'ch3-return-main';
returnMain.type = 'button';
returnMain.hidden = true;
returnMain.textContent = '返回主线进度';
returnMain.addEventListener('click', () => leaveReplay());
document.querySelector('.home-pause-bottom').prepend(returnMain);

const endingOpen = () => !$('home-ending').hidden;
const playing = () => s.started && !s.paused && !s.menu && !s.memoriesOpen && !s.transition && !endingOpen();
const currentAct = () => ACTS[s.act];
const remaining = (index = s.act) => ACTS[index].moments.filter(m => !s.occurred.has(momentKey(ACTS[index], m))).length;
const readyToAdvance = () => s.act === 1 ? s.gazeComplete : s.actTime >= advanceAt(currentAct()) && remaining() === 0;
const lineTime = line => Math.max(2.8, 1.2 + (line.text?.length || 0) * 0.16);

function focus() { canvas.focus({ preventScroll: true }); }

function clearInput() {
  keys.clear();
  pointer.active = false; pointer.id = null;
  stick.active = false; stick.id = null; stick.x = stick.y = stick.mag = 0;
  $('home-stick-knob').style.transform = '';
  s.auto = null;
  s.gust = 0;
}

function progressRecord() {
  return {
    version: SAVE_VERSION, act: s.act, unlocked: s.unlocked,
    witnessed: [...s.witnessed], heartSeen: s.heartSeen,
    dust: { x: +dust.x.toFixed(1), y: +dust.y.toFixed(1) },
    completed: s.completed, muted: s.muted, actTime: +s.actTime.toFixed(2),
    occurred: [...s.occurred], missed: [...s.missed], acknowledged: [...s.acknowledged], heard: [...s.heard], restedPhases: [...s.restedPhases],
    sceneFlags: { ...s.sceneFlags }, phase: s.phase,
    gazeComplete: s.gazeComplete, gazeTime: s.gazeTime, gazeActive: !!s.gaze,
    continuation: s.dialogue?.kind === 'panel' && s.panel ? {
      kind: 'panel', panelId: s.panel.id, index: s.dialogue.index, elapsed: s.dialogue.elapsed,
    } : s.dialogue?.kind === 'heart' ? {
      kind: 'heart', index: s.dialogue.index, elapsed: s.dialogue.elapsed,
    } : s.dialogue?.kind === 'story' ? {
      kind: 'story', momentId: s.dialogue.key.split(':')[1], index: s.dialogue.index, elapsed: s.dialogue.elapsed,
    } : null,
    savedAt: Date.now(),
  };
}
function save() {
  if (!s.started || PREVIEW || s.previewing) return;
  try {
    const record = s.replaying && s.replayMain ? {
      ...s.replayMain.record, witnessed: [...s.witnessed],
      heartSeen: s.witnessed.has('heart'), muted: s.muted, savedAt: Date.now(),
    } : progressRecord();
    localStorage.setItem(KEY, JSON.stringify(record));
  } catch { /* Storage can be full or unavailable; the chapter keeps running. */ }
}

function restoreProgress(record) {
  s.act = record.act;
  s.unlocked = clamp(Math.max(record.act, Number(record.unlocked) || 0), 0, ACTS.length - 1);
  s.completed = !!record.completed;
  s.actTime = Math.max(0, Number(record.actTime) || 0);
  s.occurred = new Set(record.occurred || []);
  s.missed = new Set(record.missed || []);
  s.acknowledged = new Set(record.acknowledged || []);
  s.heard = new Set(record.heard || []);
  s.restedPhases = new Set(record.restedPhases || []);
  s.phaseRestPending = null;
  s.sceneFlags = { ...record.sceneFlags };
  s.phase = record.phase || initialPhase(s.act);
  s.gazeTime = Number(record.gazeTime) || 0;
  s.gazeComplete = !!record.gazeComplete;
  s.gaze = record.gazeActive ? { elapsed: s.gazeTime, hold: 0 } : null;
  const position = record.dust || currentAct().start;
  Object.assign(dust, {
    x: clamp(Number.isFinite(position.x) ? position.x : currentAct().start.x, BOUNDS.left, BOUNDS.right),
    y: clamp(Number.isFinite(position.y) ? position.y : currentAct().start.y, BOUNDS.top, BOUNDS.bottom), vx: 0, vy: 0,
  });
  Object.assign(dust, safePosition(dust.x, dust.y));
  s.dialogue = null; s.pendingOpening = null; s.panel = null;
  s.auto = null; s.trail = []; s.poemTime = 0; s.toastTime = 0;
  hotspotSignature = '';
  restoreContinuation(record.continuation);
  // Older v2 saves did not record the pending inner lines. A full sunrise
  // with an unread heart must finish its moment; an early exit must not invent it.
  if (!s.dialogue && s.act === 1 && s.gazeComplete && !s.heartSeen && s.gazeTime >= gazeDuration()) beginHeart();
  refresh();
}

function restoreContinuation(raw) {
  const continuation = validContinuation(raw, s.act);
  if (!continuation) return;
  if (continuation.kind === 'panel') {
    const next = clamp(s.act + 1, 0, ACTS.length - 1);
    playPanels(currentAct().outroPanels, () => commitActTransition(next), continuation);
  } else if (continuation.kind === 'heart') {
    s.gaze = null;
    s.gazeComplete = true;
    beginHeart();
    s.dialogue.index = continuation.index;
    s.dialogue.elapsed = continuation.elapsed;
  } else {
    const moment = currentAct().moments.find(item => item.id === continuation.momentId);
    const key = momentKey(currentAct(), moment);
    if (!s.occurred.has(key) || s.heard.has(key) || s.missed.has(key)) return;
    // A rest can put the listener away from the event's usual object anchor.
    const at = moment.restRequired ? dust : moment;
    beginMoment({ ...at, id: key, moment });
    s.dialogue.index = continuation.index;
    s.dialogue.elapsed = continuation.elapsed;
  }
}

function syncAudio() {
  audio?.setMuted(s.muted);
  audio?.setPaused(!s.started || s.paused || s.menu || s.memoriesOpen || endingOpen() || document.hidden);
}
function sound() {
  try {
    audio ??= new ChapterThreeSound();
    syncAudio();
    audio.resume();
  } catch {
    audio?.dispose();
    audio = null;
  }
}
const cue = kind => audio?.cue(kind, s.muted);

function showToast(text, time = 4.6) {
  s.toastTime = time;
  $('home-room-toast').textContent = text;
}

function currentTargets() {
  if (!s.started || s.gaze || s.panel) return [];
  const a = currentAct();
  const out = [];
  if (s.phaseRestPending) {
    out.push({ kind: 'phaseRest', id: `${s.phaseRestPending.key}:rest`,
      ...(s.phaseRestPending.moment.rest || a.phaseRest || a.rest),
      label: s.phaseRestPending.moment.rest?.label || a.phaseRest?.label || '歇到天亮',
      action: s.phaseRestPending.moment.rest?.action || a.phaseRest?.action || '在这里落定，等天亮',
    });
  }
  if (s.act === 1) {
    // The sunrise is the act's one deliberate look: offer it only after the
    // four ordinary scenes have come past, never as a shortcut to skip them.
    if (s.sceneFlags.dawnSeen && !s.gazeComplete) out.push({ kind: 'heart', id: 'heart', ...a.heart });
    else if (s.gazeComplete) out.push({ kind: 'leave', id: 'act2:leave', ...a.leave });
  } else if (s.act === ACTS.length - 1 && readyToAdvance() && !s.completed) {
    out.push({ kind: 'leave', id: 'act6:leave', ...a.leave });
  } else if (readyToAdvance() && a.leave) {
    out.push({ kind: 'leave', id: `${a.id}:leave`, ...a.leave });
  } else if (readyToAdvance() && a.rest) {
    out.push({ kind: 'rest', id: `${a.id}:rest`, ...a.rest });
  }
  // Keep exactly one not-yet-happened anchor on screen: the next beat. The
  // player can settle there and let the room's time run at a waiting pace.
  let nextShown = false;
  for (const [index, moment] of a.moments.entries()) {
    const id = momentKey(a, moment);
    if (s.heard.has(id) || s.acknowledged.has(id)) continue;
    const occurred = s.occurred.has(id);
    if (s.act === 1 && s.gazeComplete && !occurred) continue;
    if (!occurred && s.phaseRestPending) continue;
    if (!occurred) {
      const ready = (moment.requires || []).every(req => s.occurred.has(qualified(a, req)));
      if (!ready || nextShown) continue;
      nextShown = true;
    }
    out.push({
      kind: !occurred ? 'upcoming' : s.missed.has(id) ? 'aftermath' : 'story',
      id, x: moment.x, y: moment.y, label: moment.label,
      action: occurred && s.missed.has(id) ? '看看留下的变化' : moment.action, moment,
    });
  }
  return out;
}

function waitKey() {
  if (!s.attention || s.dialogue || s.phaseRestPending) return null;
  const entry = MOMENT_BY_KEY.get(s.attention);
  if (!entry || entry.act !== currentAct() || s.occurred.has(s.attention)) return null;
  if ((entry.moment.requires || []).some(id => !s.occurred.has(qualified(entry.act, id)))) return null;
  return s.attention;
}

function applyMoment(moment, key) {
  s.occurred.add(key);
  Object.assign(s.sceneFlags, moment.effects || {});
  if (moment.phase) s.phase = moment.phase;
  Object.assign(dust, safePosition(dust.x, dust.y));
}

function updateTimeline() {
  if (s.act === 1 && s.gazeComplete) return;
  const a = currentAct();
  for (const [index, moment] of a.moments.entries()) {
    const key = momentKey(a, moment);
    if (s.occurred.has(key) || s.actTime < eventAt(moment, index)) continue;
    if ((moment.requires || []).some(id => !s.occurred.has(qualified(a, id)))) continue;
    if (moment.restRequired && !s.restedPhases.has(key)) {
      s.actTime = eventAt(moment, index);
      s.phaseRestPending = { moment, key };
      refresh();
      break;
    }
    applyMoment(moment, key);
    const range = Number(moment.hearRadius) || (s.act === 1 ? 165 : 132);
    const listening = s.act === 1
      ? !s.gaze && (s.attention === key || Math.hypot(dust.x - moment.x, dust.y - moment.y) <= range)
      : Math.hypot(dust.x - moment.x, dust.y - moment.y) <= range;
    if (!s.dialogue && listening) {
      beginMoment({ ...moment, kind: 'story', id: key, moment });
    } else s.missed.add(key);
    refresh();
    save();
    if (s.dialogue) break;
  }
}

function nearest() {
  return currentTargets()
    .map(t => ({ ...t, dist: Math.hypot(dust.x - t.x, dust.y - t.y) }))
    .sort((a, b) => a.dist - b.dist)[0];
}

function refreshHotspots() {
  const show = playing() && !s.dialogue && s.actTime > 0.9 && s.poemTime <= 0;
  const targets = show ? currentTargets() : [];
  const signature = targets.map(t => `${t.kind}:${t.id}:${t.label}`).join('|');
  if (signature !== hotspotSignature) {
    hotspotSignature = signature;
    $('home-hotspots').replaceChildren();
    hotNodes.clear();
    for (const target of targets) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = `home-hotspot ${target.kind === 'phaseRest' ? 'rest phaseRest' : target.kind}`;
      button.style.left = `${target.x / W * 100}%`;
      button.style.top = `${target.y / H * 100}%`;
      button.setAttribute('aria-label', target.label);
      const label = document.createElement('span');
      label.textContent = target.label;
      button.append(label);
      button.addEventListener('click', () => autoTarget(target));
      $('home-hotspots').append(button);
      hotNodes.set(target.id, button);
    }
  }
  for (const target of targets) {
    hotNodes.get(target.id)?.classList.toggle('near', Math.hypot(dust.x - target.x, dust.y - target.y) < 100);
  }
  positionHotspots($('home-hotspots'), canvas, targets, hotNodes);
}

function refresh() {
  const a = currentAct();
  const travel = TRAVEL_LOCATION[s.panel?.scene];
  $('home-place').textContent = travel?.place || a.place;
  $('home-clock').textContent = travel?.time || PHASE_TIME[s.act]?.[s.phase] || a.time;
  $('home-status').textContent = `${nums[s.act]} · ${a.title}`;
  $('home-act-kicker').textContent = a.kicker;
  $('home-act-title').textContent = a.title;
  $('home-stage').dataset.act = String(s.act);
  $('home-stage').dataset.phase = s.phase;
  const left = remaining();
  $('home-objective').textContent = s.completed
    ? '走到这里，远方成了来路。'
    : !readyToAdvance() ? a.objective : (s.act === 1 && !s.gazeComplete ? '再看一会儿这片草原。' : a.doneObjective || a.objective);
  if (s.replaying) $('home-objective').textContent = `重访 · ${$('home-objective').textContent}`;
  returnMain.hidden = !s.replaying;
  gazeEnd.hidden = s.act !== 1 || s.gazeComplete || !s.gaze || !!s.dialogue || !!s.panel || !playing();
  gazeEnd.disabled = !s.gaze || s.gaze.hold < 8;
  $('home-wind').textContent = s.panel ? '袖口 · 随行'
    : s.act === 3 && s.phase !== 'night' ? '窗缝 · 有风' : WIND_LABEL[s.act];
  [...$('home-progress').children].forEach((el, i) => {
    el.classList.toggle('passed', i < s.act || s.completed);
    el.classList.toggle('current', i === s.act && !s.completed);
  });
  $('home-sound').setAttribute('aria-pressed', String(!s.muted));
  $('home-sound').setAttribute('aria-label', s.muted ? '打开音乐与环境声' : '关闭音乐与环境声');
  document.querySelector('.home-sound-dot').classList.toggle('on', !s.muted);
  $('home-touch').classList.toggle('suspended', !s.started || s.paused || s.menu || s.memoriesOpen || endingOpen());
  if (s.paused) {
    [...$('home-act-list').children].forEach((button, i) => button.classList.toggle('current', i === s.act));
  }
}

function fillActList() {
  $('home-act-list').replaceChildren(...ACTS.map((a, i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = `${nums[i]}　${a.title}`;
    button.disabled = i > s.unlocked;
    button.classList.toggle('current', i === s.act);
    button.addEventListener('click', () => {
      beginReplay(i);
    });
    return button;
  }));
}

function setPause(value) {
  if (!s.started || endingOpen() || s.transition) return;
  if (value && (s.menu || s.memoriesOpen)) return;
  s.paused = value;
  clearInput();
  syncAudio();
  if (!value) sound();
  $('home-pause-screen').hidden = !value;
  $('home-pause').setAttribute('aria-pressed', String(value));
  if (value) {
    fillActList();
    $('home-resume').focus({ preventScroll: true });
  } else focus();
  refresh();
}

function setChapterMenu(value) {
  s.menu = value;
  clearInput();
  if (value && s.paused) setPause(false);
  if (value && s.memoriesOpen) memories?.close();
  $('home-chapter-menu').hidden = !value;
  $('home-chapters').setAttribute('aria-expanded', String(value));
  if (value) $('home-chapter-close').focus({ preventScroll: true });
  else if (s.started) { sound(); focus(); }
  syncAudio();
  refresh();
}

function resetProgress() {
  s.witnessed.clear();
  s.heartSeen = false;
  s.completed = false;
  s.unlocked = 0;
  s.ambientIndex = 0;
  s.occurred.clear(); s.missed.clear(); s.acknowledged.clear(); s.heard.clear(); s.restedPhases.clear(); s.phaseRestPending = null;
  s.sceneFlags = {}; s.replaying = false; s.replayMain = null; s.previewing = PREVIEW;
  s.gaze = null; s.gazeTime = 0; s.gazeComplete = false; s.attention = null; s.panel = null;
  saved = null;
}

function beginReplay(index) {
  if (s.transition || index > s.unlocked) return;
  if (!s.replaying) {
    s.replayMain = {
      record: progressRecord(),
      dialogue: s.dialogue, pendingOpening: s.pendingOpening,
      panel: s.panel,
      poemTime: s.poemTime, poemText: s.poemText,
    };
  }
  setPause(false);
  s.replaying = true;
  transition(() => {
    s.completed = false;
    const before = new Set();
    for (let i = 0; i < index; i++) for (const moment of ACTS[i].moments) before.add(momentKey(ACTS[i], moment));
    s.occurred = before; s.heard = new Set(); s.missed = new Set(); s.acknowledged = new Set(); s.restedPhases = new Set();
    s.sceneFlags = flagsFor(before, index);
    changeAct(index, { showOpening: true });
  }, ACTS[index].title, 1.7);
}

function leaveReplay() {
  if (!s.replaying || !s.replayMain || s.transition) return;
  const main = s.replayMain;
  if (s.paused) setPause(false);
  transition(() => {
    restoreProgress(main.record);
    if (!main.record.continuation) {
      s.dialogue = main.dialogue;
      s.panel = main.panel;
    }
    s.pendingOpening = main.pendingOpening;
    s.poemTime = main.poemTime;
    s.poemText = main.poemText;
    // Keep the main checkpoint protected until its state is back in memory.
    s.replaying = false;
    s.replayMain = null;
    save();
  }, '回到上次停下的地方。', 1.5, () => {
    if (s.completed) showEnding();
    refresh();
  });
}

function changeAct(index, { resume = false, showOpening = false, preview = false } = {}) {
  if (resume && saved) { restoreProgress(saved); return; }
  s.act = clamp(index, 0, ACTS.length - 1);
  s.unlocked = Math.max(s.unlocked, s.act);
  s.actTime = 0;
  s.dialogue = null;
  s.auto = null;
  s.trail = [];
  s.toastTime = 0;
  s.poemTime = 0;
  s.poemText = '';
  s.ambientIndex = 0;
  s.phase = initialPhase(s.act);
  s.phaseRestPending = null;
  Object.assign(s.sceneFlags, currentAct().initialEffects || currentAct().initialFlags || {});
  s.gaze = null; s.gazeTime = 0; s.gazeComplete = false; s.attention = null; s.panel = null;
  s.pendingOpening = showOpening ? currentAct().opening : null;
  $('home-poem').textContent = '';
  $('home-ending').hidden = true;
  let position = currentAct().start;
  const x = clamp(position.x, BOUNDS.left, BOUNDS.right);
  const y = clamp(position.y, BOUNDS.top, BOUNDS.bottom);
  Object.assign(dust, { x, y, vx: 0, vy: 0 });
  Object.assign(dust, safePosition(dust.x, dust.y));
  hotspotSignature = '';
  refresh();
  if (!preview) save();
  syncAudio();
}

function syncMemories() {
  if (!memories) return;
  for (const [key, id] of Object.entries(MOMENT_MEMORIES)) if (s.witnessed.has(key)) memories.unlock(id, { silent: true });
  if (s.gazeComplete || s.heartSeen) {
    memories.unlock('grassLow', { silent: true });
    memories.unlock('farMorning', { silent: true });
  }
  if (s.act >= 1) {
    memories.unlock('cuff', { silent: true });
    memories.unlock('platform', { silent: true });
  }
  if (s.act >= 2) {
    memories.unlock('sealedWindow', { silent: true });
    memories.unlock('rightStop', { silent: true });
  }
  if (s.act >= 3) memories.unlock('doorTop', { silent: true });
  if (CALL_MOMENTS.every(key => s.witnessed.has(key))) memories.unlock('thisEnd', { silent: true });
  if (s.completed) {
    memories.unlock('corridorSill', { silent: true });
    memories.unlock('tomorrow', { silent: true });
  }
}

function start(resume = false) {
  if (s.started) return;
  s.started = true;
  sound();
  $('home-intro').hidden = true;
  if (resume && saved) {
    s.witnessed = new Set(saved.witnessed || []);
    s.heartSeen = !!(saved.heartSeen || s.witnessed.has('heart'));
    s.completed = !!saved.completed;
    s.unlocked = clamp(Number.isInteger(saved.unlocked) ? saved.unlocked : saved.act, 0, ACTS.length - 1);
    restoreProgress(saved);
    if (s.completed) showEnding();
    save();
  } else {
    resetProgress();
    changeAct(0, { showOpening: true });
    flushOpening();
  }
  syncMemories();
  syncAudio();
  refresh();
  focus();
}

function transition(job, text = '', duration = 2.4, after = null) {
  if (s.transition) return false;
  clearInput();
  s.dialogue = null;
  s.auto = null;
  s.poemTime = 0;
  s.transition = { elapsed: 0, duration, job, after, applied: false };
  $('home-transition-text').textContent = text;
  $('home-curtain').style.opacity = '0';
  syncAudio();
  return true;
}

function flushOpening() {
  if (s.pendingOpening && !endingOpen()) {
    const lines = s.pendingOpening;
    s.pendingOpening = null;
    s.dialogue = { kind: 'opening', lines, index: 0, elapsed: 0, x: dust.x, y: dust.y };
  }
  s.pendingOpening = null;
  refresh();
}

function beginMoment(target) {
  const a = currentAct();
  if (s.heard.has(target.id)) return;
  s.auto = null;
  s.trail = [];
  s.dialogue = {
    kind: 'story', lines: target.moment.lines, index: 0, elapsed: 0,
    x: target.x, y: target.y, key: target.id, memory: target.moment.memory,
    audible: true, hearRadius: Number(target.moment.hearRadius) || (s.act === 1 ? 165 : 132),
    onDone: () => afterMoment(target.moment, target.id),
  };
  s.poemTime = 0;
  cue(s.act === 1 ? 'cloth' : 'paper');
  refresh();
}

function afterMoment(moment, key) {
  s.heard.add(key);
  if (!s.witnessed.has(key)) s.witnessed.add(key);
  const memory = MOMENT_MEMORIES[key];
  if (memory) memories?.unlock(memory);
  if (CALL_MOMENTS.includes(key) && CALL_MOMENTS.every(item => s.witnessed.has(item))) memories?.unlock('thisEnd');
  save();
  const left = remaining();
  if (left === 0 && readyToAdvance()) {
    showToast(currentAct().doneObjective || currentAct().objective, 6.5);
    cue('chime');
  }
  refresh();
}

function beginHeart() {
  const heart = ACTS[1].heart;
  s.auto = null;
  s.gaze = null;
  s.dialogue = {
    kind: 'heart', lines: heart.lines, index: 0, elapsed: 0, x: heart.x, y: heart.y,
    onDone: () => {
      s.witnessed.add('heart');
      s.heartSeen = true;
      s.gazeComplete = true;
      s.gaze = null;
      memories?.unlock('grassLow');
      memories?.unlock('farMorning');
      s.poemText = HEART_LINE;
      s.poemTime = 8;
      cue('chime');
      save();
      refresh();
    },
  };
  save();
  refresh();
}

function beginGaze() {
  if (s.act !== 1 || s.gaze || s.dialogue) return;
  s.auto = null;
  clearInput();
  s.gaze = { elapsed: s.gazeTime, hold: 0 };
  s.attention = null;
  const anchor = currentAct().heart;
  Object.assign(dust, { x: anchor.x, y: anchor.y, vx: 0, vy: 0 });
  save(); refresh();
}

function endGaze() {
  if (s.act !== 1 || s.gazeComplete || !s.gaze || s.gaze.hold < 8) return;
  // Stopping early ends the view, not the thought: the closing line still lands.
  beginHeart();
}

function beginLeave() {
  const leave = currentAct().leave;
  if (s.act === 0) memories?.unlock('cuff');
  if (s.act === ACTS.length - 1) memories?.unlock('corridorSill');
  Object.assign(s.sceneFlags, leave.effects || {});
  s.auto = null;
  s.dialogue = {
    kind: 'leave', lines: leave.lines || [{ text: '尘埃在衣料的折缝里落定。手重新握住行李，准备出发。' }], index: 0, elapsed: 0, x: leave.x, y: leave.y,
    onDone: () => {
      if (s.act === ACTS.length - 1) finishJourney();
      else transitionTo(s.act + 1);
    },
  };
  refresh();
}

function beginAmbient() {
  if (!s.started || s.dialogue) return;
  const lines = currentAct().ambient || [];
  if (!lines.length) return;
  const line = lines[s.ambientIndex++ % lines.length];
  s.dialogue = {
    kind: 'ambient', lines: [line], index: 0, elapsed: 0,
    x: dust.x, y: dust.y,
  };
  refresh();
}

function advanceDialogue() {
  const dialogue = s.dialogue;
  if (!dialogue) return;
  if (dialogue.kind === 'panel' && dialogue.elapsed < Math.min(2.8, lineTime(dialogue.lines[dialogue.index]))) return;
  dialogue.index++;
  dialogue.elapsed = 0;
  if (dialogue.index >= dialogue.lines.length) {
    s.dialogue = null;
    const done = dialogue.onDone;
    done?.();
    save();
    refresh();
    return;
  }
  save();
  refresh();
}

function useTarget(target) {
  if (!target) return;
  const distance = s.act === 1 ? 0 : Math.hypot(dust.x - target.x, dust.y - target.y);
  if (target.kind === 'phaseRest') {
    if (distance > 12) { s.auto = { ...target }; return; }
    const pending = s.phaseRestPending;
    if (!pending) return;
    Object.assign(dust, { x: target.x, y: target.y, vx: 0, vy: 0 });
    transition(() => {
      s.restedPhases.add(pending.key);
      applyMoment(pending.moment, pending.key);
      s.phaseRestPending = null;
      save(); refresh();
    }, pending.moment.rest?.action || '在原处歇一会儿。等窗边亮起来。', reduced ? 1.8 : 3.2, () => {
      beginMoment({ ...pending.moment, id: pending.key,
        x: dust.x, y: dust.y, moment: pending.moment });
    });
    return;
  }
  if (target.kind === 'rest') {
    if (distance > 12) { s.auto = { ...target }; return; }
    dust.x = target.x; dust.y = target.y; dust.vx = dust.vy = 0;
    restNow();
    return;
  }
  if (target.kind === 'leave') {
    if (distance > 18) { s.auto = { ...target }; return; }
    beginLeave();
    return;
  }
  if (target.kind === 'heart') {
    if (distance > 24) { s.auto = { ...target }; return; }
    beginGaze();
    return;
  }
  if (target.kind === 'upcoming') {
    // Choosing the next beat counts as going to listen, even from across
    // the room; the clock holds while the walk covers the distance.
    s.attention = target.id;
    showToast(s.act === 1 ? '在这里看一会儿。晨光还在慢慢过来。' : '在这里停一会儿。屋里的事还在继续。', 3);
    if (distance > 24) { s.auto = { ...target }; return; }
    s.auto = null;
    return;
  }
  if (target.kind === 'aftermath') {
    if (distance > 24) { s.auto = { ...target }; return; }
    s.auto = null;
    s.dialogue = {
      kind: 'aftermath', lines: [{ text: target.moment.afterText || '动作已经结束，物件留在刚才放下的地方。' }],
      index: 0, elapsed: 0, x: target.x, y: target.y,
      onDone: () => { s.acknowledged.add(target.id); save(); refresh(); },
    };
    refresh();
    return;
  }
  if (target.kind === 'story') {
    if (distance > 24) { s.auto = { ...target }; return; }
    beginMoment(target);
  }
}

function autoTarget(target) {
  if (!playing() || s.dialogue || s.poemTime > 0) return;
  if (s.act === 1) { useTarget(target); focus(); return; }
  s.auto = { ...target };
  focus();
}

function interact() {
  if (!playing() || s.poemTime > 0) return;
  if (s.gaze) return;
  if (s.dialogue) { advanceDialogue(); return; }
  const target = nearest();
  if (target && target.dist < 95) useTarget(target);
  else beginAmbient();
}

function restNow() {
  if (!readyToAdvance() || s.dialogue || s.gaze) return;
  if (s.act === 2) memories?.unlock('doorTop');
  transitionTo(s.act + 1);
}

function transitionTo(next) {
  const index = clamp(next, 0, ACTS.length - 1);
  const travel = currentAct().outroPanels || [];
  const go = () => commitActTransition(index);
  if (travel.length) playPanels(travel, go);
  else go();
}

function commitActTransition(index) {
  return transition(() => changeAct(index, { showOpening: true }),
    currentAct().transition || '', reduced ? 1.8 : TRANSITION_TIME[s.act]);
}

function playPanels(panels, onDone, continuation = null) {
  clearInput();
  let index = continuation ? panels.findIndex(panel => panel.id === continuation.panelId) : 0;
  if (index < 0) return;
  let restoring = continuation;
  let resuming = !!continuation;
  const next = () => {
    const finished = !resuming && index > 0 ? panels[index - 1] : null;
    resuming = false;
    const memory = finished && PANEL_MEMORIES[finished.id];
    if (memory) memories?.unlock(memory);
    const panel = panels[index++];
    if (!panel) { s.panel = null; onDone(); return; }
    s.panel = { id: panel.id, title: panel.title, scene: panel.scene };
    s.dialogue = {
      kind: 'panel', lines: panel.lines || [{ text: panel.title || '' }],
      index: 0, elapsed: 0, x: W / 2, y: 300, onDone: next,
    };
    if (restoring) {
      s.dialogue.index = restoring.index;
      s.dialogue.elapsed = restoring.elapsed;
      restoring = null;
    }
    save();
    refresh();
  };
  next();
}

function finishJourney() {
  s.unlocked = ACTS.length - 1;
  memories?.unlock('tomorrow');
  transition(() => {
    s.completed = true;
    s.witnessed.add('ending');
    save();
  }, ACTS[ACTS.length - 1].transition, reduced ? 2 : 3.6, () => showEnding());
}

function showEnding() {
  if (!$('home-ending').hidden) return;
  s.dialogue = null;
  s.poemTime = 0;
  s.poemText = '';
  $('home-poem').textContent = '';
  $('home-ending').hidden = false;
  clearInput();
  syncAudio();
  refresh();
  $('home-stay').focus({ preventScroll: true });
}

function solidRects() {
  const open = s.act === 2 ? !s.sceneFlags.firstMeal
    : s.sceneFlags.doorOpened || s.sceneFlags.leaving || s.sceneFlags.leavingForMeal;
  return (COLLIDERS[s.act] || []).filter(rect => !(rect.x >= 700
    && open));
}

function safePosition(x, y) {
  for (const rect of solidRects()) {
    const left = rect.x - 2, right = rect.x + rect.w + 2;
    const top = rect.y - 2, bottom = rect.y + rect.h + 2;
    if (x > left && x < right && y > top && y < bottom) {
      const edges = [{ x: left, y }, { x: right, y }, { x, y: top }, { x, y: bottom }];
      const legalEdges = edges.map(edge => ({ x: clamp(edge.x, BOUNDS.left, BOUNDS.right), y: clamp(edge.y, BOUNDS.top, BOUNDS.bottom) }))
        .filter(edge => !solidRects().some(solid => edge.x > solid.x - 2 && edge.x < solid.x + solid.w + 2
          && edge.y > solid.y - 2 && edge.y < solid.y + solid.h + 2));
      const nearestEdge = legalEdges.sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
      if (!nearestEdge) continue;
      x = nearestEdge.x; y = nearestEdge.y;
    }
  }
  return { x: clamp(x, BOUNDS.left, BOUNDS.right), y: clamp(y, BOUNDS.top, BOUNDS.bottom) };
}

function move(dt) {
  if (s.act === 1 || s.gaze || s.panel) { dust.vx = dust.vy = 0; return; }
  const ax = (keys.has('ArrowRight') || keys.has('d') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('a') ? 1 : 0);
  const ay = (keys.has('ArrowDown') || keys.has('s') ? 1 : 0) - (keys.has('ArrowUp') || keys.has('w') ? 1 : 0);
  const gusting = keys.has(' ');
  s.gust = lerp(s.gust, gusting ? 1 : 0, 1 - Math.exp(-dt * 4));
  if (ax || ay || gusting || pointer.active || stick.active) { s.auto = null; s.attention = null; }

  let vx = WIND[s.act][0], vy = WIND[s.act][1];
  if (s.auto && !s.dialogue) {
    const target = s.auto;
    const dx = target.x - dust.x, dy = target.y - dust.y;
    const distance = Math.hypot(dx, dy);
    const stop = (target.kind === 'rest' || target.kind === 'phaseRest' || target.kind === 'leave') ? 8 : 16;
    if (distance < stop) {
      if (target.kind === 'rest' || target.kind === 'phaseRest' || target.kind === 'leave') {
        dust.x = target.x; dust.y = target.y;
      }
      s.auto = null;
      useTarget(target);
      return;
    }
    vx = clamp(dx * 1.8, -155, 155);
    vy = clamp(dy * 1.8, -135, 135);
  } else if (pointer.active) {
    vx = clamp((pointer.x - dust.x) * 1.8, -165, 165);
    vy = clamp((pointer.y - dust.y) * 1.8, -135, 135);
  } else {
    vx += ax * 105 + stick.x * (32 + 74 * stick.mag) + s.gust * GUST[s.act][0];
    vy += ay * 95 + stick.y * (30 + 68 * stick.mag) + s.gust * GUST[s.act][1];
  }

  const still = !!s.dialogue && !pointer.active && !stick.active && !keys.size;
  if (still) { vx = 0; vy = 0; }
  dust.vx = lerp(dust.vx, vx, 1 - Math.exp(-dt * 5));
  dust.vy = lerp(dust.vy, vy, 1 - Math.exp(-dt * 5));
  let nx = clamp(dust.x + dust.vx * dt, BOUNDS.left, BOUNDS.right);
  let ny = clamp(dust.y + dust.vy * dt, BOUNDS.top, BOUNDS.bottom);
  for (const rect of solidRects()) {
    const left = rect.x - 2, right = rect.x + rect.w + 2;
    const top = rect.y - 2, bottom = rect.y + rect.h + 2;
    if (dust.y > top && dust.y < bottom) {
      if (dust.x <= left && nx > left) { nx = left; dust.vx = 0; }
      if (dust.x >= right && nx < right) { nx = right; dust.vx = 0; }
    }
    if (nx > left && nx < right) {
      if (dust.y <= top && ny > top) { ny = top; dust.vy = 0; }
      if (dust.y >= bottom && ny < bottom) { ny = bottom; dust.vy = 0; }
    }
  }
  const moved = Math.hypot(nx - dust.x, ny - dust.y);
  dust.x = nx;
  dust.y = ny;
  if (moved > .2 && !still) {
    s.trail.push({ x: dust.x, y: dust.y });
    if (s.trail.length > 30) s.trail.shift();
  }
}

function update(dt) {
  if (!s.started) return;
  if (s.paused || s.menu || s.memoriesOpen || endingOpen()) { s.gust = 0; return; }
  s.world += dt;
  if (s.transition) {
    const transitionState = s.transition;
    transitionState.elapsed += dt;
    const progress = Math.min(1, transitionState.elapsed / transitionState.duration);
    $('home-curtain').style.opacity = String(progress < .5 ? smooth(progress * 2) : 1 - smooth((progress - .5) * 2));
    if (progress >= .5 && !transitionState.applied) {
      transitionState.applied = true;
      transitionState.job?.();
    }
    if (progress >= 1) {
      s.transition = null;
      $('home-curtain').style.opacity = '0';
      transitionState.after?.();
      flushOpening();
      if (!endingOpen()) focus();
    }
    return;
  }
  // Dawn and story time are the same clock. Settling beside the next anchor
  // lets the wait run faster instead of asking the player to idle for 20s.
  // Crossing the room toward a beat is not waiting, so the clock holds until
  // the walk arrives — otherwise a clicked beat could pass on the way.
  if (!s.dialogue && !s.phaseRestPending && !s.auto) {
    const rate = waitKey() ? WAIT_RATE : 1;
    s.actTime += dt * rate;
    if (s.act === 1 && !s.panel) {
      s.gazeTime = Math.min(gazeDuration(), s.gazeTime + dt * rate);
      if (s.gaze) {
        s.gaze.hold += dt;
        s.gaze.elapsed = s.gazeTime;
      }
    }
  }
  if (s.attention && s.occurred.has(s.attention)) s.attention = null;
  if (s.act === 1 && !s.panel && s.gaze && !s.gazeComplete && !s.dialogue && s.gazeTime >= gazeDuration()) beginHeart();
  move(dt);
  if (s.dialogue?.kind === 'story' && s.act !== 1) {
    const distance = Math.hypot(dust.x - s.dialogue.x, dust.y - s.dialogue.y);
    if (distance > s.dialogue.hearRadius + 28) {
      s.missed.add(s.dialogue.key);
      s.dialogue = null;
      showToast('声音远下去了。这里的生活还在继续。', 3);
      save(); refresh();
    }
  }
  if (s.dialogue) s.dialogue.elapsed += dt;
  if (s.dialogue?.kind === 'ambient') {
    const dialogue = s.dialogue;
    const line = dialogue.lines[dialogue.index];
    if (dialogue.elapsed > lineTime(line)) advanceDialogue();
  }
  if (!s.dialogue && !s.panel) updateTimeline();
  if (s.toastTime > 0) s.toastTime -= dt;
  if (s.poemTime > 0) {
    s.poemTime -= dt;
    if (s.poemTime <= 0) s.poemText = '';
  }
  saveClock += dt;
  if (saveClock > 4) {
    saveClock = 0;
    save();
  }
}

function dustArt() {
  const x = Math.round(dust.x), y = Math.round(dust.y);
  for (let i = 0; i < s.trail.length; i += 2) {
    const point = s.trail[i];
    const alpha = .14 * (i / s.trail.length);
    ctx.fillStyle = `rgba(255,241,201,${alpha.toFixed(3)})`;
    ctx.fillRect(Math.round(point.x), Math.round(point.y), 1, 1);
  }
  ctx.fillStyle = 'rgba(255,239,191,.075)';
  ctx.fillRect(x - 5, y - 5, 11, 11);
  ctx.fillStyle = 'rgba(255,246,216,.14)';
  ctx.fillRect(x - 3, y - 3, 7, 7);
  ctx.fillStyle = s.act === 4 ? '#e9f1ed' : '#fff3cd';
  ctx.fillRect(x - 1, y - 1, 3, 3);
  ctx.fillStyle = '#fffdf3';
  ctx.fillRect(x, y, 1, 1);
  if (s.gust > .3) {
    ctx.fillStyle = `rgba(255,237,187,${(s.gust * .45).toFixed(3)})`;
    ctx.fillRect(x - 6, y, 3, 1);
    ctx.fillRect(x - 9, y + 2, 2, 1);
    ctx.fillRect(x, y - 6, 1, 3);
  }
}

function draw() {
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#171612';
  ctx.fillRect(0, 0, W, H);
  const dialogue = s.dialogue;
  const action = dialogue?.kind === 'story' ? String(dialogue.key || '').split(':')[1] : '';
  const scene = {
    ...s.sceneFlags, flags: { ...s.sceneFlags },
    occurred: [...s.occurred], witnessed: [...s.witnessed], panel: s.panel,
  };
  drawThreeScene(ctx, s.act, {
    time: s.world,
    actTime: s.actTime,
    scene, phase: s.phase,
    action: s.panel?.scene || action,
    kind: s.gaze ? 'gaze' : dialogue?.kind || '',
    dialogueIndex: dialogue?.index ?? -1,
    gazeTime: s.gazeTime,
    heartSeen: s.heartSeen,
  });
  if (s.started && s.act !== 1 && !s.panel) dustArt();

  const captionOn = !!dialogue && !s.transition && !s.paused && !s.menu && !s.memoriesOpen && !endingOpen();
  $('home-caption').classList.toggle('visible', captionOn);
  const captionHigh = captionOn && (dialogue.y > 342 || (s.act === 0 && ['suitcase', 'pack'].includes(action)));
  $('home-caption').classList.toggle('high', captionHigh);
  $('home-next').disabled = !captionOn || (dialogue?.kind === 'panel' && dialogue.elapsed < Math.min(2.8, lineTime(dialogue.lines[dialogue.index])));
  if (captionOn) {
    const line = dialogue.lines[dialogue.index];
    $('home-caption').classList.toggle('phone-remote', line.speaker === '电话那头');
    $('home-speaker').textContent = line.speaker || '';
    $('home-line').textContent = line.text;
  }

  const actCardOn = s.started && s.actTime > .6 && s.actTime < 5.5 && !s.transition
    && !s.menu && !s.paused && !s.memoriesOpen && !endingOpen()
    && !captionOn;
  $('home-act-card').classList.toggle('visible', actCardOn);
  $('home-hotspots').classList.toggle('title-on', actCardOn);
  $('home-room-toast').classList.toggle('visible', s.toastTime > 0 && !dialogue && !s.transition && !s.menu && !s.paused && !s.memoriesOpen && !endingOpen());
  $('home-poem').classList.toggle('visible', s.poemTime > 0 && !dialogue && !s.transition && !s.menu && !s.paused && !s.memoriesOpen && !endingOpen());
  $('home-poem').textContent = s.poemText;
  gazeEnd.hidden = s.act !== 1 || s.gazeComplete || !s.gaze || !!s.dialogue || !!s.panel || !playing();
  gazeEnd.disabled = !s.gaze || s.gaze.hold < 8;
  refreshHotspots();
}

function frame(now) {
  const dt = Math.min(.05, Math.max(0, (now - last) / 1000));
  last = now;
  update(dt);
  draw();
  audio?.update(s.act, s.world, {
    muted: s.muted,
    quiet: !s.started || s.paused || s.menu || s.memoriesOpen || endingOpen(),
    dialogue: !!s.dialogue,
    transition: !!s.transition,
    completed: s.completed,
    gust: s.gust,
    progress: clamp(s.actTime / Math.max(1, advanceAt(currentAct())), 0, 1),
    phase: s.phase,
    gaze: clamp(s.gazeTime / gazeDuration(), 0, 1),
    panel: s.panel?.scene || '',
    flags: s.sceneFlags,
  });
  requestAnimationFrame(frame);
}

$('home-start').addEventListener('click', () => start(false));
$('home-continue').hidden = !saved;
$('home-continue').addEventListener('click', () => start(true));
$('home-next').addEventListener('click', () => { advanceDialogue(); focus(); });
$('home-interact').addEventListener('click', () => { interact(); focus(); });
$('home-pause').addEventListener('click', () => setPause(!s.paused));
$('home-resume').addEventListener('click', () => setPause(false));
$('home-chapters').addEventListener('click', () => setChapterMenu(true));
$('home-chapter-close').addEventListener('click', () => setChapterMenu(false));
$('home-chapter-stay').addEventListener('click', () => setChapterMenu(false));
$('home-chapter-menu').addEventListener('click', e => { if (e.target === $('home-chapter-menu')) setChapterMenu(false); });
$('home-restart').addEventListener('click', () => {
  setPause(false);
  transition(() => {
    resetProgress();
    changeAct(0, { showOpening: true });
  }, '回到第三章的开头。', 2.2);
});
$('home-sound').addEventListener('click', () => {
  s.muted = !s.muted;
  sound();
  refresh();
  save();
});
$('home-fullscreen').addEventListener('click', async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else {
      await document.documentElement.requestFullscreen();
      screen.orientation?.lock?.('landscape').catch(() => {});
    }
  } catch { /* Fullscreen can be refused by the browser. */ }
  focus();
});
$('home-stay').addEventListener('click', () => {
  $('home-ending').hidden = true;
  refresh();
  syncAudio();
  focus();
});
$('home-revisit').addEventListener('click', () => {
  $('home-ending').hidden = true;
  setPause(true);
});

window.addEventListener('keydown', e => {
  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (s.menu) {
    if (key === 'Escape') { e.preventDefault(); if (!e.repeat) setChapterMenu(false); }
    return;
  }
  if (s.memoriesOpen) {
    if (key === 'Escape') { e.preventDefault(); if (!e.repeat) memories?.close(); }
    return;
  }
  if (!s.started) {
    if (key === 'Enter' && !saved) { e.preventDefault(); start(false); }
    return;
  }
  if (key === 'Escape') {
    e.preventDefault();
    if (!e.repeat) setPause(!s.paused);
    return;
  }
  if (key === 'm') {
    if (!e.repeat) {
      s.muted = !s.muted;
      sound();
      refresh();
      save();
    }
    return;
  }
  if (key === 'Tab' || !playing()) return;
  if (key === 'e' || key === 'Enter') {
    if (e.target instanceof HTMLButtonElement) return;
    e.preventDefault();
    if (!e.repeat) interact();
    return;
  }
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'w', 'a', 's', 'd', ' '].includes(key)) {
    if (key === ' ' && e.target instanceof HTMLButtonElement) return;
    e.preventDefault();
    keys.add(key);
  }
});
window.addEventListener('keyup', e => keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key));
window.addEventListener('blur', clearInput);
document.addEventListener('visibilitychange', () => {
  if (document.hidden && s.started && !s.paused && !s.menu && !s.memoriesOpen && !endingOpen()) setPause(true);
  syncAudio();
});
window.addEventListener('pagehide', e => {
  save();
  audio?.setPaused(true);
  if (!e.persisted) {
    audio?.dispose();
    audio = null;
  }
});
window.addEventListener('pageshow', () => syncAudio());

function pointerPoint(event) {
  const rect = canvas.getBoundingClientRect();
  pointer.x = (event.clientX - rect.left) / rect.width * W;
  pointer.y = (event.clientY - rect.top) / rect.height * H;
}
canvas.addEventListener('pointerdown', event => {
  if (!playing() || pointer.active || s.poemTime > 0) return;
  pointer.active = true;
  pointer.id = event.pointerId;
  s.auto = null;
  pointerPoint(event);
  canvas.setPointerCapture(event.pointerId);
  focus();
});
canvas.addEventListener('pointermove', event => {
  if (pointer.active && pointer.id === event.pointerId) pointerPoint(event);
});
for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  canvas.addEventListener(event, e => {
    if (pointer.id === e.pointerId) {
      pointer.active = false;
      pointer.id = null;
    }
  });
}

const stickNode = $('home-stick');
function trackStick(event) {
  const rect = stickNode.getBoundingClientRect(), limit = rect.width * .27;
  let x = event.clientX - rect.left - rect.width / 2;
  let y = event.clientY - rect.top - rect.height / 2;
  const distance = Math.hypot(x, y);
  if (distance > limit) { x *= limit / distance; y *= limit / distance; }
  stick.x = x / limit;
  stick.y = y / limit;
  stick.mag = Math.min(1, distance / limit);
  $('home-stick-knob').style.transform = `translate(${x}px,${y}px)`;
}
stickNode.addEventListener('pointerdown', event => {
  if (!playing() || stick.active) return;
  event.preventDefault();
  stick.active = true;
  stick.id = event.pointerId;
  stickNode.classList.add('engaged');
  stickNode.setPointerCapture(event.pointerId);
  trackStick(event);
});
stickNode.addEventListener('pointermove', event => {
  if (stick.active && stick.id === event.pointerId) trackStick(event);
});
for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  stickNode.addEventListener(event, e => {
    if (stick.id === e.pointerId) {
      stick.active = false;
      stick.id = null;
      stick.x = stick.y = stick.mag = 0;
      stickNode.classList.remove('engaged');
      $('home-stick-knob').style.transform = '';
    }
  });
}
$('home-gust').addEventListener('pointerdown', event => {
  if (!playing()) return;
  event.preventDefault();
  keys.add(' ');
  $('home-gust').setPointerCapture(event.pointerId);
});
for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  $('home-gust').addEventListener(event, () => keys.delete(' '));
}

function previewAct(number, { done = false, gaze = false } = {}) {
  const parsed = Number(number);
  const index = clamp(Number.isFinite(parsed) ? Math.round(parsed) - 1 : 0, 0, ACTS.length - 1);
  s.started = true;
  s.previewing = true;
  s.completed = false;
  s.unlocked = ACTS.length - 1;
  const before = new Set();
  for (let i = 0; i < index; i++) for (const moment of ACTS[i].moments) before.add(momentKey(ACTS[i], moment));
  s.occurred = before; s.missed = new Set(); s.acknowledged = new Set(); s.heard = new Set(); s.restedPhases = new Set();
  s.sceneFlags = flagsFor(before, index);
  $('home-intro').hidden = true;
  changeAct(index, { preview: true });
  if (done) {
    const act = ACTS[s.act];
    for (const moment of act.moments) {
      const key = momentKey(act, moment);
      s.witnessed.add(key); s.heard.add(key); applyMoment(moment, key);
      if (moment.restRequired) s.restedPhases.add(key);
    }
    s.actTime = advanceAt(act);
    if (gaze && s.act === 1) { s.heartSeen = true; s.gazeComplete = true; s.gazeTime = gazeDuration(); }
    refresh();
  }
  const x = Number(q.get('x')), y = Number(q.get('y'));
  if (q.has('x') && q.has('y') && Number.isFinite(x) && Number.isFinite(y)) {
    dust.x = clamp(x, BOUNDS.left, BOUNDS.right);
    dust.y = clamp(y, BOUNDS.top, BOUNDS.bottom);
    dust.vx = dust.vy = 0;
  }
  refresh();
}

window.__dustThree = {
  snapshot: () => ({
    act: s.act,
    actId: currentAct().id,
    started: s.started,
    actTime: +s.actTime.toFixed(1),
    phase: s.phase,
    scene: { ...s.sceneFlags, flags: { ...s.sceneFlags }, panel: s.panel },
    occurred: [...s.occurred],
    replaying: s.replaying,
    mainAct: s.replayMain?.record.act ?? s.act,
    gazeTime: +s.gazeTime.toFixed(1),
    position: { x: +dust.x.toFixed(1), y: +dust.y.toFixed(1) },
    remaining: remaining(),
    readyToAdvance: readyToAdvance(),
    phaseRestPending: s.phaseRestPending?.key || null,
    targets: currentTargets().map(t => ({ kind: t.kind, id: t.id, label: t.label, x: t.x, y: t.y })),
    dialogue: s.dialogue ? {
      kind: s.dialogue.kind,
      index: s.dialogue.index,
      text: s.dialogue.lines[s.dialogue.index]?.text || '',
      key: s.dialogue.key || '', x: s.dialogue.x, y: s.dialogue.y,
      audible: s.dialogue.audible !== false,
    } : null,
    witnessed: [...s.witnessed],
    heartSeen: s.heartSeen,
    completed: s.completed,
    paused: s.paused,
    transition: !!s.transition,
    ending: endingOpen(),
    sceneReady: true,
    audio: audio?.snapshot?.() ?? null,
    memories: memories?.snapshot?.() ?? null,
  }),
  go: (number, options = {}) => previewAct(number, options),
  warp: (x, y) => {
    dust.x = clamp(Number(x), BOUNDS.left, BOUNDS.right);
    dust.y = clamp(Number(y), BOUNDS.top, BOUNDS.bottom);
    dust.vx = dust.vy = 0;
    s.trail = [];
  },
  rest: () => restNow(),
  finish: () => finishJourney(),
};
if (PREVIEW || q.has('qa')) {
  window.__dustThree.advance = seconds => {
    let left = clamp(Number(seconds) || 0, 0, 1200);
    while (left > .00001) {
      const step = Math.min(.05, left);
      update(step); left -= step;
    }
    draw();
    return window.__dustThree.snapshot();
  };
}

memories = PREVIEW ? null : initMemories({
  isMuted: () => s.muted,
  playChime: () => cue('chime'),
  onOpen() {
    $('home-memories').setAttribute('aria-expanded', 'true');
    memoryWasPlaying = s.started && !s.paused && !s.menu && !s.transition && !endingOpen();
    if (memoryWasPlaying) setPause(true);
    s.memoriesOpen = true;
    if (!memoryWasPlaying) { clearInput(); syncAudio(); refresh(); }
  },
  onClose() {
    s.memoriesOpen = false;
    $('home-memories').setAttribute('aria-expanded', 'false');
    if (memoryWasPlaying) {
      memoryWasPlaying = false;
      setPause(false);
      return false;
    }
    syncAudio();
    refresh();
  },
});

if (q.has('ending')) {
  s.started = true;
  s.unlocked = ACTS.length - 1;
  s.completed = true;
  s.witnessed.add('ending');
  $('home-intro').hidden = true;
  changeAct(ACTS.length - 1, { preview: true });
  showEnding();
} else if (q.has('act')) {
  previewAct(q.get('act'), { done: q.get('done') === '1', gaze: q.get('gaze') === '1' });
}

refresh();
requestAnimationFrame(frame);
