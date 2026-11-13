import {drawBedroom,BEDROOM_ANCHORS} from './home-bedroom.js?v=geometry-2';
import {drawCommonRoom,COMMON_ANCHORS} from './home-common.js?v=geometry-2';
import {DUST_BOUNDS,surfacesFor,surfaceY,supportAt,settlePoint,resolveLanding,transferPoint} from './home-geometry.js?v=geometry-2';
import {ACTS,ROOM_NAMES,DEFAULT_ROOM_FOCUS} from './home-story.js?v=home-1';
import {HomeSound} from './home-sound.js?v=indoor-air-1';
import {initMemories} from './memories.js?v=memories-sync-20261113';
const $=id=>document.getElementById(id),canvas=$('home-world'),ctx=canvas.getContext('2d',{alpha:false});
const W=768,H=432,KEY='dust.chapter.two.v1',nums=['一','二','三','四','五','六'];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,t)=>a+(b-a)*t,smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
const rooms=Object.keys(ROOM_NAMES),anchors=r=>r==='bedroom'?BEDROOM_ANCHORS:COMMON_ANCHORS[r];
const q=new URLSearchParams(location.search),PREVIEW=q.has('act');
function readProgress(value){
 if(!value||!Number.isInteger(value.act)||value.act<0||value.act>=ACTS.length)return null;
 const count=ACTS[value.act].segments.length,segment=clamp(Number.isInteger(value.segment)?value.segment:0,0,count);
 return {...value,segment,unlocked:clamp(Number.isInteger(value.unlocked)?value.unlocked:value.act,value.act,5),visited:Array.isArray(value.visited)?value.visited.filter(room=>rooms.includes(room)):[],completed:!!value.completed&&value.act===5&&segment>=count,muted:!!value.muted};
}
let saved=null;try{saved=readProgress(JSON.parse(localStorage.getItem(KEY)));}catch{}
const s={started:false,act:0,room:'bedroom',segment:0,unlocked:0,world:0,actTime:0,roomTime:0,night:false,paused:false,map:false,menu:false,completed:false,awaitingNight:false,doorOpen:true,doorClosing:0,doorWait:0,birth:0,transition:null,dialogue:null,action:'',auto:null,route:[],routeGoal:null,gust:0,toastTime:0,poemTime:0,ambientClock:0,muted:saved?.muted??false,visited:new Set(),trail:[],beat:0,replaying:false,replayMain:null};
const dust={x:416,y:295,vx:0,vy:0,support:null},keys=new Set(),pointer={active:false,id:null,x:0,y:0},stick={active:false,id:null,x:0,y:0,mag:0};
let audio=null,last=performance.now(),saveClock=0,hotspotSignature='';const hotNodes=new Map();
const returnMain=document.createElement('button');
returnMain.id='home-return-main';returnMain.className='home-return-main';returnMain.textContent='回到原来的进度 →';returnMain.hidden=true;
returnMain.addEventListener('click',leaveReplay);document.querySelector('.home-pause-bottom').append(returnMain);
let memories=null,memoryIdle=0,balconyHold=0;
const ACT_MEMORY=['river','stars','half','cup','rice','windAgain'];
const act=()=>ACTS[s.act],segment=()=>act().segments[s.segment];
function storyPoint(seg=segment()){if(!seg)return null;const a=anchors(seg.room);if(seg.room==='bedroom'){if(seg.id==='still-learning')return a.floorWork;if(seg.id==='blanket-river')return a.river;if(seg.id==='little-stars')return a.focus;return a.desk||a.focus||seg;}return {x:seg.x,y:seg.y};}
const roomPorts=(r=s.room)=>(anchors(r)?.ports||[]).filter(p=>p.to&&rooms.includes(p.to));
const canPass=(from,to)=>s.doorOpen||!((from==='bedroom'&&to==='hall')||(from==='hall'&&to==='bedroom'));
const playing=()=>s.started&&!s.paused&&!s.map&&!s.menu&&!s.transition&&$('home-ending').hidden;
function focus(){canvas.focus({preventScroll:true});}
function clearInput(){keys.clear();pointer.active=false;pointer.id=null;stick.active=false;stick.id=null;stick.x=stick.y=stick.mag=0;$('home-stick-knob').style.transform='';s.auto=null;s.gust=0;memoryIdle=0;balconyHold=0;}
function progressRecord(){return {act:s.act,room:s.room,segment:s.segment,unlocked:s.unlocked,dust:{x:dust.x,y:dust.y,support:dust.support},night:s.night,doorOpen:s.doorOpen,doorClosing:s.doorClosing,doorWait:s.doorWait,awaitingNight:s.awaitingNight,completed:s.completed,muted:s.muted,visited:[...s.visited]};}
function save(){if(!s.started||PREVIEW)return;try{const record=s.replaying&&s.replayMain?{...s.replayMain.record,muted:s.muted}:progressRecord();localStorage.setItem(KEY,JSON.stringify(record));}catch{}}
function syncAudio(){audio?.setMuted(s.muted);audio?.setPaused(!s.started||s.paused||s.map||s.menu||document.hidden);}
function sound(){try{audio??=new HomeSound();syncAudio();audio.resume();}catch{audio?.dispose();audio=null;}}
const cue=kind=>audio?.cue(kind,s.muted);
function showToast(text,time=4){s.toastTime=time;$('home-room-toast').textContent=text;}
function changeAct(index,{resume=false,keep=false}={}){
 s.act=clamp(index,0,5);s.unlocked=Math.max(s.unlocked,s.act);s.segment=0;s.actTime=0;s.roomTime=0;s.night=false;s.action='';s.dialogue=null;s.awaitingNight=false;s.doorClosing=0;s.doorWait=0;s.doorOpen=s.act!==4;s.completed=false;s.route=[];s.routeGoal=null;s.poemTime=0;s.trail=[];s.birth=!resume&&!keep&&s.act===0?3.2:0;clearInput();
 if(!keep){s.room=act().startRoom;Object.assign(dust,s.act===0?anchors(s.room).start:settlePoint(s.room,s.act,anchors(s.room).rest));}
 if(resume&&saved){s.room=rooms.includes(saved.room)?saved.room:act().startRoom;s.segment=saved.segment;s.unlocked=saved.unlocked;s.night=!!saved.night;s.awaitingNight=!!saved.awaitingNight;s.completed=saved.completed;s.doorOpen=saved.doorOpen!==false;if(s.act===3){s.doorClosing=Number.isFinite(saved.doorClosing)?clamp(saved.doorClosing,0,.65):0;if(!s.doorOpen)s.doorWait=Number.isFinite(saved.doorWait)?clamp(saved.doorWait,0,32):8;}if(saved.dust&&Number.isFinite(saved.dust.x)&&Number.isFinite(saved.dust.y)){dust.x=clamp(saved.dust.x,DUST_BOUNDS.left,DUST_BOUNDS.right);dust.y=clamp(saved.dust.y,DUST_BOUNDS.top,DUST_BOUNDS.bottom);}s.visited=new Set(saved.visited);}
 // Migrate only old, recognisable sleep markers. A free-flight save keeps its
 // actual location; the old glass/wall markers must not strand returning dust.
 const legacyRest={bedroom:{x:35,y:98},hall:{x:293,y:114},living:{x:70,y:116}}[s.room];
 if(resume&&saved?.dust&&!Object.hasOwn(saved.dust,'support')&&legacyRest&&(s.awaitingNight||s.segment>=act().segments.length)&&Math.hypot(dust.x-legacyRest.x,dust.y-legacyRest.y)<2)Object.assign(dust,settlePoint(s.room,s.act,anchors(s.room).rest));
 dust.support=(keep||resume||s.act>0)?supportAt(s.room,s.act,dust,.5)?.id||null:null;dust.vx=dust.vy=0;s.visited.add(s.room);memories?.noteRoom(s.room);hotspotSignature='';refresh();save();
}
function start(resume=false){if(s.started)return;s.started=true;sound();$('home-intro').hidden=true;changeAct(resume&&saved?saved.act:0,{resume});focus();if(s.completed){$('home-ending').hidden=false;refresh();}}
function transition(job,text='',duration=1.3,after=null){if(s.transition)return;clearInput();s.dialogue=null;s.transition={elapsed:0,duration,job,after,applied:false};$('home-transition-text').textContent=text;}
function enterRoom(to){
 if(s.transition||to===s.room)return;
 const from=s.room,outgoing=roomPorts(from).find(p=>p.to===to),incoming=roomPorts(to).find(p=>p.to===from);
 if(!outgoing||!incoming)return;
 if(!canPass(from,to)){showToast('门关着。风在这边，轻轻转了个弯。');s.auto=null;s.route=[];return;}
 const arrival=transferPoint(outgoing,incoming,dust);
 transition(()=>{
  s.room=to;s.roomTime=0;s.visited.add(to);memories?.noteRoom(to);
  Object.assign(dust,arrival,{vx:0,vy:0});s.trail=[];s.action='';hotspotSignature='';cue('cloth');refresh();save();
  if(s.route[0]===to)s.route.shift();
  if(s.route.length)followRoute();else if(s.routeGoal===to){s.routeGoal=null;memories?.noteMapRoute();showToast(ROOM_NAMES[to],2.5);}
 },'',reduced?.35:.72);
}
function pathTo(target){const q=[[s.room]],seen=new Set([s.room]);while(q.length){const p=q.shift(),r=p.at(-1);if(r===target)return p;for(const exit of roomPorts(r)){if(!seen.has(exit.to)&&canPass(r,exit.to)){seen.add(exit.to);q.push([...p,exit.to]);}}}return null;}
function followRoute(){if(!s.route.length)return;const p=roomPorts().find(p=>p.to===s.route[0]);if(p)s.auto={kind:'port',...p};else{s.route=[];s.routeGoal=null;}}
function goToRoom(target){setMap(false);if(target===s.room)return;const path=pathTo(target);if(!path){showToast('房门暂时关着。可以在这边再待一会儿。');return;}s.route=path.slice(1);s.routeGoal=target;followRoute();}
function actionName(seg){return seg?({'little-stars':'catch','blanket-river':'river','not-ashore':'play','still-learning':'why','daytime-stars':'reach','just-learned':'read','tomorrow':'phone','collar':'mirror','some-friends':'supper','my-papers':'argue','outside-door':'privacy','cup-of-water':'water','farther-away':'papers','counting-costs':'talk','late-supper':'supper','sort-and-keep':'sort','sit-and-talk':'talk','through-the-house':'wind'})[seg.id]||'':'';}
function beginSegment(){const seg=segment();if(!seg||s.dialogue||s.awaitingNight||s.room!==seg.room)return;const p=storyPoint(seg);if(Math.hypot(dust.x-p.x,dust.y-p.y)>(seg.radius||150)+20)return;if(seg.id==='farther-away')s.doorOpen=true;let lines=seg.lines;if(seg.id==='outside-door'&&s.doorOpen)lines=[{text:'门重新打开。走廊里，衣服被抱稳，脚步继续往阳台去了。'},{text:'屋里的音乐，已经轻了一些。'}];s.dialogue={kind:'story',lines,index:0,elapsed:0,room:seg.room,x:p.x,y:p.y,after:seg.after};s.action=actionName(seg);s.beat=0;s.auto=null;cue('paper');refresh();}
function beginAmbient(){if(s.dialogue)return;const lines=act().ambient[s.room]||[];if(!lines.length)return;const a=anchors(s.room)?.focus||DEFAULT_ROOM_FOCUS[s.room];const text=lines[Math.floor(s.ambientClock++)%lines.length];memories?.noteRoomLine(s.room,text);s.dialogue={kind:'ambient',lines:[{text}],index:0,elapsed:0,room:s.room,x:a.x,y:a.y};s.action='';}
function nextLine(){if(!s.dialogue)return;const d=s.dialogue;d.index++;d.elapsed=0;s.beat=d.index;if(d.index>=d.lines.length){s.dialogue=null;if(d.kind==='story'){s.segment++;if(s.act===4&&s.segment===1)s.doorOpen=false;if(d.after==='night')s.awaitingNight=true;if(d.after==='close-door'){s.doorClosing=.65;s.action='privacy';}if(s.segment>=act().segments.length){memories?.unlock(ACT_MEMORY[s.act]);s.poemTime=5.8;$('home-poem').textContent=act().closing;showToast(s.act===5?'风还在。你可以继续巡视，或在高处停留。':'这一段日子，已经留在光里。',4);}save();}hotspotSignature='';refresh();}}
function rest(){if(s.dialogue)return;if(s.awaitingNight){transition(()=>{s.night=true;s.awaitingNight=false;s.actTime=9;s.action='';if(s.act===4)s.doorOpen=true;if(s.act===1)memories?.unlock('lamp');refresh();save();},s.act===1?'灯亮了。':'夜深了。',2.8);return;}if(s.segment<act().segments.length){beginAmbient();return;}if(s.act===5){finish();return;}const index=s.act+1;transition(()=>changeAct(index,{keep:true}),s.act===4?'第二天。':'又一阵风。',3.6);}
function finish(){s.completed=true;s.poemTime=0;memories?.unlock('anchor');memories?.noteChapterComplete();$('home-ending').hidden=false;clearInput();save();refresh();$('home-stay').focus({preventScroll:true});}
function currentTargets(){const out=[];for(const p of roomPorts())out.push({kind:canPass(s.room,p.to)?'port':'closed',...p,label:canPass(s.room,p.to)?p.label:'门暂时关着'});const seg=segment();if(seg&&!s.awaitingNight&&seg.room===s.room){const p=storyPoint(seg);out.push({kind:'story',id:'story-'+seg.id,x:p.x,y:p.y,label:seg.action||'停留'});}if(['bedroom','hall','living'].includes(s.room)&&(s.awaitingNight||s.segment>=act().segments.length)){out.push({kind:'rest',id:'rest',...anchors(s.room).rest,label:s.awaitingNight?(s.act===1?'等灯亮起来':'等夜深一点'):s.act===5?'在这里停留':act().restLabel});}return out;}
function useTarget(t){
 if(!t)return;
 if(t.kind==='port')enterRoom(t.to);
 else if(t.kind==='story')beginSegment();
 else if(t.kind==='rest'){
  // E may select a nearby ledge, but sleep starts only after actual contact.
  if(Math.hypot(dust.x-t.x,dust.y-t.y)>1){s.auto={...t};return;}
  const p=settlePoint(s.room,s.act,t);
  if(p.distance>1)return;
  Object.assign(dust,p,{vx:0,vy:0});s.trail=[];rest();
 }else if(t.kind==='closed')showToast('门关着。另一边仍有细小的动静。');
}
function nearest(){return currentTargets().map(t=>({...t,dist:Math.hypot(dust.x-t.x,dust.y-t.y)})).sort((a,b)=>a.dist-b.dist)[0];}
function interact(){if(!playing())return;if(s.dialogue){nextLine();return;}const t=nearest();if(t&&t.dist<100)useTarget(t);else beginAmbient();}
function autoTarget(t){if(!playing()||s.dialogue)return;s.route=[];s.routeGoal=null;pointer.active=false;s.auto=t;focus();}
function refreshHotspots(){const targets=playing()&&!s.dialogue&&s.actTime>5?currentTargets():[],sig=targets.map(t=>t.kind+':'+t.id+':'+t.label).join('|');if(sig!==hotspotSignature){hotspotSignature=sig;$('home-hotspots').replaceChildren();hotNodes.clear();for(const t of targets){const b=document.createElement('button');b.className='home-hotspot '+t.kind;b.style.left=t.x/W*100+'%';b.style.top=t.y/H*100+'%';b.setAttribute('aria-label',t.label||ROOM_NAMES[t.to]);const span=document.createElement('span');span.textContent=t.label||ROOM_NAMES[t.to];b.append(span);b.addEventListener('click',()=>autoTarget(t));$('home-hotspots').append(b);hotNodes.set(t.id,b);}}for(const t of targets)hotNodes.get(t.id)?.classList.toggle('near',Math.hypot(dust.x-t.x,dust.y-t.y)<100);}
function refresh(){$('home-place').textContent=ROOM_NAMES[s.room];$('home-clock').textContent=s.night?(s.act===1?'初夏 · 19:10':'初夏 · 22:10'):act().timeLabel;$('home-status').textContent=`${nums[s.act]} · ${act().title}`;$('home-age-card').textContent=`${s.act<2?'童年':s.act===2?'少年':'青春'} · ${act().age}`;$('home-act-title').textContent=act().title;$('home-stage').classList.toggle('night',s.night);$('home-stage').dataset.room=s.room;$('home-stage').dataset.act=String(s.act);$('home-stage').dataset.door=s.doorOpen?'open':'closed';const seg=segment();$('home-objective').textContent=s.awaitingNight?'在高处歇一会儿，让光慢慢过去。':!seg?(s.act===5?'风还在。你可以在家里再待一会儿。':'找一个高处，歇一会儿。'):seg.room===s.room?seg.action:`去${ROOM_NAMES[seg.room]}，停留片刻。`;$('home-wind').textContent=s.room==='bedroom'&&!s.doorOpen?'房门 · 关着':s.act===5&&s.room!=='bedroom'?'穿堂风 · 南':s.room==='balcony'?'帘边 · 有风':'屋里 · 微风';[...$('home-progress').children].forEach((el,i)=>{el.classList.toggle('passed',i<s.act||s.completed);el.classList.toggle('current',i===s.act&&!s.completed);});$('home-sound').setAttribute('aria-pressed',String(!s.muted));$('home-sound').setAttribute('aria-label',s.muted?'打开音乐与环境声':'关闭音乐与环境声');document.querySelector('.home-sound-dot').classList.toggle('on',!s.muted);$('home-touch').classList.toggle('suspended',!s.started||s.paused||s.map||s.menu||!$('home-ending').hidden);returnMain.hidden=!s.replaying;}
function setPause(v){if(!s.started||!$('home-ending').hidden)return;s.paused=v;clearInput();syncAudio();if(!v)sound();$('home-pause-screen').hidden=!v;$('home-pause').setAttribute('aria-pressed',String(v));if(v){fillActList();$('home-resume').focus({preventScroll:true});}else focus();refresh();}
function beginReplay(index){
 if(s.transition||index>s.unlocked)return;
 if(!s.replaying)s.replayMain={record:progressRecord(),dialogue:s.dialogue?{...s.dialogue}:null,action:s.action,beat:s.beat,actTime:s.actTime,roomTime:s.roomTime,world:s.world,poemTime:s.poemTime,poem:$('home-poem').textContent,toastTime:s.toastTime,toast:$('home-room-toast').textContent};
 s.replaying=true;memories?.noteRevisit();setPause(false);transition(()=>changeAct(index),ACTS[index].title,1.8);
}
function leaveReplay(){
 if(!s.replaying||!s.replayMain||s.transition)return;
 const main=s.replayMain;
 setPause(false);
 transition(()=>{
  s.replaying=false;s.replayMain=null;saved=readProgress({...main.record,muted:s.muted});
  changeAct(saved.act,{resume:true});
  Object.assign(s,{dialogue:main.dialogue,action:main.action,beat:main.beat,actTime:main.actTime,roomTime:main.roomTime,world:main.world,poemTime:main.poemTime,toastTime:main.toastTime});
  $('home-poem').textContent=main.poem;$('home-room-toast').textContent=main.toast;$('home-ending').hidden=true;
  refresh();save();
 },'回到刚才停留的地方。',1.8,()=>{$('home-ending').hidden=!s.completed;refresh();});
}
function fillActList(){$('home-act-list').replaceChildren(...ACTS.map((a,i)=>{const b=document.createElement('button');b.textContent=nums[i]+'　'+a.title;b.disabled=i>s.unlocked;b.classList.toggle('current',i===s.act);b.addEventListener('click',()=>beginReplay(i));return b;}));}
function setChapterMenu(v){s.menu=v;clearInput();$('home-chapter-menu').hidden=!v;$('home-chapters').setAttribute('aria-expanded',String(v));if(v){if(s.paused)setPause(false);if(s.map)setMap(false);$('home-chapter-close').focus({preventScroll:true});}else{if(s.started)sound();focus();}syncAudio();refresh();}
function setMap(v){if(!s.started||!$('home-ending').hidden)return;s.map=v;clearInput();$('home-map').hidden=!v;if(v){$('home-map-plan').replaceChildren(...rooms.map(r=>{const b=document.createElement('button');b.className='map-'+r;b.textContent=ROOM_NAMES[r].replace('无人使用的','').replace('另一间卧室','父母的房间');b.classList.toggle('current',r===s.room);b.setAttribute('aria-label',r===s.room?ROOM_NAMES[r]+'，你在这里':'循着门路去'+ROOM_NAMES[r]);b.addEventListener('click',()=>goToRoom(r));return b;}));$('home-map-note').textContent=s.doorOpen?'沿着风，经过一扇扇门。':'卧室的门关着。其余的地方，风仍然经过。';$('home-map-close').focus({preventScroll:true});}else{sound();focus();}syncAudio();refresh();}
function move(dt){
 if(s.birth>0&&!pointer.active&&!keys.size&&!stick.active&&!s.auto){
  s.birth=Math.max(0,s.birth-dt);const t=smooth(1-s.birth/3.2),p=anchors('bedroom');
  dust.x=lerp(p.start.x,p.focus.x,t);dust.y=lerp(p.start.y,p.focus.y,t)-Math.sin(t*Math.PI)*12;dust.support=null;return;
 }
 s.birth=0;
 const ax=(keys.has('ArrowRight')||keys.has('d')?1:0)-(keys.has('ArrowLeft')||keys.has('a')?1:0),ay=(keys.has('ArrowDown')||keys.has('s')?1:0)-(keys.has('ArrowUp')||keys.has('w')?1:0);
 s.gust=lerp(s.gust,keys.has(' ')?1:0,1-Math.exp(-dt*4));
 const controlled=!!(ax||ay||stick.active||pointer.active||s.auto||keys.has(' '));
 if(dust.support&&!controlled){
  const surface=surfacesFor(s.room,s.act).find(p=>p.id===dust.support);
  if(surface&&dust.x>=surface.x1&&dust.x<=surface.x2){dust.y=surfaceY(surface,dust.x)-2;dust.vx=dust.vy=0;return;}
 }
 dust.support=null;
 let wx=s.room==='balcony'?-5:6,wy=Math.sin(s.world*.73+dust.x*.01)*2+4;
 if(s.room==='bedroom'&&(!s.doorOpen||s.act===5)){wx=Math.sin(s.world*.5)*2;wy=Math.cos(s.world*.4)*2+4;}
 if(s.act===5&&s.room==='hall')wy=8;
 let vx=wx+ax*74+stick.x*(25+60*stick.mag)+s.gust*24,vy=wy+ay*64+stick.y*(23+55*stick.mag)-s.gust*16;
 if(ax||ay||stick.active){s.auto=null;s.route=[];s.routeGoal=null;}
 if(pointer.active){vx=clamp((pointer.x-dust.x)*1.6,-120,120);vy=clamp((pointer.y-dust.y)*1.6,-95,95);}
 else if(s.auto){
  const t=s.auto,dist=Math.hypot(t.x-dust.x,t.y-dust.y);
  vx=clamp((t.x-dust.x)*1.5,-110,110);vy=clamp((t.y-dust.y)*1.5,-95,95);
  if(dist<(t.kind==='rest'?1:12)){
   s.auto=null;
   if(t.kind==='rest'){dust.x=t.x;dust.y=t.y;dust.vx=dust.vy=0;}
   useTarget(t);return;
  }
 }
 if(s.doorClosing>0&&s.room==='bedroom'&&dust.x>690&&Math.abs(dust.y-258)<55){vx+=100;if(dust.x>724)enterRoom('hall');}
 dust.vx=lerp(dust.vx,vx,1-Math.exp(-dt*4));dust.vy=lerp(dust.vy,vy,1-Math.exp(-dt*4));
 const next={x:clamp(dust.x+dust.vx*dt,DUST_BOUNDS.left,DUST_BOUNDS.right),y:clamp(dust.y+dust.vy*dt,DUST_BOUNDS.top,DUST_BOUNDS.bottom)};
 // In this shallow side view the mote can fly in front of furniture. Passive
 // descent, unlike deliberate travel, contacts its visible supporting edges.
 const contact=controlled?{...next,support:null}:resolveLanding(s.room,s.act,dust,next);
 Object.assign(dust,contact);if(dust.support)dust.vx=dust.vy=0;
 s.trail.push({x:dust.x,y:dust.y,life:0});if(s.trail.length>35)s.trail.shift();for(const p of s.trail)p.life+=dt;
}
function update(dt){if(!s.started||s.paused||s.map||s.menu||!$('home-ending').hidden)return;s.world+=dt;if(s.transition){const tr=s.transition;tr.elapsed+=dt;const p=tr.elapsed/tr.duration;$('home-curtain').style.opacity=String(p<.5?smooth(p*2):1-smooth((p-.5)*2));if(p>=.5&&!tr.applied){tr.applied=true;tr.job();}if(p>=1){s.transition=null;$('home-curtain').style.opacity='0';tr.after?.();focus();}return;}s.actTime+=dt;s.roomTime+=dt;move(dt);if(s.transition)return;if(s.doorClosing>0){s.doorClosing-=dt;if(s.doorClosing<=0){s.doorOpen=false;s.doorWait=32;cue('door');showToast(s.room==='bedroom'?'纸边落定。门外的声音变轻了。':'那扇门，关上了。',4);refresh();}}if(s.doorWait>0){s.doorWait-=dt;if(s.doorWait<=0){s.doorOpen=true;if(s.act===3&&s.room==='bedroom')memories?.unlock('thisSide');cue('cloth');showToast('门把动了一下。有人拿着杯子，往厨房去了。',5);refresh();}}
if(s.room==='balcony'&&keys.has(' ')){balconyHold+=dt;if(balconyHold>2)memories?.unlock('balcony');}else balconyHold=0;
const idle=!pointer.active&&!stick.active&&!keys.size&&!s.dialogue;memoryIdle=idle?memoryIdle+dt:0;if(memoryIdle>45)memories?.unlock('still');if(s.dialogue){const d=s.dialogue;d.elapsed+=dt;const ln=d.lines[d.index];if(d.elapsed>Math.max(3,1.2+ln.text.length*.19))nextLine();}if(s.toastTime>0)s.toastTime-=dt;if(s.poemTime>0)s.poemTime-=dt;saveClock+=dt;if(saveClock>3){saveClock=0;save();}}
function dustArt(){const x=Math.round(dust.x),y=Math.round(dust.y);ctx.save();for(let i=0;i<s.trail.length;i+=2){const p=s.trail[i];ctx.fillStyle=`rgba(250,236,196,${.16*(i/s.trail.length)})`;ctx.fillRect(Math.round(p.x),Math.round(p.y),1,1);}ctx.fillStyle='rgba(250,238,199,.09)';ctx.fillRect(x-4,y-4,9,9);ctx.fillStyle=s.night?'#efdfb9':'#fff4d2';ctx.fillRect(x-1,y-1,3,3);ctx.fillStyle='#fff9e9';ctx.fillRect(x,y,1,1);if(s.gust>.3){ctx.fillStyle=`rgba(255,237,187,${s.gust*.5})`;ctx.fillRect(x-5,y,2,1);ctx.fillRect(x,y-5,1,2);}ctx.restore();}
function backgroundMotes(){ctx.save();for(let i=0;i<22;i++){const x=(i*113.3+s.world*(3+i%4))%768,y=66+(i*53.7+Math.sin(s.world*.17+i)*12)%300,light=s.room==='bedroom'?x<310:s.room==='balcony'||s.room==='living';ctx.fillStyle=light?`rgba(255,247,221,${s.night?.08:.18})`:'rgba(240,222,184,.06)';ctx.fillRect(Math.round(x),Math.round(y),1,1);}ctx.restore();}
function draw(){ctx.imageSmoothingEnabled=false;const action=s.action||((s.act===3&&s.doorWait<=0&&s.segment>0)?'away':s.act===0&&s.room==='bedroom'&&s.segment>1?'away':s.act===5&&s.segment>0?'away':'');let childRoom=segment()?.room||act().segments.at(-1).room;if(s.act===3&&s.segment===1)childRoom=s.doorWait>0||s.doorClosing>0?'bedroom':'kitchen';const childPresent=s.room===childRoom;const o={act:s.act,time:s.world,night:s.night,doorOpen:s.doorOpen,beat:s.beat,action:s.room==='bedroom'&&!childPresent?'away':action,childPresent,visited:s.visited};if(s.room==='bedroom')drawBedroom(ctx,o);else drawCommonRoom(ctx,s.room,o);backgroundMotes();if(s.started)dustArt();$('home-act-card').classList.toggle('visible',s.started&&s.actTime>.7&&s.actTime<6&&!s.transition&&!s.dialogue&&!s.map&&!s.menu&&!s.paused);const d=s.dialogue,visible=d&&d.room===s.room&&Math.hypot(dust.x-d.x,dust.y-d.y)<310;$('home-caption').classList.toggle('visible',!!visible&&!s.transition&&!s.menu);$('home-next').disabled=!visible;$('home-caption').classList.toggle('high',!!d&&d.y>330);if(visible){$('home-speaker').textContent=d.lines[d.index].speaker||'';$('home-line').textContent=d.lines[d.index].text;}$('home-room-toast').classList.toggle('visible',s.toastTime>0&&!s.dialogue&&!s.transition&&!s.map&&!s.menu&&!s.paused);$('home-poem').classList.toggle('visible',s.poemTime>0&&!s.dialogue&&!s.transition&&!s.map&&!s.menu&&!s.paused);refreshHotspots();}
function frame(now){const dt=Math.min(.045,(now-last)/1000);last=now;update(dt);draw();audio?.update(s.room,s.world,{muted:s.muted,quiet:!s.started||s.paused||s.map||s.menu,night:s.night,gust:s.gust,act:s.act,dialogue:!!s.dialogue,doorOpen:s.doorOpen,completed:s.completed,transition:!!s.transition,progress:s.segment/act().segments.length});requestAnimationFrame(frame);}
$('home-start').addEventListener('click',()=>start());$('home-continue').hidden=!saved;$('home-continue').addEventListener('click',()=>start(true));$('home-next').addEventListener('click',()=>{nextLine();focus();});$('home-interact').addEventListener('click',interact);
$('home-pause').addEventListener('click',()=>{if(s.map)setMap(false);setPause(!s.paused);});$('home-resume').addEventListener('click',()=>setPause(false));$('home-map-button').addEventListener('click',()=>{if(s.paused)setPause(false);setMap(!s.map);});$('home-map-close').addEventListener('click',()=>setMap(false));$('home-chapters').addEventListener('click',()=>setChapterMenu(true));$('home-chapter-close').addEventListener('click',()=>setChapterMenu(false));$('home-chapter-stay').addEventListener('click',()=>setChapterMenu(false));$('home-chapter-menu').addEventListener('click',e=>{if(e.target===$('home-chapter-menu'))setChapterMenu(false);});$('home-restart').addEventListener('click',()=>{setPause(false);s.replaying=false;s.replayMain=null;transition(()=>changeAct(0),ACTS[0].title,1.8);});
$('home-sound').addEventListener('click',()=>{s.muted=!s.muted;sound();refresh();save();});$('home-fullscreen').addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else{await document.documentElement.requestFullscreen();screen.orientation?.lock?.('landscape').catch(()=>{});}}catch{}focus();});$('home-stay').addEventListener('click',()=>{$('home-ending').hidden=true;refresh();focus();});$('home-revisit').addEventListener('click',()=>{$('home-ending').hidden=true;setPause(true);});
window.addEventListener('keydown',e=>{const k=e.key.length===1?e.key.toLowerCase():e.key;if(s.menu){if(k==='Escape'){e.preventDefault();if(!e.repeat)setChapterMenu(false);}return;}if(!s.started)return;if(k==='Escape'){e.preventDefault();if(e.repeat)return;if(s.map)setMap(false);else setPause(!s.paused);return;}if(k==='m'){if(!e.repeat){s.muted=!s.muted;sound();refresh();save();}return;}if(k==='Tab'||!playing())return;if(k==='e'||k==='Enter'){if(!e.repeat&&!(e.target instanceof HTMLButtonElement)){e.preventDefault();interact();}return;}if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','w','a','s','d',' '].includes(k)){if(k===' '&&e.target instanceof HTMLButtonElement)return;e.preventDefault();keys.add(k);}});
window.addEventListener('keyup',e=>keys.delete(e.key.length===1?e.key.toLowerCase():e.key));window.addEventListener('blur',clearInput);document.addEventListener('visibilitychange',()=>{if(document.hidden&&s.started&&!s.paused&&!s.map&&$('home-ending').hidden)setPause(true);syncAudio();});
window.addEventListener('pagehide',e=>{audio?.setPaused(true);if(!e.persisted){audio?.dispose();audio=null;}});
window.addEventListener('pageshow',()=>syncAudio());
function pointerPoint(e){const r=canvas.getBoundingClientRect();pointer.x=(e.clientX-r.left)/r.width*W;pointer.y=(e.clientY-r.top)/r.height*H;}
canvas.addEventListener('pointerdown',e=>{if(!playing()||pointer.active)return;pointer.active=true;pointer.id=e.pointerId;s.auto=null;s.route=[];pointerPoint(e);canvas.setPointerCapture(e.pointerId);focus();});canvas.addEventListener('pointermove',e=>{if(pointer.active&&pointer.id===e.pointerId)pointerPoint(e);});for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,e=>{if(pointer.id===e.pointerId){pointer.active=false;pointer.id=null;}});
const stickNode=$('home-stick');function track(e){const r=stickNode.getBoundingClientRect(),lim=r.width*.27;let x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2;const dist=Math.hypot(x,y);if(dist>lim){x*=lim/dist;y*=lim/dist;}stick.x=x/lim;stick.y=y/lim;stick.mag=Math.min(1,dist/lim);$('home-stick-knob').style.transform=`translate(${x}px,${y}px)`;}
stickNode.addEventListener('pointerdown',e=>{if(!playing()||stick.active)return;e.preventDefault();stick.active=true;stick.id=e.pointerId;stickNode.classList.add('engaged');stickNode.setPointerCapture(e.pointerId);track(e);});stickNode.addEventListener('pointermove',e=>{if(stick.active&&stick.id===e.pointerId)track(e);});for(const event of ['pointerup','pointercancel','lostpointercapture'])stickNode.addEventListener(event,e=>{if(stick.id===e.pointerId){stick.active=false;stick.id=null;stick.x=stick.y=stick.mag=0;stickNode.classList.remove('engaged');$('home-stick-knob').style.transform='';}});
$('home-gust').addEventListener('pointerdown',e=>{if(!playing())return;e.preventDefault();keys.add(' ');$('home-gust').setPointerCapture(e.pointerId);});for(const event of ['pointerup','pointercancel','lostpointercapture'])$('home-gust').addEventListener(event,()=>keys.delete(' '));
let memoryWasPlaying=false;
memories=PREVIEW?null:initMemories({
  isMuted:()=>s.muted,
  playChime:()=>audio?.music?.accent(),
  onOpen(){memoryWasPlaying=s.started&&!s.paused&&!s.map&&!s.menu&&$('home-ending').hidden;if(memoryWasPlaying)setPause(true);},
  onClose(){if(memoryWasPlaying){memoryWasPlaying=false;setPause(false);return false;}}
});
// Read-only diagnostics; the game provides no debug controls.
window.__dustHome={snapshot:()=>({act:s.act,room:s.room,segment:s.segment,night:s.night,doorOpen:s.doorOpen,doorWait:s.doorWait,paused:s.paused,transition:!!s.transition,dialogue:s.dialogue?.lines[s.dialogue.index]?.text||null,position:{x:dust.x,y:dust.y},support:dust.support,velocity:{x:dust.vx,y:dust.vy},targets:currentTargets(),unlocked:s.unlocked,completed:s.completed,replaying:s.replaying,preview:PREVIEW,awaitingNight:s.awaitingNight,audio:audio?.snapshot?.()??null}),rooms:()=>rooms.slice()};
const previewAct=Number(q.get('act'));if(q.has('act')&&Number.isInteger(previewAct)&&previewAct>=1&&previewAct<=6){s.unlocked=previewAct-1;start();changeAct(previewAct-1);const r=q.get('room');if(rooms.includes(r)){s.room=r;s.birth=0;Object.assign(dust,anchors(r)?.focus||{x:380,y:260},{support:null});refresh();}}
refresh();requestAnimationFrame(frame);
