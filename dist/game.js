import { drawLandscape, groundAt, drawTumbleweed, dustBirthPoint, drawMeteoriteOrigin } from './landscape.js?v=stellar-origin';
import { drawRoadside, roadsideTarget, drawTown } from './outside.js?v=boarding-polish';
import { drawPocket, drawRoom, ROOM_LAYOUT } from './inside.js?v=gentle-baby';
import { Soundscape } from './sound.js?v=indoor-air-1';
import { drawMeteorArrival, METEOR_ARRIVAL_DURATION } from './meteor-arrival.js?v=wide-sky';
import { initMemories } from './memories.js?v=memories-sync-20261113';

const $ = id => document.getElementById(id);
const canvas = $('world');
const ctx = canvas.getContext('2d', { alpha: false });
const W = canvas.width, H = canvas.height;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const numerals = ['一', '二', '三', '四', '五'];
// brandAt/brandUntil are sceneTime; the rest are measured from desertAt, the
// moment the arrival's final desert tail begins.
const ORIGIN = { spaceAt: 2.6, desertAt: 2.6 + METEOR_ARRIVAL_DURATION - 3.4, brandAt: 3.0, brandUntil: 7.2, liftAt: 3.4, liftDuration: 2.6, titleAt: 3.4, titleUntil: 5.6, quoteAt: 5.8, quoteUntil: 10.6, controlAt: 5.8 };
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const scenes = [
  { id: 'desert', name: '风里没有名字', place: '荒芜沙漠', width: 2150, start: [302, 278], cruise: 278, objective: '向右，去风吹来的地方。', wind: '风向 · 东' },
  { id: 'roadside', name: '有人经过', place: '公路边', width: 1250, start: [92, 285], cruise: 284, target: () => roadsideTarget(state.sceneTime, state.phase === 'boarding' ? state.actionTime : 0), action: '落在衣角', objective: '前面有人等车。靠近那片衣角。', wind: '风向 · 东' },
  { id: 'pocket', name: '衣袋里的东西', place: '衣袋里', width: W, start: [126, 176], cruise: 245, target: () => ({ x: 563, y: 310 }), action: '停在木车旁', objective: '循着木头的轻响，靠近那辆小车。', wind: '车身 · 轻晃' },
  { id: 'town', name: '有人在等他', place: '沙漠边的小镇', width: 1900, start: [100, 270], cruise: 282, target: () => ({ x: 1640, y: 292 }), action: '随他进屋', objective: '跟着赶路的人，去那扇亮着灯的门。', wind: '暮风 · 东' },
  { id: 'room', name: '第一次停留', place: '一间小屋', width: W, start: [ROOM_LAYOUT.start.x, ROOM_LAYOUT.start.y], cruise: ROOM_LAYOUT.cruiseY, target: () => ({ x: ROOM_LAYOUT.toy.x, y: ROOM_LAYOUT.toy.y }), action: '落入轴缝', objective: '慢慢落下，找一个能停留的地方。', wind: '屋里 · 微风' },
];
const SAVE_KEY = 'dust.chapter.one.v2';
let saved = null;
try {
  const value = JSON.parse(localStorage.getItem(SAVE_KEY));
  if (value && Number.isInteger(value.scene) && value.scene >= 0 && value.scene < scenes.length) {
    saved = {
      scene: value.scene,
      unlocked: Number.isInteger(value.unlocked) ? clamp(value.unlocked, value.scene, 4) : value.scene,
      completed: value.scene === 4 && value.completed === true,
      muted: value.muted === true,
    };
  }
} catch { /* The journey remains playable without storage. */ }
const state = {
  scene: 0, phase: 'waiting', sceneTime: 0, actionTime: 0, worldTime: 0,
  paused: false, muted: saved?.muted ?? false, cameraX: 0, gust: 0, wind: 1,
  transition: null, autoApproach: false, unlocked: clamp(saved?.unlocked ?? 0, 0, 4),
  completed: false, settled: 0, touchedHand: false, handTime: -100,
  originStory: false,
};
const dust = { ...dustBirthPoint(H), vx: 0, vy: 0, trail: [] };
const pointer = { active: false, id: null, x: 0, y: 0 };
const stick = { active: false, id: null, x: 0, y: 0, mag: 0 };
const keys = new Set();
let sound = null, last = performance.now(), trailClock = 0, lastCaption = '', lastObjective = '', chapterMenuOpen = false;
let memories = null, memoryIdle = 0;
let replayMain = null;

