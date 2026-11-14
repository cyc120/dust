// Uses a separate CDP browser. Test-only time advancement calls the same update
// loop as the game; normal pointer/keyboard events exercise the public controls.
// BASE_URL=http://127.0.0.1:4186 CDP_URL=http://127.0.0.1:9256 node qa/chapter-three-browser.mjs
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const BASE=(process.env.BASE_URL||'http://127.0.0.1:4186').replace(/\/$/,'');
const CDP=(process.env.CDP_URL||'http://127.0.0.1:9256').replace(/\/$/,'');
const dir = process.env.QA_OUTPUT_DIR
  ? process.env.QA_OUTPUT_DIR.replace(/\/$/, '') + '/'
  : fileURLToPath(new URL('./artifacts/ch3-continuity-20261112/',import.meta.url));
await fs.mkdir(dir,{recursive:true});
const report={checks:[],errors:[],screenshots:[],method:'Isolated Chrome profile; normal DOM input with QA-only clock advancement and positioning.'};
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const browserInfo=await(await fetch(`${CDP}/json/version`)).json();
const browserSocket=new WebSocket(browserInfo.webSocketDebuggerUrl);
await new Promise((resolve,reject)=>{browserSocket.onopen=resolve;browserSocket.onerror=reject;});
let browserSequence=0;const browserPending=new Map();
browserSocket.onmessage=event=>{const message=JSON.parse(event.data);const waiting=browserPending.get(message.id);if(waiting){browserPending.delete(message.id);message.error?waiting.reject(Error(JSON.stringify(message.error))):waiting.resolve(message.result);}};
const browserCall=(method,params={})=>new Promise((resolve,reject)=>{const id=++browserSequence;browserPending.set(id,{resolve,reject});browserSocket.send(JSON.stringify({id,method,params}));});
const {browserContextId}=await browserCall('Target.createBrowserContext');
const {targetId}=await browserCall('Target.createTarget',{url:'about:blank',browserContextId,newWindow:true});
const target=(await(await fetch(`${CDP}/json/list`)).json()).find(item=>item.id===targetId);
const socket=new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve,reject)=>{socket.onopen=resolve;socket.onerror=reject;});
let sequence=0;const pending=new Map();
socket.onmessage=event=>{const m=JSON.parse(event.data);if(m.id){const p=pending.get(m.id);if(p){pending.delete(m.id);clearTimeout(p.timer);m.error?p.reject(Error(JSON.stringify(m.error))):p.resolve(m.result);}}else if(m.method==='Runtime.exceptionThrown')report.errors.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);};
const call=(method,params={})=>new Promise((resolve,reject)=>{const id=++sequence;const timer=setTimeout(()=>{pending.delete(id);reject(Error('CDP timeout: '+method));},20000);pending.set(id,{resolve,reject,timer});socket.send(JSON.stringify({id,method,params}));});
const evaluate=async expression=>{const r=await call('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;};
const snapshot=()=>evaluate('window.__dustThree.snapshot()');
const tick=seconds=>evaluate(`window.__dustThree.advance(${seconds})`);
const check=(name,condition,details)=>{report.checks.push({name,passed:!!condition,details});if(!condition)throw Error(name+': '+JSON.stringify(details));};
async function navigate(query='?qa=1'){
  await call('Page.navigate',{url:`${BASE}/chapter-three.html${query}`});await call('Page.bringToFront');
  for(let i=0;i<100;i++){try{if(await evaluate('!!window.__dustThree?.advance')){await wait(100);return;}}catch{}await wait(50);}
  throw Error('Third chapter did not initialize with its QA clock');
}
async function screenshot(name){const r=await call('Page.captureScreenshot',{format:'png'});await fs.writeFile(`${dir}${name}.png`,Buffer.from(r.data,'base64'));report.screenshots.push(name+'.png');}
async function clickId(id){
  const p=await evaluate(`(()=>{const e=document.getElementById(${JSON.stringify(id)});if(!e||e.hidden||e.disabled)return null;e.scrollIntoView({block:'nearest'});const r=e.getBoundingClientRect();return r.width&&r.height?{x:r.x+r.width/2,y:r.y+r.height/2}:null;})()`);
  if(p){await call('Input.dispatchMouseEvent',{type:'mousePressed',x:p.x,y:p.y,button:'left',clickCount:1});await call('Input.dispatchMouseEvent',{type:'mouseReleased',x:p.x,y:p.y,button:'left',clickCount:1});}
  await wait(15);
}
async function key(key='e'){
  await evaluate('document.getElementById("home-world").focus()');
  await call('Input.dispatchKeyEvent',{type:'keyDown',key});await call('Input.dispatchKeyEvent',{type:'keyUp',key});await wait(10);
}
async function clickTarget(t){
  await evaluate(`window.__dustThree.warp(${t.x},${t.y})`);
  await tick(.05);
  const p=await evaluate(`(()=>{const b=[...document.querySelectorAll('.home-hotspot')].find(e=>e.getAttribute('aria-label')===${JSON.stringify(t.label)});if(!b)return null;const r=b.getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2,hit:document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('.home-hotspot')?.getAttribute('aria-label')};})()`);
  if(p){check('热点中心命中：'+t.label,p.hit===t.label,p);await call('Input.dispatchMouseEvent',{type:'mousePressed',x:p.x,y:p.y,button:'left',clickCount:1});await call('Input.dispatchMouseEvent',{type:'mouseReleased',x:p.x,y:p.y,button:'left',clickCount:1});}
  else await key();
  await tick(.3);
}
async function size(width,height,mobile){await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile});await call('Emulation.setTouchEmulationEnabled',{enabled:mobile,maxTouchPoints:1});}
try{
  await call('Runtime.enable');await call('Page.enable');await call('Network.enable');await call('Network.setCacheDisabled',{cacheDisabled:true});
  await call('Emulation.setFocusEmulationEnabled', { enabled: true });
  report.method += ' CDP focus emulation keeps the gameplay suite visible after reload; actual background output is checked by the audio suite.';
  await size(1440,1000,false);
  await navigate();await evaluate('localStorage.removeItem("dust.chapter.three.v1")');await navigate();await clickId('home-start');
  await wait(120);
  let initial=await snapshot();check('真实点击出发后音频解锁',initial.audio?.state==='running',initial.audio);
  await clickId('home-pause');const paused=await snapshot();await tick(3);
  check('暂停冻结剧情时钟',(await snapshot()).actTime===paused.actTime,{before:paused.actTime,after:(await snapshot()).actTime});
  check('暂停收声',(await snapshot()).audio?.paused===true,(await snapshot()).audio);
  await clickId('home-resume');
  check('字幕出现时收起幕标题',await evaluate('document.getElementById("home-caption").classList.contains("visible")&&!document.getElementById("home-act-card").classList.contains("visible")'));
  const entered=new Set();
  for(let n=0;n<850;n++){
    const s=await snapshot();
    if(!entered.has(s.act)){entered.add(s.act);report.checks.push({name:'首次游玩进入第'+(s.act+1)+'幕',passed:true,details:{phase:s.phase}});}
    if(s.ending)break;
    if(s.paused){await clickId('home-resume');continue;}
    if(s.transition){await tick(5);continue;}
    const gaze=await evaluate('!document.getElementById("home-gaze-end").hidden');
    if(gaze){await tick(65);await screenshot('first-person-sunrise');await clickId('home-gaze-end');await tick(.2);continue;}
    if(s.dialogue){await tick(3.2);await clickId('home-next');await tick(.1);continue;}
    const t=s.targets.find(t=>t.kind==='rest'||t.kind==='leave'||t.kind==='continue')||s.targets[0];
    if(t){await clickTarget(t);if(t.kind==='upcoming')await tick(2);}else await tick(2);
  }
  let s=await snapshot();check('首次游玩可完整结章',s.ending&&s.completed&&entered.size===6,s);
  const main=await evaluate('JSON.parse(localStorage.getItem("dust.chapter.three.v1"))');
  await screenshot('completed');
  await clickId('home-revisit');await evaluate('document.querySelector("#home-act-list button").click()');await tick(3);
  s=await snapshot();check('重访建立新的本幕播放进度',s.act===0&&!s.completed&&s.replaying,s);
  const duringReplay=await evaluate('JSON.parse(localStorage.getItem("dust.chapter.three.v1"))');
  check('重访保留主线继续位置',duringReplay.act===main.act&&duringReplay.completed===main.completed,{main,duringReplay});
  await screenshot('replay-act1');
  await clickId('home-pause');await size(390,844,true);await wait(60);
  await evaluate('sessionStorage.removeItem("dust.qa.return-pagehide");window.addEventListener("pagehide",()=>sessionStorage.setItem("dust.qa.return-pagehide","seen"),{once:true})');
  await clickId('home-return-main');await tick(.2);
  check('返回主线已进入转场', (await snapshot()).transition, await snapshot());
  await navigate();
  check('返回转场刷新触发真实pagehide',await evaluate('sessionStorage.getItem("dust.qa.return-pagehide")==="seen"'));
  const afterPagehide=await evaluate('JSON.parse(localStorage.getItem("dust.chapter.three.v1"))');
  check('返回转场前半刷新仍保存原主线',afterPagehide.act===main.act&&afterPagehide.completed===main.completed,{main,afterPagehide});
  await clickId('home-continue');s=await snapshot();
  check('返回转场刷新后继续原主线结尾',s.act===main.act&&s.completed&&s.ending&&!s.replaying,s);
  await screenshot('return-transition-reload');
  // Keep the ordinary return path covered as well as the interrupted return.
  await clickId('home-revisit');await evaluate('document.querySelector("#home-act-list button").click()');await tick(3);
  await clickId('home-pause');
  await clickId('home-return-main');await tick(3);s=await snapshot();
  check('竖屏暂停菜单可返回主线',!s.replaying&&s.act===5&&s.ending,s);
  await size(1440,1000,false);
  await navigate();await clickId('home-continue');s=await snapshot();
  check('刷新继续仍回正确结尾',s.act===5&&s.ending&&s.completed,s);
  await screenshot('resume-main-ending');

  for(const [width,height,mobile,name]of[[1440,1000,false,'desktop'],[390,844,true,'portrait'],[844,390,true,'landscape']]){
    await size(width,height,mobile);
    for(let act=1;act<=6;act++){
      await navigate(`?act=${act}&qa=1`);await tick(7);
      // Opening captions may be visible; close only actual displayed lines.
      for(let n=0;n<60&&(await snapshot()).dialogue;n++){await tick(3.2);await clickId('home-next');await tick(.05);}
      const layout=await evaluate(`(()=>{const r=document.getElementById('home-stage').getBoundingClientRect();const nodes=[...document.querySelectorAll('.home-hotspot')];return {width:innerWidth,scrollWidth:document.documentElement.scrollWidth,stage:{x:r.x,y:r.y,w:r.width,h:r.height},targets:nodes.map(b=>{const q=b.getBoundingClientRect();return {label:b.getAttribute('aria-label'),x:q.x,y:q.y,w:q.width,h:q.height,hit:document.elementFromPoint(q.x+q.width/2,q.y+q.height/2)?.closest('.home-hotspot')?.getAttribute('aria-label')};})};})()`);
      check(`${name} 第${act}幕无横向溢出`,layout.scrollWidth<=layout.width,layout);
      for(const t of layout.targets){check(`${name} 第${act}幕可分别选中${t.label}`,t.hit===t.label,t);if(mobile)check('触摸点击区不小于44px',t.w>=43.9&&t.h>=43.9,t);}
      await screenshot(`${name}-act${act}`);
    }
  }
  check('无浏览器脚本异常',report.errors.length===0,report.errors);
}catch(error){report.failure=error.stack;console.error(error.stack);process.exitCode=1;}
finally{
  await fs.writeFile(`${dir}browser-report.json`,JSON.stringify(report,null,2));
  console.log(JSON.stringify({passed:report.checks.filter(c=>c.passed).length,failed:report.checks.filter(c=>!c.passed).length,errors:report.errors.length,failure:report.failure||null,report:`${dir}browser-report.json`},null,2));
  socket.close();await fetch(`${CDP}/json/close/${target.id}`).catch(()=>{});await browserCall('Target.disposeBrowserContext',{browserContextId});browserSocket.close();
}
