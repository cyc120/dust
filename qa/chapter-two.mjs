import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
const BASE_URL = (process.env.BASE_URL || 'http://127.0.0.1:4182').replace(/\/$/, '');
const CDP_URL = (process.env.CDP_URL || 'http://127.0.0.1:9245').replace(/\/$/, '');
const artifacts = process.env.ARTIFACT_DIR || fileURLToPath(new URL('./artifacts/', import.meta.url));
await fs.mkdir(artifacts, { recursive: true });
const artifactPath = name => join(artifacts, name);
// A separate window prevents other audit tabs from pausing this game's clock.
const browserInfo=await(await fetch(CDP_URL+'/json/version')).json();
const browserSocket=new WebSocket(browserInfo.webSocketDebuggerUrl);
await new Promise((resolve,reject)=>{browserSocket.onopen=resolve;browserSocket.onerror=reject;});
const browserContextId=await new Promise((resolve,reject)=>{
  browserSocket.onmessage=event=>{const message=JSON.parse(event.data);if(message.id===1)message.error?reject(Error(JSON.stringify(message.error))):resolve(message.result.browserContextId);};
  browserSocket.send(JSON.stringify({id:1,method:'Target.createBrowserContext'}));
});
const targetId=await new Promise((resolve,reject)=>{
  browserSocket.onmessage=event=>{const message=JSON.parse(event.data);if(message.id===2)message.error?reject(Error(JSON.stringify(message.error))):resolve(message.result.targetId);};
  browserSocket.send(JSON.stringify({id:2,method:'Target.createTarget',params:{url:'about:blank#chapter-two-audit',newWindow:true,browserContextId}}));
});
const target=(await(await fetch(CDP_URL+'/json/list')).json()).find(item=>item.id===targetId);
const ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise((r,j)=>{ws.addEventListener('open',r,{once:true});ws.addEventListener('error',j,{once:true});});
let id=0;const pending=new Map(),errors=[],checks=[];const keepAlive=setInterval(()=>{},1000);ws.addEventListener('close',()=>{for(const p of pending.values())p.reject(new Error('CDP target closed'));pending.clear();clearInterval(keepAlive);});
ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id){const p=pending.get(m.id);if(p){pending.delete(m.id);m.error?p.reject(new Error(JSON.stringify(m.error))):p.resolve(m.result);}}else if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);});
const cmd=(method,params={})=>new Promise((resolve,reject)=>{const n=++id;pending.set(n,{resolve,reject});ws.send(JSON.stringify({id:n,method,params}));});
const evaluate=async expression=>{const r=await cmd('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw new Error(r.exceptionDetails.exception?.description||JSON.stringify(r.exceptionDetails));return r.result.value;};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const state=()=>evaluate('window.__dustHome?.snapshot()');
async function waitFor(test,label,timeout=18000){const start=Date.now();while(Date.now()-start<timeout){const s=await state();if(s&&test(s))return s;await sleep(100);}throw new Error('Timeout: '+label+' '+JSON.stringify(await state()));}
const click=selector=>evaluate(`document.querySelector(${JSON.stringify(selector)})?.click()`);
let navigationSequence=0;
async function navigate(url){
  const destination=new URL(url);destination.searchParams.set('qaAudit',String(++navigationSequence));
  await cmd('Page.navigate',{url:destination.href});await cmd('Page.bringToFront');
  for(let i=0;i<100;i++){
    try{if(await evaluate(`location.href===${JSON.stringify(destination.href)}&&document.readyState==='complete'&&!!window.__dustHome`))return;}catch{}
    await sleep(50);
  }
  throw new Error('Chapter-two page did not initialize');
}
async function room(name){let s=await state();if(s.room===name)return;await click('#home-map-button');await click('.map-'+name);await waitFor(x=>x.room===name&&!x.transition,'room '+name);}
async function lines(){for(let n=0;n<20;n++){const s=await state();if(!s.dialogue)return;await click('#home-next');await sleep(70);}throw new Error('Dialogue did not finish');}
async function segment(roomName){await room(roomName);await sleep(150);const index=(await state()).segment;await waitFor(async()=>true,'idle');const start=Date.now();while(!await evaluate('!!document.querySelector(".home-hotspot.story")')){if(Date.now()-start>8000)throw new Error('No story hotspot');await sleep(100);}await click('.home-hotspot.story');await waitFor(x=>!!x.dialogue,'begin dialogue');await lines();await waitFor(x=>x.segment===index+1,'finish segment');checks.push({type:'segment',...(await state())});console.log('Segment',checks.at(-1).act+1,checks.at(-1).segment);await fs.writeFile(artifactPath('dust-chapter-two-qa-progress.json'),JSON.stringify({checks,errors},null,2));}
async function rest(){if(!['bedroom','hall','living'].includes((await state()).room))await room('living');await click('.home-hotspot.rest');await waitFor(x=>x.transition||x.completed,'rest begins');await waitFor(x=>!x.transition,'rest finishes');}
async function screenshot(path){const r=await cmd('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});await fs.writeFile(path,Buffer.from(r.data,'base64'));}
let final=null,failure=null;
try{
await cmd('Runtime.enable');await cmd('Page.enable');
await cmd('Emulation.setFocusEmulationEnabled',{enabled:true});
await cmd('Page.addScriptToEvaluateOnNewDocument',{source:'{const native=requestAnimationFrame;window.requestAnimationFrame=fn=>native(t=>fn(t*8));}'});
await cmd('Emulation.setDeviceMetricsOverride',{width:1440,height:1050,deviceScaleFactor:1,mobile:false});
await navigate(BASE_URL+'/chapter-two.html');await evaluate('localStorage.removeItem("dust.chapter.two.v1")');await navigate(BASE_URL+'/chapter-two.html');await click('#home-start');await sleep(2500);
await screenshot(artifactPath('dust-chapter-two-bedroom.png'));
await segment('bedroom');await segment('bedroom');await segment('living');
for(const r of ['kitchen','balcony','parents','bath']){await room(r);checks.push({type:'visit',room:r});if(r==='kitchen'||r==='balcony')await screenshot(artifactPath('dust-chapter-two-'+r+'.png'));}
await room('living');await rest();await waitFor(x=>x.act===1,'second act');
await segment('bedroom');await segment('balcony');await rest();if(!(await state()).night)throw new Error('Night transition failed');await segment('living');await rest();
await waitFor(x=>x.act===2,'third act');await segment('bedroom');await segment('hall');await segment('living');await rest();
await waitFor(x=>x.act===3,'fourth act');await segment('bedroom');await waitFor(x=>!x.doorOpen,'door closes');
const before=await state();await click('#home-pause');await sleep(500);const paused=await state();if(!paused.paused)throw new Error('Pause failed');await click('#home-resume');checks.push({type:'pause',doorWaitDelta:Math.abs(before.doorWait-paused.doorWait)});
await waitFor(x=>x.doorOpen,'door reopens',17000);await segment('hall');await segment('kitchen');await rest();
await waitFor(x=>x.act===4,'fifth act');await segment('living');await rest();await segment('kitchen');await segment('kitchen');await room('kitchen');await screenshot(artifactPath('dust-chapter-two-night.png'));await rest();
await waitFor(x=>x.act===5,'sixth act');await segment('bedroom');await segment('living');await segment('balcony');await rest();
if(!(await state()).completed)throw new Error('Ending failed');checks.push({type:'complete',...(await state())});
await click('#home-stay');await click('#home-pause');await screenshot(artifactPath('dust-chapter-two-pause.png'));await click('#home-resume');
const mainSave=await evaluate('JSON.parse(localStorage.getItem("dust.chapter.two.v1"))');
await click('#home-pause');await click('#home-act-list button');await waitFor(x=>x.act===0&&x.replaying&&!x.transition,'revisit');
const duringReplay=await evaluate('JSON.parse(localStorage.getItem("dust.chapter.two.v1"))');
if(JSON.stringify(mainSave)!==JSON.stringify(duringReplay))throw new Error('Revisit overwrote the main progress');
checks.push({type:'revisit-preserves-main',act:duringReplay.act,completed:duringReplay.completed});
await cmd('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});await cmd('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
await click('#home-pause');
const returnPoint=await evaluate('(()=>{const e=document.getElementById("home-return-main");e.scrollIntoView({block:"nearest"});const r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;return{x,y,hit:document.elementFromPoint(x,y)?.id};})()');
if(returnPoint.hit!=='home-return-main')throw new Error('Return-to-main button is obscured on mobile');
await cmd('Input.dispatchMouseEvent',{type:'mousePressed',x:returnPoint.x,y:returnPoint.y,button:'left',clickCount:1});await cmd('Input.dispatchMouseEvent',{type:'mouseReleased',x:returnPoint.x,y:returnPoint.y,button:'left',clickCount:1});
await waitFor(x=>x.act===5&&x.completed&&!x.replaying&&!x.transition,'return to completed main');
if(!await evaluate('!document.getElementById("home-ending").hidden'))throw new Error('Returned ending is hidden');
checks.push({type:'mobile-return-main',passed:true});
await navigate(BASE_URL+'/chapter-two.html');await click('#home-continue');await waitFor(x=>x.completed,'resume completed save');
if(!await evaluate('!document.getElementById("home-ending").hidden'))throw new Error('Reloaded ending is hidden');
checks.push({type:'reload-completed',passed:true});
await cmd('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});await cmd('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});await navigate(BASE_URL+'/chapter-two.html?act=1');await sleep(2000);await screenshot(artifactPath('dust-chapter-two-mobile.png'));
checks.push(await evaluate('({type:"layout",innerWidth,scrollWidth:document.documentElement.scrollWidth,canvas:document.getElementById("home-world").getBoundingClientRect().toJSON()})'));
const afterPreview=await evaluate('JSON.parse(localStorage.getItem("dust.chapter.two.v1"))');
if(afterPreview.act!==5||!afterPreview.completed)throw new Error('Preview overwrote completed main progress');
checks.push({type:'preview-preserves-main',passed:true});
if(errors.length)throw new Error('Browser runtime exceptions');
final=await state();
}catch(error){failure=error.stack;final=await state().catch(()=>null);process.exitCode=1;}
finally{
await fs.writeFile(artifactPath('dust-chapter-two-qa.json'),JSON.stringify({checks,errors,final,failure},null,2));console.log(JSON.stringify({passed:checks.length,errors,final,failure},null,2));clearInterval(keepAlive);ws.close();
await new Promise(resolve=>{browserSocket.onmessage=event=>{if(JSON.parse(event.data).id===3)resolve();};browserSocket.send(JSON.stringify({id:3,method:'Target.disposeBrowserContext',params:{browserContextId}}));});browserSocket.close();
}
