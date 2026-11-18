import { ACTS, STAGES, MEMORY_BRANCHES, inspectObject } from './chapter-five-story.js?v=ch5-20261118';
import { ROOMS, getGeometry, findRoute, pathInside, constrainPoint, carPosition } from './chapter-five-geometry.js?v=ch5-20261118';
import { drawFiveScene, drawFiveForeground, drawFiveTravel, travelDustPosition } from './chapter-five-scenes.js?v=ch5-20261118';
import { positionHotspots } from './chapter-three-ui.js?v=ch5-20261118';
import { initFloatingStick } from './floating-stick.js?v=ch5-20261118';
import { initMemories } from './memories.js?v=ch5-20261118';
import { createChapterFiveMemories } from './chapter-five-memories.js?v=ch5-20261118';
import { ChapterFiveSound } from './chapter-five-sound.js?v=ch5-20261118';
import {
  SAVE_KEY, createState, restoreState, serializeState, stageOf, eventOf, lineOf,
  storyReady, lineDuration, lineMinimum, commitLine, tickStory, enterStage,
  beginTransition, tickTransition, beginTravel, tickTravel, travelSegments,
  importChapterFour, beginEnding, tickEnding, returnToFinalScene, replayEnding,
} from './chapter-five-state.js?v=ch5-20261118';

import { drawEnding, ENDING_DURATION } from './chapter-five-ending.js?v=ch5-20261118';

const $ = id => document.getElementById(id);
const canvas = $('world'), ctx = canvas.getContext('2d', { alpha: false });
const params = new URLSearchParams(location.search);
const preview = params.has('stage') || params.has('act');
const qa = params.get('qa') === '1';
const initialStage = params.get('stage') || STAGES.find(stage => stage.act === Number(params.get('act')))?.id;
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const nums = ['一', '二', '三', '四', '五', '六'];
const keys = new Set();
const stick = { active: false, id: null, x: 0, y: 0, mag: 0 };
const sound = new ChapterFiveSound();
let s = createState(preview ? initialStage : undefined);
let started = false, paused = false, memoriesOpen = false, menuOpen = false, endingOpen = false;
let replayMain = null, route = null, observation = null, cardUntil = 0, saveElapsed = 0;
let frameTime = performance.now(), sceneTime = 0, uiSignature = '', contextSignature = '', captionSignature = '';
let chapterMemories = null, memories = null, stickControl = null;
let drag = null;
let doorway = null;
const nodes = new Map();

function load(key) {
  try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch { return null; }
}

let savedRecord = preview ? null : load(SAVE_KEY);
let saved = restoreState(savedRecord);
let saveBaseline = saved ? JSON.stringify(savedRecord) : null;
s.muted = saved?.muted ?? (load('dust.chapter.four.v1')?.muted === true);
if (saved) $('continue').hidden = false;
if (!preview && load('dust.chapter.four.v1')?.stageId === 'home-night') $('start').firstChild.textContent = '接着昨夜的风 ';

function sceneState() {
  const event = eventOf(s);
  return {
    ...s, paused: frozen(), event: event ? {
      id: event.id, room: event.room, target: event.target,
      line: s.lineIndex, progress: clamp(s.lineElapsed / lineDuration(lineOf(s)), 0, 1),
    } : null,
  };
}

function endingFinished() { return !!s.completed && !!s.cinematic && s.cinematic.elapsed >= ENDING_DURATION; }
function inCinema() { return !!s.cinematic && !endingFinished(); }

function frozen() {
  return !started || paused || memoriesOpen || menuOpen || endingOpen || document.hidden;
}

function focusCurrentLayer() {
  let target = canvas;
  if (menuOpen) target = $('chapter-close');
  else if (endingOpen) target = $('stay');
  else if (paused) target = $('resume');
  else if (!started) target = saved ? $('continue') : $('start');
  target.focus({ preventScroll: true });
}

function clearInput() {
  keys.clear();
  stickControl?.reset();
  drag = null;
  if (doorway) doorway.released = true;
}

function refreshSaved() {
  savedRecord = preview ? null : load(SAVE_KEY);
  saved = restoreState(savedRecord);
  saveBaseline = saved ? JSON.stringify(savedRecord) : null;
  $('continue').hidden = !saved;
  chapterMemories?.sync(saved ? savedRecord.evidence : null);
}

function syncSaved() {
  if (preview) return false;
  const record = load(SAVE_KEY);
  const latest = restoreState(record);
  if (!latest) return false;
  const serialized = JSON.stringify(record);
  if (serialized === saveBaseline) return false;
  savedRecord = record;
  saved = latest;
  saveBaseline = serialized;
  $('continue').hidden = false;
  chapterMemories?.sync(record.evidence);
  if (!started) return true;

  const muted = s.muted;
  s = serializeState(latest);
  s.muted = muted;
  replayMain = null;
  endingOpen = endingFinished();
  if (endingOpen) paused = menuOpen = false;
  $('pause-screen').hidden = !paused;
  $('pause').setAttribute('aria-pressed', String(paused));
  $('restart-confirm').hidden = true;
  $('chapter-menu').hidden = !menuOpen;
  $('chapters').setAttribute('aria-expanded', String(menuOpen));
  $('ending').hidden = !endingOpen;
  cardUntil = 0;
  resetUI();
  if (endingOpen && memoriesOpen) memories?.close();
  if (paused) renderPause();
  syncSound();
  renderUI();
  if (!memoriesOpen) focusCurrentLayer();
  return true;
}

