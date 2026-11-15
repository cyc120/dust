// Node 24+, isolated Chrome CDP and a static server serving the project root.
// BASE_URL=http://127.0.0.1:62801 CDP_PORT=9274 node qa/music-programme.mjs
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const base = (process.env.BASE_URL || 'http://127.0.0.1:62801').replace(/\/$/, '');
const endpoint = `http://127.0.0.1:${process.env.CDP_PORT || 9274}`;
const reportPath = new URL('./artifacts/music-programme-report.json', import.meta.url);
const report = { checks: [], pages: [], errors: [] };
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
  url.searchParams.set('programmeQa', String(++navigationSerial));
  await page.command('Page.navigate', { url: url.href });
  await until(`location.href===${JSON.stringify(url.href)}&&document.readyState==='complete'&&(${ready})`, path);
  await page.command('Page.bringToFront');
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

async function seedSave(key,value){
  const url=new URL(`${base}/README.md`);url.searchParams.set('programmeQa',String(++navigationSerial));
  await page.command('Page.navigate',{url:url.href});
  await until(`location.href===${JSON.stringify(url.href)}&&document.readyState==='complete'`,'save setup');
  await evaluate(`localStorage.setItem(${JSON.stringify(key)},${JSON.stringify(JSON.stringify(value))})`);
}

async function installWaterCueMonitor(){
  const script=document.querySelector('script[type="module"]').src;
  const source=await(await fetch(script,{cache:'no-store'})).text();
  const dependency=source.match(/import\s*\{[^}]*ChapterFourSound[^}]*\}\s*from\s*['"]([^'"]+)['"]/);
  if(!dependency)throw Error('Chapter four sound import is unavailable');
  const {ChapterFourSound}=await import(new URL(dependency[1],script).href);
  const native=ChapterFourSound.prototype.cue;
  window.__programmeWaterCues=[];
  ChapterFourSound.prototype.cue=function(name,...args){
    const state=window.__dustFour.snapshot();
    window.__programmeWaterCues.push({name,event:state.currentEvent,line:state.lineIndex,
      lineElapsed:state.lineElapsed,contextTime:this.c?.currentTime});
    return native.call(this,name,...args);
  };
}

async function clickReadableLine(){
  await evaluate(`(async()=>{
    const {stageOf,lineMinimum}=await import('./chapter-four-state.js?qa=reading-minimum');
    const state=window.__dustFour.snapshot();
    const line=stageOf(state).events[state.eventIndex]?.lines[state.lineIndex];
    if(!line)throw Error('No current repair line');
    const remaining=lineMinimum(line)+.06-state.lineElapsed;
    if(remaining>0)window.__dustFour.advance(remaining);
  })()`);
  await wait(40);await click('next');
}

