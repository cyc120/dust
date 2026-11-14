// Node 24+, isolated Chrome CDP and a static server serving the project root.
// BASE_URL=http://127.0.0.1:4190 CDP_PORT=9270 node qa/adaptive-music.mjs
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { SCORES } from '../dist/score-data.js';

const base = (process.env.BASE_URL || 'http://127.0.0.1:4190').replace(/\/$/, '');
const endpoint = `http://127.0.0.1:${process.env.CDP_PORT || 9270}`;
const output = new URL('../试听/', import.meta.url);
const reportPath = new URL('./artifacts/adaptive-music-report.json', import.meta.url);
const report = { checks: [], renders: [], previews: [], errors: [] };
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
let browser, page, browserContextId, targetId;

class CDP {
  constructor(socket) {
    this.socket = socket;
    this.serial = 0;
    this.pending = new Map();
    this.onEvent = () => {};
    socket.addEventListener('message', event => {
      const message = JSON.parse(event.data);
      const pending = this.pending.get(message.id);
      if (!pending) { this.onEvent(message); return; }
      clearTimeout(pending.timer);
      this.pending.delete(message.id);
      if (message.error) pending.reject(new Error(JSON.stringify(message.error)));
      else pending.resolve(message.result);
    });
    socket.addEventListener('close', () => {
      for (const pending of this.pending.values()) {
        clearTimeout(pending.timer);
        pending.reject(new Error('CDP connection closed'));
      }
      this.pending.clear();
    });
  }

  static async connect(url) {
    const socket = new WebSocket(url);
    await new Promise((resolve, reject) => {
      socket.addEventListener('open', resolve, { once: true });
      socket.addEventListener('error', reject, { once: true });
    });
    return new CDP(socket);
  }

  command(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = ++this.serial;
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`CDP timed out during ${method}`));
      }, method === 'Runtime.evaluate' ? 180000 : 20000);
      this.pending.set(id, { resolve, reject, timer });
      this.socket.send(JSON.stringify({ id, method, params }));
    });
  }

  close() { this.socket.close(); }
}

function check(name, pass, details) {
  report.checks.push({ name, passed: !!pass, details });
  if (!pass) throw new Error(name + (details === undefined ? '' : ` ${JSON.stringify(details)}`));
}

async function evaluate(expression) {
  const result = await page.command('Runtime.evaluate', {
    expression, returnByValue: true, awaitPromise: true, userGesture: true,
  });
  if (result.exceptionDetails) {
    throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
  }
  return result.result.value;
}

async function until(expression, label) {
  for (let i = 0; i < 120; i++) {
    if (await evaluate(expression)) return;
    await wait(80);
  }
  throw new Error(`Timed out waiting for ${label}`);
}

async function navigate(path, ready) {
  const previousOrigin = await evaluate('performance.timeOrigin');
  await page.command('Page.navigate', { url: `${base}/dist/${path}` });
  await until(`performance.timeOrigin!==${previousOrigin}&&document.readyState==="complete"&&(${ready})`, path);
  await page.command('Page.bringToFront');
}

async function click(id) {
  const point = await evaluate(`(() => {
    const element = document.getElementById(${JSON.stringify(id)});
    if (!element || element.hidden || element.disabled) throw Error('Unavailable control ${id}');
    const bounds = element.getBoundingClientRect();
    return {x:bounds.x+bounds.width/2,y:bounds.y+bounds.height/2};
  })()`);
  await page.command('Input.dispatchMouseEvent', { type: 'mousePressed', button: 'left', clickCount: 1, ...point });
  await page.command('Input.dispatchMouseEvent', { type: 'mouseReleased', button: 'left', clickCount: 1, ...point });
}

async function gust(on) {
  await page.command('Input.dispatchKeyEvent', {
    type: on ? 'keyDown' : 'keyUp', key: ' ', code: 'Space', windowsVirtualKeyCode: 32,
  });
}