function save() {
  if (preview || !started || syncSaved()) return;
  const record = serializeState(replayMain || s);
  record.muted = s.muted;
  record.unlocked = Math.max(record.unlocked, s.unlocked);
  record.evidence = chapterMemories?.evidence() || {};
  // A restart remains distinguishable even when its opening snapshot is identical.
  record.revision = (Number.isSafeInteger(savedRecord?.revision) ? savedRecord.revision : 0) + 1;
  const serialized = JSON.stringify(record);
  try {
    localStorage.setItem(SAVE_KEY, serialized);
    savedRecord = record;
    saved = restoreState(record);
    saveBaseline = serialized;
  } catch {}
}

function syncSound() {
  sound.setMuted(s.muted);
  sound.setPaused(frozen());
  $('sound').setAttribute('aria-pressed', String(!s.muted));
  $('sound').setAttribute('aria-label', s.muted ? '打开音乐与环境声' : '关闭音乐与环境声');
  $('experience').classList.toggle('muted', s.muted);
  $('experience').classList.toggle('layer-open', frozen());
}

function normalizeDust() {
  const geometry = getGeometry(s.room, s);
  const support = geometry.surfaces.find(surface => surface.id === s.dust.support);
  if (support) {
    s.dust.x = support.x1 + (support.x2 - support.x1) * s.dust.offset;
    s.dust.y = support.y - 2;
    return;
  }
  const hadSupport = !!s.dust.support;
  s.dust.support = null;
  const safe = constrainPoint(s.room, s.dust, s.dust, s);
  Object.assign(s.dust, safe);
  if (hadSupport) settleNear();
}

function settleNear() {
  if (route?.action === 'settle') return false;
  const candidates = getGeometry(s.room, s).surfaces.map(surface => {
    const x = clamp(s.dust.x, surface.x1, surface.x2);
    const point = { x, y: surface.y - 2 };
    return { surface, ...point, d: distance(s.dust, point), path: pathInside(s.room, s.dust, point, s) };
  }).filter(candidate => candidate.path).sort((a, b) => a.d - b.d);
  const candidate = candidates[0];
  if (!candidate) return false;
  if (candidate.d > 12) {
    approach(s.room, { x: candidate.x, y: candidate.y, surfaceId: candidate.surface.id }, 'settle');
    return false;
  }
  attach(candidate.surface, candidate.x);
  return true;
}

function attach(surface, x) {
  s.dust.x = clamp(x, surface.x1, surface.x2);
  s.dust.y = surface.y - 2;
  s.dust.support = surface.id;
  s.dust.offset = clamp((s.dust.x - surface.x1) / (surface.x2 - surface.x1 || 1), 0, 1);
  save();
}

function spawnAt(room, targetId) {
  s.room = room;
  const geometry = getGeometry(room, s);
  const target = geometry.targets.find(item => item.id === targetId);
  const point = target || geometry.spawn;
  Object.assign(s.dust, { x: point.x, y: point.y, support: null, offset: 0 });
  if (target?.surfaceId) {
    const surface = geometry.surfaces.find(item => item.id === target.surfaceId);
    if (surface) attach(surface, target.x);
  }
  normalizeDust();
}

function showCard() {
  cardUntil = sceneTime + 3.8;
  $('act-kicker').textContent = `第 ${nums[s.act]} 幕`;
  $('act-title').textContent = ACTS[s.act].title;
}

function resetUI() {
  route = null;
  doorway = null;
  observation = null;
  uiSignature = contextSignature = captionSignature = '';
  clearInput();
}

function start(resume = false) {
  if (started) return;
  const muted = s.muted;
  refreshSaved();
  if (resume && saved) s = serializeState(saved);
  else {
    s = createState(preview ? initialStage : undefined);
    const previous = load('dust.chapter.four.v1');
    if (!preview && previous?.completed === true) {
      s = importChapterFour(previous) || s;
    } else spawnAt(s.room, 'window');
  }
  s.muted = muted;
  started = true;
  $('intro').hidden = true;
  sound.start();
  normalizeDust();
  if (endingFinished()) { endingOpen = true; $('ending').hidden = false; }
  else if (!s.entry) showCard();
  resetUI();
  syncSound();
  save();
  renderUI();
  focusCurrentLayer();
}

function say(text, speaker = '') {
  observation = { text, speaker, until: sceneTime + Math.max(4, text.length * .15) };
  captionSignature = '';
}

function inspect(target) {
  const result = inspectObject(s.stageId, s.room, target.id, s.flags);
  if (result) {
    say(result.text);
    if (result.memory) chapterMemories?.record(result.memory.id, result.memory.branch);
  } else say(`风沿着${target.label || '这道边缘'}，轻轻走了一遍。`);
}

function approach(room, target, action = 'inspect') {
  if (frozen() || s.transition || s.travel || s.entry || inCinema()) return false;
  const rooms = findRoute(s.room, room, s);
  if (!rooms) { say('门还关着。可以在这一侧落稳，等下一次开门。'); return false; }
  const surface = getGeometry(room, s).surfaces.find(item => item.id === target.surfaceId);
  const offset = surface ? clamp((target.x - surface.x1) / (surface.x2 - surface.x1 || 1), 0, 1) : 0;
  route = { room, target: { ...target }, offset, action, rooms, points: null, destination: null, stalled: 0 };
  s.dust.support = null;
  observation = null;
  return true;
}

function goToRoom(room) {
  const geometry = getGeometry(room, s);
  return approach(room, { ...geometry.spawn, view: true }, 'arrive');
}

function useTarget(target) {
  if (distance(s.dust, target) > 14) return approach(s.room, target);
  if (target.surfaceId) {
    const surface = getGeometry(s.room, s).surfaces.find(item => item.id === target.surfaceId);
    if (surface) attach(surface, target.x);
  }
  inspect(target);
  return true;
}