async function inspectProgramme() {
  const {MUSIC_TRACKS,CUE_TRACKS}=await import('./recorded-music.js?qa=programme');
  const {SCORES}=await import('./score-data.js?v=score-3');
  const {Soundscape}=await import('./sound.js?qa=programme');
  const {HomeSound}=await import('./home-sound.js?qa=programme');
  const {ChapterThreeSound}=await import('./chapter-three-sound.js?qa=programme');
  const {ChapterFourSound}=await import('./chapter-four-sound.js?qa=programme');
  const {STAGES}=await import('./chapter-four-story.js?v=lights-20261114');
  const {createState}=await import('./chapter-four-state.js?v=lights-20261114');
  const result={checks:[],chapters:{one:[],two:[],three:[],four:[]},sunrise:[],phases:[],water:{}};
  const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  const check=(name,passed,details)=>{
    result.checks.push({name,passed:!!passed,details});
    if(!passed)throw Error(name+' '+JSON.stringify(details));
  };
  const bounded=async(promise,label)=>{
    let timer;
    try{return await Promise.race([promise,new Promise((_,reject)=>{
      timer=setTimeout(()=>reject(Error(label+' timed out')),15000);
    })])}finally{clearTimeout(timer)}
  };
  const load=async(sound)=>{
    if(sound.music.loadingPromise)await bounded(sound.music.loadingPromise,'recording load');
    const snapshot=sound.music.snapshot();
    if(snapshot.trackId&&snapshot.source!=='recording')throw Error('Unexpected recording load state '+JSON.stringify(snapshot));
    return snapshot;
  };
  const meter=(context,nodes)=>{
    const analyser=context.createAnalyser();analyser.fftSize=2048;
    for(const node of nodes)node.connect(analyser);
    return analyser;
  };
  const sample=async(analyser,count=4)=>{
    const data=new Float32Array(analyser.fftSize);let peak=0,rms=0,finite=true;
    for(let index=0;index<count;index++){
      analyser.getFloatTimeDomainData(data);let sum=0;
      for(const value of data){peak=Math.max(peak,Math.abs(value));sum+=value*value;finite&&=Number.isFinite(value)}
      rms=Math.max(rms,Math.sqrt(sum/data.length));await wait(35);
    }
    return {peak,rms,finite};
  };
  const row=(label,snapshot)=>({label,...snapshot});
  const expectedFour={
    window:'inThisMoment',spring:'inThisMoment',graduation:'inThisMoment',movein:'clearAir',
    'first-night':'solace',commute:'reverie','office-morning':'reverie','office-afternoon':'reverie',
    supper:'clearAir','next-morning':'clearAir',familiar:'solace',leak:null,repair:null,
    invitation:'reverie',visit:'clearAir',lunch:'clearAir',afternoon:'solace','home-night':'solace','morning-after':'clearAir',
  };
  const one=new Soundscape(),two=new HomeSound(),three=new ChapterThreeSound(),four=new ChapterFourSound();
  try{
    four.start();
    check('Seven credited recordings are available',Object.keys(MUSIC_TRACKS).length===7&&
      ['inThisMoment','solace','hymnToTheDawn'].every(id=>MUSIC_TRACKS[id]),Object.keys(MUSIC_TRACKS));
    const dedicated=CUE_TRACKS.sunrise;
    check('The rising-sun recording is dedicated to the sunrise cue',dedicated==='hymnToTheDawn'&&
      Object.entries(CUE_TRACKS).filter(([,id])=>id===dedicated).every(([cue])=>cue==='sunrise'),CUE_TRACKS);

    for(const [scene,cue] of ['horizon','roadside','pocket','town','shelter'].entries()){
      one.update(scene,0,0,true,false);await load(one);const snapshot=one.snapshot();
      result.chapters.one.push(row('scene-'+(scene+1),snapshot));
      check('Chapter one selects '+cue,snapshot.cue===cue&&snapshot.trackId===(CUE_TRACKS[cue]||null),snapshot);
    }
    one.update(0,0,0,true,false,{origin:true});await load(one);result.chapters.one.push(row('meteor',one.snapshot()));
    check('The meteor keeps its own original opening',one.snapshot().cue==='cosmos',one.snapshot());
    one.update(4,0,0,true,false,{completed:true});await load(one);result.chapters.one.push(row('ending',one.snapshot()));
    check('Chapter one ending selects afterglow',one.snapshot().cue==='afterglow',one.snapshot());

    for(const [act,cue] of ['river','questions','adolescence','threshold','distance','homecoming'].entries()){
      two.update('bedroom',0,{act,quiet:true});await load(two);const snapshot=two.snapshot();
      result.chapters.two.push(row('act-'+(act+1),snapshot));
      check('Chapter two selects '+cue,snapshot.score.cue===cue&&snapshot.score.trackId===(CUE_TRACKS[cue]||null),snapshot);
    }
    for(const act of [1,4]){
      two.update('living',0,{act,night:true,quiet:true});await load(two);const snapshot=two.snapshot();
      result.chapters.two.push(row('act-'+(act+1)+'-night',snapshot));
      check('Chapter two night overrides act '+(act+1),snapshot.score.cue==='night'&&
        snapshot.score.trackId===(act===1?'solace':CUE_TRACKS.night),snapshot);
    }
    two.update('bedroom',0,{act:5,completed:true,quiet:true});await load(two);result.chapters.two.push(row('ending',two.snapshot()));
    check('Chapter two ending selects afterglow',two.snapshot().score.cue==='afterglow',two.snapshot());

    for(const [act,cue] of ['departure','sunrise','dormitory','lamplight','rainletter','onward'].entries()){
      three.update(act,0,{quiet:true});await load(three);const snapshot=three.snapshot();
      result.chapters.three.push(row('act-'+(act+1),snapshot));
      check('Chapter three selects '+cue,snapshot.score.cue===cue&&snapshot.score.trackId===(CUE_TRACKS[cue]||null),snapshot);
    }
    for(const [phase,track] of [['night','cylinderFive'],['morning','reverie'],['weekend','clearAir']]){
      three.update(3,0,{phase,quiet:true});await load(three);const snapshot=three.snapshot();result.phases.push(row(phase,snapshot));
      check('The lamplight scene changes recording for '+phase,snapshot.score.trackId===track,snapshot);
    }
    three.update(4,0,{flags:{mealCollected:true},quiet:true});await load(three);result.phases.push(row('rain-after-meal',three.snapshot()));
    check('The meal brings Solace into the rain night',three.snapshot().score.trackId==='solace',three.snapshot());

    check('Chapter four has nineteen programmed stages',STAGES.length===19&&Object.keys(expectedFour).length===19,STAGES.length);
    for(const stage of STAGES){
      four.update({...createState(stage.id),paused:true});await load(four);const snapshot=four.snapshot();
      result.chapters.four.push(row(stage.id,snapshot));
      check('Chapter four programmes '+stage.id,snapshot.score.trackId===expectedFour[stage.id]&&
        snapshot.mix.trackId===expectedFour[stage.id]&&snapshot.score.trackId!==dedicated,snapshot);
    }
    for(const [name,rows] of Object.entries(result.chapters)){
      const ids=rows.map(item=>(item.score||item).trackId).filter(Boolean);
      const distinct=[...new Set(ids)];
      check('Chapter '+name+' uses varied recordings',distinct.length>=2,{distinct});
      for(const item of rows){
        const score=item.score||item;
        check('A programme entry has a valid cue and recording credit',!!SCORES[score.cue]&&
          (!score.trackId||score.trackTitle===MUSIC_TRACKS[score.trackId]?.title),{chapter:name,label:item.label,score});
      }
    }
    one.dispose();two.dispose();

    const score=four.music,key='river';
    score.update(key,{trackId:'solace',paused:true});
    check('A valid track override replaces the default recording',score.snapshot().trackId==='solace',score.snapshot());
    score.update(key,{trackId:null,paused:true});
    check('A null override selects original synthesis',score.snapshot().trackId===null&&
      score.snapshot().source==='synthesis',score.snapshot());
    for(const invalid of ['not-a-track','__proto__','constructor',37,NaN,undefined]){
      score.update(key,{trackId:invalid,paused:true});
      check('An invalid or omitted override uses the default',score.snapshot().trackId===CUE_TRACKS[key],
        {invalid:String(invalid),snapshot:score.snapshot()});
    }

    three.resume();await bounded(three.c.resume(),'sunrise context resume');
    three.update(1,0,{gaze:0,phase:'dawn'});await load(three);await wait(80);
    const sunriseVoice=three.music.recording?.voice;
    for(const gaze of [0,.25,.5,.75,1]){
      three.update(1,0,{gaze,phase:'dawn'});await wait(70);
      const snapshot=three.snapshot();result.sunrise.push({gaze,...snapshot});
      check('Sunrise gaze retains its dedicated continuous recording',snapshot.score.trackId===dedicated&&
        snapshot.mix.progress===gaze&&three.music.recording?.voice===sunriseVoice,snapshot);
    }
    check('Sunrise gain and tone unfold from first light to full dawn',result.sunrise.every((item,index,all)=>
      !index||(item.mix.level>all[index-1].mix.level&&item.mix.tone>all[index-1].mix.tone))&&
      result.sunrise.at(-1).mix.level>result.sunrise[0].mix.level*1.5,result.sunrise.map(item=>
        ({gaze:item.gaze,level:item.mix.level,tone:item.mix.tone,position:item.score.position})));
    for(const panel of ['station','train','arrival','bus','checkin','stairs']){
      three.update(['bus','checkin','stairs'].includes(panel)?1:0,0,{panel,dialogue:true});
      const snapshot=three.snapshot();result.phases.push(row(panel,snapshot));
      check('Leaving the meadow changes the dedicated cue for '+panel,snapshot.score.trackId!==dedicated,snapshot);
    }
    await load(three);await wait(2000);
    check('The sunrise recording retires after leaving the meadow',[...three.music.recordingVoices].every(voice=>
      voice.state.trackId!==dedicated),three.snapshot());
    three.dispose();

    await bounded(four.c.resume(),'chapter four context resume');
    const musicMeter=meter(four.c,[four.music.synthesisOutput,four.music.recordingBus]);
    const effectMeter=meter(four.c,[four.effects]);
    const airMeter=meter(four.c,[four.air]);
    const masterMeter=meter(four.c,[four.master]);
    const repair=createState('repair');repair.room='kitchen';repair.flags.windowOpen=false;
    repair.event={id:'test-water',line:2,room:'kitchen'};repair.lineElapsed=0;repair.time=10;
    four.update(repair);const firstQuiet=four.snapshot();
    const dripSignal=await sample(effectMeter,4),quietSignal=await sample(musicMeter,4);
    result.water.initial={snapshot:firstQuiet,dripSignal,quietSignal};
    check('The final drip pauses music while keeping the room and effects live',firstQuiet.mix.musicQuiet&&
      firstQuiet.score.paused&&!firstQuiet.paused&&dripSignal.rms>.000001&&quietSignal.peak<.0000001,
      result.water.initial);
    await wait(200);four.update({...repair,lineElapsed:1,time:11});
    const repeated=await sample(effectMeter,3);
    check('The last drip plays once across repeated updates',repeated.peak<.0000001&&four.snapshot().voices===0,repeated);
    four.update({...repair,lineElapsed:2.49,time:12.49});
    check('The water repair keeps its full listening interval',four.snapshot().score.paused&&four.snapshot().mix.musicQuiet,four.snapshot());
    for(let index=0;index<15;index++){
      four.update({...repair,lineElapsed:2.5+index*.05,time:12.5+index*.05});await wait(50);
    }
    const afterQuiet=four.snapshot(),restored=await sample(musicMeter,4);result.water.restored={snapshot:afterQuiet,signal:restored};
    check('After the listening interval very soft original music resumes',!afterQuiet.mix.musicQuiet&&
      !afterQuiet.score.paused&&afterQuiet.score.source==='synthesis'&&afterQuiet.score.trackId===null&&
      restored.rms>.0000001,result.water.restored);
    const closedAir=await sample(airMeter,3);
    check('A closed rental window keeps the wind bus silent',four.snapshot().mix.wind===0&&closedAir.peak===0,
      {snapshot:four.snapshot(),signal:closedAir});
    for(const room of ['officehall','landing']){
      four.update({...repair,room,lineElapsed:3,time:13});await wait(100);
      const signal=await sample(airMeter,3);
      check('A closed '+room+' window keeps the outside-classified wind silent',four.snapshot().mix.wind===0&&
        four.snapshot().airGain===0&&signal.peak===0,{snapshot:four.snapshot(),signal});
    }

    four.update({...repair,event:{id:'test-water',line:1,room:'kitchen'},muted:true,lineElapsed:0});
    four.update({...repair,muted:true,lineElapsed:0});await wait(200);
    four.update({...repair,muted:false,lineElapsed:1});const afterUnmute=await sample(effectMeter,4);
    check('Unmuting during the listening interval never replays the last drip',afterUnmute.peak<.0000001&&
      four.snapshot().voices===0,afterUnmute);
    four.update({...repair,event:{id:'test-water',line:1,room:'kitchen'},lineElapsed:0});
    four.update({...repair,lineElapsed:.9});const resumedDrop=await sample(effectMeter,4);
    check('Entering a saved listening line mid-sentence never replays its old drip',
      four.snapshot().mix.musicQuiet&&four.snapshot().score.paused&&four.snapshot().voices===0&&
      resumedDrop.peak<.0000001,{snapshot:four.snapshot(),signal:resumedDrop});

    const lunch=createState('lunch');lunch.paused=true;lunch.event={id:'wait-for-soup',line:4,room:lunch.room};
    four.update(lunch);const fullTable=four.snapshot();
    four.update({...lunch,event:{...lunch.event,line:2}});const waiting=four.snapshot();
    check('Waiting at the table withdraws the recorded accompaniment',waiting.mix.waitingAtTable&&
      waiting.mix.level<fullTable.mix.level*.5&&waiting.score.trackId==='clearAir',{fullTable,waiting});

    const night=createState('home-night');night.flags.windowOpen=false;four.update(night);await load(four);
    const beforeDialogue=four.snapshot();four.update({...night,event:{id:'return-alone',room:night.room,line:0}});
    const inDialogue=four.snapshot();
    check('A nearby conversation lowers the recorded music',inDialogue.mix.dialogue&&
      inDialogue.score.recordingLevel<beforeDialogue.score.recordingLevel*.6,{beforeDialogue,inDialogue});
    four.update(night);await wait(160);four.setMuted(true);const mutedAt=four.snapshot().score.position;
    await wait(220);const mutedSignal=await sample(masterMeter,3);
    check('Fourth-chapter mute freezes music and silences the actual mix',four.snapshot().muted&&
      four.snapshot().score.recordingVoices===0&&Math.abs(four.snapshot().score.position-mutedAt)<.02&&
      mutedSignal.peak<.0000001,{snapshot:four.snapshot(),signal:mutedSignal});
    four.setMuted(false);four.setPaused(true);await wait(220);const pausedSignal=await sample(masterMeter,3);
    check('Fourth-chapter pause stops music, wind, and object effects',four.snapshot().paused&&
      four.snapshot().score.recordingVoices===0&&four.snapshot().voices===0&&pausedSignal.peak<.0000001,
      {snapshot:four.snapshot(),signal:pausedSignal});

    four.setPaused(false);four.music.update('river',{trackId:'solace'});const older=four.music.loadingPromise;
    four.music.update('river',{trackId:'inThisMoment'});const newer=four.music.loadingPromise;
    await bounded(Promise.all([older,newer]),'same-cue override selection');
    const final=four.music.snapshot();
    check('Rapid overrides of one cue keep only the newest selection',final.trackId==='inThisMoment'&&
      final.source==='recording'&&final.recordingBuffers<=1&&final.recordingVoices<=3&&final.layers<=3,final);
    const finalSignal=await sample(masterMeter,6);
    check('The final fourth-chapter mix is finite and below clipping',finalSignal.finite&&finalSignal.peak<.7,finalSignal);
    result.finalMix={snapshot:four.snapshot(),signal:finalSignal};
  }catch(error){result.failure=error.stack||String(error)}finally{
    one.dispose();two.dispose();three.dispose();four.dispose();
  }
  return result;
}

