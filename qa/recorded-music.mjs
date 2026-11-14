// Node 24+, isolated Chrome CDP and a static server serving the project root.
// BASE_URL=http://127.0.0.1:4193 CDP_PORT=9273 node qa/recorded-music.mjs
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const base = (process.env.BASE_URL || 'http://127.0.0.1:4193').replace(/\/$/, '');
const endpoint = `http://127.0.0.1:${process.env.CDP_PORT || 9273}`;
const reportPath = new URL('./artifacts/recorded-music-report.json', import.meta.url);
const report = { checks: [], assets: [], pages: [], errors: [] };
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
let browser, page, browserContextId, targetId, navigationSerial = 0;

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

async function until(expression, label, attempts = 150) {
  for (let i = 0; i < attempts; i++) {
    if (await evaluate(expression)) return;
    await wait(80);
  }
  throw new Error(`Timed out waiting for ${label}`);
}

async function navigate(path, ready) {
  const url = new URL(path, `${base}/dist/`);
  url.searchParams.set('recordedQa', String(++navigationSerial));
  await page.command('Page.navigate', { url: url.href });
  await until(`location.href===${JSON.stringify(url.href)}&&document.readyState==='complete'&&(${ready})`, path);
  await page.command('Page.bringToFront');
}

async function seedSave(key, value) {
  const url = new URL(`${base}/README.md`);
  url.searchParams.set('recordedQa', String(++navigationSerial));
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

// Each fixture is an eight-second, 16 kHz excerpt of a decoded shipped track.
// Failure and race tests keep the real recording signal while controlling
// network timing independently of MP3 download and full-track decode time.
async function prepareAssets() {
  const module = await import('./recorded-music.js?qa=recorded-assets');
  const { SCORES } = await import('./score-data.js?v=score-2');
  const tracks = module.MUSIC_TRACKS;
  const cues = module.CUE_TRACKS;
  if (!tracks || !cues) throw Error('Recording manifest exports are unavailable');
  const assets = [], fixtures = {}, urls = {};
  const context = new AudioContext();
  try {
    for (const [id, track] of Object.entries(tracks)) {
      const url = new URL(track.file, new URL('./recorded-music.js', location.href)).href;
      const response = await fetch(url);
      if (!response.ok) throw Error(`Track fetch failed ${id} ${response.status}`);
      const bytes = await response.arrayBuffer();
      const buffer = await context.decodeAudioData(bytes.slice(0));
      let peak = 0, sum = 0, total = 0, finite = true, bestAt = 0, bestLevel = 0;
      for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
        const values = buffer.getChannelData(channel);
        for (let i = 0; i < values.length; i++) {
          const value = values[i];
          finite &&= Number.isFinite(value);
          peak = Math.max(peak, Math.abs(value));
          sum += value * value; total++;
          if (i % 512 === 0 && Math.abs(value) > bestLevel) {
            bestLevel = Math.abs(value); bestAt = i / buffer.sampleRate;
          }
        }
      }
      const rate = 16000, seconds = 8, length = rate * seconds;
      const start = Math.max(0, Math.min(buffer.duration-seconds, bestAt-2));
      const wav = new Uint8Array(44+length*4), view = new DataView(wav.buffer);
      const text = (offset, value) => { for(let i=0;i<value.length;i++)wav[offset+i]=value.charCodeAt(i); };
      text(0,'RIFF');view.setUint32(4,wav.length-8,true);text(8,'WAVEfmt ');view.setUint32(16,16,true);
      view.setUint16(20,1,true);view.setUint16(22,2,true);view.setUint32(24,rate,true);view.setUint32(28,rate*4,true);
      view.setUint16(32,4,true);view.setUint16(34,16,true);text(36,'data');view.setUint32(40,wav.length-44,true);
      for(let frame=0;frame<length;frame++)for(let channel=0;channel<2;channel++){
        const index=Math.min(buffer.length-1,Math.floor((start+frame/rate)*buffer.sampleRate));
        const value=buffer.getChannelData(Math.min(channel,buffer.numberOfChannels-1))[index];
        view.setInt16(44+frame*4+channel*2,Math.round(Math.max(-1,Math.min(1,value))*32767),true);
      }
      fixtures[id] = wav; urls[id] = url;
      assets.push({id,title:track.title,artist:track.artist,file:track.file,url,bytes:bytes.byteLength,
        seconds:buffer.duration,channels:buffer.numberOfChannels,rate:buffer.sampleRate,
        peak,rms:Math.sqrt(sum/total),finite,fixtureStart:start,fixtureSeconds:seconds});
    }
  } finally { await context.close(); }
  const unhandled = [];
  const listener = event => { unhandled.push(String(event.reason?.stack||event.reason)); };
  window.addEventListener('unhandledrejection',listener);
  window.__recordedQa = {tracks,cues,assets,fixtures,urls,SCORES,unhandled,listener};
  return {assets,cues,tracks};
}

