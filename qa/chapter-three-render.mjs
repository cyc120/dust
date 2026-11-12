// Render actual shipped scene functions and verify contact anchors in Chrome.
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const BASE=(process.env.BASE_URL||'http://127.0.0.1:4186').replace(/\/$/,'');
const CDP=(process.env.CDP_URL||'http://127.0.0.1:9256').replace(/\/$/,'');
const dir=fileURLToPath(new URL('./artifacts/ch3-continuity-20261112/',import.meta.url));
await fs.mkdir(dir,{recursive:true});
const target=await(await fetch(`${CDP}/json/new?about:blank%23chapter-three-render`,{method:'PUT'})).json();
const ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);let id=0;const pending=new Map();
ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){const p=pending.get(m.id);if(p){pending.delete(m.id);m.error?p.reject(Error(JSON.stringify(m.error))):p.resolve(m.result);}}};
const call=(method,params={})=>new Promise((resolve,reject)=>{const n=++id;pending.set(n,{resolve,reject});ws.send(JSON.stringify({id:n,method,params}));});
const evaluate=async expression=>{const r=await call('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;};
try{
 await call('Page.enable');await call('Runtime.enable');await call('Page.navigate',{url:BASE+'/chapter-three.html?act=1&qa=1'});
 for(let n=0;n<80;n++){try{if(await evaluate('location.origin==='+JSON.stringify(BASE)+'&&document.readyState==="complete"'))break;}catch{}await new Promise(r=>setTimeout(r,50));}
 const result=await evaluate(`(async()=>{
  const [{drawThreeScene},{DORM,HOME,ANCHORS,CONTACTS},{characterPose}]=await Promise.all([import('./chapter-three-scenes.js?v=chapter-three-continuity-20261112'),import('./chapter-three-geometry.js?v=chapter-three-continuity-20261112'),import('./chapter-three-figures.js?v=chapter-three-continuity-20261112')]);
  const checks=[];const verify=(name,condition,details)=>{checks.push({name,passed:!!condition,details});};
  const pose=characterPose({x:DORM.person.x,floorY:DORM.chair.floor,height:DORM.person.height,pose:'write',seatY:DORM.chair.seat,deskY:DORM.desk.top});
  verify('髋部在椅面上方0—3px',pose.hip.y<=DORM.chair.seat&&DORM.chair.seat-pose.hip.y<=3,{hip:pose.hip,seat:DORM.chair.seat});
  verify('人物与椅子共用脚底地面',pose.floor===DORM.chair.floor,{person:pose.floor,chair:DORM.chair.floor});
  verify('坐姿双手位于桌面上方',pose.nearHand.y<DORM.desk.top&&pose.farHand.y<DORM.desk.top,{near:pose.nearHand,far:pose.farHand,desk:DORM.desk.top});
  verify('四个独立上床下桌床位',DORM.units.length===4&&new Set(DORM.units.map(u=>u.id)).size===4,DORM.units);
  const bedHeight=(DORM.units[0].floor-DORM.units[0].mattressY)/DORM.units[0].scale;
  for(const u of DORM.units)verify('床垫与成人同尺度且远近一致：'+u.id,Math.abs((u.floor-u.mattressY)/u.scale-bedHeight)<2&&Math.abs(bedHeight-DORM.person.height)<8,{height:(u.floor-u.mattressY)/u.scale,adult:DORM.person.height});
  const poseCases=[
    {name:'站立',x:450,floorY:414,height:214},
    {name:'写字',x:158,floorY:418,height:212,pose:'write',seatY:365,deskY:318},
    {name:'打包',x:423,floorY:414,height:214,pose:'sit',seatY:365,deskY:338,nearHand:{x:408,y:335},farHand:{x:375,y:335}},
    {name:'递床单',x:270,floorY:418,height:212,nearHand:{x:270,y:273},farHand:{x:243,y:274}},
    {name:'调灯',x:158,floorY:418,height:212,pose:'write',seatY:365,deskY:318,farHand:{x:87,y:281}},
    {name:'扶杯',x:158,floorY:418,height:212,pose:'write',seatY:365,deskY:318,nearHand:{x:203,y:306}}
  ];
  for(const item of poseCases){const p=characterPose(item),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);for(const[side,a,b,d]of[['左',p.left,p.leftElbow,p.farHand],['右',p.right,p.rightElbow,p.nearHand]])verify(item.name+side+'手臂保持肢段长度',Math.abs(dist(a,b)-p.armLengths.upper)<.1&&Math.abs(dist(b,d)-p.armLengths.fore)<.1,{upper:dist(a,b),fore:dist(b,d),expected:p.armLengths});verify(item.name+'接触目标可达',!p.constrained.near&&!p.constrained.far,p.constrained);}
  for(const [act,points]of ANCHORS.entries())for(const[id,p]of Object.entries(points))verify('第'+(act+1)+'幕锚点在画布内：'+id,Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=0&&p.x<=768&&p.y>=0&&p.y<=432,p);
  const cases=[...Array.from({length:6},(_,i)=>({name:'scene-act'+(i+1),act:i,phase:i===0||i===3?'night':'morning',scene:{},gazeTime:i===1?45:0})),
   {name:'home-morning',act:0,phase:'morning',scene:{morning:true,packed:true}},
   {name:'dorm-lamp-adjusted',act:3,phase:'night',scene:{lampAdjusted:true}},
   {name:'dorm-morning',act:3,phase:'morning',scene:{}},
   {name:'dorm-call-computer-closed',act:4,phase:'evening',scene:{assignmentSent:true,laptopClosed:true,laptopOpen:false,callActive:true},action:'phone'},
   {name:'dorm-weekend',act:3,phase:'weekend',scene:{doorOpened:true,lampAdjusted:true}},
   {name:'dorm-away-for-meal',act:4,phase:'evening',scene:{leavingForMeal:true,mealCollected:false}},
   {name:'dorm-left',act:5,phase:'morning',scene:{leaving:true,umbrellaTaken:true,keysTogether:true}},
   {name:'sunrise-start',act:1,gazeTime:0,scene:{}},{name:'sunrise-later',act:1,gazeTime:65,scene:{}},
   ...['station','train','arrival','bus','checkin','stairs'].map(scene=>({name:'travel-'+scene,act:1,kind:'panel',scene:{panel:{scene}}}))];
  const images=[];
  for(const item of cases){const c=document.createElement('canvas');c.width=768;c.height=432;const ctx=c.getContext('2d');ctx.fillStyle='#25241d';ctx.fillRect(0,0,768,432);drawThreeScene(ctx,item.act,{time:7,actTime:20,...item});const pixels=ctx.getImageData(0,0,768,432).data;const colors=new Set();for(let i=0;i<pixels.length;i+=196)colors.add(pixels[i]+','+pixels[i+1]+','+pixels[i+2]);verify('实际绘图：'+item.name,colors.size>15,{colors:colors.size});images.push({name:item.name,data:c.toDataURL('image/png').split(',')[1]});}
  return{checks,images,contacts:CONTACTS};
 })()`);
 for(const im of result.images)await fs.writeFile(`${dir}${im.name}.png`,Buffer.from(im.data,'base64'));
 delete result.images;await fs.writeFile(`${dir}render-report.json`,JSON.stringify(result,null,2));
 const failed=result.checks.filter(c=>!c.passed);console.log(JSON.stringify({passed:result.checks.length-failed.length,failed,report:`${dir}render-report.json`},null,2));if(failed.length)process.exitCode=1;
}finally{ws.close();await fetch(`${CDP}/json/close/${target.id}`).catch(()=>{});}
