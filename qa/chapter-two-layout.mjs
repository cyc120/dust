import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
const BASE_URL = (process.env.BASE_URL || 'http://127.0.0.1:4182').replace(/\/$/, '');
const CDP_URL = (process.env.CDP_URL || 'http://127.0.0.1:9245').replace(/\/$/, '');
const artifacts = process.env.ARTIFACT_DIR || fileURLToPath(new URL('./artifacts/', import.meta.url));
await fs.mkdir(artifacts, { recursive: true });
const artifactPath = name => join(artifacts, name);
const browserInfo=await(await fetch(CDP_URL+'/json/version')).json();
const browserSocket=new WebSocket(browserInfo.webSocketDebuggerUrl);await new Promise(r=>browserSocket.onopen=r);
const targetId=await new Promise((resolve,reject)=>{browserSocket.onmessage=event=>{const message=JSON.parse(event.data);if(message.id===1)message.error?reject(Error(JSON.stringify(message.error))):resolve(message.result.targetId);};browserSocket.send(JSON.stringify({id:1,method:'Target.createTarget',params:{url:'about:blank#chapter-two-layout',newWindow:true}}));});
browserSocket.close();
const target=(await(await fetch(CDP_URL+'/json/list')).json()).find(item=>item.id===targetId);
const w=new WebSocket(target.webSocketDebuggerUrl);await new Promise(r=>w.onopen=r);let id=0;const pending=new Map(),errors=[];w.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){const p=pending.get(m.id);if(p){pending.delete(m.id);m.error?p.j(m.error):p.r(m.result);}}else if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.text);};
const c=(method,params={})=>new Promise((r,j)=>{const n=++id;pending.set(n,{r,j});w.send(JSON.stringify({id:n,method,params}));});
const e=async expression=>{const r=await c('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw new Error(JSON.stringify(r.exceptionDetails));return r.result.value;};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
await c('Runtime.enable');await c('Page.enable');await c('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
const checks=[];
try{
for(const [width,height,name]of[[390,844,'mobile'],[844,390,'landscape']]){
 await c('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:true});await c('Page.navigate',{url:BASE_URL+'/chapter-two.html?act=1'});await c('Page.bringToFront');await sleep(1700);
 const layout=await e(`({width:innerWidth,scrollWidth:document.documentElement.scrollWidth,coarse:matchMedia('(pointer:coarse)').matches,touch:getComputedStyle(document.getElementById('home-touch')).display,buttons:[...document.querySelectorAll('.home-experience .actions button')].map(x=>({id:x.id,width:x.getBoundingClientRect().width,height:x.getBoundingClientRect().height,display:getComputedStyle(x).display}))})`);
 layout.passed=layout.scrollWidth<=layout.width&&layout.touch!=='none'&&layout.buttons.filter(button=>button.display!=='none').every(button=>button.width>=43.9&&button.height>=43.9);checks.push(layout);
 if(!layout.passed)throw new Error('Mobile layout failed: '+JSON.stringify(layout));
 const shot=await c('Page.captureScreenshot',{format:'png'});await fs.writeFile(artifactPath('dust-chapter-two-layout-'+name+'.png'),Buffer.from(shot.data,'base64'));
}
await c('Emulation.setTouchEmulationEnabled',{enabled:false});await c('Emulation.setDeviceMetricsOverride',{width:1440,height:1050,deviceScaleFactor:1,mobile:false});await c('Page.navigate',{url:BASE_URL+'/index.html'});await sleep(1400);const entry=await e(`({firstChapter:document.title,chapterTwoLink:document.querySelector('.chapter-two-entry').getAttribute('href'),canvas:!!document.getElementById('world')})`);entry.passed=entry.chapterTwoLink==='./chapter-two.html'&&entry.canvas;checks.push(entry);if(!entry.passed)throw new Error('Chapter-two entry failed');
if(errors.length)throw new Error('Browser runtime exceptions');
}catch(error){errors.push(error.message);process.exitCode=1;}
finally{console.log(JSON.stringify({checks,errors},null,2));await fs.writeFile(artifactPath('dust-chapter-two-layout.json'),JSON.stringify({checks,errors},null,2));w.close();await fetch(CDP_URL+'/json/close/'+target.id).catch(()=>{});}