function updateRoute(dt) {
  if (!route) return;
  const geometry = getGeometry(s.room, s);
  const rooms = findRoute(s.room, route.room, s);
  if (!rooms) { route = null; say('门合上了。先在这一侧歇一会儿。'); return; }
  const targetGeometry = route.room === s.room ? geometry : getGeometry(route.room, s);
  if (route.target.id) {
    const target = targetGeometry.targets.find(item => item.id === route.target.id);
    if (!target) {
      route = null;
      say('东西已经收好了。可以在近处落稳，再看看别处。');
      settleNear();
      return;
    }
    route.target = { ...target };
  } else if (route.target.surfaceId) {
    const surface = targetGeometry.surfaces.find(item => item.id === route.target.surfaceId);
    if (!surface) {
      route = null;
      settleNear();
      return;
    }
    route.target.x = surface.x1 + (surface.x2 - surface.x1) * route.offset;
    route.target.y = surface.y - 2;
  }
  const opening = rooms.length ? geometry.exits.find(item => item.to === rooms[0] && item.open) : null;
  const destination = opening || route.target;
  if (!route.points || route.destination !== `${s.room}:${destination.x}:${destination.y}`) {
    route.points = pathInside(s.room, s.dust, destination, s);
    route.destination = `${s.room}:${destination.x}:${destination.y}`;
    if (!route.points) { route = null; say('沿家具边缘绕一绕，可以找到近处的空隙。'); return; }
  }
  const point = route.points[0];
  if (point) {
    const d = distance(s.dust, point), step = Math.min(d, dt * 108);
    if (d > 0) Object.assign(s.dust, constrainPoint(s.room, s.dust, {
      x: s.dust.x + (point.x - s.dust.x) / d * step,
      y: s.dust.y + (point.y - s.dust.y) / d * step,
    }, s));
    const remaining = distance(s.dust, point);
    if (remaining < .01) {
      Object.assign(s.dust, point);
      route.points.shift();
      route.stalled = 0;
    } else {
      route.stalled = d - remaining < dt ? route.stalled + dt : 0;
      if (route.stalled > .4) {
        route.points = null;
        route.stalled = 0;
      }
    }
    return;
  }
  if (opening) {
    s.room = opening.to;
    Object.assign(s.dust, opening.entry, { support: null });
    route.points = null;
    normalizeDust();
    uiSignature = '';
    save();
    return;
  }
  const arrived = route;
  route = null;
  if (arrived.target.surfaceId) {
    const surface = geometry.surfaces.find(item => item.id === arrived.target.surfaceId);
    if (surface) attach(surface, arrived.target.x);
  }
  if (arrived.action === 'inspect') inspect(arrived.target);
  else if (arrived.action === 'settle') save();
}

function processNodes(committed) {
  for (const node of committed) {
    if (s.dust.support === 'car') {
      const carried = Object.keys(ROOMS).map(room => carPosition(s, room)).find(Boolean);
      if (carried) { s.room = carried.room; normalizeDust(); }
    }
    const memory = node.line.memory;
    const target = getGeometry(node.event.room, s).targets.find(item => item.id === node.event.target);
    if (memory && target && s.room === node.event.room && distance(s.dust, target) <= (memory.mode === 'heard' ? 310 : 190)) {
      chapterMemories?.record(memory.id, memory.branch);
    }
    const effects = { ...node.line.effects, ...(node.completedEvent ? node.event.effects : {}) };
    if (effects.tableMoved === true || effects.bookMoved === true || effects.chairNearWindow === true) {
      s.motion = { id: effects.chairNearWindow ? 'chair' : effects.tableMoved ? 'table' : 'book', progress: 0 };
    }
    let soundName = node.event.sound || (node.completedEvent ? 'cloth' : '');
    // Opening the valve cues the flow once. The soundscape owns the final drop.
    if (node.event.id === 'test-water') soundName = node.line === node.event.lines[0] ? 'water' : '';
    if (soundName) sound.cue(soundName, s.room === node.event.room ? 1 : .23);
    normalizeDust();
    route && (route.points = null);
    save();
  }
}

function advanceDialogue() {
  if (frozen() || s.transition || s.entry || inCinema()) return false;
  if (observation) { observation = null; captionSignature = ''; return true; }
  if (s.travel) {
    const result = tickTravel(s, 0, true);
    if (result) afterTravel(result);
    return !!result;
  }
  const line = lineOf(s);
  if (!line || s.lineElapsed < lineMinimum(line)) return false;
  const node = commitLine(s);
  if (node) processNodes([node]);
  renderUI();
  return true;
}

function afterTravel(result) {
  if (result.arrived) {
    const onBundle = ['box', 'car'].includes(result.carrier?.id);
    const carried = onBundle && Object.keys(ROOMS).map(room => carPosition(s, room)).find(Boolean);
    if (carried) spawnAt(carried.room, 'car');
    else spawnAt(stageOf(s).room, 'coat');
    showCard();
    resetUI();
  }
  save();
}

function confirmNext() {
  if (frozen() || s.transition || inCinema() || !storyReady(s)) return false;
  const next = stageOf(s).next;
  if (!next) return false;
  if (next.kind === 'finish' && s.room === 'neighbor') {
    const target = getGeometry('NR', s).targets.find(item => item.id === 'window');
    if (target) approach('NR', target, 'settle');
    return false;
  }
  if (next.kind === 'travel') {
    const choices = next.targets || [next.target || { room: stageOf(s).room, id: 'coat' }];
    const chosen = choices.find(choice => {
      const t = getGeometry(choice.room, s).targets.find(item => item.id === choice.id);
      return t && s.room === choice.room && s.dust.support === t.surfaceId && distance(s.dust, t) <= 22;
    }) || choices[0];
    const room = chosen.room, id = chosen.id;
    const target = getGeometry(room, s).targets.find(item => item.id === id);
    if (s.room !== room || s.dust.support !== target?.surfaceId || distance(s.dust, target) > 22) {
      if (target) approach(room, target, 'settle');
      return false;
    }
    beginTravel(s, { room, id });
    route = null;
    observation = null;
    clearInput();
    sound.cue('cloth');
  } else if (!s.dust.support) {
    settleNear();
    return false;
  } else if (next.kind === 'finish') {
    beginEnding(s);
    chapterMemories?.record('ch5.long-day', 'closing');
    clearInput();
    route = observation = null;
    syncSound();
  } else {
    beginTransition(s, next.id);
    route = null;
    observation = null;
    clearInput();
  }
  save();
  renderUI();
  return true;
}

