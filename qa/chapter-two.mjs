import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
const BASE_URL = (process.env.BASE_URL || 'http://127.0.0.1:4182').replace(/\/$/, '');
const CDP_URL = (process.env.CDP_URL || 'http://127.0.0.1:9245').replace(/\/$/, '');
const artifacts = fileURLToPath(new URL('./artifacts/', import.meta.url));
await fs.mkdir(artifacts, { recursive: true });
const artifactPath = name => join(artifacts, name);
const targets=await (await fetch(CDP_URL+'/json/list')).json();
const target=await (await fetch(CDP_URL+'/json/new?about:blank%23root-game-qa',{method:'PUT'})).json();
const ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise((r,j)=>{ws.addEventListener('open',r,{once:true});ws.addEventListener('error',j,{once:true});});
let id=0;const pending=new Map(),errors=[],checks=[];const keepAlive=setInterval(()=>{},1000);ws.addEventListener('close',()=>{for(const p of pending.values())p.reject(new Error('CDP target closed'));pending.clear();clearInterval(keepAlive);});
ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id){const p=pending.get(m.id);if(p){pending.delete(m.id);m.error?p.reject(new Error(JSON.stringify(m.error))):p.resolve(m.result);}}else if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);});
const cmd=(method,params={})=>new Promise((resolve,reject)=>{const n=++id;pending.set(n,{resolve,reject});ws.send(JSON.stringify({id:n,method,params}));});
const evaluate=async expression=>{const r=await cmd('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw new Error(r.exceptionDetails.exception?.description||JSON.stringify(r.exceptionDetails));return r.result.value;};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const state=()=>evaluate('window.__dustHome?.snapshot()');
async function waitFor(test,label,timeout=18000){const start=Date.now();while(Date.now()-start<timeout){const s=await state();if(s&&test(s))return s;await sleep(100);}throw new Error('Timeout: '+label+' '+JSON.stringify(await state()));}
const click=selector=>evaluate(`document.querySelector(${JSON.stringify(selector)})?.click()`);
async function navigate(url){await cmd('Page.navigate',{url});await waitFor(()=>true,'load');await cmd('Page.bringToFront');}
async function room(name){let s=await state();if(s.room===name)return;await click('#home-map-button');await click('.map-'+name);await waitFor(x=>x.room===name&&!x.transition,'room '+name);}
async function lines(){for(let n=0;n<20;n++){const s=await state();if(!s.dialogue)return;await click('#home-next');await sleep(70);}throw new Error('Dialogue did not finish');}
async function segment(roomName){await room(roomName);await sleep(150);const index=(await state()).segment;await waitFor(async()=>true,'idle');const start=Date.now();while(!await evaluate('!!document.querySelector(".home-hotspot.story")')){if(Date.now()-start>8000)throw new Error('No story hotspot');await sleep(100);}await click('.home-hotspot.story');await waitFor(x=>!!x.dialogue,'begin dialogue');await lines();await waitFor(x=>x.segment===index+1,'finish segment');checks.push({type:'segment',...(await state())});console.log('Segment',checks.at(-1).act+1,checks.at(-1).segment);await fs.writeFile(artifactPath('dust-chapter-two-qa-progress.json'),JSON.stringify({checks,errors},null,2));}
async function rest(){if(!['bedroom','hall','living'].includes((await state()).room))await room('living');await click('.home-hotspot.rest');await waitFor(x=>x.transition||x.completed,'rest begins');await waitFor(x=>!x.transition,'rest finishes');}
async function screenshot(path){const r=await cmd('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});await fs.writeFile(path,Buffer.from(r.data,'base64'));}
await cmd('Runtime.enable');await cmd('Page.enable');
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
await cmd('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});await cmd('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});await navigate(BASE_URL+'/chapter-two.html?act=1');await sleep(2000);await screenshot(artifactPath('dust-chapter-two-mobile.png'));
checks.push(await evaluate('({type:"layout",innerWidth,scrollWidth:document.documentElement.scrollWidth,canvas:document.getElementById("home-world").getBoundingClientRect().toJSON()})'));
await fs.writeFile(artifactPath('dust-chapter-two-qa.json'),JSON.stringify({checks,errors},null,2));console.log(JSON.stringify({passed:checks.length,errors,final:await state()},null,2));clearInterval(keepAlive);ws.close();
