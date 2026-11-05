import { drawLandscape, groundAt, drawTumbleweed } from './landscape.js';

const $ = id => document.getElementById(id);
const canvas = $('world');
const ctx = canvas.getContext('2d', { alpha: false });
const W = canvas.width, H = canvas.height;
const keys = new Set();
const state = { phase: 'waiting', time: 0, worldTime: 0, playTime: 0, paused: false, muted: false, cameraX: 0, ended: false, wind: 1, gust: 0, distance: 0 };
const dust = { x: 228, y: 300, vx: 0, vy: 0, trail: [] };
const pointer = { active: false, id: null, x: 0, y: 0 };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
let sound = null, last = performance.now(), trailClock = 0, markerWasShown = false;

class WindSound {
  constructor() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    this.context = new Audio();
    const c = this.context;
    this.master = c.createGain(); this.master.gain.value = 0;
    this.master.connect(c.destination);
    const buffer = c.createBuffer(1, c.sampleRate * 5, c.sampleRate);
    const data = buffer.getChannelData(0);
    let brown = 0;
    for (let i = 0; i < data.length; i++) { brown = (brown + (Math.random() * 2 - 1) * .025) / 1.025; data[i] = brown * 3; }
    this.source = c.createBufferSource(); this.source.buffer = buffer; this.source.loop = true;
    this.filter = c.createBiquadFilter(); this.filter.type = 'lowpass'; this.filter.frequency.value = 1050;
    const highpass = c.createBiquadFilter(); highpass.type = 'highpass'; highpass.frequency.value = 90;
    this.source.connect(this.filter); this.filter.connect(highpass); highpass.connect(this.master); this.source.start();
    this.context.resume().catch(() => {});
  }
  update(t, gust, paused, muted) {
    if (!this.context) return;
    const now = this.context.currentTime;
    this.master.gain.setTargetAtTime(muted ? 0 : (paused ? .045 : .19 + Math.sin(t * .24) * .045 + gust * .1), now, .45);
    this.filter.frequency.setTargetAtTime(790 + Math.sin(t * .18) * 300 + gust * 800, now, .6);
  }
  speak() {
    if (!('speechSynthesis' in window) || state.muted) return;
    try {
      const line = new SpeechSynthesisUtterance('你来了。');
      const voices = speechSynthesis.getVoices();
      line.voice = voices.find(v => /zh[-_]CN/i.test(v.lang)) || voices.find(v => /^zh/i.test(v.lang)) || null;
      line.lang = 'zh-CN'; line.rate = .72; line.pitch = .83; line.volume = .65;
      speechSynthesis.cancel(); speechSynthesis.speak(line);
    } catch { /* The caption carries the narration if speech is unavailable. */ }
  }
}

function start() {
  if (state.phase !== 'waiting') return;
  state.phase = 'intro'; state.time = 0;
  $('arrival').classList.add('started'); $('arrival').disabled = true;
  try { sound ??= new WindSound(); sound.context?.resume().catch(() => {}); sound.speak(); } catch { sound = null; }
  canvas.focus({ preventScroll: true });
}

function setPause(paused) {
  if (state.phase === 'waiting' || state.ended) return;
  state.paused = paused;
  keys.clear(); pointer.active = false;
  $('pause-screen').hidden = !paused;
  $('pause').setAttribute('aria-pressed', String(paused));
  $('pause').setAttribute('aria-label', paused ? '继续旅程' : '暂停旅程');
  $('pause-label').textContent = paused ? '继续' : '暂停';
  $('pause-path').setAttribute('d', paused ? 'M8 5 19 12 8 19V5Z' : 'M8 5v14M16 5v14');
  if (paused) $('resume').focus({ preventScroll: true }); else canvas.focus({ preventScroll: true });
}

function toggleSound() {
  state.muted = !state.muted;
  $('sound').setAttribute('aria-pressed', String(!state.muted));
  $('sound').setAttribute('aria-label', state.muted ? '打开风声' : '关闭风声');
  if (state.muted && 'speechSynthesis' in window) speechSynthesis.cancel();
  if (!state.muted) sound?.context?.resume().catch(() => {});
  if (state.phase === 'playing' && !state.paused && !state.ended) canvas.focus({ preventScroll: true });
}

function restart() {
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  Object.assign(state, { phase: 'waiting', time: 0, worldTime: 0, playTime: 0, paused: false, cameraX: 0, ended: false, gust: 0, distance: 0 });
  Object.assign(dust, { x: 228, y: groundAt(228, H) - 5, vx: 0, vy: 0, trail: [] });
  keys.clear(); pointer.active = false; markerWasShown = false; trailClock = 0;
  $('arrival').classList.remove('started', 'fading'); $('arrival').hidden = false; $('arrival').disabled = false;
  $('pause-screen').hidden = true; $('ending').hidden = true;
  $('pause').setAttribute('aria-pressed', 'false'); $('pause').setAttribute('aria-label', '暂停旅程');
  $('pause-label').textContent = '暂停'; $('pause-path').setAttribute('d', 'M8 5v14M16 5v14');
  ['scene-note', 'chapter-card', 'wind-indicator', 'dust-marker', 'whisper'].forEach(id => $(id).classList.remove('visible'));
  $('act-status').textContent = '第一幕 · 风起'; $('progress-fill').style.width = '0%';
  $('arrival').focus({ preventScroll: true });
}

