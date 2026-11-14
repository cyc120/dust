// Node 24+, isolated Chrome CDP and a static server serving the project root.
// BASE_URL=http://127.0.0.1:4191 CDP_PORT=9271 node qa/indoor-audio.mjs
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const base = (process.env.BASE_URL || 'http://127.0.0.1:4191').replace(/\/$/, '');
const endpoint = `http://127.0.0.1:${process.env.CDP_PORT || 9271}`;
const reportPath = new URL('./artifacts/indoor-audio-report.json', import.meta.url);
const report = { checks: [], renders: [], pages: [], errors: [] };
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
let browser, page, browserContextId, targetId;
let navigationSerial = 0;

class CDP {
  constructor(socket) {
    this.socket = socket;
    this.serial = 0;
    this.pending = new Map();
    this.onEvent = () => {};
    socket.addEventListener('message', event => {
      const message = JSON.parse(event.data), pending = this.pending.get(message.id);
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
  const url = new URL(path, `${base}/dist/`);
  url.searchParams.set('audioQa', String(++navigationSerial));
  await page.command('Page.navigate', { url: url.href });
  await until(`location.href===${JSON.stringify(url.href)}&&(${ready})`, path);
}

async function seedSave(key, value) {
  const url = new URL(`${base}/README.md`);
  url.searchParams.set('audioQa', String(++navigationSerial));
  await page.command('Page.navigate', { url: url.href });
  await until(`location.href===${JSON.stringify(url.href)}&&document.readyState==='complete'`, 'isolated save setup');
  await evaluate(`localStorage.setItem(${JSON.stringify(key)},${JSON.stringify(JSON.stringify(value))})`);
}

async function click(id) {
  const point = await evaluate(`(() => {
    const element=document.getElementById(${JSON.stringify(id)});
    if(!element||element.hidden||element.disabled)throw Error('Unavailable control ${id}');
    const bounds=element.getBoundingClientRect();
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

try {
  const version = await (await fetch(`${endpoint}/json/version`)).json();
  browser = await CDP.connect(version.webSocketDebuggerUrl);
  ({ browserContextId } = await browser.command('Target.createBrowserContext'));
  ({ targetId } = await browser.command('Target.createTarget', { url: 'about:blank', browserContextId }));
  const target = (await (await fetch(`${endpoint}/json/list`)).json()).find(item => item.id === targetId);
  page = await CDP.connect(target.webSocketDebuggerUrl);
  page.onEvent = message => {
    if (message.method === 'Runtime.exceptionThrown') {
      report.errors.push(message.params.exceptionDetails.exception?.description || message.params.exceptionDetails.text);
    }
  };
  await page.command('Runtime.enable');
  await page.command('Page.enable');
  await navigate('index.html', '!!window.__dustAudio');

  report.defaults = await evaluate(`(async()=>{
    const {Soundscape}=await import('./sound.js?qa=indoor');
    const {HomeSound}=await import('./home-sound.js?qa=indoor');
    const {ChapterThreeSound}=await import('./chapter-three-sound.js?qa=indoor');
    const one=new Soundscape(),home=new HomeSound(),three=new ChapterThreeSound(),result={one:[],home:[],three:[],travel:[]};
    try{
      for(const scene of [2,4]){
        one.update(scene,0,1,false,false);result.one.push({scene,snapshot:one.snapshot()});
      }
      for(const [room,act] of [['parents',0],['bath',0],['bedroom',5],['hall',5],['living',5],['balcony',5]]){
        home.update(room,0,{act,gust:1,doorOpen:true});result.home.push({room,act,snapshot:home.snapshot()});
      }
      for(let act=0;act<6;act++){
        three.update(act,0,{gust:1});result.three.push({act,snapshot:three.snapshot()});
      }
      for(const panel of ['station','train','arrival','bus','checkin','stairs']){
        three.update(0,0,{panel,gust:1});result.travel.push({panel,snapshot:three.snapshot()});
      }
      three.update(4,0,{flags:{windowOpen:true}});result.flagOpen=three.snapshot();
      three.update(4,0,{flags:{windowOpen:true},windowOpen:false,gust:1});result.explicitClose=three.snapshot();
      return result;
    }finally{one.dispose();home.dispose();three.dispose()}
  })()`);
  const defaults = report.defaults;
  for (const entry of [...defaults.one, ...defaults.home.filter(item => item.room !== 'balcony'),
    ...defaults.three.filter(item => [0, 3, 4].includes(item.act)),
    ...defaults.travel.filter(item => item.panel !== 'arrival')]) {
    check('A configured closed interior ignores the gust control', entry.snapshot.mix.opening === 0 &&
      entry.snapshot.mix.wind === 0 && entry.snapshot.mix.windowOpen === false, entry);
  }
  for (const entry of [...defaults.home.filter(item => item.room === 'balcony'),
    ...defaults.three.filter(item => [1, 2, 5].includes(item.act)),
    ...defaults.travel.filter(item => item.panel === 'arrival')]) {
    check('An open window or outdoor scene admits wind', entry.snapshot.mix.opening > 0 && entry.snapshot.mix.wind > 0, entry);
  }
  check('An explicit closed-window override wins over scene flags', defaults.flagOpen.mix.opening > 0 &&
    defaults.explicitClose.mix.opening === 0 && defaults.explicitClose.mix.wind === 0,
    {flagOpen:defaults.flagOpen,explicitClose:defaults.explicitClose});

  // Five output pairs independently tap the production mix, score, wind,
  // optional rain, and wind again after the master gate. Changing the window
  // exercises actual AudioParam automation at 8, 16, and 24 seconds.
  report.renders = await evaluate(`(async()=>{
    const {Soundscape}=await import('./sound.js?qa=indoor');
    const {HomeSound}=await import('./home-sound.js?qa=indoor');
    const {ChapterThreeSound}=await import('./chapter-three-sound.js?qa=indoor');
    const configurations=[
      {key:'pocket',Sound:Soundscape,update:(s,t,o)=>s.update(2,t,1,false,false,{windowOpen:o,progress:.6})},
      {key:'shelter',Sound:Soundscape,update:(s,t,o)=>s.update(4,t,1,false,false,{windowOpen:o,progress:.6})},
      {key:'parents',Sound:HomeSound,update:(s,t,o)=>s.update('parents',t,{act:2,gust:1,doorOpen:true,windowOpen:o,progress:.6})},
      {key:'bath',Sound:HomeSound,update:(s,t,o)=>s.update('bath',t,{act:2,gust:1,doorOpen:true,windowOpen:o,progress:.6})},
      {key:'last-bedroom',Sound:HomeSound,update:(s,t,o)=>s.update('bedroom',t,{act:5,gust:1,doorOpen:true,windowOpen:o,progress:.6})},
      {key:'night-room',Sound:ChapterThreeSound,update:(s,t,o)=>s.update(3,t,{phase:'night',gust:1,windowOpen:o,progress:.6})},
      {key:'rain-room',Sound:ChapterThreeSound,update:(s,t,o)=>s.update(4,t,{phase:'night',gust:1,windowOpen:o,progress:.6})},
      {key:'night-train',Sound:ChapterThreeSound,update:(s,t,o)=>s.update(0,t,{panel:'train',gust:1,windowOpen:o,progress:.6})},
    ];
    const stats=(audio,channels,start,end)=>{
      let peak=0,sum=0,total=0,finite=true;
      for(const channel of channels)for(const value of audio.getChannelData(channel).subarray(
        Math.floor(start*audio.sampleRate),Math.floor(end*audio.sampleRate))){
        peak=Math.max(peak,Math.abs(value));sum+=value*value;total++;finite&&=Number.isFinite(value);
      }
      return {peak,rms:Math.sqrt(sum/total),finite};
    };
    const results=[];
    for(const config of configurations){
      const rate=16000,seconds=36,context=new OfflineAudioContext(8,rate*seconds,rate);
      const Audio=window.AudioContext,random=Math.random;let sound,seed=916;
      try{
        Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
        window.AudioContext=function(){return context};sound=new config.Sound();
      }finally{window.AudioContext=Audio;Math.random=random}
      const merger=context.createChannelMerger(8);
      const connectPair=(node,offset)=>{
        const splitter=context.createChannelSplitter(2),stereo=context.createGain();
        stereo.channelCount=2;stereo.channelCountMode='explicit';node.connect(stereo);stereo.connect(splitter);
        splitter.connect(merger,0,offset);splitter.connect(merger,1,offset+1);
      };
      const master=sound.limiter||sound.master;master.disconnect(context.destination);connectPair(master,0);
      const music=context.createGain();
      if(sound.music.synthesisOutput){
        sound.music.synthesisOutput.connect(music);sound.music.recordingBus.connect(music);
      }else sound.music.bus.connect(music);
      connectPair(music,2);const wind=sound.wind||sound.air;connectPair(wind,4);
      if(sound.rain)connectPair(sound.rain,6);merger.connect(context.destination);
      const suspensions=[context.suspend(8),context.suspend(16),context.suspend(24)];
      config.update(sound,0,false);
      if(sound.music.loadingPromise){
        let timer;
        try{await Promise.race([sound.music.loadingPromise,new Promise((_,reject)=>{
          timer=setTimeout(()=>reject(Error('Recording load timed out for '+config.key)),15000);
        })])}finally{clearTimeout(timer)}
        if(sound.music.snapshot().source!=='recording')throw Error('Recording fallback during '+config.key+' render');
      }
      sound.music.schedule(sound.music.current,8);
      const snapshots=[sound.snapshot()],gainAtUpdate=[wind.gain.value];
      const rendering=context.startRendering();
      for(let stage=1;stage<=3;stage++){
        await suspensions[stage-1];config.update(sound,stage*8,stage!==2);
        snapshots.push(sound.snapshot());gainAtUpdate.push(wind.gain.value);
        sound.music.schedule(sound.music.current,stage===3?seconds:(stage+1)*8);await context.resume();
      }
      const audio=await rendering;
      const ranges=[[2,7],[10,15],[20,23],[28,35]];
      const stages=ranges.map(([start,end])=>({start,end,mix:stats(audio,[0,1],start,end),
        music:stats(audio,[2,3],start,end),wind:stats(audio,[4,5],start,end),rain:stats(audio,[6,7],start,end)}));
      results.push({key:config.key,snapshots,gainAtUpdate,stages});
      context.close=()=>Promise.resolve();sound.dispose();
    }
    return results;
  })()`);
  for (const rendered of report.renders) {
    const [initialClosed, opened, closedAgain, reopened] = rendered.stages;
    check(`${rendered.key} begins with exact zero wind despite gust`, initialClosed.wind.peak === 0 &&
      rendered.snapshots[0].mix.wind === 0, initialClosed);
    check(`${rendered.key} settles to exact zero wind after closing`, closedAgain.wind.peak === 0 &&
      rendered.snapshots[2].mix.wind === 0, closedAgain);
    check(`${rendered.key} opens and reopens with audible wind`, opened.wind.rms > .000001 &&
      reopened.wind.rms > .000001, {opened,reopened});
    check(`${rendered.key} opening starts from zero before the fade`, Math.abs(rendered.gainAtUpdate[1]) < 1e-8 &&
      Math.abs(rendered.gainAtUpdate[3]) < 1e-8, rendered.gainAtUpdate);
    check(`${rendered.key} closed-room music continues softly`, initialClosed.music.rms > .000001 &&
      closedAgain.music.rms > .000001 && initialClosed.music.peak < .1 && closedAgain.music.peak < .1,
      {initialClosed:initialClosed.music,closedAgain:closedAgain.music});
    check(`${rendered.key} renders finite unclipped mixed audio`, rendered.stages.every(stage=>
      stage.mix.finite&&stage.music.finite&&stage.wind.finite&&stage.mix.peak<.7), rendered.stages);
    if (rendered.key === 'rain-room') {
      check('Closed-window rain remains separate from the silent wind bus', initialClosed.rain.rms > 0 &&
        opened.rain.rms > initialClosed.rain.rms && initialClosed.wind.peak === 0,
        {closed:initialClosed.rain,opened:opened.rain});
    }
  }

  // Saved games intentionally omit window fields. Normal Continue controls
  // must resolve the current scene defaults without modifying old saves.
  for (const scene of [2, 4]) {
    await seedSave('dust.chapter.one.v2',{scene,unlocked:4,completed:false,muted:false});
    await navigate('index.html', '!!window.__dustAudio');await click('continue');await wait(300);
    await gust(true);await wait(600);await gust(false);
    const snapshot = await evaluate('window.__dustAudio.snapshot()');
    report.pages.push({chapter:1,scene,snapshot});
    check(`Chapter one scene ${scene} resumes closed with music enabled`, snapshot.mix.opening===0&&
      snapshot.mix.wind===0&&!snapshot.muted&&!snapshot.paused&&snapshot.state==='running', snapshot);
  }
  for (const [room,act] of [['parents',0],['bath',0],['bedroom',5],['balcony',5]]) {
    const saved={act,room,segment:0,unlocked:5,dust:{x:400,y:280},night:false,doorOpen:true,completed:false,muted:false,visited:[room]};
    await seedSave('dust.chapter.two.v1',saved);
    await navigate('chapter-two.html', '!!window.__dustHome');await click('home-continue');await wait(300);
    await gust(true);await wait(600);await gust(false);
    const snapshot=await evaluate('window.__dustHome.snapshot()');report.pages.push({chapter:2,room,act,snapshot});
    const mix=snapshot.audio.mix;
    check(`Chapter two restores ${room} using its window default`, room==='balcony'?mix.opening>0&&mix.wind>0:
      mix.opening===0&&mix.wind===0, snapshot);
    check(`Chapter two ${room} keeps its music enabled`, !snapshot.audio.muted&&!snapshot.audio.paused&&
      snapshot.audio.state==='running'&&!!snapshot.audio.score.cue, snapshot.audio);
  }
  const thirdEntries=[
    {act:3,label:'night room'},
    {act:4,label:'rain room'},
    {act:0,label:'closed night train',continuation:{kind:'panel',panelId:'hard-seat-night',index:1,elapsed:0}},
    {act:2,label:'partly open dormitory'},
  ];
  for (const entry of thirdEntries) {
    const saved={version:2,act:entry.act,unlocked:5,actTime:0,witnessed:[],occurred:[],heard:[],restedPhases:[],
      completed:false,muted:false,dust:{x:400,y:280},continuation:entry.continuation||null};
    await seedSave('dust.chapter.three.v1',saved);
    await navigate('chapter-three.html', '!!window.__dustThree');await click('home-continue');await wait(300);
    await gust(true);await wait(600);await gust(false);
    const snapshot=await evaluate('window.__dustThree.snapshot()');report.pages.push({chapter:3,label:entry.label,snapshot});
    const mix=snapshot.audio.mix;
    check(`Chapter three restores ${entry.label} using its window default`, entry.act===2?mix.opening>0&&mix.wind>0:
      mix.opening===0&&mix.wind===0, snapshot);
    check(`Chapter three ${entry.label} keeps its music enabled`, !snapshot.audio.muted&&!snapshot.audio.paused&&
      snapshot.audio.state==='running'&&!!snapshot.audio.score.cue, snapshot.audio);
  }
  check('No browser runtime exceptions', report.errors.length === 0, report.errors);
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
    errors:report.errors,failure:report.failure||null,report:fileURLToPath(reportPath)},null,2));
}