function setPause(value) {
  paused = !!value;
  clearInput();
  $('pause-screen').hidden = !paused;
  $('pause').setAttribute('aria-pressed', String(paused));
  $('restart-confirm').hidden = true;
  if (paused) renderPause();
  syncSound();
  save();
  focusCurrentLayer();
}

function renderPause() {
  $('act-list').replaceChildren();
  for (let act = 0; act < ACTS.length; act++) {
    const stage = STAGES.find(item => item.act === act && item.id !== '5-00');
    const button = document.createElement('button');
    button.textContent = `${nums[act]} · ${ACTS[act].title}`;
    button.disabled = STAGES.indexOf(stage) > Math.max(s.unlocked, replayMain?.unlocked || 0);
    button.classList.toggle('current', s.act === act);
    button.addEventListener('click', () => beginReplay(stage.id));
    $('act-list').append(button);
  }
  $('room-list').replaceChildren();
  for (const room of Object.values(ROOMS).filter(item => item.region === stageOf(s).region)) {
    const button = document.createElement('button');
    button.textContent = room.name;
    button.classList.toggle('current', s.room === room.id);
    button.disabled = !!s.travel || !!s.entry || inCinema() || !findRoute(s.room, room.id, s);
    button.addEventListener('click', () => { setPause(false); goToRoom(room.id); });
    $('room-list').append(button);
  }
  $('return-main').hidden = !replayMain;
}

function beginReplay(stageId) {
  if (!replayMain) replayMain = serializeState(s);
  memories?.noteRevisit();
  const muted = s.muted, unlocked = Math.max(s.unlocked, replayMain.unlocked);
  s = createState(stageId);
  s.muted = muted;
  s.unlocked = unlocked;
  spawnAt(s.room, null);
  endingOpen = false;
  $('ending').hidden = true;
  resetUI();
  showCard();
  setPause(false);
}

function leaveReplay() {
  if (!replayMain) return;
  const muted = s.muted;
  s = serializeState(replayMain);
  s.muted = muted;
  replayMain = null;
  endingOpen = endingFinished();
  $('ending').hidden = !endingOpen;
  cardUntil = 0;
  resetUI();
  normalizeDust();
  setPause(false);
  save();
}

function restart() {
  const muted = s.muted;
  refreshSaved();
  replayMain = null;
  s = createState();
  s.muted = muted;
  spawnAt(s.room, 'window');
  endingOpen = false;
  $('ending').hidden = true;
  resetUI();
  showCard();
  setPause(false);
}

function setMenu(value) {
  menuOpen = !!value;
  $('chapter-menu').hidden = !menuOpen;
  $('chapters').setAttribute('aria-expanded', String(menuOpen));
  clearInput();
  syncSound();
  save();
  focusCurrentLayer();
}

function moveManual(dt) {
  let x = Number(keys.has('ArrowRight') || keys.has('d')) - Number(keys.has('ArrowLeft') || keys.has('a'));
  let y = Number(keys.has('ArrowDown') || keys.has('s')) - Number(keys.has('ArrowUp') || keys.has('w'));
  if (stick.active) { x = stick.x; y = stick.y; }
  if (!x && !y && !keys.has(' ')) {
    if (doorway) doorway.released = true;
    return false;
  }
  route = null;
  s.dust.support = null;
  const magnitude = Math.max(1, Math.hypot(x, y));
  const gust = keys.has(' ');
  const wind = s.flags.waterTested ? -1 : 1;
  const before = { x: s.dust.x, y: s.dust.y };
  const desired = { x: s.dust.x + (x / magnitude * 118 + (gust ? wind * 43 : 0)) * dt,
    y: s.dust.y + (y / magnitude * 102 - (gust ? 53 : 0)) * dt };
  const movement = { x: desired.x - s.dust.x, y: desired.y - s.dust.y };
  const length = Math.hypot(movement.x, movement.y) || 1;
  const direction = { x: movement.x / length, y: movement.y / length };
  Object.assign(s.dust, constrainPoint(s.room, s.dust, desired, s));
  const exits = getGeometry(s.room, s).exits;
  if (doorway) {
    const reverse = exits.find(exit => exit.to === doorway.from);
    if (!reverse || doorway.room !== s.room || distance(s.dust, reverse) > 40) doorway = null;
    else {
      const toDoor = { x: reverse.x - before.x, y: reverse.y - before.y };
      const toDoorLength = Math.hypot(toDoor.x, toDoor.y) || 1;
      const towardDoor = (direction.x * toDoor.x + direction.y * toDoor.y) / toDoorLength;
      const changedDirection = direction.x * doorway.x + direction.y * doorway.y < .5;
      if ((doorway.released || changedDirection) && towardDoor > .7) doorway = null;
    }
  }
  for (const exit of exits) {
    if (doorway?.room === s.room && exit.to === doorway.from) continue;
    const exitDistance = distance(s.dust, exit);
    if (exit.open && exitDistance < 17 && exitDistance < distance(before, exit) - .000001) {
      const from = s.room;
      s.room = exit.to;
      Object.assign(s.dust, exit.entry, { support: null });
      doorway = { room: s.room, from, ...direction, released: false };
      normalizeDust();
      uiSignature = '';
      save();
      break;
    }
  }
  return true;
}