try{
  const version=await(await fetch(`${endpoint}/json/version`)).json();
  browser=await CDP.connect(version.webSocketDebuggerUrl);
  ({browserContextId}=await browser.command('Target.createBrowserContext'));
  ({targetId}=await browser.command('Target.createTarget',{url:'about:blank',browserContextId}));
  const target=(await(await fetch(`${endpoint}/json/list`)).json()).find(item=>item.id===targetId);
  page=await CDP.connect(target.webSocketDebuggerUrl);
  page.onEvent=message=>{
    if(message.method==='Runtime.exceptionThrown')report.errors.push(
      message.params.exceptionDetails.exception?.description||message.params.exceptionDetails.text);
  };
  await page.command('Runtime.enable');await page.command('Page.enable');
  await navigate('index.html','!!window.__dustAudio');await click('start');await wait(100);await click('pause');
  report.programme=await evaluate(`(${inspectProgramme.toString()})()`);
  report.checks.push(...report.programme.checks);
  if(report.programme.failure)throw Error(report.programme.failure);

  await navigate('chapter-three.html?act=2&qa=1','!!window.__dustThree');
  await click('home-sound');await click('home-sound');
  await until("window.__dustThree.snapshot().audio?.score?.source==='recording'&&window.__dustThree.snapshot().audio.score.status==='ready'",'actual meadow recording');
  const meadow=await evaluate('window.__dustThree.snapshot()');report.pages.push({label:'meadow-start',snapshot:meadow});
  check('The actual meadow page uses its dedicated recording',meadow.audio.score.trackId==='hymnToTheDawn'&&
    meadow.audio.mix.progress<.05,meadow.audio);
  await evaluate('window.__dustThree.go(2,{done:true,gaze:true})');await wait(160);
  const fullDawn=await evaluate('window.__dustThree.snapshot()');report.pages.push({label:'meadow-full-dawn',snapshot:fullDawn});
  check('The controller passes completed dawn progress into the music',fullDawn.audio.score.trackId==='hymnToTheDawn'&&
    fullDawn.audio.mix.progress>.99&&fullDawn.audio.mix.level>meadow.audio.mix.level*1.5,fullDawn.audio);
  await evaluate('window.__dustThree.go(3)');
  await until("window.__dustThree.snapshot().audio?.score?.source==='recording'&&window.__dustThree.snapshot().audio.score.trackId!=='hymnToTheDawn'",'actual meadow departure');
  const dormitory=await evaluate('window.__dustThree.snapshot()');report.pages.push({label:'after-meadow',snapshot:dormitory});
  check('The actual next act leaves the sunrise recording behind',dormitory.act===2&&dormitory.audio.score.trackId==='clearAir',dormitory.audio);

  for(const [stage,track] of [['window','inThisMoment'],['first-night','solace'],['repair',null],['home-night','solace']]){
    await navigate(`chapter-four.html?stage=${stage}&qa=1`,'!!window.__dustFour');await click('start');
    const expected=track?`window.__dustFour.snapshot().audio.score.trackId===${JSON.stringify(track)}&&window.__dustFour.snapshot().audio.score.status==='ready'`:
      "window.__dustFour.snapshot().audio.score.trackId===null&&window.__dustFour.snapshot().audio.score.source==='synthesis'";
    await until(`window.__dustFour.snapshot().audio?.mix?.stage===${JSON.stringify(stage)}&&!!window.__dustFour.snapshot().audio.score.cue&&(${expected})`,'actual stage '+stage);
    const snapshot=await evaluate('window.__dustFour.snapshot()');report.pages.push({label:stage,snapshot});
    check('The actual fourth-chapter page uses the stage programme for '+stage,snapshot.stageId===stage&&
      snapshot.audio.score.trackId===track&&snapshot.audio.mix.trackId===track,snapshot.audio);
  }

  const repairSave=await evaluate(`(async()=>{
    const {createState,eventOf,commitLine,serializeState}=await import('./chapter-four-state.js?qa=repair-fixture');
    const state=createState('repair');
    while(eventOf(state)?.id!=='test-water')commitLine(state);
    state.room='kitchen';state.lineElapsed=0;return serializeState(state);
  })()`);
  await seedSave('dust.chapter.four.v1',repairSave);
  await navigate('chapter-four.html?qa=1','!!window.__dustFour');
  await evaluate(`(${installWaterCueMonitor.toString()})()`);await click('continue');
  await until("window.__dustFour.snapshot().currentEvent==='test-water'&&window.__dustFour.snapshot().lineIndex===0&&!!window.__dustFour.snapshot().audio.mix",'repair starting line');
  await clickReadableLine();
  await until("window.__dustFour.snapshot().lineIndex===1",'opening the kitchen supply');
  const openedCues=await evaluate('window.__programmeWaterCues.slice()');
  check('The real repair controller plays water once when opening the supply',openedCues.filter(cue=>cue.name==='water').length===1,openedCues);
  await wait(550);await clickReadableLine();
  await until("window.__dustFour.snapshot().lineIndex===2&&window.__dustFour.snapshot().audio.mix.musicQuiet",'the final drip');
  const lastDropCues=await evaluate('window.__programmeWaterCues.slice()');
  check('The real listening line has one final drip and no extra water cue',
    lastDropCues.filter(cue=>cue.name==='water').length===1&&lastDropCues.filter(cue=>cue.name==='drip').length===1,lastDropCues);
  await wait(400);
  await evaluate("(()=>{const s=window.__dustFour.snapshot();if(s.lineElapsed<.9)window.__dustFour.advance(.9-s.lineElapsed)})()");
  await click('pause');await evaluate('window.__dustFour.save()');
  const listeningSave=await evaluate("JSON.parse(localStorage.getItem('dust.chapter.four.v1'))");
  check('The normal repair page saves its current listening line',listeningSave.stageId==='repair'&&
    listeningSave.eventIndex===1&&listeningSave.lineIndex===2&&listeningSave.lineElapsed>=.9,listeningSave);
  listeningSave.lineElapsed=.9;
  await click('resume');await clickReadableLine();
  await until("window.__dustFour.snapshot().lineIndex===3",'the repairer reply');
  await clickReadableLine();await wait(180);
  const finishedCues=await evaluate('window.__programmeWaterCues.slice()');
  report.pages.push({label:'repair-clicked-cues',cues:finishedCues,snapshot:await evaluate('window.__dustFour.snapshot()')});
  check('Finishing the real water test never adds another water or drip',
    finishedCues.filter(cue=>cue.name==='water').length===1&&finishedCues.filter(cue=>cue.name==='drip').length===1,finishedCues);
  check('The real repair controller emits no ghost cloth or empty cue',
    !finishedCues.some(cue=>cue.name==='cloth'||!cue.name),finishedCues);

  await seedSave('dust.chapter.four.v1',listeningSave);
  await navigate('chapter-four.html?qa=1','!!window.__dustFour');
  await evaluate(`(${installWaterCueMonitor.toString()})()`);await click('continue');
  await until("window.__dustFour.snapshot().lineIndex===2&&window.__dustFour.snapshot().audio.mix?.musicQuiet",'restored listening line');
  await wait(220);
  const restoredListening=await evaluate('window.__dustFour.snapshot()');
  const restoredCues=await evaluate('window.__programmeWaterCues.slice()');
  report.pages.push({label:'repair-restored-listening',snapshot:restoredListening,cues:restoredCues});
  check('Continue restores the listening interval and preserves its music silence',restoredListening.stageId==='repair'&&
    restoredListening.currentEvent==='test-water'&&restoredListening.lineIndex===2&&restoredListening.lineElapsed>=.9&&
    restoredListening.lineElapsed<2.5&&restoredListening.audio.score.paused&&!restoredListening.audio.paused,restoredListening);
  check('Continue never replays the already-heard water or final drip',
    !restoredCues.some(cue=>cue.name==='water'||cue.name==='drip'||cue.name==='cloth'||!cue.name)&&
    restoredListening.audio.voices===0,{cues:restoredCues,audio:restoredListening.audio});
  check('No browser runtime exceptions',report.errors.length===0,report.errors);
}catch(error){report.failure=error.stack||String(error);process.exitCode=1}finally{
  if(targetId&&browser)await browser.command('Target.closeTarget',{targetId}).catch(()=>{});page?.close();
  if(browserContextId&&browser)await browser.command('Target.disposeBrowserContext',{browserContextId}).catch(()=>{});browser?.close();
  await fs.mkdir(new URL('./artifacts/',import.meta.url),{recursive:true});
  await fs.writeFile(reportPath,JSON.stringify(report,null,2));
  console.log(JSON.stringify({passed:report.checks.filter(item=>item.passed).length,total:report.checks.length,
    errors:report.errors,failure:report.failure||null,report:fileURLToPath(reportPath)},null,2));
}