function saveJourney() {
  const progress = replayMain?.state || state;
  saved = { scene: progress.scene, unlocked: progress.unlocked, completed: progress.completed, muted: state.muted };
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(saved)); }
  catch { $('save-note')?.remove(); }
}
function clearInput() {
  keys.clear(); pointer.active = false; pointer.id = null; resetStick(); state.autoApproach = false;
  memoryIdle = 0;
}
function resetStick() {
  stick.active = false; stick.id = null; stick.x = 0; stick.y = 0; stick.mag = 0;
  $('joystick')?.classList.remove('engaged');
  const knob = $('joystick-knob');
  if (knob) knob.style.transform = 'translate(0px, 0px)';
}
function focusCanvas() { canvas.focus({ preventScroll: true }); }
function enableSound() {
  try { sound ??= new Soundscape(); sound.resume(); } catch { sound = null; }
}
function setCaption(text = '', speaker = '') {
  const signature = `${speaker}:${text}`;
  if (signature !== lastCaption) {
    $('line').textContent = text; $('speaker').textContent = speaker;
    $('whisper').classList.toggle('visible', !!text); lastCaption = signature;
  }
}
function setObjective(text = '') {
  if (text !== lastObjective) { $('objective-text').textContent = text; lastObjective = text; }
  $('objective').classList.toggle('visible', !!text && state.phase === 'playing');
}
function originDesertTime() { return state.originStory ? Math.max(0, state.sceneTime - ORIGIN.desertAt) : state.sceneTime; }
function meteorArriving() { return state.scene === 0 && state.originStory && state.sceneTime < ORIGIN.spaceAt + METEOR_ARRIVAL_DURATION; }
function updateOriginQuote() {
  const age = originDesertTime();
  const visible = state.scene === 0 && state.originStory && age > ORIGIN.quoteAt && age < ORIGIN.quoteUntil && !state.transition;
  $('origin-quote').classList.toggle('visible', visible);
  $('origin-quote').setAttribute('aria-hidden', String(!visible));
  if (age > ORIGIN.quoteUntil + 1.3 || state.scene !== 0) $('origin-quote').hidden = true;
}
function updateOriginTitle() {
  const visible = state.scene === 0 && state.originStory && !state.transition
    && state.sceneTime > ORIGIN.brandAt && state.sceneTime < ORIGIN.brandUntil;
  $('origin-title').classList.toggle('visible', visible);
  $('origin-title').setAttribute('aria-hidden', String(!visible));
  if (state.scene !== 0 || state.sceneTime > ORIGIN.brandUntil + 2) $('origin-title').hidden = true;
}
function updateProgress() {
  [...$('chapter-progress').children].forEach((step, i) => {
    step.classList.toggle('passed', i < state.scene || state.completed);
    step.classList.toggle('current', i === state.scene && !state.completed);
  });
  $('chapter-progress').setAttribute('aria-label', state.completed ? '第一章已完成' : `第 ${state.scene + 1} 段，共五段`);
  $('act-status').textContent = state.completed ? '第一章 · 已完成' : `${numerals[state.scene]} · ${scenes[state.scene].name}`;
}
function refreshSceneList() {
  $('scene-list').replaceChildren(...scenes.map((scene, i) => {
    const button = document.createElement('button');
    button.textContent = `${numerals[i]}　${scene.name}`;
    button.disabled = i > state.unlocked || !!state.transition;
    button.classList.toggle('current', i === state.scene);
    button.title = i > state.unlocked ? '尚未抵达' : '重访这个片段';
    button.addEventListener('click', () => beginReplay(i));
    return button;
  }));
  $('return-main').hidden = !replayMain;
}
function beginReplay(index) {
  if (state.transition || index > state.unlocked) return;
  replayMain ??= { state: { ...state, paused: false }, dust: { ...dust, trail: dust.trail.map(point => ({ ...point })) } };
  memories?.noteRevisit();
  setPause(false);
  transitionTo(index);
}
function leaveReplay() {
  if (!replayMain || state.transition) return;
  const muted = state.muted;
  Object.assign(state, replayMain.state, { muted });
  Object.assign(dust, replayMain.dust);
  replayMain = null;
  clearInput();
  $('pause-screen').hidden = true;
  $('pause').setAttribute('aria-pressed', 'false');
  $('pause').setAttribute('aria-label', '暂停旅程');
  $('pause-label').textContent = '暂停';
  $('pause-path').setAttribute('d', 'M8 5v14M16 5v14');
  $('ending').hidden = state.phase !== 'finished';
  $('arrival').hidden = state.phase !== 'intro' || state.sceneTime > 2.8;
  $('origin-quote').hidden = !state.originStory;
  $('origin-title').hidden = !state.originStory;
  $('stage').dataset.scene = scenes[state.scene].id;
  $('stage').classList.toggle('indoor', state.scene === 2 || state.scene === 4);
  $('place').textContent = scenes[state.scene].place;
  $('card-number').textContent = state.scene === 0 ? '第 一 章' : `第 ${numerals[state.scene]} 幕`;
  $('card-title').textContent = state.scene === 0 ? '从荒芜沙漠走来' : scenes[state.scene].name;
  $('wind-label').textContent = scenes[state.scene].wind;
  setCaption(); setObjective(); updateProgress(); refreshSceneList(); updateWorldUI(); saveJourney();
  sound?.setPaused(chapterMenuOpen || document.hidden);
  focusCanvas();
}
function enterScene(index, { intro = false, persist = true } = {}) {
  state.scene = index; state.phase = intro ? 'intro' : 'playing';
  state.sceneTime = 0; state.actionTime = 0; state.gust = 0; state.cameraX = 0;
  state.playTime = 0; state.walkerX = 155;
  state.settled = 0; state.touchedHand = false; state.handTime = -100; state.completed = false;
  state.originStory = index === 0 && intro;
  state.unlocked = Math.max(state.unlocked, index);
  if (!intro) { $('arrival').hidden = true; $('arrival').classList.remove('suspended'); }
  clearInput();
  const scene = scenes[index];
  const birth = dustBirthPoint(H);
  Object.assign(dust, { x: intro ? birth.x : scene.start[0], y: intro ? birth.y : scene.start[1], vx: 0, vy: 0, trail: [] });
  $('origin-quote').hidden = !state.originStory;
  $('origin-quote').classList.remove('visible');
  $('origin-quote').setAttribute('aria-hidden', 'true');
  $('origin-title').hidden = !state.originStory;
  $('origin-title').classList.remove('visible');
  $('origin-title').setAttribute('aria-hidden', 'true');
  $('stage').dataset.scene = scene.id;
  $('stage').classList.toggle('indoor', index === 2 || index === 4);
  $('place').textContent = scene.place;
  $('card-number').textContent = index === 0 ? '第 一 章' : `第 ${numerals[index]} 幕`;
  $('card-title').textContent = index === 0 ? '从荒芜沙漠走来' : scene.name;
  $('wind-label').textContent = scene.wind;
  $('ending').hidden = true; $('target').hidden = true;
  $('dust-marker').classList.remove('visible');
  $('scene-note').classList.toggle('visible', !intro);
  $('wind-indicator').classList.toggle('visible', !intro);
  setCaption(); setObjective(); updateProgress(); refreshSceneList();
  if (persist) saveJourney();
  focusCanvas();
}
function start(resume = false) {
  if (state.phase !== 'waiting') return;
  enableSound();
  const checkpoint = resume && saved ? { ...saved } : null;
  enterScene(checkpoint?.scene || 0, { intro: !resume, persist: !checkpoint?.completed });
  $('arrival').classList.add('started'); $('start').disabled = true;
  if (resume) { $('arrival').hidden = true; state.phase = 'playing'; memories?.unlock('origin', { silent: true }); }
  if (checkpoint?.completed) {
    Object.assign(dust, { x: ROOM_LAYOUT.toy.x, y: ROOM_LAYOUT.toy.y });
    finishChapter();
  }
  focusCanvas();
}
function transitionTo(index) {
  if (state.transition) return;
  state.transition = { to: index, elapsed: 0, switched: false };
  clearInput(); setCaption(); setObjective();
  $('target').hidden = true; $('chapter-card').classList.remove('visible');
  $('origin-quote').hidden = true; $('origin-quote').classList.remove('visible');
  $('origin-quote').setAttribute('aria-hidden', 'true');
  $('origin-title').hidden = true; $('origin-title').classList.remove('visible');
  $('origin-title').setAttribute('aria-hidden', 'true');
}
function setPause(paused) {
  if (state.phase === 'waiting' || state.phase === 'finished') return;
  state.paused = paused; clearInput();
  sound?.setPaused(paused || chapterMenuOpen || document.hidden);
  if (!paused) sound?.resume();
  $('arrival').classList.toggle('suspended', paused && state.phase === 'intro');
  $('pause-screen').hidden = !paused;
  $('pause').setAttribute('aria-pressed', String(paused));
  $('pause').setAttribute('aria-label', paused ? '继续旅程' : '暂停旅程');
  $('pause-label').textContent = paused ? '继续' : '暂停';
  $('pause-path').setAttribute('d', paused ? 'M8 5 19 12 8 19V5Z' : 'M8 5v14M16 5v14');
  if (paused) { refreshSceneList(); $('resume').focus({ preventScroll: true }); } else focusCanvas();
}
function setChapterMenu(open) {
  chapterMenuOpen = open;
  $('chapter-menu').hidden = !open;
  $('chapters').setAttribute('aria-expanded', String(open));
  if (open) {
    if (state.paused) setPause(false);
    clearInput();
    $('chapter-menu-close').focus({ preventScroll: true });
  } else if (state.phase !== 'waiting') focusCanvas();
  sound?.setPaused(open || state.paused || state.phase === 'waiting' || document.hidden);
  if (!open && !state.paused) sound?.resume();
}
function toggleSound() {
  state.muted = !state.muted;
  $('sound').setAttribute('aria-pressed', String(!state.muted));
  $('sound').setAttribute('aria-label', state.muted ? '打开音乐与环境声' : '关闭音乐与环境声');
  sound?.setMuted(state.muted);
  if (!state.muted) sound?.resume();
  if (state.phase !== 'waiting') saveJourney();
  if (state.phase !== 'waiting' && !state.paused && state.phase !== 'finished') focusCanvas();
}
function restart() {
  replayMain = null;
  sound?.setPaused(true);
  state.paused = false; state.transition = null; state.worldTime = 0;
  enterScene(0, { intro: true }); state.phase = 'waiting';
  $('curtain').style.opacity = '0'; $('pause-screen').hidden = true;
  $('pause').setAttribute('aria-pressed', 'false'); $('pause').setAttribute('aria-label', '暂停旅程');
  $('pause-label').textContent = '暂停'; $('pause-path').setAttribute('d', 'M8 5v14M16 5v14');
  $('arrival').hidden = false; $('arrival').classList.remove('started', 'fading', 'suspended');
  $('start').disabled = false; $('continue').hidden = true;
  $('start').focus({ preventScroll: true });
}
function targetPoint() { return state.completed ? null : scenes[state.scene].target?.() ?? null; }
function targetDistance() { const p = targetPoint(); return p ? Math.hypot(p.x - dust.x, p.y - dust.y) : Infinity; }
function interact() {
  if (state.phase !== 'playing' || state.completed || state.paused || state.transition || targetDistance() > 96) return;
  clearInput(); state.actionTime = 0;
  if (state.scene === 1) memories?.unlock('waiting');
  if (state.scene === 3) memories?.unlock('door');
  state.phase = ['playing', 'boarding', 'attached', 'entering', 'settling'][state.scene];
  setObjective(); $('target').hidden = true;
}
function finishChapter() {
  state.phase = 'finished'; state.completed = true; state.settled = 1;
  clearInput(); setCaption(); setObjective(); saveJourney(); updateProgress();
  memories?.unlock('wheel');
  memories?.noteChapterComplete();
  $('target').hidden = true; $('dust-marker').classList.remove('visible');
  $('ending').hidden = false; $('stay').focus({ preventScroll: true });
}