function whisper(text, visible) { $('whisper').textContent = text; $('whisper').classList.toggle('visible', visible); }

function update(dt) {
  if (state.phase === 'waiting' || state.paused) return;
  state.time += dt; state.worldTime += dt;
  const t = state.time;
  if (state.phase === 'intro') {
    if (t > 2.4) $('arrival').classList.add('fading');
    if (t > 5.4) { $('arrival').hidden = true; $('scene-note').classList.add('visible'); }
    $('chapter-card').classList.toggle('visible', t > 6 && t < 10.7);
    if (t > 7) {
      const rise = smooth((t - 7) / 4.8);
      dust.x = lerp(240, 302, rise); dust.y = groundAt(dust.x, H) - 5 - rise * 64 + Math.sin(t * 2) * rise * 3;
    }
    if (t > 12.4) {
      state.phase = 'playing'; state.playTime = 0;
      dust.vx = 13; dust.vy = -2;
      $('wind-indicator').classList.add('visible');
      canvas.focus({ preventScroll: true });
    }
  } else {
    state.playTime += dt;
    const pt = state.playTime;
    const ax = (keys.has('ArrowRight') || keys.has('d') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('a') ? 1 : 0);
    const ay = (keys.has('ArrowDown') || keys.has('s') ? 1 : 0) - (keys.has('ArrowUp') || keys.has('w') ? 1 : 0);
    const gusting = keys.has(' ') || keys.has('gust');
    state.gust = lerp(state.gust, gusting ? 1 : 0, 1 - Math.exp(-dt * 3));
    state.wind = 1 + Math.sin(state.worldTime * .37) * .3;
    let targetVx = 16 * state.wind + ax * 63 + state.gust * 40;
    let targetVy = Math.sin(state.worldTime * .9) * 7 + 3 + ay * 48 - state.gust * 40;
    if (pointer.active) {
      targetVx += clamp((pointer.x + state.cameraX - dust.x) * .65, -85, 85);
      targetVy += clamp((pointer.y - dust.y) * .65, -60, 60);
    }
    if (state.ended) { targetVx = 0; targetVy = Math.sin(state.worldTime) * 3; }
    dust.vx = lerp(dust.vx, targetVx, 1 - Math.exp(-dt * 1.6));
    dust.vy = lerp(dust.vy, targetVy, 1 - Math.exp(-dt * 1.5));
    dust.x = clamp(dust.x + dust.vx * dt, 24, 2200);
    const floor = groundAt(dust.x, H) - 4;
    dust.y = clamp(dust.y + dust.vy * dt, 48, floor);
    if (dust.y >= floor && dust.vy > 0) dust.vy = 0;
    state.cameraX = lerp(state.cameraX, clamp(dust.x - W * .39, 0, 2400 - W), 1 - Math.exp(-dt * 1.8));
    state.distance = Math.max(state.distance, dust.x - 302);
    $('progress-fill').style.width = `${clamp(state.distance / 1350 * 100, 0, 100)}%`;
    const markerVisible = pt > .4 && pt < 7 && !markerWasShown;
    $('dust-marker').classList.toggle('visible', markerVisible);
    if (pt >= 7) markerWasShown = true;
    if (pt > 7.5 && pt < 13) whisper('试着借一阵风。', true);
    else if (dust.x > 870 && dust.x < 1080 && !state.ended) whisper('有时，停一会儿也很好。', true);
    else whisper('', false);
    if (dust.x > 1650 && !state.ended) {
      state.ended = true; $('ending').hidden = false; $('act-status').textContent = '第一幕 · 风仍在';
      $('wind-indicator').classList.remove('visible'); $('dust-marker').classList.remove('visible');
      whisper('', false); $('replay').focus({ preventScroll: true });
    }
  }
  if (state.time > 7) {
    trailClock += dt;
    if (trailClock > .055) { dust.trail.push({ x: dust.x, y: dust.y, age: 0 }); trailClock = 0; }
    for (const p of dust.trail) p.age += dt;
    dust.trail = dust.trail.filter(p => p.age < 1.9);
  }
  const marker = $('dust-marker');
  marker.style.left = `${(dust.x - state.cameraX) / W * 100}%`;
  marker.style.top = `${(dust.y - 15) / H * 100}%`;
}