function update(dt) {
  if (frozen()) return;
  sceneTime += dt;
  if (observation && sceneTime >= observation.until) observation = null;
  if (inCinema()) {
    tickEnding(s, dt);
    if (endingFinished()) {
      endingOpen = true; $('ending').hidden = false; clearInput(); syncSound(); save(); focusCurrentLayer();
    }
  } else if (s.transition) {
    if (tickTransition(s, dt)) {
      normalizeDust();
      resetUI();
      showCard();
      save();
    }
    if (!s.transition) save();
  } else if (s.travel) {
    const result = tickTravel(s, dt);
    if (result) afterTravel(result);
    const travel = s.travel;
    if (travel) {
      const direction = Number(keys.has('ArrowRight') || keys.has('d')) - Number(keys.has('ArrowLeft') || keys.has('a')) + stick.x;
      travel.foldX = clamp(travel.foldX + direction * dt, -1, 1);
      if (keys.has('ArrowUp') || keys.has('w') || (stick.active && stick.y < -.35)) travel.pose = 'peek';
      if (keys.has('ArrowDown') || keys.has('s') || (stick.active && stick.y > .35)) travel.pose = 'fold';
    }
  } else {
    const before = { ...s.flags };
    processNodes(tickStory(s, dt));
    if (s.motion) {
      s.motion.progress = Math.min(1, s.motion.progress + dt / 2.4);
      if (s.motion.progress >= 1) s.motion = null;
      if (route) route.points = null;
    }
    normalizeDust();
    if (before.doorOpen !== s.flags.doorOpen && s.flags.doorOpen === false) route = null;
    if (!moveManual(dt) && !route && !s.dust.support) {
      const desired = { x: s.dust.x + Math.sin(sceneTime * .6) * dt * 2,
        y: s.dust.y + dt * 2.5 };
      for (const surface of getGeometry(s.room, s).surfaces) {
        if (s.dust.x >= surface.x1 && s.dust.x <= surface.x2 && s.dust.y + 2 <= surface.y && desired.y + 2 >= surface.y) {
          attach(surface, s.dust.x);
          break;
        }
      }
      if (!s.dust.support) Object.assign(s.dust, constrainPoint(s.room, s.dust, desired, s));
    }
    updateRoute(dt);
  }
  saveElapsed += dt;
  if (saveElapsed > 2) { saveElapsed = 0; save(); }
  sound.update(sceneState());
}

function currentTargets() {
  if (s.travel || s.entry || s.transition || inCinema() || !started) return [];
  const geometry = getGeometry(s.room, s), event = eventOf(s);
  const next = storyReady(s) ? stageOf(s).next : null;
  const ranked = geometry.targets.map(target => ({ ...target, priority:
    next?.kind === 'travel' && target.id === (next.target?.id || 'coat') ? -1000 :
      event?.room === s.room && event.target === target.id ? -600 : distance(s.dust, target) }));
  return ranked.sort((a, b) => a.priority - b.priority).slice(0, 3);
}

function nearbyLine() {
  const event = eventOf(s);
  if (!event || event.room !== s.room) return false;
  const target = getGeometry(event.room, s).targets.find(item => item.id === event.target);
  return !target || distance(s.dust, target) < 340;
}

function contextActions() {
  if (frozen() || s.transition) return [];
  if (s.travel || inCinema()) return [];
  if (storyReady(s)) {
    const next = stageOf(s).next;
    if (!next) return [];
    if (next.kind === 'travel') {
      const choices = next.targets || [next.target || { room: stageOf(s).room, id: 'coat' }];
      const current = choices.map(choice => ({ room: choice.room, target: getGeometry(choice.room, s).targets.find(item => item.id === choice.id) }))
        .find(choice => choice.target && s.room === choice.room && s.dust.support === choice.target.surfaceId && distance(s.dust, choice.target) <= 22);
      const room = current?.room || choices[0].room;
      const target = current?.target || getGeometry(room, s).targets.find(item => item.id === choices[0].id);
      const onCloth = !!current;
      const actions = [{ id: 'next-stage', label: onCloth ? next.label : `靠近${target?.label || '衣料'}，准备出发`, run: confirmNext }];
      if (next.stay) actions.push({ id: 'stay-home', label: next.stayLabel || '留在这里，等人回来', run() {
        if (!s.dust.support) { settleNear(); return; }
        beginTransition(s, next.id); clearInput(); route = observation = null; save();
      } });
      return actions;
    }
    if (!s.dust.support) return [{ id: 'settle', label: '在附近落稳', run: settleNear }];
    return [{ id: 'next-stage', label: next.kind === 'finish' && s.room === 'neighbor' ? '沿门路，回到开着窗的房间' : next.label, run: confirmNext }];
  }
  const event = eventOf(s);
  const target = event && getGeometry(event.room, s).targets.find(item => item.id === event.target);
  const actions = [];
  if (target && (!nearbyLine() || distance(s.dust, target) > 190)) actions.push({ id: 'watch', label: `去${ROOMS[event.room]?.name || '近处'}看看`, run: () => approach(event.room, target, 'watch') });
  if (!s.dust.support) actions.push({ id: 'settle', label: '在附近落稳', run: settleNear });
  return actions;
}