function floorAt(x) {
  if (state.scene === 4) return ROOM_LAYOUT.floorY;
  return state.scene === 0 ? groundAt(x, H) - 4 : [0, 346, 397, 366][state.scene];
}
function moveDust(dt) {
  const scene = scenes[state.scene];
  const ax = (keys.has('ArrowRight') || keys.has('d') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('a') ? 1 : 0);
  const ay = (keys.has('ArrowDown') || keys.has('s') ? 1 : 0) - (keys.has('ArrowUp') || keys.has('w') ? 1 : 0);
  const pressingGust = keys.has(' ') || keys.has('gust');
  state.gust = lerp(state.gust, pressingGust ? 1 : 0, 1 - Math.exp(-dt * 3));
  state.wind = 1 + Math.sin(state.worldTime * .37) * .28;
  const breeze = state.scene === 2 || state.scene === 4 ? 2.5 : 19;
  const stickX = stick.active ? stick.x : 0;
  const stickY = stick.active ? stick.y : 0;
  const pull = stick.active ? stick.mag : 0;
  let vx = breeze * state.wind + ax * 68 + stickX * (26 + 78 * pull) + state.gust * 37;
  let vy = (scene.cruise - dust.y) * .12 + Math.sin(state.worldTime * .9) * 6 + ay * 54 + stickY * (22 + 56 * pull) - state.gust * 10;
  const target = targetPoint();
  if (pointer.active) {
    vx = clamp((pointer.x + state.cameraX - dust.x) * .85, -100, 100);
    vy = clamp((pointer.y - dust.y) * .85, -70, 70);
  } else if (state.autoApproach && target) {
    vx = clamp((target.x - dust.x) * .85, -105, 105);
    vy = clamp((target.y - dust.y) * .85, -65, 65);
    if (targetDistance() < 24) { interact(); return; }
  } else if (target && targetDistance() < 105 && !ax && !ay && !stick.active && !pressingGust) {
    vx = (target.x - dust.x) * .8;
    vy = (target.y - dust.y) * .8;
  }
  dust.vx = lerp(dust.vx, vx, 1 - Math.exp(-dt * 2));
  dust.vy = lerp(dust.vy, vy, 1 - Math.exp(-dt * 2));
  dust.x = clamp(dust.x + dust.vx * dt, 18, scene.width - 20);
  dust.y = clamp(dust.y + dust.vy * dt, 48, floorAt(dust.x));
  if (dust.y >= floorAt(dust.x) && dust.vy > 0) dust.vy = 0;
  state.cameraX = lerp(state.cameraX, clamp(dust.x - W * .39, 0, scene.width - W), 1 - Math.exp(-dt * 2.2));
}