async function testTransport() {
  const qa=window.__recordedQa,result={checks:[],states:{}};
  const mounted=new Set(),pending=[],realFetch=window.fetch;
  const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  const check=(name,passed,details)=>{
    result.checks.push({name,passed:!!passed,details});
    if(!passed)throw Error(name+' '+JSON.stringify(details));
  };
  const until=async(predicate,label)=>{
    for(let count=0;count<600;count++){
      if(predicate())return;await wait(20);
    }
    throw Error('Timed out waiting for '+label);
  };
  const bounded=async(promise,label,context)=>{
    let timer;
    try{return await Promise.race([promise,new Promise((_,reject)=>{
      timer=setTimeout(()=>reject(Error(label+' timed out with AudioContext '+context.state)),4000);
    })])}finally{clearTimeout(timer)}
  };
  const trackEntries=Object.entries(qa.cues);
  const [cueA,trackA]=trackEntries[0];
  const [cueB,trackB]=trackEntries.find(([,id])=>id!==trackA)||[];
  const sameCue=trackEntries.find(([key,id])=>id===trackA&&key!==cueA)?.[0];
  const synthCue=Object.keys(qa.SCORES).find(key=>!qa.cues[key]);
  const idFor=request=>{
    const url=new URL(request instanceof Request?request.url:String(request),location.href);
    return Object.keys(qa.urls).find(id=>new URL(qa.urls[id]).pathname===url.pathname);
  };
  const responseFor=id=>new Response(qa.fixtures[id].slice(),{status:200,headers:{'Content-Type':'audio/wav'}});
  let classSerial=0;
  async function mount(name){
    qa.progress={phase:'importing',name};
    const {SceneMusic}=await import('./recorded-music.js?qa='+encodeURIComponent(name)+'-'+(++classSerial));
    const context=new AudioContext();qa.progress={phase:'resuming',name,contextState:context.state};
    await bounded(context.resume(),'AudioContext resume for '+name,context);
    qa.progress={phase:'running',name,contextState:context.state};
    const input=context.createGain(),analyser=context.createAnalyser();analyser.fftSize=2048;
    input.connect(analyser);input.connect(context.destination);
    const starts=[],nativeSource=context.createBufferSource.bind(context);
    context.createBufferSource=()=>{
      const source=nativeSource(),start=source.start.bind(source);
      source.start=(...args)=>{if(source.loop)starts.push({at:context.currentTime,duration:source.buffer?.duration});return start(...args)};
      return source;
    };
    const score=new SceneMusic(context,input);
    const session={context,input,analyser,starts,score,key:null,options:{progress:.7},closed:false,
      update(key,options={}){this.key=key;this.options={...this.options,...options};score.update(key,this.options)},
      snapshot(){return score.snapshot()},
      async close(){if(this.closed)return;this.closed=true;clearInterval(this.timer);score.dispose();
        input.disconnect();analyser.disconnect();if(context.state!=='closed')await bounded(context.close(),'AudioContext close for '+name,context);mounted.delete(this)},
    };
    session.timer=setInterval(()=>{if(session.key)score.update(session.key,session.options)},25);
    mounted.add(session);return session;
  }
  async function signal(session,samples=8){
    const values=new Float32Array(session.analyser.fftSize);let peak=0,rms=0,finite=true;
    for(let count=0;count<samples;count++){
      session.analyser.getFloatTimeDomainData(values);let sum=0;
      for(const value of values){finite&&=Number.isFinite(value);peak=Math.max(peak,Math.abs(value));sum+=value*value}
      rms=Math.max(rms,Math.sqrt(sum/values.length));await wait(35);
    }
    return {peak,rms,finite};
  }
  async function controlled(handler,run){
    window.fetch=(request,options)=>{
      const id=idFor(request);
      return id?handler(id,request,options):realFetch(request,options);
    };
    try{return await run()}finally{window.fetch=realFetch}
  }
  try{
    check('Manifest offers distinct recordings, a shared recording, and original synthesis',
      !!cueA&&!!cueB&&!!sameCue&&!!synthCue,{cueA,trackA,cueB,trackB,sameCue,synthCue});

    const live=await mount('actual-files');live.update(cueA);
    check('A fresh recording starts in an asynchronous loading state',live.snapshot().status==='loading',live.snapshot());
    await until(()=>live.snapshot().status==='ready'&&live.snapshot().source==='recording','complete recording decode');
    await until(()=>live.snapshot().position>2.5,'recording intro');
    const actualSignal=await signal(live);result.states.actual={snapshot:live.snapshot(),signal:actualSignal};
    check('The real fetched recording produces finite audible output below clipping',actualSignal.finite&&
      actualSignal.rms>.000001&&actualSignal.peak<.7,result.states.actual);
    const loopState=live.score.recording,loopSnapshot=live.snapshot();
    result.states.loop={loopLength:loopSnapshot.loopLength,bufferDuration:loopState.buffer.duration,
      loopEnd:loopState.voice?.source.loopEnd};
    check('The loop folds its closing fade into the head instead of cutting',
      loopSnapshot.loopLength>0&&loopSnapshot.loopLength<loopState.buffer.duration-.3&&
      Math.abs((loopState.voice?.source.loopEnd??0)-loopSnapshot.loopLength)<.001,result.states.loop);
    check('Recording metadata preserves the scene cue and credits the file',live.snapshot().cue===cueA&&
      live.snapshot().title===qa.SCORES[cueA].title&&live.snapshot().trackId===trackA&&
      live.snapshot().trackTitle===qa.tracks[trackA].title&&live.snapshot().trackArtist===qa.tracks[trackA].artist,
      live.snapshot());

    const beforeSame=live.snapshot(),startsBefore=live.starts.length;
    live.update(sameCue,{level:.6,tone:1800});await wait(220);
    const afterSame=live.snapshot();result.states.sameRecording={before:beforeSame,after:afterSame,startsBefore,startsAfter:live.starts.length};
    check('Two cues sharing a recording preserve its running position and source',afterSame.cue===sameCue&&
      afterSame.trackId===trackA&&afterSame.position>beforeSame.position+.1&&live.starts.length===startsBefore,
      result.states.sameRecording);

    live.update(sameCue,{wind:0,progress:.1,tension:0,intimacy:0,dialogue:false});const restrained=live.snapshot();
    live.update(sameCue,{wind:1,progress:.9});const developed=live.snapshot();
    live.update(sameCue,{dialogue:true});const dialogue=live.snapshot();
    live.update(sameCue,{dialogue:false,tension:1,intimacy:1});const inward=live.snapshot();
    result.states.dynamic={restrained,developed,dialogue,inward};
    check('Recorded music follows wind and story development',developed.recordingLevel>restrained.recordingLevel&&
      developed.recordingTone>restrained.recordingTone,result.states.dynamic);
    check('Dialogue and intimate tension soften the recorded music',dialogue.recordingLevel<developed.recordingLevel*.6&&
      inward.recordingLevel<developed.recordingLevel&&inward.recordingTone<developed.recordingTone,result.states.dynamic);

    // Temporarily disconnect only the looping recording sources. The routed
    // memory glint must remain audible through the facade's effects path.
    const recordingVoices=[...live.score.recordingVoices];
    for(const voice of recordingVoices)voice.source.disconnect();
    await wait(160);live.score.accent();const accentSignal=await signal(live,6);
    for(const voice of recordingVoices)voice.source.connect(voice.gain);
    result.states.accent=accentSignal;
    check('A memory glint remains audible during recorded playback',accentSignal.finite&&accentSignal.rms>.000001,
      accentSignal);

    live.update(sameCue,{paused:true});const pausedAt=live.snapshot().position;await wait(240);
    const paused=live.snapshot(),pauseSignal=await signal(live,3);result.states.pause={pausedAt,snapshot:paused,signal:pauseSignal};
    check('Pause freezes recording position and releases buffer voices',paused.paused&&paused.recordingVoices===0&&
      Math.abs(paused.position-pausedAt)<.02,result.states.pause);
    check('Pause silences the actual recording output',pauseSignal.peak<.0000001,pauseSignal);
    live.score.accent();await wait(70);
    check('Pause blocks a new recorded-playback memory glint',live.snapshot().voices===0,live.snapshot());
    live.update(sameCue,{paused:false});await wait(160);
    check('Resume continues at the saved recording position',live.snapshot().position>pausedAt+.05&&
      live.snapshot().position<pausedAt+.8&&live.snapshot().recordingVoices>0,live.snapshot());

    live.update(sameCue,{muted:true});const mutedAt=live.snapshot().position;await wait(220);
    const muted=live.snapshot(),muteSignal=await signal(live,3);result.states.mute={mutedAt,snapshot:muted,signal:muteSignal};
    check('Mute freezes recording position and releases buffer voices',muted.muted&&muted.recordingVoices===0&&
      Math.abs(muted.position-mutedAt)<.02,result.states.mute);
    check('Mute silences the actual recording output',muteSignal.peak<.0000001,muteSignal);
    live.score.accent();await wait(70);
    check('Mute blocks a new recorded-playback memory glint',live.snapshot().voices===0,live.snapshot());
    live.update(sameCue,{muted:false});await wait(120);
    check('Unmute continues the same recording',live.snapshot().trackId===trackA&&live.snapshot().position>mutedAt+.03,
      live.snapshot());

    live.update(cueB);await until(()=>live.snapshot().status==='ready'&&live.snapshot().trackId===trackB,'second recording');
    await wait(120);const overlap=live.snapshot();overlap.synthGain=live.score.synthesisOutput.gain.value;
    result.states.crossfade={overlap};
    check('Changing recordings overlaps sources for the crossfade',overlap.recordingVoices>=2&&overlap.recordingVoices<=3,overlap);
    check('A recording-to-recording change keeps the fallback score silent',overlap.synthGain<.02,overlap);
    await until(()=>live.snapshot().recordingVoices===1,'retiring recording release');
    result.states.crossfade.settled=live.snapshot();
    check('Crossfade retires the previous source',live.snapshot().trackId===trackB&&live.snapshot().recordingVoices===1,
      live.snapshot());
    live.update(synthCue);await wait(300);
    const original=live.snapshot();result.states.synthesis=original;
    check('An unmapped cue returns to the original score',original.cue===synthCue&&original.source==='synthesis'&&
      original.title===qa.SCORES[synthCue].title,original);
    await live.close();
    check('Recorded sources and buffers clear without native cleanup errors',live.snapshot().recordingVoices===0&&
      live.snapshot().recordingBuffers===0&&live.snapshot().voices===0,live.snapshot());
    result.states.assetOutput={[trackA]:actualSignal};
    for(const id of Object.keys(qa.tracks).filter(id=>id!==trackA)){
      const cue=trackEntries.find(([,track])=>track===id)?.[0];
      const session=await mount('actual-'+id);session.update(cue);
      await until(()=>session.snapshot().source==='recording'&&session.snapshot().status==='ready',id+' decode');
      await until(()=>session.snapshot().position>2.5,id+' intro');
      const output=await signal(session);result.states.assetOutput[id]=output;
      check(id+' produces real recorded output below clipping',output.finite&&output.rms>.000001&&output.peak<.7,
        {snapshot:session.snapshot(),signal:output});await session.close();
    }

    for(const failure of ['http','decode']){
      await controlled(()=>Promise.resolve(failure==='http'?new Response('unavailable',{status:503}):
        new Response('invalid audio bytes',{status:200})),async()=>{
        const session=await mount('failure-'+failure);session.update(cueA);
        await until(()=>session.snapshot().status==='fallback','fallback after '+failure);
        await wait(850);const output=await signal(session),snapshot=session.snapshot();
        result.states[failure+'Fallback']={snapshot,signal:output};
        check(failure+' failure returns to audible original synthesis',snapshot.source==='synthesis'&&
          snapshot.status==='fallback'&&snapshot.cue===cueA&&snapshot.recordingVoices===0&&output.rms>.000001,
          result.states[failure+'Fallback']);await session.close();
      });
    }

    const hold=id=>new Promise(resolve=>pending.push({id,resolve}));
    const deliver=id=>{
      const request=pending.find(item=>item.id===id&&!item.delivered);
      if(!request)throw Error('Missing queued request '+id);
      request.delivered=true;request.resolve(responseFor(id));
    };
    await controlled(hold,async()=>{
      const session=await mount('out-of-order');session.update(cueA);
      await until(()=>pending.some(item=>item.id===trackA),'first held recording');
      session.update(cueB);await until(()=>pending.some(item=>item.id===trackB),'second held recording');
      deliver(trackB);await until(()=>session.snapshot().status==='ready'&&session.snapshot().trackId===trackB,'newer load completion');
      const newer=session.snapshot(),started=session.starts.length;deliver(trackA);await wait(200);
      const stale=session.snapshot();result.states.outOfOrder={newer,afterStale:stale,started,afterStarts:session.starts.length};
      check('An older fetch completing last cannot start the outdated selection',stale.cue===cueB&&
        stale.trackId===trackB&&stale.source==='recording'&&session.starts.length===started,result.states.outOfOrder);
      await session.close();
    });

    pending.length=0;
    await controlled(hold,async()=>{
      const session=await mount('pending-to-synthesis');session.update(cueA);
      await until(()=>pending.length>0,'held recording before synthesis');session.update(synthCue);
      deliver(trackA);await wait(220);const snapshot=session.snapshot();result.states.pendingToSynthesis=snapshot;
      check('Switching to synthesis invalidates the pending recording',snapshot.cue===synthCue&&snapshot.source==='synthesis'&&
        snapshot.recordingVoices===0&&session.starts.length===0,snapshot);await session.close();
    });

    for(const state of ['paused','muted']){
      pending.length=0;
      await controlled(hold,async()=>{
        const session=await mount('pending-'+state);session.update(cueA);
        await until(()=>pending.length>0,'held recording before '+state);session.update(cueA,{[state]:true});
        const frozenAt=session.snapshot().position;deliver(trackA);
        await until(()=>session.snapshot().status==='ready','silent pending decode');await wait(180);
        const snapshot=session.snapshot(),output=await signal(session,3);result.states['pending'+state]={snapshot,signal:output,frozenAt};
        check('A load completing while '+state+' keeps its source stopped',snapshot[state]&&snapshot.recordingVoices===0&&
          session.starts.length===0&&Math.abs(snapshot.position-frozenAt)<.02&&output.peak<.0000001,
          result.states['pending'+state]);
        session.update(cueA,{[state]:false});await until(()=>session.snapshot().recordingVoices>0,'resume loaded recording');
        check('Restoring '+state+' starts the loaded current selection',session.snapshot().trackId===trackA,session.snapshot());
        await session.close();
      });
    }

    for(const state of ['paused','muted']){
      pending.length=0;
      await controlled(hold,async()=>{
        const session=await mount('restore-and-change-'+state);session.update(cueA);
        await until(()=>pending.some(item=>item.id===trackA),'initial recording before silent change');
        deliver(trackA);await until(()=>session.snapshot().recordingVoices>0,'initial fixture playback');
        session.update(cueA,{[state]:true});await wait(160);
        const startsBefore=session.starts.length;
        session.update(cueB,{[state]:false});
        await until(()=>pending.some(item=>item.id===trackB),'new recording while restoring');
        const beforeNewLoad=session.snapshot();
        check('Restoring '+state+' while changing tracks never restarts the old recording',
          session.starts.length===startsBefore&&beforeNewLoad.recordingVoices===0,
          {startsBefore,startsAfter:session.starts.length,snapshot:beforeNewLoad});
        deliver(trackB);await until(()=>session.snapshot().status==='ready'&&session.snapshot().trackId===trackB,'new restore selection');
        check('Restoring '+state+' starts only the new recording selection',session.snapshot().recordingVoices===1,
          session.snapshot());await session.close();
      });
    }

    await controlled(id=>Promise.resolve(responseFor(id)),async()=>{
      const session=await mount('rapid-revisits'),history=[];
      const uniqueCues=Object.keys(qa.tracks).map(id=>trackEntries.find(([,track])=>track===id)[0]);
      for(let round=0;round<3;round++)for(const cue of uniqueCues){
        session.update(cue);await until(()=>session.snapshot().status==='ready','rapid revisit decode');
        const snapshot=session.snapshot();history.push(snapshot);
        check('Rapid revisits bound decoded buffers and active source graphs',snapshot.recordingBuffers<=1&&
          snapshot.recordingVoices<=3&&snapshot.layers<=3,snapshot);
      }
      session.update(session.key,{paused:true});await wait(180);
      const pauseSignal=await signal(session,3);
      check('Pause clears all rapid-revisit recording tails',session.snapshot().recordingVoices===0&&
        pauseSignal.peak<.0000001,{snapshot:session.snapshot(),signal:pauseSignal});
      result.states.rapidRevisits=history;await session.close();
      check('Disposal releases the rapid-revisit recording cache',session.snapshot().recordingBuffers===0,session.snapshot());
    });

    pending.length=0;
    await controlled(hold,async()=>{
      const session=await mount('dispose-pending');session.update(cueA);
      await until(()=>pending.length>0,'held recording before disposal');await session.close();
      deliver(trackA);await wait(300);const snapshot=session.snapshot();result.states.disposed=snapshot;
      check('Disposal during loading prevents future playback in a closed context',session.starts.length===0&&
        snapshot.recordingVoices===0&&session.context.state==='closed',snapshot);
    });
    await wait(200);
    check('Recording loads leave no unhandled promise rejection',qa.unhandled.length===0,qa.unhandled);
  }catch(error){result.failure=error.stack||String(error)}finally{
    window.fetch=realFetch;for(const session of [...mounted])await session.close();
    for(const request of pending)if(!request.delivered){
      request.delivered=true;request.resolve(responseFor(request.id));
    }
  }
  return result;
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
  await page.command('Runtime.enable');await page.command('Page.enable');
  await navigate('index.html', '!!window.__dustAudio');
  await click('start');await wait(100);await click('pause');
  const manifest = await evaluate(`(${prepareAssets.toString()})()`);
  report.assets = manifest.assets;
  report.manifest = {tracks:manifest.tracks,cues:manifest.cues};
  for (const asset of report.assets) {
    check(`${asset.id} fetches and decodes its complete stereo recording`, asset.bytes>10000 &&
      asset.seconds>8 && asset.channels===2 && asset.finite && asset.peak>.0001 && asset.rms>.00001,asset);
  }
  report.transport=await evaluate(`(${testTransport.toString()})()`);
  report.checks.push(...report.transport.checks);
  if(report.transport.failure)throw Error(report.transport.failure);

  const firstCues=['horizon','roadside','pocket','town','shelter'];
  const homeCues=['river','questions','adolescence','threshold','distance','homecoming'];
  const thirdCues=['departure','sunrise','dormitory','lamplight','rainletter','onward'];
  const entries=[
    ...firstCues.slice(1).map((cue,index)=>({chapter:1,cue,scene:index+1})),
    ...homeCues.map((cue,act)=>({chapter:2,cue,act})),
    ...thirdCues.map((cue,act)=>({chapter:3,cue,act})),
  ];
  const selectedEntries=[1,2,3].map(chapter=>entries.find(entry=>entry.chapter===chapter&&manifest.cues[entry.cue]));
  check('Every chapter has a recorded normal-entry scene',selectedEntries.every(Boolean),selectedEntries);
  for(const entry of selectedEntries){
    let ready,snapshotExpression,pauseId,resumeId,soundId;
    if(entry.chapter===1){
      await seedSave('dust.chapter.one.v2',{scene:entry.scene,unlocked:4,completed:false,muted:false});
      await navigate('index.html','!!window.__dustAudio');
      check('First chapter waits for its Continue gesture',await evaluate('window.__dustAudio.snapshot()===null'));
      await click('continue');ready='window.__dustAudio.snapshot()';snapshotExpression=ready;
      pauseId='pause';resumeId='resume';soundId='sound';
    }else if(entry.chapter===2){
      await seedSave('dust.chapter.two.v1',{act:entry.act,room:'bedroom',segment:0,unlocked:5,
        dust:{x:400,y:280},night:false,doorOpen:true,completed:false,muted:false,visited:['bedroom']});
      await navigate('chapter-two.html','!!window.__dustHome');
      check('Second chapter waits for its Continue gesture',await evaluate('window.__dustHome.snapshot().audio===null'));
      await click('home-continue');ready='window.__dustHome.snapshot().audio?.score';
      snapshotExpression='window.__dustHome.snapshot().audio.score';
      pauseId='home-pause';resumeId='home-resume';soundId='home-sound';
    }else{
      await seedSave('dust.chapter.three.v1',{version:2,act:entry.act,unlocked:5,actTime:0,
        witnessed:[],occurred:[],heard:[],restedPhases:[],completed:false,muted:false,dust:{x:400,y:280}});
      await navigate('chapter-three.html','!!window.__dustThree');
      check('Third chapter waits for its Continue gesture',await evaluate('window.__dustThree.snapshot().audio===null'));
      await click('home-continue');ready='window.__dustThree.snapshot().audio?.score';
      snapshotExpression='window.__dustThree.snapshot().audio.score';
      pauseId='home-pause';resumeId='home-resume';soundId='home-sound';
    }
    await until(`(${ready})?.source==='recording'&&(${ready})?.status==='ready'`,'chapter recording');
    const snapshot=await evaluate(snapshotExpression),id=manifest.cues[entry.cue];
    report.pages.push({...entry,snapshot});
    check(`Chapter ${entry.chapter} Continue chooses the expected file and title`,snapshot.cue===entry.cue&&
      snapshot.trackId===id&&snapshot.trackTitle===manifest.tracks[id].title&&snapshot.trackArtist===manifest.tracks[id].artist,
      snapshot);
    await click(pauseId);await wait(220);
    const paused=await evaluate(snapshotExpression);
    check(`Chapter ${entry.chapter} Pause stops its recording source`,paused.paused&&paused.recordingVoices===0,paused);
    await click(resumeId);await wait(180);await click(soundId);await wait(200);
    const muted=await evaluate(snapshotExpression);
    check(`Chapter ${entry.chapter} sound control mutes its recording`,muted.muted&&muted.recordingVoices===0,muted);
    await click(soundId);await wait(100);
    await evaluate("window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:false}))");
    await wait(100);
    check(`Chapter ${entry.chapter} pagehide releases game audio`,await evaluate(entry.chapter===1?
      "(()=>{const s=window.__dustAudio.snapshot();return s===null||(s.state==='closed'&&s.voices===0&&s.recordingBuffers===0)})()":entry.chapter===2?
        'window.__dustHome.snapshot().audio===null':'window.__dustThree.snapshot().audio===null'));
  }

  const {identifier:noAudioScript}=await page.command('Page.addScriptToEvaluateOnNewDocument',{
    source:'window.AudioContext=undefined;window.webkitAudioContext=undefined;',
  });
  try{
    for(const entry of [
      {chapter:1,path:'index.html',ready:'!!window.__dustOne',button:'start',started:"window.__dustOne.snapshot().phase!=='waiting'"},
      {chapter:2,path:'chapter-two.html',ready:'!!window.__dustHome',button:'home-start',started:"document.getElementById('home-intro').hidden&&window.__dustHome.snapshot().audio?.state==='unavailable'"},
      {chapter:3,path:'chapter-three.html',ready:'!!window.__dustThree',button:'home-start',started:'window.__dustThree.snapshot().started'},
    ]){
      await navigate(entry.path,entry.ready);await click(entry.button);await wait(160);
      check(`Chapter ${entry.chapter} remains playable without Web Audio`,await evaluate(entry.started));
    }
  }finally{await page.command('Page.removeScriptToEvaluateOnNewDocument',{identifier:noAudioScript})}
  check('No browser runtime exceptions',report.errors.length===0,report.errors);
} catch(error) {
  report.failure=error.stack||String(error);process.exitCode=1;
  if(page){
    try{
      const progress=await page.command('Runtime.evaluate',{expression:'window.__recordedQa?.progress||null',returnByValue:true});
      report.progress=progress.result.value;
    }catch{}
  }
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