function renderUI() {
  const stage = stageOf(s), event = eventOf(s), line = lineOf(s);
  const geometry = getGeometry(s.room, s);
  const cinema = inCinema();
  $('experience').classList.toggle('cinema', cinema || endingOpen);
  document.body.classList.toggle('c5-cinema', cinema || endingOpen);
  $('cinema-controls').hidden = !cinema || paused || menuOpen || memoriesOpen;
  $('place').textContent = ROOMS[s.room]?.name || '';
  $('clock').textContent = stage.time;
  $('status').textContent = `${nums[s.act]} · ${ACTS[s.act].title}${replayMain ? ' · 重访' : ''}`;
  [...$('progress').children].forEach((node, index) => {
    node.classList.toggle('active', index === s.act);
    node.classList.toggle('done', index < s.act);
  });
  $('act-card').classList.toggle('visible', started && !s.entry && sceneTime < cardUntil && !s.travel && !cinema);
  $('hotspots').hidden = frozen() || !!s.travel || !!s.entry || !!s.transition;
  const targets = currentTargets();
  const signature = s.room + ':' + targets.map(item => `${item.id}:${item.x}:${item.y}`).join('|');
  if (signature !== uiSignature) {
    uiSignature = signature;
    nodes.clear();
    $('hotspots').replaceChildren();
    for (const target of targets) {
      const button = document.createElement('button');
      button.className = 'home-hotspot';
      button.dataset.target = target.id;
      button.setAttribute('aria-label', `靠近并查看${target.label}`);
      const label = document.createElement('span');
      label.textContent = target.label;
      button.append(label);
      button.addEventListener('click', () => useTarget(target));
      nodes.set(target.id, button);
      $('hotspots').append(button);
    }
  }
  for (const target of targets) nodes.get(target.id)?.classList.toggle('near', distance(s.dust, target) < 32);
  positionHotspots($('hotspots'), canvas, targets, nodes);
  let text = '', speaker = '', canNext = false, far = false;
  if (observation) { text = observation.text; speaker = observation.speaker; canNext = true; }
  else if (s.travel) {
    const segment = travelSegments(s)[s.travel.index];
    text = segment?.text || segment?.label || '衣料托住了你。';
    speaker = segment?.label || '随衣角';
    canNext = true;
  }
  else if (line) {
    if (nearbyLine()) { text = line.text; speaker = line.speaker || ''; canNext = true; }
    else { text = `远处传来${event.room === 'kitchen' ? '厨房的水声和碗筷声' : event.room === 'office' ? '轻轻的翻纸声' : '脚步与低低的说话声'}。`; far = true; }
  } else if (storyReady(s)) text = s.completed ? '窗开着。你可以在这里再留一会儿。' : '这一阵声音，慢慢静了下来。';
  const captionKey = `${text}|${speaker}|${canNext}|${far}`;
  if (captionKey !== captionSignature) {
    captionSignature = captionKey;
    $('line').textContent = text;
    $('speaker').textContent = speaker;
    $('next').hidden = !canNext;
    $('caption').classList.toggle('far', far);
  }
  $('next').disabled = frozen() || !!s.transition;
  const actions = contextActions();
  const actionKey = actions.map(action => action.id + action.label).join('|');
  if (actionKey !== contextSignature) {
    contextSignature = actionKey;
    $('context-actions').replaceChildren();
    for (const action of actions) {
      const button = document.createElement('button');
      button.textContent = action.label;
      button.dataset.action = action.id;
      button.setAttribute('aria-keyshortcuts', 'E Enter');
      const shortcut = document.createElement('span');
      shortcut.className = 'c4-action-key';
      shortcut.textContent = 'E / ↵';
      shortcut.setAttribute('aria-hidden', 'true');
      button.append(shortcut);
      button.addEventListener('click', () => {
        if (frozen() || s.transition) return;
        action.run();
        renderUI();
        if (!frozen()) canvas.focus({ preventScroll: true });
      });
      $('context-actions').append(button);
    }
  }
  $('travel-actions').hidden = !s.travel;
  document.querySelectorAll('[data-travel-pose]').forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.travelPose === s.travel?.pose));
    button.disabled = frozen() || !s.travel || !!s.transition;
  });
  const waitingOutside = ['landing', 'NE'].includes(s.room) && s.flags.doorOpen === false;
  $('objective').textContent = route ? '沿着开口，缓缓靠近。' : waitingOutside ? '门关着。可以在外侧落稳，等下一次开门。' : s.travel ? '衣料托着你，经过门槛和街道。' : storyReady(s) ? (stage.next?.label || '窗边还有风。') : event ? `${ROOMS[event.room]?.name || ''} · ${getGeometry(event.room, s).targets.find(item => item.id === event.target)?.label || '近处的生活'}` : '沿家具的边缘，看看这里。';
  const transition = s.transition;
  $('curtain').style.opacity = transition ? String(transition.elapsed < .55 ? transition.elapsed / .55 : Math.max(0, (1.1 - transition.elapsed) / .55)) : '0';
  $('transition-text').textContent = transition ? STAGES.find(item => item.id === transition.to)?.time || '' : '';
  $('interact').disabled = frozen() || !!s.travel || !!s.transition || cinema;
  let interactLabel = '停留';
  if (s.entry) interactLabel = '前往';
  else if (canNext && !s.travel) interactLabel = '继续';
  else if (actions.length) {
    if (s.dust.support) interactLabel = '确认';
    else interactLabel = stage.next?.kind === 'travel' && storyReady(s) ? '去衣角' : '落稳';
  }
  $('interact').textContent = interactLabel;
  $('gust').disabled = frozen() || !!s.travel || !!s.transition || cinema;
  $('pause').disabled = !started || endingOpen || menuOpen || memoriesOpen;
  $('routes').disabled = !started || endingOpen || menuOpen || memoriesOpen;
  $('touch').classList.toggle('suspended', frozen());
}