function storyCaption() {
  const t = state.sceneTime, s = state.scene;
  if (s === 0) {
    if (dust.x > 1150 && dust.x < 1410) return ['沙丘之外，传来了一点别的声音。'];
  }
  if (s === 1) {
    if (state.phase === 'boarding') return state.actionTime < 3.5 ? ['开往镇上的末班车，终于来了。'] : ['他把衣袋里的东西，又护紧了一些。'];
    if (t < 5) return ['路边，有人正在等车。'];
    if (dust.x > 600 && dust.x < 850) return ['鞋底补过。水壶里的水，已经不多了。'];
  }
  if (s === 2) {
    if (t < 4) return ['衣袋里，有东西轻轻碰了一下。'];
    if (t < 8.2) return ['给孩子做的？', '邻座'];
    if (t < 13) return ['嗯。现在还不会玩，先放着。', '赶路的人'];
    if (t < 18) return ['他的拇指，又摸过一遍木头边缘。'];
    if (t < 23) return ['车窗外，沙丘慢慢变成了房屋。'];
  }
  if (s === 3) {
    if (state.phase === 'entering') return state.actionTime < 2.7 ? ['先洗手。', '屋里的人'] : ['他应了一声，脚步放轻了。'];
    if (t < 5) return ['镇上的灯，一盏盏亮了。'];
    if (dust.x > 420 && dust.x < 650) return ['吃饭啦——', '远处的窗里'];
    if (dust.x > 1000 && dust.x < 1220) return ['明天再修吧，先回来。', '巷子里'];
  }
  if (s === 4) {
    if (state.phase === 'settling') return state.actionTime < 4.5 ? ['这里挡得住风。也听得见呼吸。'] : ['这一次，我没有再被吹走。'];
    if (state.sceneTime - state.handTime < 5) return ['那只小手，没有抓住光里的尘埃。'];
    if (t < 5) return ['他把小车，轻轻放在床边。'];
    if (t < 10) return ['孩子伸出手，手指张开，又慢慢合拢。'];
  }
  return [];
}