async function checkNativeBackground(label, snapshotExpression, resumeId) {
  const {targetId: otherTarget} = await browser.command('Target.createTarget', {
    url: 'about:blank', browserContextId, background: false,
  });
  try {
    await browser.command('Target.activateTarget', {targetId: otherTarget});
    await until('document.hidden', `${label} native background`);
    await wait(180);
    const hidden = await evaluate(snapshotExpression);
    check(`${label} native background pauses and releases voices`, hidden.paused &&
      (hidden.score?.voices ?? hidden.voices) === 0, hidden);
    await browser.command('Target.activateTarget', {targetId});
    await until('!document.hidden', `${label} native return`);
    const returned = await evaluate(snapshotExpression);
    check(`${label} returning waits for an explicit resume`, returned.paused, returned);
    await click(resumeId);
    await wait(180);
    const resumed = await evaluate(snapshotExpression);
    check(`${label} native return resumes through its normal button`, !resumed.paused &&
      (resumed.score?.state ?? resumed.state) === 'running', resumed);
  } finally {
    await browser.command('Target.closeTarget', {targetId: otherTarget});
  }
}

async function saveWav(key, name, metadata) {
  const length = await evaluate(`window.__adaptiveWavs[${JSON.stringify(key)}].length`);
  let encoded = '';
  for (let offset = 0; offset < length; offset += 131072) {
    encoded += await evaluate(`window.__adaptiveWavs[${JSON.stringify(key)}].slice(${offset},${offset + 131072})`);
  }
  await fs.writeFile(new URL(name, output), Buffer.from(encoded, 'base64'));
  report.previews.push({ path: fileURLToPath(new URL(name, output)), ...metadata });
}

