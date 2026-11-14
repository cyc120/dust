// Node 24+, no npm dependencies. Start a Chrome CDP endpoint and serve the
// project root, then run: CDP_PORT=9262 BASE_URL=http://127.0.0.1:4186 node qa/home-audio.mjs
// Uses a temporary browser context, preserving existing tabs and saved games.
import fs from 'node:fs/promises';

const port = Number(process.env.CDP_PORT || 9262);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid CDP_PORT');
const endpoint = `http://127.0.0.1:${port}`;
const base = new URL(process.env.BASE_URL || 'http://127.0.0.1:4186');
const pageUrl = new URL('/dist/chapter-two.html', base).href;
const reportPath = '/tmp/dust-ch2-audio-qa.json';
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const checks = [], errors = [];
let failure = null, browser = null, page = null, contextId = null, targetId = null;

class CDP {
  static async connect(url) {
    const client = new CDP(url);
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('CDP connection timed out')), 10000);
      client.socket.addEventListener('open', () => { clearTimeout(timer); resolve(); }, { once: true });
      client.socket.addEventListener('error', () => { clearTimeout(timer); reject(new Error('CDP connection failed')); }, { once: true });
    });
    return client;
  }

  constructor(url) {
    this.socket = new WebSocket(url);
    this.sequence = 0;
    this.pending = new Map();
    this.onEvent = () => {};
    this.socket.addEventListener('message', event => {
      const message = JSON.parse(event.data);
      const pending = this.pending.get(message.id);
      if (pending) {
        clearTimeout(pending.timer);
        this.pending.delete(message.id);
        if (message.error) pending.reject(new Error(JSON.stringify(message.error)));
        else pending.resolve(message.result);
      } else if (message.method) this.onEvent(message);
    });
    this.socket.addEventListener('close', () => {
      for (const pending of this.pending.values()) {
        clearTimeout(pending.timer);
        pending.reject(new Error('CDP connection closed'));
      }
      this.pending.clear();
    });
  }

  command(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = ++this.sequence;
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`CDP command timed out: ${method}`));
      }, 20000);
      this.pending.set(id, { resolve, reject, timer });
      this.socket.send(JSON.stringify({ id, method, params }));
    });
  }

  close() { this.socket.close(); }
}

async function evaluate(expression, userGesture = false) {
  const result = await page.command('Runtime.evaluate', {
    expression, userGesture, awaitPromise: true, returnByValue: true,
  });
  if (result.exceptionDetails) {
    throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
  }
  return result.result.value;
}

const state = () => evaluate('window.__dustHome?.snapshot()');
const click = id => evaluate(`document.getElementById(${JSON.stringify(id)}).click()`, true);
function check(name, pass, detail) {
  checks.push({ name, pass: !!pass, detail });
  if (!pass) throw new Error(`Failed: ${name}`);
}

