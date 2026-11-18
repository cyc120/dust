import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createState as createFour, commitLine as commitFour, lineOf as lineFour } from '../dist/chapter-four-state.js';
import { getGeometry as geometryFour } from '../dist/chapter-four-geometry.js';
import { STAGES } from '../dist/chapter-five-story.js';
import { createState, commitLine, lineOf, eventOf, lineDuration } from '../dist/chapter-five-state.js';
import { getGeometry } from '../dist/chapter-five-geometry.js';

const BASE = (process.env.BASE_URL || 'http://127.0.0.1:4255').replace(/\/$/, '');
const CDP = (process.env.CDP_URL || 'http://127.0.0.1:9375').replace(/\/$/, '');
const output = process.env.QA_OUTPUT_DIR || fileURLToPath(new URL('./artifacts/ch5-integration-20261118/', import.meta.url));
await fs.mkdir(output, { recursive: true });
const report = { checks: [], errors: [], audio: [], networkFailures: [], method: 'Isolated Chrome context, actual chapter UI, seeded legal preceding checkpoints and metered Web Audio output.' };
const wait = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));
const transports = [];

async function connect(url, label) {
  const socket = new WebSocket(url);
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
  let serial = 0;
  const pending = new Map();
  const requests = new Map();
  const transport = {
    requests,
    label,
    close() { socket.close(); },
    call(method, params = {}) {
      return new Promise((resolve, reject) => {
        const id = ++serial;
        const timer = setTimeout(() => { pending.delete(id); reject(Error(`${label} ${method} timeout`)); }, 20000);
        pending.set(id, { resolve, reject, timer });
        socket.send(JSON.stringify({ id, method, params }));
      });
    },
    async evaluate(expression) {
      const response = await transport.call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true, userGesture: true });
      if (response.exceptionDetails) throw Error(response.exceptionDetails.exception?.description || response.exceptionDetails.text);
      return response.result.value;
    },
  };
  socket.onmessage = event => {
    const message = JSON.parse(event.data);
    const task = pending.get(message.id);
    if (task) {
      pending.delete(message.id); clearTimeout(task.timer);
      if (message.error) task.reject(Error(`${label} ${JSON.stringify(message.error)}`));
      else task.resolve(message.result);
    } else if (message.method === 'Network.requestWillBeSent') {
      requests.set(message.params.requestId, message.params.request.url);
    } else if (message.method === 'Network.loadingFinished') {
      requests.delete(message.params.requestId);
    } else if (message.method === 'Network.loadingFailed') {
      report.networkFailures.push({ label, url: requests.get(message.params.requestId), error: message.params.errorText });
      requests.delete(message.params.requestId);
    } else if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') {
      report.networkFailures.push({ label, log: message.params.entry });
    } else if (message.method === 'Runtime.exceptionThrown') {
      report.errors.push({ label, text: message.params.exceptionDetails.exception?.description || message.params.exceptionDetails.text });
    }
  };
  transports.push(transport);
  return transport;
}
const version = await (await fetch(CDP + '/json/version')).json();
const browser = await connect(version.webSocketDebuggerUrl, 'browser');
const { browserContextId } = await browser.call('Target.createBrowserContext');
function check(name, condition, details = null) { report.checks.push({ name, passed: !!condition, details }); }
async function until(page, expression) {
  for (let index = 0; index < 400; index++) {
    try { if (await page.evaluate(expression)) return; } catch {}
    await wait(40);
  }
  throw Error('Timed out waiting for ' + expression + ' pending=' + JSON.stringify([...page.requests.values()]) + ' ' + JSON.stringify(await page.evaluate('({url:location.href,ready:document.readyState,body:document.body?.innerText?.slice(0,100)})')));
}
async function makePage(label) {
  const { targetId } = await browser.call('Target.createTarget', { url: 'about:blank', browserContextId });
  const targets = await (await fetch(CDP + '/json/list')).json();
  const page = await connect(targets.find(target => target.id === targetId).webSocketDebuggerUrl, label);
  page.targetId = targetId;
  page.snapshot = () => page.evaluate('window.__dustFive.snapshot()');
  await page.call('Runtime.enable'); await page.call('Page.enable'); await page.call('Log.enable');
  await page.call('Network.enable'); await page.call('Network.setCacheDisabled', { cacheDisabled: true });
  await page.call('Emulation.setFocusEmulationEnabled', { enabled: true });
  await page.call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await page.call('Page.addScriptToEvaluateOnNewDocument', { source: `
    window.__qaMeters=[];window.__qaAudioContexts=[];
    const Native=window.AudioContext;
    if(Native){window.AudioContext=class extends Native{constructor(...args){super(...args);window.__qaAudioContexts.push(this);}};
    const connect=AudioNode.prototype.connect;
    AudioNode.prototype.connect=function(destination,...args){const result=connect.call(this,destination,...args);
      if(destination===this.context.destination){const meter=this.context.createAnalyser();meter.fftSize=2048;
      const silent=this.context.createGain();silent.gain.value=0;connect.call(this,meter);connect.call(meter,silent);connect.call(silent,destination);window.__qaMeters.push(meter);}return result;};}
  ` });
  return page;
}
async function navigate(page, path) {
  await page.call('Page.navigate', { url: BASE + '/' + path });
  await until(page, `location.pathname.endsWith(${JSON.stringify(path.split('?')[0])}) && document.readyState === 'complete'`);
  if (path.startsWith('chapter-five.html')) await until(page, '!!window.__dustFive');
}
async function seed(page, records) {
  await navigate(page, 'index.html');
  await page.evaluate(`localStorage.clear();${Object.entries(records).map(([key, value]) => `localStorage.setItem(${JSON.stringify(key)},${JSON.stringify(JSON.stringify(value))})`).join(';')}`);
  await navigate(page, 'chapter-five.html?qa=1');
}
async function click(page, selector) {
  await page.call('Page.bringToFront');
  const point = await page.evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});if(!e||e.hidden||e.disabled)return null;e.scrollIntoView({block:'nearest'});const r=e.getBoundingClientRect();return r.width&&r.height?{x:r.x+r.width/2,y:r.y+r.height/2}:null;})()`);
  if (!point) throw Error('Cannot click ' + selector);
  await page.call('Input.dispatchMouseEvent', { type: 'mousePressed', ...point, button: 'left', clickCount: 1 });
  await page.call('Input.dispatchMouseEvent', { type: 'mouseReleased', ...point, button: 'left', clickCount: 1 });
  await wait(45);
}
async function advance(page, seconds) { return page.evaluate(`window.__dustFive.advance(${seconds})`); }
function ready(state) { while (lineOf(state)) commitLine(state); return state; }
function attach(state, targetId) {
  const geometry = getGeometry(state.room, state);
  const target = geometry.targets.find(item => item.id === targetId) || geometry.targets[0];
  const support = geometry.surfaces.find(item => item.id === target.surfaceId);
  if (!support) throw Error('Target has no support ' + state.room + '/' + targetId);
  state.dust = { x: target.x, y: support.y - 2, support: support.id, offset: (target.x - support.x1) / (support.x2 - support.x1 || 1) };
}
async function closePage(page) { await browser.call('Target.closeTarget', { targetId: page.targetId }); page.close(); }
async function meter(page, name) {
  await wait(360);
  const value = await page.evaluate(`({audio:window.__dustAudio.snapshot(),contexts:window.__qaAudioContexts.length,hidden:document.hidden,time:window.__dustFive.snapshot().time,levels:window.__qaMeters.map(m=>{const d=new Float32Array(m.fftSize);m.getFloatTimeDomainData(d);return Math.sqrt(d.reduce((s,x)=>s+x*x,0)/d.length)})})`);
  report.audio.push({ name, ...value }); return value;
}

try {
  const handoff = await makePage('chapter-four-handoff');
  for (const stageId of ['home-night', 'morning-after']) {
    for (const room of ['room', 'hall', 'kitchen', 'bath', 'landing']) {
      const previous = createFour(stageId);
      while (lineFour(previous)) commitFour(previous);
      previous.completed = true; previous.room = room;
      const surface = geometryFour(room, previous).surfaces.find(item => item.id === 'lintel') || geometryFour(room, previous).surfaces[0];
      previous.dust = { x: surface.x1 + (surface.x2 - surface.x1) * .4, y: surface.y - 2, support: surface.id, offset: .4 };
      await seed(handoff, { 'dust.chapter.four.v1': previous });
      await click(handoff, '#start');
      const after = await handoff.snapshot();
      check('第四章实际入口 ' + stageId + '/' + room, after.room === room && after.dust.support === previous.dust.support && Math.abs(after.dust.x - previous.dust.x) < .1 && after.stageId === (stageId === 'home-night' ? '5-00' : '5-01'), { before: previous.dust, after: after.dust, room: after.room, stage: after.stageId });
    }
  }
  await closePage(handoff);

  const stay = await makePage('farewell-stay');
  const breakfast = ready(createState('5-02')); attach(breakfast, 'window');
  await seed(stay, { 'dust.chapter.five.v1': breakfast }); await click(stay, '#continue');
  const stayedBefore = await stay.snapshot();
  await click(stay, '[data-action=stay-home]'); await advance(stay, 2);
  const stayedAfter = await stay.snapshot();
  check('送行留守保留实际承托', stayedAfter.stageId === '5-03' && stayedAfter.room === stayedBefore.room && stayedAfter.dust.support === stayedBefore.dust.support && !stayedAfter.travel && stayedAfter.flags.guestsAway, { before: stayedBefore.dust, after: stayedAfter.dust, stage: stayedAfter.stageId });
  await closePage(stay);

  const alternative = await makePage('alternate-carrier');
  const packed = ready(createState('5-09')); packed.room = 'old-bedroom'; attach(packed, 'box');
  await seed(alternative, { 'dust.chapter.five.v1': packed }); await click(alternative, '#continue');
  const label = await alternative.evaluate('document.querySelector("[data-action=next-stage]").textContent');
  check('布包承托已就绪时显示实际出发动作', !label.includes('靠近'), label);
  await click(alternative, '[data-action=next-stage]');
  check('可选择布包随行', (await alternative.snapshot()).travel?.carrier?.id === 'box', (await alternative.snapshot()).travel);
  await advance(alternative, 200);
  const arrival = await alternative.snapshot();
  check('布包抵达后落回同一携带物', arrival.stageId === '5-10' && arrival.room === 'elder-room' && ['box', 'car', 'wrapped-car', 'carton'].includes(arrival.dust.support), { stage: arrival.stageId, room: arrival.room, dust: arrival.dust });
  await closePage(alternative);

  let memories = await makePage('memory-evidence');
  const encountered = new Set();
  for (const stage of STAGES) {
    const state = createState(stage.id);
    while (lineOf(state)) {
      const line = lineOf(state), event = eventOf(state);
      if (line.memory && !encountered.has(line.memory.id)) {
        state.room = event.room; attach(state, event.target);
        await seed(memories, { 'dust.chapter.five.v1': state }); await click(memories, '#continue');
        await advance(memories, lineDuration(line) + .05);
        const after = await memories.snapshot();
        check('实际近处证据可记入 ' + line.memory.id, after.evidence[line.memory.id]?.includes(line.memory.branch), { room: after.room, dust: after.dust, evidence: after.evidence, sourceEvent: event.id });
        encountered.add(line.memory.id);
        await closePage(memories);
        memories = await makePage('memory-evidence-' + encountered.size);
      }
      commitLine(state);
    }
  }
  const final = ready(createState('5-24')); attach(final, 'window');
  await seed(memories, { 'dust.chapter.five.v1': final }); await click(memories, '#continue'); await click(memories, '[data-action=next-stage]');
  check('最终停留实际确认记入长日', (await memories.snapshot()).evidence['ch5.long-day']?.includes('closing'));
  const distant = createState('5-18'); distant.room = 'NK'; attach(distant, 'window');
  await seed(memories, { 'dust.chapter.five.v1': distant }); await click(memories, '#continue'); await advance(memories, 300);
  check('远处听声不误记亲眼修轴', !(await memories.snapshot()).evidence['ch5.wheel-turns']);
  const nearCup = ready(createState('5-21')); attach(nearCup, 'cup');
  await seed(memories, { 'dust.chapter.five.v1': nearCup }); await click(memories, '#continue');
  await memories.evaluate('window.__dustFive.target("NR","cup")'); await advance(memories, 6);
  check('晚年杯子近看记录最近的物件变化', (await memories.snapshot()).evidence['ch5.cup-nearer']?.includes('aftermath'));
  nearCup.room = 'NK'; attach(nearCup, 'cup');
  await seed(memories, { 'dust.chapter.five.v1': nearCup }); await click(memories, '#continue');
  await memories.evaluate('window.__dustFive.target("NK","cup")'); await advance(memories, 6);
  check('厨房空台不误记起居桌上的工作杯', !(await memories.snapshot()).evidence['ch5.cup-home']);
  await closePage(memories);

  const audio = await makePage('audio');
  await navigate(audio, 'chapter-five.html?qa=1&stage=5-02'); await click(audio, '#start'); await wait(1800);
  let sample = await meter(audio, 'breakfast');
  check('播放采用一个运行音频上下文与总线', sample.contexts === 1 && sample.audio.state === 'running' && sample.levels.length === 1, sample);
  check('早餐选曲且具有实际输出', sample.audio.mix.trackId === 'clearAir' && sample.levels.some(rms => rms > 1e-7), sample);
  await click(audio, '#sound'); sample = await meter(audio, 'muted');
  check('静音释放器物声并关闭实际输出', sample.audio.muted && sample.audio.masterGain < 1e-4 && sample.audio.voices === 0 && sample.levels.every(rms => rms < 1e-5), sample);
  await click(audio, '#sound'); await click(audio, '#pause');
  const beforePause = (await audio.snapshot()).time; await advance(audio, 20); sample = await meter(audio, 'paused');
  check('暂停冻结剧情与实际输出', sample.audio.paused && sample.audio.masterGain < 1e-4 && sample.time === beforePause && sample.levels.every(rms => rms < 1e-5), sample);
  await click(audio, '#resume'); sample = await meter(audio, 'resumed');
  check('继续沿同一音频transport恢复', !sample.audio.paused && !sample.audio.muted && sample.contexts === 1, sample);
  await audio.call('Emulation.setFocusEmulationEnabled', { enabled: false });
  const background = await makePage('background'); await background.call('Page.bringToFront');
  await until(audio, 'document.hidden');
  const hiddenAt = (await audio.snapshot()).time; await wait(450); sample = await meter(audio, 'background');
  check('后台冻结现场与音频输出', sample.hidden && sample.time === hiddenAt && sample.audio.paused && sample.levels.every(rms => rms < 1e-5), sample);
  await audio.call('Page.bringToFront'); await until(audio, '!document.hidden'); sample = await meter(audio, 'foreground');
  check('前台恢复单一音频transport', !sample.audio.paused && sample.contexts === 1, sample);
  await closePage(background);
  for (const [stage, trackId] of [['5-05','inThisMoment'], ['5-08',null], ['5-10','hiraeth'], ['5-15','clearAir'], ['5-18',null], ['5-22','solace']]) {
    await navigate(audio, 'chapter-five.html?qa=1&stage=' + stage); await click(audio, '#start'); await wait(650); sample = await meter(audio, stage);
    check('场景选谱与可用后备 ' + stage, sample.audio.mix.trackId === trackId && sample.audio.score?.cue && ['recording','synthesis'].includes(sample.audio.score.source) && sample.levels.some(rms => rms > 1e-7), sample);
  }
  await audio.call('Network.setBlockedURLs', { urls: ['*audio/music/*.mp3*'] });
  await navigate(audio, 'chapter-five.html?qa=1&stage=5-15'); await click(audio, '#start');
  await wait(700); sample = await meter(audio, 'blocked-recording-fallback');
  check('录音不可用时合成后备具有实际输出', sample.audio.score.source === 'synthesis' && sample.audio.score.status === 'fallback' && sample.levels.some(rms => rms > 1e-7), sample);
  await audio.call('Network.setBlockedURLs', { urls: [] });
  const endAudio = ready(createState('5-24')); attach(endAudio, 'window');
  await seed(audio, { 'dust.chapter.five.v1': endAudio }); await click(audio, '#continue'); await click(audio, '[data-action=next-stage]');
  await advance(audio, 31); sample = await meter(audio, 'ending-cosmos');
  check('片尾退远后收尽环境声并使用宇宙谱例', sample.audio.mix.retreat === 0 && sample.audio.airGain < 1e-4 && sample.audio.mix.cue === 'cosmos' && sample.audio.score.source === 'synthesis', sample);
  await advance(audio, 50); sample = await meter(audio, 'ending-complete');
  check('完成页停止实际声音', sample.audio.paused && sample.audio.masterGain < 1e-4 && sample.levels.every(rms => rms < 1e-5), sample);
  await closePage(audio);
  check('没有浏览器异常', report.errors.length === 0, report.errors);
} catch (error) {
  report.failure = String(error.stack || error);
  process.exitCode = 1;
} finally {
  await fs.writeFile(output + '/integration-report.json', JSON.stringify(report, null, 2));
  await browser.call('Target.disposeBrowserContext', { browserContextId }).catch(() => {});
  for (const transport of transports) transport.close();
  const failed = report.checks.filter(check => !check.passed);
  if (failed.length) process.exitCode = 1;
  console.log(JSON.stringify({ passed: report.checks.length - failed.length, failed: failed.map(check => ({ name: check.name, details: check.details })), errors: report.errors, networkFailures: report.networkFailures.slice(-6), failure: report.failure || null, report: output + '/integration-report.json' }, null, 2));
}