function draw() {
  const state = sceneState();
  if (s.cinematic) {
    const checkpoint = s.endingCheckpoint || s;
    drawEnding(ctx, { ...checkpoint, elapsed: s.cinematic.elapsed }, (context, room = checkpoint.room) => {
      drawFiveScene(context, room, { ...checkpoint, paused: true, event: null });
      drawFiveForeground(context, room, checkpoint, checkpoint.dust);
    });
    return;
  }
  if (s.travel) drawFiveTravel(ctx, { ...s.travel, segment: travelSegments(s)[s.travel.index] }, state);
  else drawFiveScene(ctx, s.room, state);
  const dust = s.travel ? travelDustPosition(s.travel) : s.dust;
  ctx.save();
  ctx.globalAlpha = .18;
  ctx.fillStyle = '#fff0b5';
  ctx.fillRect(Math.round(dust.x) - 4, Math.round(dust.y) - 3, 8, 6);
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#fff5cd';
  ctx.fillRect(Math.round(dust.x) - 1, Math.round(dust.y) - 1, 2, 2);
  ctx.restore();
  if (!s.travel) drawFiveForeground(ctx, s.room, state, dust);
}

function interact() {
  if (frozen() || s.transition || inCinema()) return;
  if (observation || s.travel || (lineOf(s) && nearbyLine())) return advanceDialogue();
  if (storyReady(s)) {
    const action = contextActions()[0];
    if (action) { action.run(); renderUI(); return; }
  }
  const targets = getGeometry(s.room, s).targets.slice().sort((a, b) => distance(s.dust, a) - distance(s.dust, b));
  if (targets[0] && distance(s.dust, targets[0]) < 65) useTarget(targets[0]);
  else settleNear();
}

$('start').addEventListener('click', () => start(false));
$('continue').addEventListener('click', () => start(true));
$('next').addEventListener('click', advanceDialogue);
$('pause').addEventListener('click', () => { if (started && !endingOpen) setPause(!paused); });
$('resume').addEventListener('click', () => setPause(false));
$('routes').addEventListener('click', () => { if (started && !endingOpen && !menuOpen && !memoriesOpen) setPause(true); });
$('return-main').addEventListener('click', leaveReplay);
$('restart').addEventListener('click', () => { $('restart-confirm').hidden = false; $('restart-yes').focus({ preventScroll: true }); });
$('restart-no').addEventListener('click', () => { $('restart-confirm').hidden = true; $('restart').focus({ preventScroll: true }); });
$('restart-yes').addEventListener('click', restart);
$('revisit').addEventListener('click', () => beginReplay('5-01'));
function backToFinalScene() {
  if (!returnToFinalScene(s)) return;
  endingOpen = false; paused = false;
  $('ending').hidden = true; $('pause-screen').hidden = true;
  resetUI(); normalizeDust(); syncSound(); save(); renderUI(); focusCurrentLayer();
}
function watchEndingAgain() {
  if (!replayEnding(s)) return;
  endingOpen = false; paused = false;
  $('ending').hidden = true; $('pause-screen').hidden = true;
  resetUI(); syncSound(); save(); renderUI(); focusCurrentLayer();
}
$('stay').addEventListener('click', backToFinalScene);
$('ending-replay').addEventListener('click', watchEndingAgain);
$('cinema-back').addEventListener('click', backToFinalScene);
$('cinema-skip').addEventListener('click', () => {
  if (!inCinema() || frozen()) return;
  tickEnding(s, ENDING_DURATION); endingOpen = true; $('ending').hidden = false;
  clearInput(); syncSound(); save(); renderUI(); focusCurrentLayer();
});
$('chapters').addEventListener('click', () => setMenu(!menuOpen));
$('ending-chapters').addEventListener('click', () => setMenu(true));
$('chapter-close').addEventListener('click', () => setMenu(false));
$('chapter-current').addEventListener('click', () => setMenu(false));
$('chapter-menu').addEventListener('click', event => { if (event.target === $('chapter-menu')) setMenu(false); });
$('sound').addEventListener('click', () => { sound.start(); s.muted = !s.muted; syncSound(); save(); });
$('fullscreen').addEventListener('click', async () => {
  const experience = $('experience');
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else if (document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen();
    else experience.classList.toggle('c4-expanded');
  } catch { experience.classList.toggle('c4-expanded'); }
});
$('interact').addEventListener('click', interact);
$('gust').addEventListener('pointerdown', event => { if (!frozen() && !s.transition && !s.travel) { keys.add(' '); event.preventDefault(); } });
for (const name of ['pointerup', 'pointercancel', 'pointerleave']) $('gust').addEventListener(name, () => keys.delete(' '));
$('gust').addEventListener('keydown', event => {
  if (![' ', 'Enter'].includes(event.key)) return;
  event.preventDefault();
  if (!frozen() && !s.transition && !s.travel) keys.add(' ');
});
$('gust').addEventListener('keyup', event => {
  if ([' ', 'Enter'].includes(event.key)) { keys.delete(' '); event.preventDefault(); }
});
$('gust').addEventListener('blur', () => keys.delete(' '));
document.querySelectorAll('[data-travel-pose]').forEach(button => button.addEventListener('click', () => {
  if (s.travel && !frozen() && !s.transition) { s.travel.pose = button.dataset.travelPose; sound.cue('cloth'); save(); renderUI(); }
}));

