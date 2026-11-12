// Node 24+, local static server at project root, isolated Chrome CDP session.
// BASE_URL=http://127.0.0.1:4185 CDP_PORT=9261 node qa/music.mjs
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
const base = process.env.BASE_URL || 'http://127.0.0.1:4185';
const port = process.env.CDP_PORT || '9261';
const version = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();
const browserSocket = new WebSocket(version.webSocketDebuggerUrl);
await new Promise((resolve, reject) => { browserSocket.onopen = resolve; browserSocket.onerror = reject; });
let browserSequence = 0;
const browserPending = new Map();
browserSocket.onmessage = event => {
  const message = JSON.parse(event.data), request = browserPending.get(message.id);
  if (!request) return;
  browserPending.delete(message.id);
  message.error ? request.reject(new Error(JSON.stringify(message.error))) : request.resolve(message.result);
};
const browserCommand = (method, params = {}) => new Promise((resolve, reject) => {
  const id = ++browserSequence;
  browserPending.set(id, {resolve, reject});
  browserSocket.send(JSON.stringify({id, method, params}));
});
const {browserContextId} = await browserCommand('Target.createBrowserContext');
const {targetId} = await browserCommand('Target.createTarget', {url:'about:blank', browserContextId, newWindow:true});
const target = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(item => item.id === targetId);
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
let serial = 0;
const pending = new Map(), errors = [], checks = [];
const keepAlive = setInterval(() => {}, 1000);
ws.onclose = event => {
  for (const waiter of pending.values()) waiter.reject(new Error(`CDP socket closed: ${event.code} ${event.reason}`));
  pending.clear();
};
ws.onmessage = event => {
  const message = JSON.parse(event.data);
  if (message.id) {
    const waiter = pending.get(message.id); if (!waiter) return;
    pending.delete(message.id);
    message.error ? waiter.reject(new Error(JSON.stringify(message.error))) : waiter.resolve(message.result);
  } else if (message.method === 'Runtime.exceptionThrown') {
    errors.push(message.params.exceptionDetails.exception?.description || message.params.exceptionDetails.text);
  }
};
const cdp = (method, params = {}) => new Promise((resolve, reject) => {
  const id = ++serial; pending.set(id, { resolve, reject }); ws.send(JSON.stringify({ id, method, params }));
});
const evaluate = async expression => {
  const r = await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || JSON.stringify(r.exceptionDetails));
  return r.result.value;
};
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
async function until(expression, label) {
  for (let i = 0; i < 100; i++) { if (await evaluate(expression)) return; await wait(80); }
  throw new Error('Timeout: ' + label);
}
async function navigate(page = 'dist/index.html') {
  const previousOrigin = await evaluate('performance.timeOrigin');
  await cdp('Page.navigate', { url: `${base}/${page}` });
  await until(`performance.timeOrigin!==${previousOrigin}&&document.readyState==="complete"&&!!window.__dustAudio`, 'game modules');
  await cdp('Page.bringToFront');
}
async function click(selector) {
  const p = await evaluate(`(()=>{const r=document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);
  await cdp('Input.dispatchMouseEvent', { type: 'mousePressed', button: 'left', clickCount: 1, ...p });
  await cdp('Input.dispatchMouseEvent', { type: 'mouseReleased', button: 'left', clickCount: 1, ...p });
}
const snapshot = () => evaluate('window.__dustAudio.snapshot()');
const check = (label, value) => { assert(value, label); checks.push(label); };
const output = new URL('../试听/', import.meta.url);

try {
  await cdp('Runtime.enable'); await cdp('Page.enable');
  await cdp('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await navigate();
  await evaluate('localStorage.removeItem("dust.chapter.one.v2")'); await navigate();
  check('no context before starting', await snapshot() === null);
  await click('#start'); await wait(5600);
  check('user gesture unlocks cosmic score', (await snapshot()).state === 'running' && (await snapshot()).cue === 'cosmos');
  await click('#pause'); await wait(160);
  check('pause stops output and releases voices', (await snapshot()).paused && (await snapshot()).output < .0001 && (await snapshot()).voices === 0);
  await click('#resume'); await wait(180);
  check('resume keeps score', !(await snapshot()).paused && (await snapshot()).cue === 'cosmos');
  await click('#sound'); await wait(160);
  check('mute stops output immediately', (await snapshot()).muted && (await snapshot()).output === 0);
  check('mute preference saved', await evaluate('JSON.parse(localStorage.getItem("dust.chapter.one.v2")).muted'));
  await click('#sound');
  await click('#chapters'); await wait(120);
  check('chapter menu pauses score', (await snapshot()).paused);
  await click('#chapter-menu-close'); await wait(120);
  check('closing menu resumes score', !(await snapshot()).paused);
  await evaluate('document.dispatchEvent(new Event("visibilitychange"))');
  check('visible event preserves active output', !(await snapshot()).paused);
  for (const [scene, cue] of [[1, 'roadside'], [2, 'pocket'], [3, 'town'], [4, 'shelter']]) {
    await evaluate(`localStorage.setItem('dust.chapter.one.v2',JSON.stringify({scene:${scene},unlocked:4,completed:false,muted:false}))`);
    await navigate(); await click('#continue'); await wait(280);
    check(`scene ${scene} selects ${cue}`, (await snapshot()).cue === cue);
  }

  // Render the real synthesis graph. This checks audio samples, not mocked nodes.
  const rendered = await evaluate(`(async()=>{
    const {AdaptiveScore}=await import('./music.js?v=score-1');
    const {SCORES}=await import('./score-data.js?v=score-1');
    const results=[];
    window.__dustWavs={};
    for(const [key,profile] of Object.entries(SCORES)){
      if(![32,64].includes(profile.beats)||profile.bpm<48||profile.bpm>68)throw Error('score metadata '+key);
      for(const event of [...profile.notes,...profile.chords]){
        if(event.beat<0||event.beat>=profile.beats||event.duration<=0||event.velocity<=0||event.velocity>1)throw Error('score event '+key);
      }
      const rate=16000,duration=26,c=new OfflineAudioContext(2,rate*duration,rate);
      const score=new AdaptiveScore(c,c.destination);
      score.update(key);score.schedule(score.current,duration);
      const audio=await c.startRendering();
      let peak=0,sum=0,dc=0,finite=true,occupied=0;
      const channel=audio.getChannelData(0);
      for(let i=0;i<channel.length;i++){
        const v=channel[i];finite&&=Number.isFinite(v);peak=Math.max(peak,Math.abs(v));sum+=v*v;dc+=v;
        if(Math.abs(v)>.00005)occupied++;
      }
      const result={key,title:profile.title,peak,rms:Math.sqrt(sum/channel.length),dc:dc/channel.length,finite,occupied:occupied/channel.length};
      if(['river','shelter','night'].includes(key)){
        const bytes=new Uint8Array(44+audio.length*4),view=new DataView(bytes.buffer);
        const text=(at,s)=>{for(let i=0;i<s.length;i++)bytes[at+i]=s.charCodeAt(i)};
        text(0,'RIFF');view.setUint32(4,bytes.length-8,true);text(8,'WAVEfmt ');view.setUint32(16,16,true);
        view.setUint16(20,1,true);view.setUint16(22,2,true);view.setUint32(24,rate,true);view.setUint32(28,rate*4,true);
        view.setUint16(32,4,true);view.setUint16(34,16,true);text(36,'data');view.setUint32(40,bytes.length-44,true);
        for(let i=0;i<audio.length;i++)for(let ch=0;ch<2;ch++){
          const edge=Math.min(1,i/(rate*.25),(audio.length-i)/(rate*1.2));
          view.setInt16(44+i*4+ch*2,Math.round(Math.max(-1,Math.min(1,audio.getChannelData(ch)[i]*edge))*32767),true);
        }
        let binary='';for(let i=0;i<bytes.length;i+=16384)binary+=String.fromCharCode(...bytes.subarray(i,i+16384));
        window.__dustWavs[key]=btoa(binary);result.wavLength=window.__dustWavs[key].length;
      }
      score.dispose();results.push(result);
    }
    return results;
  })()`);
  await fs.mkdir(output, { recursive: true });
  for (const item of rendered) {
    check(`${item.key}: finite, audible, below clipping`, item.finite && item.peak > .0003 && item.peak < .3 && Math.abs(item.dc) < .0001);
    if (item.wavLength) {
      let encoded = '';
      for (let i = 0; i < item.wavLength; i += 131072) encoded += await evaluate(`window.__dustWavs[${JSON.stringify(item.key)}].slice(${i},${i + 131072})`);
      await fs.writeFile(new URL(`${item.title}.wav`, output), Buffer.from(encoded, 'base64'));
      delete item.wavLength;
    }
  }
  const river = rendered.find(r => r.key === 'river'), night = rendered.find(r => r.key === 'night');
  check('night is substantially quieter than childhood', night.rms < river.rms * .5);

  const lifecycle = await evaluate(`(async()=>{
    const {AdaptiveScore}=await import('./music.js?v=score-1');
    const c=new AudioContext();await c.resume();const score=new AdaptiveScore(c,c.destination);
    score.update('river');const first=score.current;score.update('river',{level:.4,tone:800});
    const roomKeepsLayer=score.current===first;
    for(const key of ['horizon','town','night','river','shelter','night','pocket'])score.update(key);
    const bounded=score.layers.size<=3;
    score.setPaused(true);const cursor=score.current.origin;
    await new Promise(r=>setTimeout(r,160));score.setPaused(false);
    const frozen=score.current.origin>cursor;
    score.setMuted(true);await new Promise(r=>setTimeout(r,130));const mutedVoices=score.snapshot().voices;
    score.setMuted(false);score.update('river');
    const disposedLayer=score.current;
    score.schedule(disposedLayer,c.currentTime+.3);
    score.dispose();score.dispose();await c.close();
    return {roomKeepsLayer,bounded,frozen,mutedVoices,layers:score.layers.size,cached:score.samples.size,
      disposedVoices:disposedLayer.voices.size,currentCleared:score.current===null};
  })()`);
  check('room mix preserves musical transport', lifecycle.roomKeepsLayer);
  check('rapid scene changes bound audio graphs', lifecycle.bounded);
  check('pause freezes musical time', lifecycle.frozen);
  check('mute releases scheduled voices', lifecycle.mutedVoices === 0);
  check('dispose releases graphs, voices and sample cache before context closes', lifecycle.layers === 0 && lifecycle.cached === 0 && lifecycle.disposedVoices === 0 && lifecycle.currentCleared);
  check('no browser runtime errors', errors.length === 0);
  await fs.writeFile('/tmp/dust-music-qa.json', JSON.stringify({ checks, rendered, lifecycle, errors }, null, 2));
  console.log(JSON.stringify({ passed: checks.length, errors, rendered: rendered.map(r => ({key:r.key,peak:r.peak,rms:r.rms})), previews:fileURLToPath(output) }, null, 2));
} finally {
  await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`).catch(() => {});
  ws.close(); clearInterval(keepAlive);
  await browserCommand('Target.disposeBrowserContext', {browserContextId});
  browserSocket.close();
}