function update(dt) {
  if (state.phase === 'waiting' || state.paused || chapterMenuOpen) return;
  state.worldTime += dt;
  if (state.transition) {
    const tr = state.transition;
    tr.elapsed += dt;
    $('curtain').style.opacity = String(smooth(tr.elapsed < 1.2 ? tr.elapsed / 1.2 : (2.4 - tr.elapsed) / 1.2));
    if (tr.elapsed >= 1.2 && !tr.switched) { tr.switched = true; enterScene(tr.to); }
    if (tr.elapsed >= 2.4) { state.transition = null; $('curtain').style.opacity = '0'; focusCanvas(); }
    return;
  }
  state.sceneTime += dt;
  const t = state.sceneTime;
  if (state.phase === 'intro') {
    const age = originDesertTime();
    if (t > 1.6) $('arrival').classList.add('fading');
    if (t > 2.8) $('arrival').hidden = true;
    $('scene-note').classList.toggle('visible', !meteorArriving());
    $('chapter-card').classList.toggle('visible', !meteorArriving() && age > ORIGIN.titleAt && age < ORIGIN.titleUntil);
    if (age > ORIGIN.liftAt) {
      const rise = smooth((age - ORIGIN.liftAt) / ORIGIN.liftDuration);
      const birth = dustBirthPoint(H);
      dust.x = lerp(birth.x, scenes[0].start[0], rise);
      dust.y = lerp(birth.y, scenes[0].start[1], rise) + Math.sin(age * 2) * rise * 3;
    }
    if (age > ORIGIN.controlAt) {
      state.phase = 'playing'; state.playTime = 0; dust.vx = 15; dust.vy = -2;
      memories?.unlock('origin');
      $('wind-indicator').classList.add('visible'); focusCanvas();
    }
  } else if (state.phase === 'playing') {
    state.playTime = (state.playTime || 0) + dt;
    moveDust(dt);
    if (state.scene === 0 && dust.x > 1680) transitionTo(1);
    if (state.scene === 0 && dust.x > 1150 && dust.x < 1410) memories?.unlock('beyond');
    if (state.scene === 3 && dust.x > 420 && dust.x < 650) memories?.noteWord('window');
    if (state.scene === 3 && dust.x > 1000 && dust.x < 1220) memories?.noteWord('alley');
    if (state.scene === 4 && !state.touchedHand && Math.hypot(dust.x - ROOM_LAYOUT.hand.x, dust.y - ROOM_LAYOUT.hand.y) < 55) {
      state.touchedHand = true; state.handTime = t;
      memories?.unlock('hand');
    }
    const idle = !pointer.active && !stick.active && !keys.size;
    memoryIdle = idle ? memoryIdle + dt : 0;
    if (memoryIdle > 45) memories?.unlock('still');
    if (state.scene > 0) $('chapter-card').classList.toggle('visible', t > .8 && t < 4.6);
    else $('chapter-card').classList.remove('visible');
  } else if (state.phase !== 'finished') {
    state.actionTime += dt;
    const target = targetPoint();
    if (target) {
      dust.x = lerp(dust.x, target.x, 1 - Math.exp(-dt * 2));
      dust.y = lerp(dust.y, target.y, 1 - Math.exp(-dt * 2));
      dust.vx = 0; dust.vy = 0;
    }
    state.gust = lerp(state.gust, 0, dt * 2);
    if (state.phase === 'boarding') {
      // Settle the view on the doorway so the bus never feels jammed off-frame.
      state.cameraX = lerp(state.cameraX, clamp(target.x - W * .40, 0, scenes[state.scene].width - W), 1 - Math.exp(-dt * 1.6));
    }
    if (state.phase === 'boarding' && state.actionTime > 7.5) transitionTo(2);
    if (state.phase === 'attached' && state.actionTime > 4 && t > 21) transitionTo(3);
    if (state.phase === 'entering' && state.actionTime > 5.6) transitionTo(4);
    if (state.phase === 'settling') {
      state.settled = smooth(state.actionTime / 7);
      if (state.actionTime > 7 && t > 13) finishChapter();
    }
  }
  if (state.scene === 2 && t > 13) memories?.unlock('car');
  if (state.phase !== 'intro' && !state.transition && state.phase !== 'finished') {
    setCaption(...storyCaption());
    let objective = scenes[state.scene].objective;
    if (state.completed) objective = '你可以在这束光里，再停一会儿。';
    setObjective(objective);
  }
  if (state.phase === 'finished') { $('chapter-card').classList.remove('visible'); setCaption(); }
  updateOriginQuote();
  updateOriginTitle();
  updateWorldUI();
  trailClock += dt;
  if (trailClock > .055 && state.phase !== 'finished') {
    dust.trail.push({ x: dust.x, y: dust.y, age: 0 }); trailClock = 0;
  }
  for (const point of dust.trail) point.age += dt;
  dust.trail = dust.trail.filter(point => point.age < 1.6);
}

function updateWorldUI() {
  $('stage').dataset.phase = state.phase;
  $('dust-marker').style.left = `${(dust.x - state.cameraX) / W * 100}%`;
  $('dust-marker').style.top = `${(dust.y - 15) / H * 100}%`;
  const markerTime = state.originStory ? originDesertTime() - ORIGIN.quoteUntil - 1.3 : state.playTime;
  $('dust-marker').classList.toggle('visible', state.scene === 0 && state.phase === 'playing' && markerTime > 0 && markerTime < 6);
  const target = targetPoint();
  const active = !!target && state.phase === 'playing' && !state.transition;
  $('target').hidden = !active;
  const near = active && targetDistance() < 96;
  $('touch-interact').disabled = !near;
  if (active) {
    const screenX = target.x - state.cameraX;
    $('target').style.left = `${screenX / W * 100}%`;
    $('target').style.top = `${target.y / H * 100}%`;
    $('target').style.visibility = screenX < 28 || screenX > W - 28 ? 'hidden' : 'visible';
    $('target').classList.toggle('near', near);
    $('target-caption').textContent = `${near ? 'E · ' : ''}${scenes[state.scene].action}`;
    $('target').setAttribute('aria-label', `${near ? '停留：' : '靠近：'}${scenes[state.scene].action}`);
  }
}