try {
  check('Twenty original cues include all six chapter-three scores', Object.keys(SCORES).length === 20 &&
    ['departure', 'sunrise', 'dormitory', 'lamplight', 'rainletter', 'onward'].every(key => SCORES[key]));
  for (const [key, profile] of Object.entries(SCORES)) {
    check(`${key} metadata and five-part arrangement`, [32, 64].includes(profile.beats) &&
      profile.bpm >= 48 && profile.bpm <= 68 && profile.gain > 0 && profile.gain <= 1 &&
      ['bass', 'motion', 'air'].every(stem => Array.isArray(profile.stems?.[stem])));
    for (const event of [...profile.notes, ...profile.chords, ...Object.values(profile.stems).flat()]) {
      const pitches = event.notes || [event.midi];
      check(`${key} event at beat ${event.beat}`, Number.isFinite(event.beat) && event.beat >= 0 &&
        event.beat < profile.beats && event.duration > 0 && event.duration <= profile.beats &&
        event.velocity > 0 && event.velocity <= 1 &&
        pitches.every(midi => Number.isInteger(midi) && midi >= 24 && midi <= 108) &&
        (!event.cycles || event.cycles.length > 0 && event.cycles.every(cycle => Number.isInteger(cycle) && cycle >= 0 && cycle < 4)));
    }
  }

  const version = await (await fetch(`${endpoint}/json/version`)).json();
  browser = await CDP.connect(version.webSocketDebuggerUrl);
  ({ browserContextId } = await browser.command('Target.createBrowserContext'));
  ({ targetId } = await browser.command('Target.createTarget', { url: 'about:blank', browserContextId, newWindow: true }));
  const target = (await (await fetch(`${endpoint}/json/list`)).json()).find(item => item.id === targetId);
  page = await CDP.connect(target.webSocketDebuggerUrl);
  page.onEvent = message => {
    if (message.method === 'Runtime.exceptionThrown') {
      report.errors.push(message.params.exceptionDetails.exception?.description || message.params.exceptionDetails.text);
    }
  };
  await page.command('Runtime.enable');
  await page.command('Page.enable');
  await page.command('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await navigate('index.html', '!!window.__dustAudio');
  check('First chapter creates no audio before a gesture', await evaluate('window.__dustAudio.snapshot() === null'));

  // Use the production synthesizer and real OfflineAudioContext, covering one
  // complete loop including long rests and tails for every shipped cue.
  report.renders = await evaluate(`(async () => {
    const {AdaptiveScore} = await import('./music.js?v=score-2');
    const {SCORES} = await import('./score-data.js?v=score-2');
    const stats = audio => {
      let peak=0,sum=0,total=0,dc=0,finite=true;
      for(let ch=0;ch<audio.numberOfChannels;ch++)for(const value of audio.getChannelData(ch)){
        finite&&=Number.isFinite(value);peak=Math.max(peak,Math.abs(value));sum+=value*value;dc+=value;total++;
      }
      return {peak,rms:Math.sqrt(sum/total),dc:dc/total,finite};
    };
    window.__adaptiveStats=stats; window.__adaptiveWavs={};
    const renders=[];
    for(const [key,profile] of Object.entries(SCORES)){
      const seconds=profile.beats*60/profile.bpm+9,rate=16000;
      const context=new OfflineAudioContext(2,Math.ceil(seconds*rate),rate);
      const score=new AdaptiveScore(context,context.destination);
      score.update(key,{wind:1,progress:1});
      score.schedule(score.current,seconds);
      const audio=await context.startRendering();
      renders.push({key,seconds,...stats(audio)});score.dispose();
    }
    for(const [variant,options] of Object.entries({
      calm:{wind:0,progress:.65},wind:{wind:1,progress:.65},
      dialogue:{wind:1,progress:.65,dialogue:true},tension:{wind:1,progress:.65,tension:1},
    })){
      const rate=16000,seconds=68,context=new OfflineAudioContext(2,seconds*rate,rate);
      const score=new AdaptiveScore(context,context.destination);
      score.update('river',options);score.schedule(score.current,seconds);
      const arrangement=score.snapshot().arrangement;
      const audio=await context.startRendering();
      renders.push({key:'river-'+variant,seconds,arrangement,...stats(audio)});score.dispose();
    }
    return renders;
  })()`);
  for (const render of report.renders) {
    check(`${render.key} produces finite, audible, unclipped stereo samples`, render.finite &&
      render.peak > .0001 && render.peak < .7 && Math.abs(render.dc) < .0002, render);
  }
  const rendered = key => report.renders.find(item => item.key === key);
  const calm = rendered('river-calm'), windy = rendered('river-wind');
  const dialogue = rendered('river-dialogue'), tense = rendered('river-tension');
  check('Wind raises the motion and air stems', windy.arrangement.motion > calm.arrangement.motion &&
    windy.arrangement.air > calm.arrangement.air, {calm:calm.arrangement,wind:windy.arrangement});
  check('Wind changes actual synthesized output', Math.abs(windy.rms-calm.rms) > calm.rms*.015,
    {calm:calm.rms,wind:windy.rms});
  check('Dialogue lowers melody and motion with audible output change', dialogue.arrangement.melody < windy.arrangement.melody &&
    dialogue.arrangement.motion < windy.arrangement.motion && dialogue.rms < windy.rms*.9,
    {normal:windy,dialogue});
  check('Tension withdraws the melody', tense.arrangement.melody < windy.arrangement.melody,
    {normal:windy.arrangement,tension:tense.arrangement});
  check('Night remains quieter than childhood', rendered('night').rms < rendered('river').rms*.7,
    {night:rendered('night').rms,childhood:rendered('river').rms});

  report.transport = await evaluate(`(async () => {
    const {AdaptiveScore}=await import('./music.js?v=score-2');
    const context=new AudioContext();await context.resume();const score=new AdaptiveScore(context,context.destination);
    score.update('river',{wind:0,progress:.1});const layer=score.current,origin=layer.origin;
    score.update('river',{wind:1,progress:.9,dialogue:true});
    const preservesTransport=score.current===layer&&score.current.origin===origin;
    for(const key of ['sunrise','dormitory','rainletter','night','town','river','departure','onward'])score.update(key);
    const bounded=score.layers.size<=3;
    score.setPaused(true);const frozen=score.current.origin;
    await new Promise(resolve=>setTimeout(resolve,180));score.setPaused(false);
    const freezesClock=score.current.origin>=frozen+.14;
    score.setMuted(true);await new Promise(resolve=>setTimeout(resolve,180));
    const mutedVoices=score.snapshot().voices;
    score.setMuted(false);score.update('river');
    const played=[];score.note=(layer,event,at)=>played.push({beat:event.beat,midi:event.midi,stem:event.stem,cycle:layer.cycle,at});
    const loop=score.current.profile.beats*60/score.current.profile.bpm;
    score.current.origin=context.currentTime+.16;score.current.index=0;score.current.cycle=0;
    score.schedule(score.current,score.current.origin+loop*4-.01);
    const variants=Array.from({length:4},(_,cycle)=>played.filter(note=>note.cycle===cycle).map(note=>[note.beat,note.midi,note.stem]).join('|'));
    const varies=new Set(variants).size>1;
    played.length=0;score.current.origin=context.currentTime-loop*3.4;score.current.index=0;score.current.cycle=0;
    score.schedule(score.current,context.currentTime+.22);
    const noPastBurst=played.every(note=>note.at>=context.currentTime-.005)&&played.length<12;
    score.dispose();score.dispose();const disposed={layers:score.layers.size,cached:score.samples.size,current:score.current};
    await context.close();return {preservesTransport,bounded,freezesClock,mutedVoices,varies,variantCounts:variants.map(v=>v.length),noPastBurst,disposed};
  })()`);
  const transport = report.transport;
  check('Mix changes preserve the musical transport', transport.preservesTransport);
  check('Rapid cue changes bound active graphs', transport.bounded);
  check('Pause freezes the musical clock', transport.freezesClock);
  check('Mute releases all scheduled voices', transport.mutedVoices === 0, transport.mutedVoices);
  check('Four loop variants contain different events', transport.varies, transport.variantCounts);
  check('A delayed frame skips past notes', transport.noPastBurst);
  check('Repeated disposal releases graphs and sample buffers', transport.disposed.layers === 0 &&
    transport.disposed.cached === 0 && transport.disposed.current === null, transport.disposed);

  // Three normal page entry points and real keyboard events verify that live
  // gameplay state reaches the score, beyond direct synthesizer calls.
  await evaluate(`localStorage.setItem('dust.chapter.one.v2',JSON.stringify({scene:3,unlocked:4,completed:false,muted:false}))`);
  await navigate('index.html', '!!window.__dustAudio');
  await click('continue');await wait(350);
  const firstCalm=await evaluate('window.__dustAudio.snapshot()');
  await gust(true);await wait(900);
  const firstWind=await evaluate('window.__dustAudio.snapshot()');
  await gust(false);
  check('First chapter wind control reaches the arrangement', firstWind.cue==='town'&&
    firstWind.wind>firstCalm.wind+.15&&firstWind.arrangement.air>firstCalm.arrangement.air,
    {calm:firstCalm,wind:firstWind});
  await checkNativeBackground('First chapter', 'window.__dustAudio.snapshot()', 'resume');
  await click('pause');await wait(180);
  check('First chapter pause releases notes', await evaluate('window.__dustAudio.snapshot().paused && window.__dustAudio.snapshot().voices===0'));
  await click('resume');await click('sound');await wait(180);
  check('First chapter mute silences the master', await evaluate('window.__dustAudio.snapshot().muted && window.__dustAudio.snapshot().output===0'));

  await navigate('chapter-two.html', '!!window.__dustHome');
  check('Second chapter creates no audio before start', await evaluate('window.__dustHome.snapshot().audio===null'));
  await click('home-start');await wait(350);
  const secondCalm=await evaluate('window.__dustHome.snapshot().audio.score');
  await gust(true);await wait(900);
  const secondWind=await evaluate('window.__dustHome.snapshot().audio.score');
  await gust(false);
  check('Second chapter wind control reaches the arrangement', secondWind.cue==='river'&&
    secondWind.wind>secondCalm.wind+.03&&secondWind.arrangement.motion>secondCalm.arrangement.motion,
    {calm:secondCalm,wind:secondWind});
  await checkNativeBackground('Second chapter', 'window.__dustHome.snapshot().audio', 'home-resume');
  await click('home-pause');await wait(180);
  check('Second chapter pause releases notes', await evaluate('window.__dustHome.snapshot().audio.score.paused && window.__dustHome.snapshot().audio.score.voices===0'));

  await navigate('chapter-three.html?qa=1', '!!window.__dustThree?.advance');
  check('Third chapter creates no audio before start', await evaluate('window.__dustThree.snapshot().audio===null'));
  await click('home-start');await wait(300);
  const thirdCues=[];
  for(let act=1;act<=6;act++){
    await evaluate(`window.__dustThree.go(${act})`);await wait(120);
    thirdCues.push(await evaluate('window.__dustThree.snapshot().audio.score.cue'));
  }
  check('Third chapter selects six dedicated cues', thirdCues.join(',')==='departure,sunrise,dormitory,lamplight,rainletter,onward', thirdCues);
  await evaluate('window.__dustThree.go(3)');await wait(150);
  const thirdCalm=await evaluate('window.__dustThree.snapshot().audio');
  await gust(true);await wait(900);
  const thirdWind=await evaluate('window.__dustThree.snapshot().audio');await gust(false);
  check('Third chapter wind control drives ambience and music together', thirdWind.mix.wind>thirdCalm.mix.wind+.03&&
    thirdWind.score.arrangement.air>thirdCalm.score.arrangement.air&&thirdWind.mix.air>thirdCalm.mix.air,
    {calm:thirdCalm,wind:thirdWind});
  await checkNativeBackground('Third chapter', 'window.__dustThree.snapshot().audio', 'home-resume');

  report.adapters=await evaluate(`(async()=>{
    const {ChapterThreeSound}=await import('./chapter-three-sound.js?v=score-2');
    const {HomeSound}=await import('./home-sound.js?v=score-2');
    const sound=new ChapterThreeSound();sound.resume();await new Promise(resolve=>setTimeout(resolve,80));
    const cues=[],rainLevels=[];for(let act=0;act<6;act++){
      sound.update(act,0);cues.push(sound.snapshot().score.cue);rainLevels.push(sound.snapshot().mix.rain);
    }
    sound.update(3,0,{phase:'night'});const nightLamp=sound.snapshot().mix;
    sound.update(3,0,{phase:'weekend'});const weekendLamp=sound.snapshot().mix;
    sound.update(1,0,{gaze:0,phase:'dawn'});const dawn=sound.snapshot();const layer=sound.music.current;
    sound.update(1,64,{gaze:1,phase:'morning'});const sunrise=sound.snapshot();const continuous=layer===sound.music.current;
    sound.update(4,0,{flags:{assignmentLate:true,assignmentSent:false}});const late=sound.snapshot();
    const rainBeforeCall=sound.targets.get(sound.rain.gain);
    sound.update(4,10,{flags:{assignmentLate:true,assignmentSent:true,callActive:true}});const call=sound.snapshot();
    const rainDuringCall=sound.targets.get(sound.rain.gain);
    sound.update(4,20,{flags:{assignmentLate:true,assignmentSent:true,homeCallDone:true}});const after=sound.snapshot();
    const panels={};for(const panel of ['station','train','arrival','bus','checkin','stairs']){
      sound.update(0,0,{panel,phase:'morning'});panels[panel]=sound.snapshot().mix;
    }
    sound.cue('chime');const pauseCue=[...sound.cues][0];sound.setPaused(true);sound.setPaused(false);
    const pauseClearsCue=sound.cues.size===0&&pauseCue?.source.onended===null;
    sound.cue('door');const muteCue=[...sound.cues][0];sound.setMuted(true);sound.setMuted(false);
    const muteClearsCue=sound.cues.size===0&&muteCue?.source.onended===null;
    sound.setPaused(true);await new Promise(resolve=>setTimeout(resolve,160));const paused=sound.snapshot();
    sound.setPaused(false);sound.setMuted(true);await new Promise(resolve=>setTimeout(resolve,160));const muted=sound.snapshot();
    sound.dispose();sound.dispose();
    const home=new HomeSound();home.resume();await new Promise(resolve=>setTimeout(resolve,80));home.update('living',0);
    home.cue('paper');const homePauseCue=[...home.cues][0];home.setPaused(true);home.setPaused(false);
    const homePauseClearsCue=home.cues.size===0&&homePauseCue?.source.onended===null;
    home.cue('door');const homeMuteCue=[...home.cues][0];home.setMuted(true);home.setMuted(false);
    const homeMuteClearsCue=home.cues.size===0&&homeMuteCue?.source.onended===null;home.dispose();
    return {cues,rainLevels,nightLamp,weekendLamp,dawn,sunrise,continuous,late,call,after,rainBeforeCall,rainDuringCall,panels,paused,muted,pauseClearsCue,muteClearsCue,
      homePauseClearsCue,homeMuteClearsCue,disposed:sound.music.layers.size===0&&sound.cues.size===0};
  })()`);
  const adapters=report.adapters;
  check('Sunrise continuously opens the same cue', adapters.continuous&&adapters.sunrise.mix.progress>adapters.dawn.mix.progress&&
    adapters.sunrise.score.arrangement.air>adapters.dawn.score.arrangement.air,
    {dawn:adapters.dawn,sunrise:adapters.sunrise});
  check('Rain-night submission and call change tension and intimacy', adapters.late.mix.tension>adapters.call.mix.tension&&
    adapters.call.mix.intimacy>adapters.after.mix.intimacy,
    {late:adapters.late.mix,call:adapters.call.mix,after:adapters.after.mix});
  check('Quiet rain gain automation follows the call target',
    Math.abs(adapters.rainDuringCall-adapters.call.mix.rain)<.0001&&
    adapters.rainDuringCall<adapters.rainBeforeCall*.75,
    {before:adapters.rainBeforeCall,during:adapters.rainDuringCall,requested:adapters.call.mix.rain});
  check('Travel panels have distinct musical mixes', new Set(Object.values(adapters.panels).map(mix=>
    JSON.stringify([mix.wind,mix.level,mix.tone,mix.intimacy]))).size>=4, adapters.panels);
  check('Night train keeps its own filtered tone after morning departure', adapters.panels.train.tone<1800,
    adapters.panels.train);
  check('Rain runs only during the story rain scene', adapters.rainLevels[4]>0&&
    adapters.rainLevels.every((level,act)=>act===4||level===0), adapters.rainLevels);
  check('Weekend daylight opens the night-room mix', adapters.weekendLamp.tone>adapters.nightLamp.tone&&
    adapters.weekendLamp.intimacy<adapters.nightLamp.intimacy,
    {night:adapters.nightLamp,weekend:adapters.weekendLamp});
  check('Rapid third-chapter pause and mute clear short-effect tails', adapters.pauseClearsCue&&adapters.muteClearsCue);
  check('Rapid home pause and mute clear short-effect tails', adapters.homePauseClearsCue&&adapters.homeMuteClearsCue);
  check('Third chapter pause and mute release voices', adapters.paused.score.voices===0&&adapters.muted.score.voices===0);
  check('Third chapter repeated disposal frees graphs', adapters.disposed);

  // Render each production adapter with its real wind/rain graph. The three
  // 48-second previews evolve at 16s and 32s without restarting musical time.
  await fs.mkdir(output, {recursive:true});
  const previews=await evaluate(`(async()=>{
    const {Soundscape}=await import('./sound.js?v=score-2');
    const {HomeSound}=await import('./home-sound.js?v=score-2');
    const {ChapterThreeSound}=await import('./chapter-three-sound.js?v=score-2');
    window.__adaptiveWavs={};
    const stats=(audio,channels=[0,1],start=0,end=audio.duration)=>{
      let peak=0,sum=0,dc=0,total=0,finite=true;
      for(const channel of channels)for(const value of audio.getChannelData(channel).subarray(
        Math.floor(start*audio.sampleRate),Math.floor(end*audio.sampleRate))){
        peak=Math.max(peak,Math.abs(value));sum+=value*value;dc+=value;total++;finite&&=Number.isFinite(value);
      }
      return {peak,rms:Math.sqrt(sum/total),dc:dc/total,finite};
    };
    const encode=audio=>{
      const bytes=new Uint8Array(44+audio.length*4),view=new DataView(bytes.buffer),rate=audio.sampleRate;
      const text=(offset,value)=>{for(let i=0;i<value.length;i++)bytes[offset+i]=value.charCodeAt(i)};
      text(0,'RIFF');view.setUint32(4,bytes.length-8,true);text(8,'WAVEfmt ');view.setUint32(16,16,true);
      view.setUint16(20,1,true);view.setUint16(22,2,true);view.setUint32(24,rate,true);view.setUint32(28,rate*4,true);
      view.setUint16(32,4,true);view.setUint16(34,16,true);text(36,'data');view.setUint32(40,bytes.length-44,true);
      for(let i=0;i<audio.length;i++)for(let ch=0;ch<2;ch++){
        const fade=Math.min(1,i/(rate*.25),(audio.length-i)/(rate*1.5));
        view.setInt16(44+i*4+ch*2,Math.round(Math.max(-1,Math.min(1,audio.getChannelData(ch)[i]*fade))*32767),true);
      }
      let binary='';for(let i=0;i<bytes.length;i+=16384)binary+=String.fromCharCode(...bytes.subarray(i,i+16384));
      return btoa(binary);
    };
    const configurations=[
      {key:'desert',Sound:Soundscape,update:(sound,stage)=>sound.update(0,stage*16,stage===1?1:.05,false,false,
        {progress:[.15,.65,.9][stage],dialogue:stage===2})},
      {key:'home',Sound:HomeSound,update:(sound,stage)=>sound.update('balcony',stage*16,
        {act:5,gust:stage===1?1:.05,progress:[.15,.65,.9][stage],dialogue:stage===2})},
      {key:'sunrise',Sound:ChapterThreeSound,update:(sound,stage)=>sound.update(1,stage*16,
        {gaze:[.08,.52,1][stage],gust:stage===1?1:.08,phase:stage===2?'morning':'dawn'})},
      {key:'rain',Sound:ChapterThreeSound,update:(sound,stage)=>sound.update(4,stage*16,
        {progress:[.2,.65,.9][stage],gust:stage===0?.25:.08,phase:'night',
          dialogue:stage===1,flags:{assignmentLate:true,assignmentSent:stage>0,callActive:stage===1,homeCallDone:stage===2}})},
    ];
    const results=[];
    for(const config of configurations){
      const rate=16000,seconds=48,context=new OfflineAudioContext(6,rate*seconds,rate);
      const Audio=window.AudioContext;let sound;
      const random=Math.random;let seed=711;
      try{
        Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
        window.AudioContext=function(){return context};sound=new config.Sound();
      }finally{window.AudioContext=Audio;Math.random=random}
      // The first pair is the production mix. Additional pairs tap the same
      // music and ambience signals for level comparison without replacing DSP.
      const merger=context.createChannelMerger(6);
      const connectPair=(node,offset)=>{
        const splitter=context.createChannelSplitter(2);node.connect(splitter);
        splitter.connect(merger,0,offset);splitter.connect(merger,1,offset+1);
      };
      const master=sound.limiter||sound.master;master.disconnect(context.destination);connectPair(master,0);
      const musicTap=context.createGain();
      if(sound.music.synthesisOutput){
        sound.music.synthesisOutput.connect(musicTap);sound.music.recordingBus.connect(musicTap);
      }else sound.music.bus.connect(musicTap);
      connectPair(musicTap,2);
      const ambience=context.createGain();ambience.channelCount=2;ambience.channelCountMode='explicit';
      for(const node of [sound.wind,sound.air,sound.rain])node?.connect(ambience);
      connectPair(ambience,4);merger.connect(context.destination);
      const suspensions=[context.suspend(16),context.suspend(32)];
      config.update(sound,0);
      if(sound.music.loadingPromise){
        let timer;
        try{await Promise.race([sound.music.loadingPromise,new Promise((_,reject)=>{
          timer=setTimeout(()=>reject(Error('Recording load timed out for '+config.key)),15000);
        })])}finally{clearTimeout(timer)}
        if(sound.music.snapshot().source!=='recording')throw Error('Recording fallback during '+config.key+' render');
      }
      sound.music.schedule(sound.music.current,16);
      const snapshots=[sound.snapshot()];const rendering=context.startRendering();
      for(let stage=1;stage<=2;stage++){
        await suspensions[stage-1];config.update(sound,stage);sound.music.schedule(sound.music.current,stage===1?32:seconds);
        snapshots.push(sound.snapshot());await context.resume();
      }
      const audio=await rendering;window.__adaptiveWavs[config.key]=encode(audio);
      const music=stats(audio,[2,3]),ambienceStats=stats(audio,[4,5]);
      const stages=[2,18,34].map(start=>({start,end:start+12,music:stats(audio,[2,3],start,start+12),
        ambience:stats(audio,[4,5],start,start+12),mix:stats(audio,[0,1],start,start+12)}));
      results.push({key:config.key,seconds,snapshots,...stats(audio),music,ambience:ambienceStats,
        ambienceToMusicRms:ambienceStats.rms/music.rms,stages});
      // Offline contexts cannot close, while adapter disposal expects close().
      context.close=()=>Promise.resolve();sound.dispose();
    }
    return results;
  })()`);
  for(const preview of previews){
    check(`${preview.key} mixed wind and score render safely`, preview.finite&&preview.peak>.0001&&preview.peak<.7, preview);
    const names={desert:'荒漠-风起与停留.wav',home:'穿堂风-由远及近.wav',sunrise:'远方-草原日出.wav',rain:'远方-雨夜与来电.wav'};
    await saveWav(preview.key,names[preview.key],preview);
  }
  const rainPreview=previews.find(preview=>preview.key==='rain');
  check('Rain ambience stays within four times the score RMS in the mixed scene', rainPreview.ambienceToMusicRms<4,
    {music:rainPreview.music.rms,ambience:rainPreview.ambience.rms,ratio:rainPreview.ambienceToMusicRms});
  check('The call draws the rain ambience down', rainPreview.snapshots[1].mix.rain<rainPreview.snapshots[0].mix.rain*.75&&
    rainPreview.stages[1].ambience.rms<rainPreview.stages[0].ambience.rms*.9,
    rainPreview.stages.map(stage=>({start:stage.start,ambience:stage.ambience.rms,music:stage.music.rms})));
  check('No browser runtime exceptions', report.errors.length===0,report.errors);
} catch(error) {
  report.failure=error.stack||String(error);
  process.exitCode=1;
} finally {
  if(targetId&&browser)await browser.command('Target.closeTarget',{targetId}).catch(()=>{});
  page?.close();
  if(browserContextId&&browser)await browser.command('Target.disposeBrowserContext',{browserContextId}).catch(()=>{});
  browser?.close();
  await fs.mkdir(new URL('./artifacts/',import.meta.url),{recursive:true});
  await fs.writeFile(reportPath,JSON.stringify(report,null,2));
  console.log(JSON.stringify({passed:report.checks.filter(item=>item.passed).length,total:report.checks.length,
    errors:report.errors,failure:report.failure||null,report:fileURLToPath(reportPath),previews:report.previews.map(item=>item.path)},null,2));
}