window.addEventListener('keydown', event => {
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  if (key === 'Tab' && !memoriesOpen) {
    const layer = ['chapter-menu', 'ending', 'pause-screen'].map($).find(node => !node.hidden);
    const controls = layer ? [...layer.querySelectorAll('button, [href], [tabindex]:not([tabindex="-1"])')]
      .filter(node => !node.disabled && node.offsetParent !== null) : [];
    const first = controls[0], last = controls[controls.length - 1];
    if (first && (!layer.contains(document.activeElement) || event.shiftKey && document.activeElement === first || !event.shiftKey && document.activeElement === last)) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    }
    return;
  }
  if (key === 'Escape') {
    event.preventDefault();
    if (menuOpen) setMenu(false);
    else if (memoriesOpen) memories?.close();
    else if (started && !endingOpen) setPause(!paused);
    return;
  }
  if (event.target instanceof HTMLElement) {
    if (event.target.closest('input,textarea,select,[contenteditable="true"]')) return;
    if (event.target.closest('button,a') && ['Enter', ' '].includes(key)) return;
  }
  if (key === 'm') { if (!event.repeat) $('sound').click(); return; }
  if (frozen() || s.transition || inCinema()) return;
  if (key === 'Enter' || key === 'e') {
    event.preventDefault();
    if (event.repeat) return;
    interact();
    return;
  }
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' ', 'w', 'a', 's', 'd'].includes(key)) {
    event.preventDefault();
    keys.add(key);
  }
});
window.addEventListener('keyup', event => {
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  keys.delete(key);
  if (doorway && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'w', 'a', 's', 'd', ' '].includes(key)) doorway.released = true;
});
window.addEventListener('blur', () => { clearInput(); save(); sound.setPaused(true); });
window.addEventListener('focus', () => { syncSaved(); syncSound(); });
document.addEventListener('visibilitychange', () => { clearInput(); save(); syncSound(); });
window.addEventListener('pagehide', () => { save(); sound.setPaused(true); });
window.addEventListener('pageshow', () => { frameTime = performance.now(); syncSaved(); chapterMemories?.sync(); syncSound(); });
window.addEventListener('storage', event => { if (event.key === SAVE_KEY || event.key === null) syncSaved(); });

canvas.addEventListener('pointerdown', event => {
  if (frozen() || s.travel || s.transition || inCinema()) return;
  drag = { x: event.clientX, y: event.clientY, moved: false, id: event.pointerId };
  canvas.setPointerCapture(event.pointerId);
  event.preventDefault();
});
canvas.addEventListener('pointermove', event => {
  if (!drag || drag.id !== event.pointerId || frozen() || s.transition || s.travel || inCinema()) return;
  const rect = canvas.getBoundingClientRect();
  const dx = (event.clientX - drag.x) / rect.width * 768;
  const dy = (event.clientY - drag.y) / rect.height * 432;
  if (Math.abs(dx) + Math.abs(dy) > 1) drag.moved = true;
  route = null;
  s.dust.support = null;
  Object.assign(s.dust, constrainPoint(s.room, s.dust, { x: s.dust.x + dx, y: s.dust.y + dy }, s));
  drag.x = event.clientX; drag.y = event.clientY;
});
canvas.addEventListener('pointerup', event => {
  if (!drag || event.pointerId !== drag.id) return;
  const tap = !drag.moved;
  drag = null;
  if (tap && !s.entry && !s.transition && !s.travel && !frozen() && !inCinema()) {
    const rect = canvas.getBoundingClientRect();
    const point = { x: (event.clientX - rect.x) / rect.width * 768, y: (event.clientY - rect.y) / rect.height * 432 };
    const geometry = getGeometry(s.room, s);
    const opening = geometry.exits.find(item => distance(item, point) < 38);
    if (opening?.open) goToRoom(opening.to);
    else approach(s.room, point, 'arrive');
  }
  save();
});
canvas.addEventListener('pointercancel', () => { drag = null; });

if (!preview) {
  memories = initMemories({
    isMuted: () => s.muted,
    playChime: () => sound.cue('chime'),
    detailFor: id => chapterMemories?.detail(id),
    onOpen() { memoriesOpen = true; clearInput(); syncSound(); save(); },
    onClose() { memoriesOpen = false; syncSound(); focusCurrentLayer(); return false; },
  });
  chapterMemories = createChapterFiveMemories({ api: memories, branches: MEMORY_BRANCHES });
  chapterMemories.sync(saved ? savedRecord.evidence : null);
} else document.querySelectorAll('[data-memories-open]').forEach(button => { button.disabled = true; });

stickControl = initFloatingStick({
  pad: $('touch'), joystick: $('joystick'), knob: $('joystick-knob'), stage: $('stage'), stick,
  playable: () => !frozen() && !s.transition && !inCinema(),
});

function snapshot() {
  return {
    ...serializeState(s), started, paused, frozen: frozen(), replay: !!replayMain,
    ready: storyReady(s), currentEvent: eventOf(s)?.id || null,
    currentLine: lineOf(s)?.text || null,
    eventRoom: eventOf(s)?.room || null, eventTarget: eventOf(s)?.target || null,
    actions: contextActions().map(item => ({ id: item.id, label: item.label })),
    route: route ? { room: route.room, action: route.action, target: route.target } : null,
    evidence: chapterMemories?.evidence() || {}, audio: sound.snapshot(),
  };
}
window.__dustFive = { snapshot };
if (qa) Object.assign(window.__dustFive, {
  advance(seconds) {
    let remaining = Math.max(0, Math.min(7200, Number(seconds) || 0));
    while (remaining > .00001) { const dt = Math.min(.05, remaining); update(dt); remaining -= dt; }
    renderUI(); draw(); return snapshot();
  },
  next: advanceDialogue,
  rest: confirmNext,
  target(room, id) {
    const target = getGeometry(room, s).targets.find(item => item.id === id);
    return target ? approach(room, target) : false;
  },
  go: goToRoom, save, pause: setPause,
});
window.__dustAudio = { snapshot: () => sound.snapshot() };

function frame(now) {
  const dt = Math.min(.05, Math.max(0, (now - frameTime) / 1000));
  frameTime = now;
  update(dt);
  renderUI();
  draw();
  requestAnimationFrame(frame);
}
syncSound();
renderUI();
draw();
requestAnimationFrame(frame);