function drawDust() {
  if (state.phase === 'waiting' || (state.phase === 'intro' && originDesertTime() < ORIGIN.liftAt)) return;
  // Once the man steps through the doorway the grain is inside the bus.
  const enterFade = state.scene === 1 && state.phase === 'boarding'
    ? clamp(1 - (state.actionTime - 4.8) / .7) : 1;
  if (enterFade <= 0) return;
  ctx.save();
  ctx.globalAlpha = enterFade;
  const x = Math.round(dust.x - state.cameraX), y = Math.round(dust.y);
  const t = state.worldTime;
  for (const point of dust.trail) {
    const fade = 1 - point.age / 1.6;
    ctx.fillStyle = `rgba(255,238,187,${fade * .38})`;
    ctx.fillRect(Math.round(point.x - state.cameraX - point.age * 3), Math.round(point.y + point.age * 2), 1, 1);
    if (fade > .62) {
      ctx.fillStyle = `rgba(255,250,226,${(fade - .62) * .9})`;
      ctx.fillRect(Math.round(point.x - state.cameraX - point.age * 3), Math.round(point.y + point.age * 2), 1, 1);
    }
  }
  const pulse = .8 + Math.sin(t * 2.2) * .15;
  const settled = state.settled > .9;
  const size = settled ? 1 : 3;
  // Layered pixel halo keeps the grain soft without breaking the pixel grid.
  ctx.fillStyle = `rgba(255,224,151,${.035 * pulse})`; ctx.fillRect(x - 11, y - 11, 23, 23);
  ctx.fillStyle = `rgba(255,224,151,${.06 * pulse})`; ctx.fillRect(x - 7, y - 7, 15, 15);
  ctx.fillStyle = `rgba(255,236,184,${.12 * pulse})`; ctx.fillRect(x - 4, y - 4, 9, 9);
  ctx.fillStyle = `rgba(255,243,203,${.2 * pulse})`; ctx.fillRect(x - 2, y - 2, 5, 5);
  ctx.fillStyle = '#fff3ce'; ctx.fillRect(x - Math.floor(size / 2), y - Math.floor(size / 2), size, size);
  ctx.fillStyle = '#fff9e6'; ctx.fillRect(x, y, 1, 1);
  if (!settled) {
    // Seven orbiting motes breathe in and out at different phases.
    for (let i = 0; i < 7; i++) {
      const angle = t * (.42 + i * .09) + i * 2.31;
      const radius = 5 + (i % 3) * 3 + Math.sin(t * 1.5 + i) * 1.4;
      const mx = Math.round(x + Math.cos(angle) * radius);
      const my = Math.round(y + Math.sin(angle) * radius * .82 - 2);
      const twinkle = Math.sin(t * 2.1 + i * 1.9);
      if (twinkle < .28) continue;
      const alpha = Math.pow(twinkle, 3) * .85;
      ctx.fillStyle = `rgba(255,246,214,${alpha})`;
      ctx.fillRect(mx, my, 1, 1);
      if (twinkle > .84) {
        ctx.fillStyle = `rgba(255,251,232,${alpha * .85})`;
        ctx.fillRect(mx - 1, my, 3, 1); ctx.fillRect(mx, my - 1, 1, 3);
      }
    }
    // A slow four-point glint when the grain turns in the light.
    const glint = Math.sin(t * 1.15 + 1.3);
    if (glint > .52) {
      const alpha = (glint - .52) * 1.25;
      ctx.fillStyle = `rgba(255,249,226,${alpha})`;
      ctx.fillRect(x - 6, y, 13, 1);
      ctx.fillRect(x, y - 6, 1, 13);
      ctx.fillRect(x - 3, y - 3, 2, 2); ctx.fillRect(x + 2, y - 3, 2, 2);
      ctx.fillRect(x - 3, y + 2, 2, 2); ctx.fillRect(x + 2, y + 2, 2, 2);
    }
    // Two faint embers drift up from the grain.
    for (const offset of [.18, .63]) {
      const life = (t * .55 + offset) % 1;
      const alpha = Math.sin(life * Math.PI) * .4;
      const sway = Math.sin(t * 2.4 + offset * 6) * (1 + life * 2);
      ctx.fillStyle = `rgba(255,232,177,${alpha})`;
      ctx.fillRect(Math.round(x + sway), Math.round(y - 4 - life * 13), 1, 1);
    }
  }
  if (state.gust > .1) {
    ctx.fillStyle = `rgba(255,239,190,${state.gust * .5})`;
    ctx.fillRect(x - 4, y, 2, 1); ctx.fillRect(x + 3, y, 2, 1);
    ctx.fillRect(x, y - 4, 1, 2); ctx.fillRect(x, y + 3, 1, 2);
  }
  ctx.restore();
}
function draw() {
  ctx.imageSmoothingEnabled = false;
  const options = { width: W, height: H, time: state.worldTime, cameraX: state.cameraX, wind: state.wind + state.gust };
  if (state.scene === 0) {
    const age = originDesertTime();
    drawLandscape(ctx, options);
    drawMeteoriteOrigin(ctx, { ...options, birthProgress: state.originStory ? smooth((age - ORIGIN.liftAt) / 1.5) : 1 });
    const t = age - 3.4;
    if (meteorArriving()) {
      drawMeteorArrival(ctx, { width: W, height: H, time: Math.max(0, state.sceneTime - ORIGIN.spaceAt), reducedMotion });
    } else if (t > 0) {
      const weedX = -50 + t * 86, screenX = weedX - state.cameraX;
      if (screenX > -55 && screenX < W + 55) {
        drawTumbleweed(ctx, screenX, groundAt(weedX, H) - 25 - Math.abs(Math.sin(t * 2.2)) * 7, 25, t * 2.7, state.worldTime);
      }
    }
  } else if (state.scene === 1) {
    drawRoadside(ctx, { ...options, boarding: state.phase === 'boarding', boardingTime: state.actionTime });
  } else if (state.scene === 2) {
    drawPocket(ctx, { ...options, focus: state.phase === 'attached' ? 1 : clamp(1 - targetDistance() / 260, 0, 1) });
  } else if (state.scene === 3) {
    state.walkerX = Math.max(state.walkerX || 155, clamp(dust.x + 65, 155, 1640));
    drawTown(ctx, { ...options, walkerX: state.walkerX, entered: state.phase === 'entering' ? smooth(state.actionTime / 4.6) : 0 });
  } else {
    drawRoom(ctx, { ...options, settled: state.settled });
  }
  drawDust();
}
function frame(now) {
  const dt = Math.min((now - last) / 1000, .05); last = now;
  update(dt); draw();
  const quietSpace = state.scene === 0 && state.originStory && state.sceneTime < ORIGIN.spaceAt + 2;
  sound?.update(state.scene, state.worldTime, state.gust, state.paused || chapterMenuOpen || state.phase === 'waiting' || quietSpace || document.hidden, state.muted, {
    origin: meteorArriving(), dialogue: lastCaption !== ':' && lastCaption !== '',
    completed: state.completed, transition: !!state.transition,
    progress: state.scene === 0 && state.originStory ? clamp(state.sceneTime / (ORIGIN.desertAt + 10), 0, 1)
      : state.scene === 4 ? state.settled : clamp(dust.x / scenes[state.scene].width, 0, 1),
  });
  requestAnimationFrame(frame);
}