function drawDust() {
  if (state.time < 7 || state.phase === 'waiting') return;
  const x = Math.round(dust.x - state.cameraX), y = Math.round(dust.y);
  for (const p of dust.trail) {
    ctx.fillStyle = `rgba(255,238,187,${(1 - p.age / 1.9) * .46})`;
    ctx.fillRect(Math.round(p.x - state.cameraX - p.age * 4), Math.round(p.y + p.age * 3), 1, 1);
  }
  const pulse = .7 + Math.sin(state.worldTime * 2.2) * .2;
  ctx.fillStyle = `rgba(255,224,151,${.045 * pulse})`; ctx.fillRect(x - 7, y - 7, 15, 15);
  ctx.fillStyle = `rgba(255,235,182,${.09 * pulse})`; ctx.fillRect(x - 4, y - 4, 9, 9);
  ctx.fillStyle = '#fff1c4'; ctx.fillRect(x - 1, y - 1, 3, 3);
  ctx.fillStyle = '#fff8de'; ctx.fillRect(x, y, 1, 1);
  if (state.gust > .1) {
    ctx.fillStyle = `rgba(255,239,190,${state.gust * .6})`;
    ctx.fillRect(x - 4, y, 2, 1); ctx.fillRect(x + 3, y, 2, 1); ctx.fillRect(x, y - 4, 1, 2); ctx.fillRect(x, y + 3, 1, 2);
  }
}

function draw() {
  ctx.imageSmoothingEnabled = false;
  drawLandscape(ctx, { width: W, height: H, time: state.worldTime, cameraX: state.cameraX, wind: state.wind + state.gust });
  if (state.time > 3.4) {
    const t = state.time - 3.4;
    const weedX = -50 + t * 86;
    const sx = weedX - state.cameraX;
    if (sx > -55 && sx < W + 55) {
      const radius = 25, bounce = Math.abs(Math.sin(t * 2.2)) * 7 + Math.sin(t * .73) * 2;
      drawTumbleweed(ctx, sx, groundAt(weedX, H) - radius - bounce, radius, t * 2.7, state.worldTime);
    }
  }
  drawDust();
}

function frame(now) {
  const dt = Math.min((now - last) / 1000, .05); last = now;
  update(dt); draw(); sound?.update(state.worldTime, state.gust, state.paused || state.phase === 'waiting', state.muted);
  requestAnimationFrame(frame);
}

$('arrival').addEventListener('click', start);
$('sound').addEventListener('click', toggleSound);
$('pause').addEventListener('click', () => setPause(!state.paused));
$('resume').addEventListener('click', () => setPause(false));
$('restart').addEventListener('click', restart);
$('replay').addEventListener('click', restart);
$('fullscreen').addEventListener('click', async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await $('experience').requestFullscreen();
  } catch { /* Some embedded browsers do not offer fullscreen. */ }
  if (state.phase === 'playing' && !state.paused && !state.ended) canvas.focus({ preventScroll: true });
});
document.addEventListener('fullscreenchange', () => $('fullscreen').setAttribute('aria-label', document.fullscreenElement ? '退出全屏' : '进入全屏'));
window.addEventListener('keydown', e => {
  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (state.phase === 'waiting') {
    if ((key === 'Enter' || key === ' ') && e.target === $('arrival')) { e.preventDefault(); start(); }
    return;
  }
  if (key === 'Escape' && !document.fullscreenElement) { e.preventDefault(); if (!e.repeat) setPause(!state.paused); return; }
  if (key === 'm') { if (!e.repeat) toggleSound(); return; }
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'a', 'd', 'w', 's', ' '].includes(key)) {
    if (e.target instanceof HTMLButtonElement && (key === ' ' || key === 'Enter')) return;
    e.preventDefault(); if (!state.paused) keys.add(key);
  }
});
window.addEventListener('keyup', e => keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key));
window.addEventListener('blur', () => { keys.clear(); pointer.active = false; });
document.addEventListener('visibilitychange', () => { if (document.hidden && state.phase !== 'waiting' && !state.ended) setPause(true); });
function point(e) {
  const rect = canvas.getBoundingClientRect(); pointer.x = (e.clientX - rect.left) / rect.width * W; pointer.y = (e.clientY - rect.top) / rect.height * H;
}
canvas.addEventListener('pointerdown', e => { if (state.phase !== 'playing' || state.paused || state.ended || pointer.active) return; pointer.active = true; pointer.id = e.pointerId; point(e); canvas.setPointerCapture(e.pointerId); canvas.focus({ preventScroll: true }); });
canvas.addEventListener('pointermove', e => { if (pointer.active && pointer.id === e.pointerId) point(e); });
for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(event, e => { if (pointer.id === e.pointerId) { pointer.active = false; pointer.id = null; } });
const directions = { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', gust: 'gust' };
for (const button of document.querySelectorAll('[data-direction]')) {
  button.addEventListener('pointerdown', e => { e.preventDefault(); keys.add(directions[button.dataset.direction]); button.setPointerCapture(e.pointerId); });
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) button.addEventListener(event, () => keys.delete(directions[button.dataset.direction]));
}
requestAnimationFrame(frame);