try {
  const version = await (await fetch(`${endpoint}/json/version`)).json();
  browser = await CDP.connect(version.webSocketDebuggerUrl);
  ({ browserContextId: contextId } = await browser.command('Target.createBrowserContext'));
  ({ targetId } = await browser.command('Target.createTarget', { url: 'about:blank', browserContextId: contextId, newWindow: true }));
  const targets = await (await fetch(`${endpoint}/json/list`)).json();
  const target = targets.find(item => item.id === targetId);
  if (!target?.webSocketDebuggerUrl) throw new Error('Could not find temporary QA target');
  page = await CDP.connect(target.webSocketDebuggerUrl);
  page.onEvent = message => {
    if (message.method === 'Runtime.exceptionThrown') {
      const detail = message.params.exceptionDetails;
      errors.push(detail.exception?.description || detail.text);
    }
  };
  await page.command('Runtime.enable');
  await page.command('Page.enable');
  await page.command('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await page.command('Page.navigate', { url: pageUrl });
  const deadline = Date.now() + 12000;
  while (!await state()) {
    if (Date.now() > deadline) throw new Error('Chapter two did not initialize');
    await sleep(80);
  }

  let snapshot = await state();
  check('No sound before user start', snapshot.audio === null, snapshot.audio);
  await click('home-start');
  await sleep(1000);
  snapshot = await state();
  check('Start unlocks river score', snapshot.audio?.state === 'running' &&
    snapshot.audio.score?.cue === 'river' && !snapshot.audio.paused, snapshot.audio);

  await click('home-pause');
  await sleep(220);
  snapshot = await state();
  check('Pause stops voices', snapshot.audio.paused && snapshot.audio.score.paused &&
    snapshot.audio.score.voices === 0, snapshot.audio);
  await click('home-resume');
  await sleep(250);
  snapshot = await state();
  check('Resume unpauses score', !snapshot.audio.paused && snapshot.audio.state === 'running', snapshot.audio);

  await click('home-sound');
  await sleep(220);
  snapshot = await state();
  check('Mute stops voices', snapshot.audio.muted && snapshot.audio.score.muted &&
    snapshot.audio.score.voices === 0, snapshot.audio);
  await evaluate("window.dispatchEvent(new KeyboardEvent('keydown', {key:'m'}))", true);
  await sleep(200);
  snapshot = await state();
  const savedUnmuted = await evaluate("JSON.parse(localStorage.getItem('dust.chapter.two.v1')).muted === false");
  check('M restores sound and persists preference', !snapshot.audio.muted && savedUnmuted, snapshot.audio);

  await click('home-map-button');
  snapshot = await state();
  check('Map pauses music immediately', snapshot.audio.paused, snapshot.audio);
  await click('home-map-close');
  snapshot = await state();
  check('Map close restores music', !snapshot.audio.paused, snapshot.audio);
  await click('home-chapters');
  snapshot = await state();
  check('Chapter menu pauses music immediately', snapshot.audio.paused, snapshot.audio);
  await click('home-chapter-close');
  snapshot = await state();
  check('Chapter close restores music', !snapshot.audio.paused, snapshot.audio);

  const direct = await evaluate(`(async () => {
    const { HomeSound } = await import('./home-sound.js?v=score-1');
    const h = new HomeSound();
    try {
      h.resume();
      await new Promise(resolve => setTimeout(resolve, 80));
      h.update('bedroom', 0, {act:2});
      const layer = h.music.current, openLevel = layer.level;
      h.update('hall', 1, {act:2});
      const sameLayer = layer === h.music.current;
      h.update('bedroom', 2, {act:2, doorOpen:false});
      const closedLevel = h.music.current.level;
      h.update('bedroom', 2.5, {act:2, stillness:.9});
      const settledLevel = h.music.current.level;
      const limited = !!h.limiter;
      const cues = [];
      for (let act = 0; act < 6; act++) {
        h.update('bedroom', 3, {act}); cues.push(h.music.key);
      }
      h.update('living', 4, {act:4, night:true});
      const night = h.music.key;
      h.update('living', 5, {act:5, completed:true});
      const ending = h.music.key;
      h.setMuted(true);
      const voicesBefore = h.cues.size;
      h.cue('paper');
      const mutedCueBlocked = h.cues.size === voicesBefore;
      h.setMuted(false); h.setPaused(true); h.cue('door');
      const pausedCueBlocked = h.cues.size === voicesBefore;
      h.setPaused(false); h.cue('cloth');
      const cueConnected = h.cues.size > voicesBefore;
      h.dispose(); h.dispose();
      await new Promise(resolve => setTimeout(resolve, 40));
      return {sameLayer, openLevel, closedLevel, settledLevel, limited, cues, night, ending, mutedCueBlocked,
        pausedCueBlocked, cueConnected, closed:h.c.state === 'closed',
        layers:h.music.layers.size, cuesAfter:h.cues.size};
    } finally { h.dispose(); }
  })()`, true);
  check('Room changes retain current music layer', direct.sameLayer, { sameLayer: direct.sameLayer });
  check('Closed bedroom is quieter', direct.closedLevel < direct.openLevel,
    { openLevel: direct.openLevel, closedLevel: direct.closedLevel });
  check('Standing still lets the music settle without disappearing',
    direct.settledLevel < direct.openLevel && direct.settledLevel > direct.closedLevel,
    { settledLevel: direct.settledLevel, openLevel: direct.openLevel, closedLevel: direct.closedLevel });
  check('The home mix passes through a limiter', direct.limited, { limited: direct.limited });
  check('Six acts, night, ending select distinct cues',
    direct.cues.join(',') === 'river,questions,adolescence,threshold,distance,homecoming' &&
    direct.night === 'night' && direct.ending === 'afterglow',
    { cues: direct.cues, night: direct.night, ending: direct.ending });
  check('Cues obey mute and pause', direct.mutedCueBlocked && direct.pausedCueBlocked && direct.cueConnected,
    { muted: direct.mutedCueBlocked, paused: direct.pausedCueBlocked, enabled: direct.cueConnected });
  check('Dispose closes context and frees graphs', direct.closed && direct.layers === 0 && direct.cuesAfter === 0,
    { closed: direct.closed, layers: direct.layers, cues: direct.cuesAfter });

  const missing = await evaluate(`(async () => {
    const Audio = window.AudioContext, WebkitAudio = window.webkitAudioContext;
    let h;
    try {
      window.AudioContext = undefined; window.webkitAudioContext = undefined;
      const { HomeSound } = await import('./home-sound.js?v=score-1');
      h = new HomeSound();
      h.resume(); h.update('bedroom', 0); h.cue('door'); h.setMuted(true); h.setPaused(true);
      return h.snapshot();
    } finally {
      h?.dispose(); window.AudioContext = Audio; window.webkitAudioContext = WebkitAudio;
    }
  })()`);
  check('No AudioContext degrades without error', missing.state === 'unavailable', missing);

  const hidden = await evaluate(`(() => {
    try {
      Object.defineProperty(document, 'hidden', {configurable:true, get:() => true});
      document.dispatchEvent(new Event('visibilitychange'));
      const s = window.__dustHome.snapshot();
      delete document.hidden;
      document.dispatchEvent(new Event('visibilitychange'));
      return {immediate:s.audio.paused, gamePaused:s.paused,
        requiresResume:window.__dustHome.snapshot().audio.paused};
    } finally { delete document.hidden; }
  })()`);
  check('Hidden page stops audio before another frame and waits for resume',
    hidden.immediate && hidden.gamePaused && hidden.requiresResume, hidden);

  const transport = await evaluate(`(async () => {
    const { HomeSound } = await import('./home-sound.js?v=score-1');
    const h = new HomeSound();
    try {
      h.resume(); await new Promise(resolve => setTimeout(resolve, 80));
      const events = [], original = h.music.note.bind(h.music);
      h.music.note = (layer, event, at) => {
        events.push({midi:event.midi, beat:event.beat}); original(layer, event, at);
      };
      h.update('bedroom', 0, {act:0});
      const scheduled = events.splice(0);
      h.setPaused(true);
      await new Promise(resolve => setTimeout(resolve, 100));
      h.setPaused(false); h.update('bedroom', 0, {act:0});
      return {scheduled, rescheduled:events};
    } finally { h.dispose(); }
  })()`, true);
  check('Resume reschedules canceled future notes', transport.scheduled.length > 0 &&
    transport.scheduled.every(note => transport.rescheduled.some(replayed =>
      replayed.midi === note.midi && replayed.beat === note.beat)), transport);

  const output = await evaluate(`(async () => {
    const { HomeSound } = await import('./home-sound.js?v=score-1');
    const h = new HomeSound(), analyser = h.c.createAnalyser();
    let timer;
    try {
      h.resume();
      analyser.fftSize = 2048; h.master.connect(analyser);
      // Measure the music itself, so ambient noise cannot hide a silent score.
      h.air.disconnect();
      const values = new Float32Array(2048);
      const rms = () => {
        analyser.getFloatTimeDomainData(values);
        return Math.sqrt(values.reduce((sum, value) => sum + value * value, 0) / values.length);
      };
      h.update('bedroom', 0, {act:0});
      timer = setInterval(() => h.update('bedroom', 0,
        {act:0, muted:h.muted, quiet:h.paused}), 30);
      await new Promise(resolve => setTimeout(resolve, 1800));
      const audible = rms();
      h.setMuted(true);
      await new Promise(resolve => setTimeout(resolve, 450));
      const muted = rms();
      h.setMuted(false);
      await new Promise(resolve => setTimeout(resolve, 300));
      h.setPaused(true);
      await new Promise(resolve => setTimeout(resolve, 450));
      return {audible, muted, paused:rms()};
    } finally { clearInterval(timer); h.dispose(); analyser.disconnect(); }
  })()`, true);
  check('Score produces a measurable audio signal', output.audible > .00001, output);
  check('Mute silences actual output', output.muted <= .000001, { rms: output.muted });
  check('Pause silences actual output', output.paused <= .000001, { rms: output.paused });

  await evaluate("window.dispatchEvent(new PageTransitionEvent('pagehide', {persisted:false}))");
  snapshot = await state();
  check('Pagehide disposes game audio immediately', snapshot.audio === null, snapshot.audio);
  check('No browser runtime exceptions', errors.length === 0, errors);
} catch (error) {
  failure = error.stack || String(error);
  process.exitCode = 1;
} finally {
  // Close only this run's target/context. Never stop the caller's browser.
  if (targetId && browser) {
    try { await browser.command('Target.closeTarget', { targetId }); }
    catch (error) { errors.push(`Target cleanup: ${error.message}`); }
  }
  page?.close();
  if (contextId && browser) {
    try { await browser.command('Target.disposeBrowserContext', { browserContextId: contextId }); }
    catch (error) { errors.push(`Context cleanup: ${error.message}`); }
  }
  browser?.close();
  const report = { pageUrl, cdpPort: port, checks, errors, failure };
  await fs.writeFile(reportPath, JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ passed: checks.filter(item => item.pass).length,
    total: checks.length, errors, failure, report: reportPath }, null, 2));
}