$('start').addEventListener('click', () => start(false));
$('continue').hidden = !saved;
$('continue').addEventListener('click', () => start(true));
$('sound').addEventListener('click', toggleSound);
$('pause').addEventListener('click', () => setPause(!state.paused));
$('resume').addEventListener('click', () => setPause(false));
$('return-main').addEventListener('click', leaveReplay);
$('chapters').addEventListener('click', () => setChapterMenu(true));
$('chapter-menu-close').addEventListener('click', () => setChapterMenu(false));
$('chapter-menu-stay').addEventListener('click', () => setChapterMenu(false));
$('chapter-menu').addEventListener('click', event => { if (event.target === $('chapter-menu')) setChapterMenu(false); });
$('restart').addEventListener('click', restart);
$('replay').addEventListener('click', restart);
$('stay').addEventListener('click', () => { memories?.unlock('stay'); $('ending').hidden = true; state.phase = 'playing'; focusCanvas(); });
$('target').addEventListener('click', () => {
  if (state.phase !== 'playing' || state.paused || state.transition) return;
  if (targetDistance() <= 96) interact(); else { state.autoApproach = true; pointer.active = false; focusCanvas(); }
});
$('touch-interact').addEventListener('click', interact);
$('fullscreen').disabled = !document.fullscreenEnabled;
$('fullscreen').addEventListener('click', async () => {
  try {
    if (document.fullscreenElement) {
      screen.orientation?.unlock?.();
      await document.exitFullscreen();
    } else {
      await document.documentElement.requestFullscreen();
    }
  } catch { /* Fullscreen may be restricted by the embedding browser. */ }
  if (!state.paused && state.phase !== 'waiting' && state.phase !== 'finished') focusCanvas();
});
let rotateHintTimer = null;
function showRotateHint() {
  if (!matchMedia('(hover:none) and (pointer:coarse)').matches) return;
  if (matchMedia('(orientation:landscape)').matches) return;
  const hint = $('rotate-hint');
  if (!hint) return;
  hint.classList.add('visible');
  clearTimeout(rotateHintTimer);
  rotateHintTimer = setTimeout(() => hint.classList.remove('visible'), 4200);
}
window.addEventListener('orientationchange', () => $('rotate-hint')?.classList.remove('visible'));
document.addEventListener('fullscreenchange', () => {
  if (document.fullscreenElement) {
    if (!screen.orientation?.lock) showRotateHint();
    else {
      try { screen.orientation.lock('landscape').catch(showRotateHint); }
      catch { showRotateHint(); }
    }
  } else {
    screen.orientation?.unlock?.();
    $('rotate-hint')?.classList.remove('visible');
  }
  $('fullscreen').setAttribute('aria-label', document.fullscreenElement ? '退出全屏' : '进入全屏');
});
window.addEventListener('keydown', event => {
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  if (chapterMenuOpen) {
    if (key === 'Escape') { event.preventDefault(); if (!event.repeat) setChapterMenu(false); }
    return;
  }
  if (state.phase === 'waiting') return;
  if (key === 'Escape' && !document.fullscreenElement) { event.preventDefault(); if (!event.repeat) setPause(!state.paused); return; }
  if (key === 'm') { if (!event.repeat) toggleSound(); return; }
  if (state.paused || state.phase === 'finished' || state.transition) return;
  if (key === 'e') { if (!event.repeat) interact(); return; }
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'a', 'd', 'w', 's', ' '].includes(key)) {
    if (event.target instanceof HTMLButtonElement && key === ' ') return;
    event.preventDefault(); keys.add(key); state.autoApproach = false;
  }
});
window.addEventListener('keyup', event => keys.delete(event.key.length === 1 ? event.key.toLowerCase() : event.key));
window.addEventListener('blur', clearInput);
document.addEventListener('visibilitychange', () => {
  sound?.setPaused(document.hidden || state.paused || chapterMenuOpen || state.phase === 'waiting');
  if (document.hidden && state.phase !== 'waiting' && state.phase !== 'finished') setPause(true);
});
window.addEventListener('pagehide', event => {
  if (event.persisted) sound?.setPaused(true);
  else sound?.dispose();
});
function point(event) {
  const rect = canvas.getBoundingClientRect();
  pointer.x = (event.clientX - rect.left) / rect.width * W;
  pointer.y = (event.clientY - rect.top) / rect.height * H;
}
canvas.addEventListener('pointerdown', event => {
  if (state.phase !== 'playing' || state.paused || state.transition || pointer.active) return;
  pointer.active = true; pointer.id = event.pointerId; state.autoApproach = false;
  point(event); canvas.setPointerCapture(event.pointerId); focusCanvas();
});
canvas.addEventListener('pointermove', event => { if (pointer.active && pointer.id === event.pointerId) point(event); });
for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(name, event => {
  if (pointer.id === event.pointerId) { pointer.active = false; pointer.id = null; }
});
const directions = { gust: 'gust' };
for (const button of document.querySelectorAll('[data-direction]')) {
  button.addEventListener('pointerdown', event => {
    event.preventDefault();
    if (state.phase !== 'playing' || state.paused || state.transition) return;
    keys.add(directions[button.dataset.direction]); state.autoApproach = false; button.setPointerCapture(event.pointerId);
  });
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) button.addEventListener(name, () => keys.delete(directions[button.dataset.direction]));
}
const joystick = $('joystick');
if (joystick) {
  const track = event => {
    const rect = joystick.getBoundingClientRect();
    const limit = rect.width * .27;
    let dx = event.clientX - (rect.left + rect.width / 2);
    let dy = event.clientY - (rect.top + rect.height / 2);
    const distance = Math.hypot(dx, dy);
    if (distance > limit) { dx *= limit / distance; dy *= limit / distance; }
    stick.x = dx / limit; stick.y = dy / limit;
    stick.mag = Math.min(1, distance / limit);
    $('joystick-knob').style.transform = `translate(${dx}px, ${dy}px)`;
  };
  joystick.addEventListener('pointerdown', event => {
    event.preventDefault();
    if (state.phase !== 'playing' || state.paused || state.transition || stick.active) return;
    stick.active = true; stick.id = event.pointerId; state.autoApproach = false;
    joystick.classList.add('engaged');
    joystick.setPointerCapture(event.pointerId);
    track(event);
  });
  joystick.addEventListener('pointermove', event => { if (stick.active && stick.id === event.pointerId) track(event); });
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) joystick.addEventListener(name, event => {
    if (stick.id === event.pointerId) resetStick();
  });
}
$('stage').dataset.scene = 'desert';
$('stage').dataset.phase = 'waiting';
updateProgress();
let memoryWasPlaying = false;
memories = initMemories({
  isMuted: () => state.muted,
  playChime: () => sound?.music?.accent(),
  onOpen() {
    memoryWasPlaying = state.phase !== 'waiting' && state.phase !== 'finished' && !state.paused;
    if (memoryWasPlaying) setPause(true);
  },
  onClose() {
    if (memoryWasPlaying) {
      memoryWasPlaying = false;
      setPause(false);
      return false;
    }
  },
});
// Read-only diagnostics for checking the mix and its lifecycle.
window.__dustAudio = { snapshot: () => sound?.snapshot() ?? null };
window.__dustOne = { snapshot: () => ({
  scene: state.scene, phase: state.phase, completed: state.completed, paused: state.paused,
  unlocked: state.unlocked, replaying: !!replayMain, transition: !!state.transition,
  position: { x: dust.x, y: dust.y }, target: targetPoint(),
}) };
if (new URLSearchParams(location.search).has('qa')) {
  window.__dustOne.advance = seconds => {
    let left = clamp(Number(seconds) || 0, 0, 1200);
    while (left > .00001) { const step = Math.min(.05, left); update(step); left -= step; }
    draw();
    return window.__dustOne.snapshot();
  };
  window.__dustOne.warp = (x, y) => { Object.assign(dust, { x, y, vx: 0, vy: 0 }); updateWorldUI(); };
}
$('sound').setAttribute('aria-pressed', String(!state.muted));
$('sound').setAttribute('aria-label', state.muted ? '打开音乐与环境声' : '关闭音乐与环境声');
requestAnimationFrame(frame);
