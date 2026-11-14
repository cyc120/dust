// Real-movement walk through the dorm acts. Hotspots are clicked where they
// appear on screen; dust travels with the ordinary movement solver, so a rest
// point hidden behind a closed door reproduces as a stuck walk.
// BASE_URL=http://127.0.0.1:4186 CDP_URL=http://127.0.0.1:9256 node qa/chapter-three-walk.mjs
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const BASE=(process.env.BASE_URL||'http://127.0.0.1:4186').replace(/\/$/,'');
const CDP=(process.env.CDP_URL||'http://127.0.0.1:9256').replace(/\/$/,'');
const dir = process.env.QA_OUTPUT_DIR
  ? process.env.QA_OUTPUT_DIR.replace(/\/$/, '') + '/'
  : fileURLToPath(new URL('./artifacts/ch3-walk-20261113/',import.meta.url));
await fs.mkdir(dir,{recursive:true});
const report={checks:[],errors:[],screenshots:[],method:'Isolated Chrome profile; hotspots clicked on screen; dust moves without warp().'};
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
async function navigate(query){await call('Page.navigate',{url:`${BASE}/chapter-three.html${query}`});await call('Page.bringToFront');for(let i=0;i<120;i++){try{if(await evaluate('!!window.__dustThree?.advance')){await wait(120);return;}}catch{}await wait(50);}throw Error('chapter three did not initialize');}
async function screenshot(name){const r=await call('Page.captureScreenshot',{format:'png'});await fs.writeFile(`${dir}${name}.png`,Buffer.from(r.data,'base64'));report.screenshots.push(name+'.png');}
async function clickId(id){
  const p=await evaluate(`(()=>{const e=document.getElementById(${JSON.stringify(id)});if(!e||e.hidden||e.disabled)return null;const r=e.getBoundingClientRect();return r.width&&r.height?{x:r.x+r.width/2,y:r.y+r.height/2}:null;})()`);
  if(p){await call('Input.dispatchMouseEvent',{type:'mousePressed',x:p.x,y:p.y,button:'left',clickCount:1});await call('Input.dispatchMouseEvent',{type:'mouseReleased',x:p.x,y:p.y,button:'left',clickCount:1});}
  await wait(15);return !!p;
}
async function resumeIfPaused(){
  if((await snapshot()).paused){await clickId('home-resume');await tick(.2);return true;}
  return false;
}
async function clickHotspot(label){
  await resumeIfPaused();
  const p=await evaluate(`(()=>{const b=[...document.querySelectorAll('.home-hotspot')].find(e=>e.getAttribute('aria-label')===${JSON.stringify(label)});if(!b)return {missing:true};const r=b.getBoundingClientRect();const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('.home-hotspot');return {x:r.x+r.width/2,y:r.y+r.height/2,hit:hit?.getAttribute('aria-label')||null};})()`);
  check(`热点可点击：${label}`,!p.missing&&p.hit===label,p);
  await call('Input.dispatchMouseEvent',{type:'mousePressed',x:p.x,y:p.y,button:'left',clickCount:1});
  await call('Input.dispatchMouseEvent',{type:'mouseReleased',x:p.x,y:p.y,button:'left',clickCount:1});
  await tick(.1);
}
async function finishDialogue(max=40){
  for(let i=0;i<max;i++){
    if(await resumeIfPaused())continue;
    const s=await snapshot();
    if(!s.dialogue)return s;
    await tick(3.2);await clickId('home-next');await tick(.1);
  }
  throw Error('dialogue did not finish: '+JSON.stringify(await snapshot()));
}
async function waitForDialogue(maxSeconds=90){
  let spent=0;const track=[];
  while(spent<maxSeconds){
    if(await resumeIfPaused())continue;
    const s=await snapshot();
    if(s.dialogue)return {snapshot:s,spent,track};
    if(s.transition){await tick(1);spent+=1;continue;}
    await tick(.5);spent+=.5;
    track.push({t:+spent.toFixed(1),x:s.position.x,y:s.position.y});
  }
  throw Error('walk did not reach its beat in '+maxSeconds+'s: '+JSON.stringify({snapshot:await snapshot(),track:track.slice(-12)}));
}
try{
  await call('Runtime.enable');await call('Page.enable');await call('Network.enable');await call('Network.setCacheDisabled',{cacheDisabled:true});
  await call('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});

  await navigate('?act=4&qa=1');
  await tick(1.5);
  let s=await snapshot();
  check('第四幕从门框上沿启程',Math.hypot(s.position.x-736,s.position.y-93)<4,s.position);
  await screenshot('act4-start');

  for(const [label,key,name]of[
    ['台灯','act4:lamp','台灯'],
    ['邻桌的水杯','act4:cup','水杯'],
    ['窗前的小衣架','act4:rack','衣架'],
  ]){
    s=await snapshot();
    check(`第四幕出现${name}热点`,s.targets.some(t=>t.label===label),s.targets);
    await clickHotspot(label);
    const walked=await waitForDialogue();
    check(`真实移动可到达${name}`,walked.spent<60,walked.track);
    check(`${name}对话正确开始`,walked.snapshot.dialogue.key===key,walked.snapshot.dialogue);
    await finishDialogue();
  }

  s=await snapshot();
  const first=s.targets.find(t=>t.kind==='phaseRest');
  check('第四幕首个歇脚点落在书架顶端',first&&first.label==='书架顶端'&&first.x===237&&first.y===231,s.targets);
  await tick(.2);
  await screenshot('act4-shelf-hotspot');

  await clickHotspot('书架顶端');
  let walked=await waitForDialogue();
  check('真实移动可到达第一次歇脚点',walked.spent<60,walked.track);
  check('第一次歇脚播放闹钟',walked.snapshot.dialogue.key==='act4:alarm',walked.snapshot.dialogue);
  check('闹钟对话发生在书架顶端',Math.hypot(walked.snapshot.dialogue.x-237,walked.snapshot.dialogue.y-231)<2,{x:walked.snapshot.dialogue.x,y:walked.snapshot.dialogue.y});
  await screenshot('act4-alarm-rest');
  await finishDialogue();

  s=await snapshot();
  const second=s.targets.find(t=>t.kind==='phaseRest');
  check('第二次歇脚点仍是书架顶端',second&&second.label==='书架顶端'&&second.x===237&&second.y===231,s.targets);
  await clickHotspot('书架顶端');
  walked=await waitForDialogue();
  check('真实移动可到达第二次歇脚点',walked.spent<60,walked.track);
  check('第二次歇脚播放门边照应',walked.snapshot.dialogue.key==='act4:door',walked.snapshot.dialogue);
  check('门边对话从书架顶端听见',Math.hypot(walked.snapshot.dialogue.x-237,walked.snapshot.dialogue.y-231)<2,{x:walked.snapshot.dialogue.x,y:walked.snapshot.dialogue.y});
  await screenshot('act4-door-rest');
  await finishDialogue();

  s=await snapshot();
  check('门口之后门已打开',s.scene.doorOpened===true,s.scene);
  const rest=s.targets.find(t=>t.kind==='rest');
  check('第四幕收束点落在窗台内侧',rest&&rest.label==='窗台内侧'&&rest.x===340&&rest.y===153,s.targets);
  await clickHotspot('窗台内侧');
  for(let i=0;i<20;i++){await resumeIfPaused();await tick(1);if((await snapshot()).actId==='act5')break;}
  s=await snapshot();
  check('窗台歇息后自然进入第五幕',s.actId==='act5',s);
  check('第五幕从窗台内侧开始',Math.hypot(s.position.x-340,s.position.y-153)<2,s.position);
  await screenshot('act5-start');

  await navigate('?act=1&qa=1');
  await tick(1.5);
  for(const [label,key,name]of[
    ['箱子拐角','act1:suitcase','箱子'],
    ['床边的厚衣','act1:blanket','厚衣'],
    ['合上的箱子','act1:pack','合箱'],
  ]){
    s=await snapshot();
    check(`第一幕出现${name}热点`,s.targets.some(t=>t.label===label),s.targets);
    await clickHotspot(label);
    const walked=await waitForDialogue();
    check(`第一幕真实移动可到达${name}`,walked.spent<60,walked.track);
    check(`${name}对话正确开始`,walked.snapshot.dialogue.key===key,walked.snapshot.dialogue);
    await finishDialogue();
  }
  s=await snapshot();
  const morning=s.targets.find(t=>t.kind==='phaseRest');
  check('清晨歇脚点落在衣柜顶',morning&&morning.label==='衣柜顶'&&morning.x===35&&morning.y===94,s.targets);
  await clickHotspot('衣柜顶');
  walked=await waitForDialogue();
  check('第一幕真实移动可到达衣柜顶',walked.spent<60,walked.track);
  s=await snapshot();
  check('衣柜顶歇息播放清晨的灯',s.dialogue?.key==='act1:morning',s.dialogue);
  check('清晨对话发生在衣柜顶',Math.hypot(s.dialogue.x-35,s.dialogue.y-94)<2,{x:s.dialogue.x,y:s.dialogue.y});
  await screenshot('act1-wardrobe-rest');

  // The same walk, carried forward from the meadow to the chapter's ending.
  async function advanceToAct(id){
    for(let i=0;i<160;i++){
      if(await resumeIfPaused())continue;
      const next=await snapshot();
      if(next.actId===id&&!next.transition){await finishDialogue();await tick(1.2);return;}
      if(next.dialogue){await finishDialogue();continue;}
      await tick(1);
    }
    throw Error('did not reach '+id+': '+JSON.stringify(await snapshot()));
  }
  async function walkBeat(label,key,name){
    const before=await snapshot();
    check(`${name}热点出现`,before.targets.some(t=>t.label===label),{targets:before.targets,act:before.actId});
    await clickHotspot(label);
    const walked=await waitForDialogue();
    check(`${name}真实移动可达`,walked.spent<70,walked.track);
    if(key)check(`${name}对话正确开始`,walked.snapshot.dialogue.key===key,walked.snapshot.dialogue);
    else check(`${name}对话正确开始`,walked.snapshot.dialogue.kind==='leave',walked.snapshot.dialogue);
    await finishDialogue();
  }

  await navigate('?act=2&qa=1');
  await tick(1.5);
  for(const [label,key,name]of[
    ['草浪里的羊','act2:sheep','羊群'],
    ['缓坡上的牛','act2:cows','牛群'],
    ['远处看羊的人','act2:herder','看羊人'],
    ['东方天际','act2:sun','日出'],
  ])await walkBeat(label,key,name);

  s=await snapshot();
  check('日出后出现停留目标',s.targets.some(t=>t.kind==='heart'&&t.label==='再停留一会儿'),s.targets);
  await clickHotspot('再停留一会儿');
  for(let i=0;i<12;i++){await resumeIfPaused();await tick(9);if(await evaluate('!document.getElementById("home-gaze-end").hidden&&!document.getElementById("home-gaze-end").disabled'))break;}
  await clickId('home-gaze-end');
  await finishDialogue();
  s=await snapshot();
  check('日出停留已记下',s.heartSeen===true,s);
  await tick(8.5);
  await walkBeat('继续去大学',null,'继续去大学');
  await advanceToAct('act3');
  s=await snapshot();
  check('草原结束自然进入报到日',s.actId==='act3',s);

  for(const [label,key,name]of[
    ['门口的室友','act3:roommate','门口室友'],
    ['桌侧的插座','act3:outlet','桌侧插座'],
    ['床架横杆','act3:bunk','床架'],
    ['床边的视频','act3:call','床边视频'],
    ['有人等的门口','act3:meal','第一顿饭'],
  ])await walkBeat(label,key,name);
  s=await snapshot();
  const doorTop=s.targets.find(t=>t.kind==='rest');
  check('报到日收束在门框上沿',doorTop&&doorTop.label==='门框上沿'&&doorTop.x===736&&doorTop.y===93,s.targets);
  await clickHotspot('门框上沿');
  await advanceToAct('act4');
  s=await snapshot();
  check('门框上沿自然进入第四幕',s.actId==='act4',s);
  check('第四幕承接门框上沿的落点',Math.hypot(s.position.x-736,s.position.y-93)<12,s.position);
  await screenshot('act3-rest-to-act4');

  for(const [label,key,name]of[
    ['台灯','act4:lamp','台灯'],
    ['邻桌的水杯','act4:cup','水杯'],
    ['窗前的小衣架','act4:rack','衣架'],
    ['书架顶端','act4:alarm','书架闹钟'],
    ['书架顶端','act4:door','书架门边'],
  ])await walkBeat(label,key,name);
  s=await snapshot();
  check('第四幕收束点仍在窗台内侧',s.targets.some(t=>t.kind==='rest'&&t.label==='窗台内侧'&&t.x===340&&t.y===153),s.targets);
  await clickHotspot('窗台内侧');
  await advanceToAct('act5');
  s=await snapshot();
  check('窗台歇息自然进入雨夜',s.actId==='act5',s);
  check('雨夜承接窗台的落点',Math.hypot(s.position.x-340,s.position.y-153)<12,s.position);

  for(const [label,key,name]of[
    ['未干的外套','act5:coat','湿外套'],
    ['桌上的电脑','act5:laptop','电脑'],
    ['家里来电','act5:phone','家里来电'],
    ['没有马上结束的通话','act5:confide','说出烦心事'],
    ['点餐的手机','act5:meal','点餐'],
    ['取餐提醒','act5:takeout','取餐'],
    ['取回来的饭','act5:mealArrived','取饭回来'],
  ])await walkBeat(label,key,name);
  s=await snapshot();
  const shelfRest=s.targets.find(t=>t.kind==='rest');
  check('雨夜收束在书架顶端',shelfRest&&shelfRest.label==='书架顶端'&&shelfRest.x===235&&shelfRest.y===231,s.targets);
  await clickHotspot('书架顶端');
  await advanceToAct('act6');
  s=await snapshot();
  check('书架顶端自然进入最后一幕',s.actId==='act6',s);
  check('最后一幕承接书架的落点',Math.hypot(s.position.x-235,s.position.y-231)<12,s.position);
  await screenshot('act5-rest-to-act6');

  for(const [label,key,name]of[
    ['桌上的电话','act6:call','清晨电话'],
    ['说完的那件事','act6:result','说完的事'],
    ['同一个圈上的钥匙','act6:keys','两把钥匙'],
    ['门边的外套和伞','act6:coat','外套与伞'],
  ])await walkBeat(label,key,name);
  s=await snapshot();
  check('开着的房门热点落在门口',s.targets.some(t=>t.label==='开着的房门'&&t.x===700&&t.y===258),s.targets);
  await tick(.2);
  await screenshot('act6-door-hotspot');
  await walkBeat('开着的房门','act6:window','开着的房门');
  s=await snapshot();
  check('最后一幕收束在门口',s.targets.some(t=>t.kind==='leave'&&t.label==='门口'&&t.x===736&&t.y===271),s.targets);
  await clickHotspot('门口');
  const leaving=await waitForDialogue();
  check('门口离开对话开始',leaving.snapshot.dialogue.kind==='leave',leaving.snapshot.dialogue);
  await finishDialogue();
  for(let i=0;i<20;i++){await resumeIfPaused();await tick(1);if((await snapshot()).ending)break;}
  s=await snapshot();
  check('真实步行可以走到第三章结尾',s.ending&&s.completed,s);
  const endingText=await evaluate('document.getElementById("home-ending").innerText');
  check('结尾画面完整',endingText.includes('明天，还从这里出门。')&&endingText.includes('第 三 章'),endingText);
  await screenshot('ch3-real-walk-ending');

  check('无浏览器脚本异常',report.errors.length===0,report.errors);
}catch(error){report.failure=error.stack;console.error(error.stack);process.exitCode=1;}
finally{
  await fs.writeFile(`${dir}walk-report.json`,JSON.stringify(report,null,2));
  console.log(JSON.stringify({passed:report.checks.filter(c=>c.passed).length,failed:report.checks.filter(c=>!c.passed).length,errors:report.errors.length,failure:report.failure||null,report:`${dir}walk-report.json`},null,2));
  socket.close();await fetch(`${CDP}/json/close/${target.id}`).catch(()=>{});await browserCall('Target.disposeBrowserContext',{browserContextId});browserSocket.close();
}
