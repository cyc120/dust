// Chapter three: native square pixels, four individually owned bed/desks,
// joint-anchored figures, and a continuous first-person grassland sunrise.
import { rect, line, poly, disc, PEOPLE } from './home-pixels.js?v=cleanup-20261116';
import { drawBedroom } from './home-bedroom.js?v=cleanup-20261116';
import { HOME, DORM, ANCHORS, CONTACTS } from './chapter-three-geometry.js?v=cleanup-20261116';
import { drawChapterFigure } from './chapter-three-figures.js?v=cleanup-20261116';

const P={wall:'#e8ddc9',wallShade:'#d9cfb8',floor:'#bd9f79',floorLine:'#a88d6b',wood:'#b38c61',woodL:'#d7b98b',woodD:'#896d4e',paper:'#f0e6cf',sage:'#a9b69f',sageD:'#81917b',ink:'#625b53',night:'#75817c'};
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const hash=n=>{const x=Math.sin(n*71.17+17.83)*4318.173;return x-Math.floor(x);};
const mix=(a,b,t)=>'#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-t)+parseInt(b.slice(i,i+2),16)*t).toString(16).padStart(2,'0')).join('');
function alpha(c,a,fn){c.save();c.globalAlpha=a;fn();c.restore();}
function oval(c,x,y,rx,ry,color){for(let j=-Math.ceil(ry);j<=ry;j++){const h=Math.floor(rx*Math.sqrt(Math.max(0,1-j*j/(ry*ry))));rect(c,x-h,y+j,h*2+1,1,color);}}
function box(c,x,y,w,h,depth=6,front=P.wood,side=P.woodD,top=P.woodL){const dy=Math.round(depth*.55);poly(c,[[x+w,y],[x+w+depth,y-dy],[x+w+depth,y+h-dy],[x+w,y+h]],side);rect(c,x,y,w,h,front);poly(c,[[x,y],[x+depth,y-dy],[x+w+depth,y-dy],[x+w,y]],top);}
function shadow(c,x,y,w,d=7){alpha(c,.14,()=>poly(c,[[x,y],[x+w,y],[x+w+d,y-4],[x+d,y-4]],'#5b5749'));}
function cushion(c,x,y,w,h,color='#ddd3bc'){box(c,x+2,y,w-4,h,4,color,mix(color,'#6c6955',.25),mix(color,'#fff2d5',.28));line(c,x+6,y+2,x+w-7,y+2,mix(color,'#fff2d5',.4));}
function books(c,x,y,n=4,s=1){for(let i=0;i<n;i++){const h=(12+hash(i+x)*10)*s;rect(c,x+i*7*s,y-h,5*s,h,['#aeb8a2','#b79374','#b9aa88','#96a8a2'][i%4]);line(c,x+i*7*s+1,y-h+3*s,x+i*7*s+4*s,y-h+3*s,'#ded9bf');}}
function cup(c,x,y,time=0){oval(c,x+4,y+1,7,2,'#9d8969');rect(c,x,y-12,9,12,'#e8d6b7');rect(c,x,y-12,9,2,'#f7e9cc');line(c,x+9,y-10,x+12,y-10,'#dcc6a3');line(c,x+12,y-10,x+12,y-5,'#dcc6a3');for(let i=0;i<2;i++){const r=(time*2+i*6)%12;alpha(c,.16*(1-r/12),()=>line(c,x+3+Math.sin(time+i)*2,y-14-r,x+4,y-18-r,'#f3e2c1'));}}
function phone(c,x,y,on=false){box(c,x-6,y-3,13,5,2,'#5e6e67','#4e5b55',on?'#b8cec0':'#9ba89b');rect(c,x-3,y-3,7,2,on?'#d8e4d4':'#849386');}
function keys(c,x,y,together=false){disc(c,x-3,y-2,3,'#b9a36d');disc(c,x-3,y-2,1,'#eee1bc');line(c,x,y-2,x+8,y+1,'#a59675',2);line(c,x+7,y,x+7,y+3,'#a59675');if(together){line(c,x,y-3,x+9,y-5,'#aeb5a3',2);line(c,x+8,y-5,x+8,y-2,'#aeb5a3');}}
function clock(c,x,y,h,m,night=false){disc(c,x,y,13,night?'#8e836c':'#b39a77');disc(c,x,y,11,night?'#cec6aa':'#f1e7ce');for(const[d,e]of[[0,-8],[8,0],[0,8],[-8,0]])rect(c,x+d,y+e,1,2,'#a89573');const a=((h%12)+m/60)/12*Math.PI*2-Math.PI/2,b=m/60*Math.PI*2-Math.PI/2;line(c,x,y,x+Math.cos(a)*6,y+Math.sin(a)*6,'#7b735d');line(c,x,y,x+Math.cos(b)*8,y+Math.sin(b)*8,'#948565');}
function dust(c,time,night,x=20,y=20,w=728,h=380){for(let i=0;i<(night?9:16);i++){const px=x+(hash(i+3)*w+time*(.9+hash(i)*1.1))%w,py=y+(hash(i+17)*h+Math.sin(time*.25+i)*5)%h;alpha(c,night?.18:.28,()=>rect(c,px,py,1,1,night?'#e5d4ab':'#fff3d4'));}}
function flags(st){return {...st.scene,...st.scene?.flags};}
// Rendering consumes the same persistent flags as the story. Kept pure so
// regressions can verify people/props after a conversation has finished.
export function sceneVisualState(act,st={}){
  const f=flags(st),phase=st.phase||(act===3?'night':act===4?'evening':'day');
  const night=act===3&&phase==='night',rain=act===4;
  const exitGone=act===5&&!!f.leaving&&(st.kind!=='leave'||(st.dialogueIndex||0)>=2);
  const takingCoat=act===5&&st.action==='coat'&&(st.dialogueIndex||0)>=4;
  const coatTaken=act===5&&!!(f.umbrellaTaken||f.leaving||takingCoat);
  const fetching=act===4&&((f.leavingForMeal&&!f.mealCollected)||(st.action==='takeout'&&(st.dialogueIndex||0)>=1));
  const away=(act===2&&!!f.firstMeal)||fetching||!!f.leaving;
  const bedsideCall=act===2&&!away&&!!f.firstCallDone;
  const byDoor=act===5&&!!(st.action==='coat'||f.umbrellaTaken||f.leaving);
  const calling=!!((act===4||act===5)&&f.callActive&&!f.homeCallDone)||['call','phone','confide','result'].includes(st.action);
  const open=(act===2&&!away)||act===5||(act===3&&!!f.doorOpened)||(act===4&&['takeout','mealArrived'].includes(st.action)&&(st.dialogueIndex||0)===0);
  const clockTime=act===2?[10,20]:act===3?(phase==='night'?[23,10]:phase==='weekend'?[10,20]:[7,10]):act===4?[19,40]:[7,40];
  return {f,phase,night,rain,exitGone,coatTaken,fetching,away,byDoor,calling,open,clockTime,bedsideCall,
    seated:act>=3&&!away&&!byDoor&&st.action!=='cup',roommateVisible:act===5&&!exitGone&&!!(f.keysTogether||byDoor||st.action==='keys'||st.kind==='leave'),
    keysOnDesk:act===5&&!f.leaving,pairedKeys:!!f.keysTogether,
    umbrellaOnHook:act===5&&!f.umbrellaTaken&&!takingCoat&&!f.leaving,
    phoneOnDesk:!away&&!bedsideCall&&!(act===3&&f.alarmOnPillow),
    rackX:f.rackMoved?370:330,cupX:f.cupSteady?542:522,lampRaised:act===5};
}
function floor(c,y,night=false){rect(c,0,y,768,432-y,night?'#a99b81':P.floor);line(c,0,y,768,y,night?'#c6b18b':'#d8bd98',2);for(const yy of[y+23,y+48,y+74])line(c,0,yy,768,yy,night?'#9c8b70':P.floorLine);for(let i=-3;i<11;i++)line(c,i*104,432,i*104+124,y,night?'#baa584':'#cfb18a');}
function wall(c,night=false){rect(c,0,0,768,432,night?'#b8b6a6':P.wall);rect(c,0,0,768,20,night?'#aaa998':'#dcd0b8');rect(c,0,208,768,146,night?'#b2ae9c':'#dfd4be');line(c,0,351,768,351,night?'#b39f7c':'#b89970',3);}
function chair(c,x,seatY,floorY,w=42,night=false){const wood=night?'#8f7958':'#ab875c';shadow(c,x-4,floorY,w+10);rect(c,x+3,seatY-57,4,57,wood);rect(c,x+w-7,seatY-57,4,57,wood);line(c,x+3,seatY-52,x+w-3,seatY-52,wood,3);line(c,x+3,seatY-39,x+w-3,seatY-39,wood,2);box(c,x,seatY,w,5,5,wood,'#7e664a','#cfaf80');for(const px of[x+4,x+w-7])rect(c,px,seatY+5,4,floorY-seatY-5,wood);line(c,x+8,seatY+30,x+w-4,seatY+30,wood,2);}
function deskBase(c,d,night=false){const wood=night?'#927b59':P.wood,s=d.scale||1;shadow(c,d.x,d.floor,d.w,12*s);for(const px of[d.x+5*s,d.x+d.w-9*s])rect(c,px,d.top,6*s,d.floor-d.top,wood);box(c,d.x+d.w-53*s,d.top,48*s,42*s,5*s,wood,'#7b6549',P.woodL);for(let i=0;i<2;i++){rect(c,d.x+d.w-48*s,d.top+(7+i*18)*s,37*s,13*s,night?'#a18a65':'#c6a476');rect(c,d.x+d.w-34*s,d.top+(12+i*18)*s,12*s,2*s,'#dfc99f');}}
function deskTop(c,d,night=false){box(c,d.x,d.top,d.w,5,d.depth,night?'#9d805a':'#b28b60','#7c6448',night?'#ba9b6d':'#d5b487');}
function suitcase(c,x,y,open=true){shadow(c,x-3,y+24,103);if(open){poly(c,[[x+5,y],[x+96,y],[x+99,y-29],[x+13,y-29]],'#829497');poly(c,[[x+12,y-4],[x+90,y-4],[x+93,y-24],[x+19,y-24]],'#dfddc6');}box(c,x,y,94,21,7,'#879a9a','#647b7d','#a9bdb7');if(open){rect(c,x+7,y-4,32,8,'#c6cfb7');rect(c,x+41,y-5,24,9,'#d8c8a4');rect(c,x+68,y-3,20,6,'#aab6a2');}for(const xx of[x+16,x+73]){disc(c,xx,y+24,4,'#5c6861');rect(c,xx-1,y+22,2,3,'#879488');}line(c,x+35,y+7,x+58,y+7,'#4f6668',2);}
function uprightCase(c,x,y){box(c,x,y,36,49,5,'#879a9a','#647b7d','#acbdb4');line(c,x+10,y-7,x+25,y-7,'#617873',3);line(c,x+10,y-7,x+10,y,'#617873',2);line(c,x+25,y-7,x+25,y,'#617873',2);line(c,x+7,y+15,x+29,y+15,'#afc0b3');line(c,x+7,y+35,x+29,y+35,'#657c78');for(const xx of[x+7,x+29])disc(c,xx,y+51,3,'#526b64');}
function folded(c,x,y,w=54){cushion(c,x,y+10,w,10,'#c3a276');cushion(c,x+3,y,w-6,10,'#d8b98d');line(c,x+9,y+4,x+w-10,y+4,'#ead0a5');}
function travelJacket(c,x,y){poly(c,[[x+7,y+7],[x+17,y],[x+28,y+3],[x+37,y+15],[x+34,y+40],[x+27,y+47],[x+28,y+70],[x+9,y+68],[x+6,y+39],[x,y+26]],'#92a69e');poly(c,[[x+29,y+12],[x+40,y+19],[x+39,y+39],[x+34,y+44],[x+29,y+36]],'#aebdb0');line(c,x+17,y+8,x+18,y+62,'#788f87');line(c,x+30,y+39,x+39,y+39,'#d0d7bd',2);line(c,x+32,y+43,x+37,y+43,'#7d958b');}

function drawHome(c,st){
  const f=flags(st),morning=st.phase==='morning'||f.morning,night=!morning;
  // This is the same room the grain has watched since childhood. Reuse its
  // furniture, curtains, neighbouring buildings and pencil marks in place.
  drawBedroom(c,{act:5,time:st.time,night,doorOpen:true,action:'empty'});
  // The clock face keeps its old position while the departure changes its time.
  disc(c,324,83,14,night?'#c9c4b6':'#f2e8d0');
  clock(c,324,83,morning?5:21,morning?40:10,night);
  // The transparent sleeve and phone leave with the departure materials.
  if(!f.breakfastReady){
    poly(c,[[165,279],[207,279],[221,271],[179,271]],'#d5d5bf');
    line(c,168,278,206,278,'#edf0da');line(c,178,273,214,273,'#abb7a5');
    phone(c,214,276);
  }
  if(!f.attached)travelJacket(c,293,291);
  if(st.action!=='blanket')folded(c,555,305,57);
  // The case starts on the floor. Once closed it waits beside the doorway.
  if(f.packed)uprightCase(c,685,359);
  else suitcase(c,HOME.case.x,HOME.case.y,true);
  const packing=st.action==='suitcase'||st.action==='pack';
  const youth={...HOME.youth,floorY:HOME.youth.floor,shirt:'#aebcac',pants:'#8b9388',facing:-1,time:st.time};
  if(packing){
    drawChapterFigure(c,{...youth,x:407,pose:'kneel',nearHand:{x:400,y:386},farHand:{x:357,y:386},look:'down'});
  }else{
    drawChapterFigure(c,{...youth,x:464,nearHand:morning&&!f.homeKeyTaken?{x:480,y:331}:undefined});
  }
  if(!f.homeKeyTaken&&morning)keys(c,482,329);
  if(f.attached)travelJacket(c,427,333);
  const holding=st.action==='blanket';
  const family={...HOME.family,floorY:HOME.family.floor,older:true,shirt:'#b3ab8e',pants:'#8a8371',time:st.time,facing:-1};
  drawChapterFigure(c,{...family,x:holding?605:650,nearHand:holding?{x:597,y:316}:undefined,farHand:holding?{x:570,y:316}:undefined});
  if(holding){
    folded(c,565,309,42);
    drawChapterFigure(c,{...family,x:605,nearHand:{x:597,y:316},farHand:{x:570,y:316}},'palms');
  }
  // The lamp's warm light also reaches the packing hands and folded cloth.
  if(night){alpha(c,.07,()=>oval(c,360,396,66,9,'#f8ddb0'));}
}

function sheep(c,x,y,s,dir=1,time=0){const sway=Math.sin(time*.55+x)*s*.6;
  for(const dx of[-8,7]){line(c,x+dx*s,y-5*s,x+dx*s-s,y,'#74765e',Math.max(1,Math.round(1.8*s)));rect(c,x+dx*s-2*s,y-s,3*s,Math.max(1,Math.round(1.5*s)),'#5f6354');}
  oval(c,x,y-11*s,14*s,8*s,'#e3ddc2');
  for(const[dx,dy,r]of[[-9,-13,5],[0,-17,5],[9,-13,5],[-4,-8,4.5],[6,-9,4]])disc(c,x+dx*s,y+dy*s,r*s,'#efe8d0');
  oval(c,x,y-7*s,12*s,3*s,'#cfcbb0');
  const hx=x+dir*15*s,hy=y-10*s+sway;
  line(c,x+dir*8*s,y-8*s,hx-dir*3*s,hy+1*s,'#b6b39a',Math.max(1,Math.round(2*s)));
  oval(c,hx,hy,5.5*s,4.5*s,'#b3b098');
  oval(c,hx+dir*2.4*s,hy+.6*s,3.6*s,3.1*s,'#c6c1a6');
  oval(c,hx+dir*5*s,hy+1.2*s,1.6*s,1.4*s,'#8e8a74');
  rect(c,hx+dir*3.2*s,hy-1.4*s,Math.max(1,Math.round(s)),Math.max(1,Math.round(s)),'#5f6354');
  line(c,hx-dir*2*s,hy-4.4*s,hx+dir*2*s,hy-5.4*s,'#d8d2b7',Math.max(1,Math.round(s)));
  oval(c,hx-dir*4*s,hy-2.2*s,2.2*s,1.6*s,'#a8a58f');
  if(dir>0){line(c,x-2*s,y-2*s,x+1*s,y+2*s,'#a58c64',Math.max(1,Math.round(s)));rect(c,x-3*s,y+2*s,3*s,2*s,'#b79a6b');}}
function cow(c,x,y,s,dir=1){for(const dx of[-11,9])line(c,x+dx*s,y-6*s,x+dx*s,y,'#676957',Math.max(1,Math.round(2*s)));oval(c,x,y-13*s,18*s,9*s,'#807c61');oval(c,x+dir*21*s,y-10*s,6*s,5*s,'#77735b');line(c,x+dir*20*s,y-15*s,x+dir*25*s,y-18*s,'#d0c4a1');line(c,x-dir*18*s,y-13*s,x-dir*23*s,y-5*s,'#6e6e56');}
function grass(c,time,warm){for(let i=0;i<280;i++){const x=hash(i+31)*768,y=248+hash(i+71)*153;const depth=(y-248)/153;const lean=Math.sin(time*.7+x*.016+y*.012)*(1+depth*3);const h=2+depth*8;line(c,x,y,x+lean,y-h,i%4?mix('#84956d','#a6b47e',warm*.5):'#bac696');if(i%19===0){rect(c,x+lean,y-h,1,1,'#e6e2bb');}}}
function meadow(c,st){const gaze=Math.max(0,Number(st.gazeTime)||0),t=clamp(gaze/70),warm=.12+t*.76;const horizon=235,sunY=255-48*t;
  // A full adult eye-height view. Only a cuff and the luggage handle enter
  // the near edge; no full-body youth is drawn in this scene.
  for(let i=0;i<9;i++){const y=i*28;rect(c,0,y,768,29,mix(['#aebec4','#b7c4c6','#c2ccc7','#d0d3c4','#dcd8be','#e7dec0','#eee0bc','#f1dfb7','#f4e2b6'][i],'#f3dfad',warm*.28));}
  for(let i=0;i<5;i++){const x=[42,197,529,346,641][i],y=[71,108,83,139,157][i],w=[158,182,142,120,116][i];alpha(c,.45,()=>{rect(c,x,y,w,3,'#e4ded0');rect(c,x+13,y-2,w-31,2,'#e4ded0');});}
  alpha(c,.09+warm*.06,()=>disc(c,432,sunY,52,'#ffe3ac'));
  alpha(c,.15,()=>disc(c,432,sunY,33,'#ffe8b5'));
  disc(c,432,sunY,21,'#ffedc2');disc(c,432,sunY-3,14,'#fff6d8');
  alpha(c,.14,()=>{rect(c,301,sunY-2,73,1,'#ffe6b4');rect(c,492,sunY-2,76,1,'#ffe6b4');});
  poly(c,[[0,horizon+5],[105,horizon-3],[210,horizon+2],[326,horizon-2],[437,horizon+3],[552,horizon-5],[666,horizon-1],[768,horizon-6],[768,432],[0,432]],mix('#b2ba9d','#c6c99e',warm));
  poly(c,[[0,235],[173,220],[357,236],[561,225],[768,230],[768,432],[0,432]],mix('#a4b18b','#bfc595',warm));
  poly(c,[[0,278],[154,260],[316,276],[524,259],[768,267],[768,432],[0,432]],mix('#91a37c','#aebd87',warm));
  // Cattle are farther away and correspondingly smaller than the near flock.
  [[497,247,.32,-1],[535,245,.28,1],[567,248,.35,-1],[604,245,.27,1]].forEach(a=>cow(c,...a));
  [[210,277,.56,1],[249,282,.68,-1],[291,279,.6,1],[335,289,.76,1],[371,285,.7,-1],[405,296,.85,1],[444,291,.74,-1],[475,282,.57,1],[524,280,.55,-1]].forEach(a=>sheep(c,...a,st.time));
  // The keeper shares the cattle's distant plane and their small scale.
  drawChapterFigure(c,{x:614,floorY:252,height:11,pose:'walk',shirt:'#7f8d75',pants:'#6c7765',time:st.time});
  line(c,612,241,616,241,'#a68f68');
  line(c,618,243,619,252,'#8d7f5f');
  grass(c,st.time,warm);
  const blooms=['#f1e8c4','#e9c99f','#c9b7a8','#f3dcb4'];
  for(let i=0;i<19;i++){const fx=8+hash(i+211)*748,fy=302+hash(i+91)*52;if(fy<328&&fx>270&&fx<500)continue;line(c,fx,fy,fx+1,fy-4,'#8c9b75',1);rect(c,fx,fy-5,2,2,blooms[i%4]);if(i%3===0)rect(c,fx+1,fy-6,1,1,'#f6e9bd');}
  const wave=Math.sin(st.time*.55)*3;alpha(c,.12,()=>poly(c,[[0,268+wave],[220,251+wave],[460,264+wave],[768,253+wave],[768,261+wave],[450,273+wave],[220,261+wave],[0,277+wave]],'#d1d4a5'));
  // A continuous foreground fence clearly separates station and pasture.
  for(const y of[328,352]){line(c,0,y,768,y-20,'#8d8e72',2);line(c,0,y+1,768,y-19,'#c6bea0');}
  for(let i=0;i<9;i++){const x=10+i*94,y=365-x*.026;box(c,x,y-62,6,62,3,'#8d8063','#6c7057','#c8b68b');shadow(c,x,y,13,10);}
  poly(c,[[0,375],[768,354],[768,432],[0,432]],'#b5b1a0');for(let i=0;i<8;i++)line(c,i*119,432,i*119+25,371,'#9c9b8c');line(c,0,382,768,361,'#d5cdb7',3);
  // First-person sleeve, fist and compact case hanging from its handle. The
  // case body leaves the frame, so nothing reads as a table or railing.
  poly(c,[[0,398],[26,395],[47,404],[40,421],[14,431],[0,431]],'#9fae9a');
  line(c,27,397,44,407,'#869883',2);
  line(c,12,406,30,414,'#8a9c88',1);
  rect(c,36,387,64,4,'#5f7674');rect(c,36,387,64,1,'#93a8a3');
  rect(c,41,391,3,33,'#6e8481');rect(c,92,391,3,33,'#6e8481');
  poly(c,[[44,384],[54,382],[62,387],[64,395],[60,400],[49,400],[42,394]],'#e7cdaa');
  line(c,47,386,53,391,'#c8a785',1);line(c,51,384,51,396,'#c8a785',1);line(c,56,385,56,396,'#c8a785',1);
  line(c,44,393,62,393,'#4f6a69',1);
  poly(c,[[14,424],[126,424],[138,432],[2,432]],'#879c9c');
  poly(c,[[14,424],[126,424],[123,428],[17,428]],'#a9bab4');
  rect(c,8,430,11,2,'#5f7878');rect(c,121,430,11,2,'#5f7878');
  line(c,30,430,110,430,'#738b8a',1);
  alpha(c,.1+warm*.06,()=>rect(c,0,horizon-6,768,15,'#f9e3ac'));
}

function dormWindow(c,night,rain,time){const w=DORM.window;box(c,w.x-7,w.y-7,w.w+14,w.h+14,7,night?'#a89b7c':'#c8ad83','#8c795d','#dfc59c');rect(c,w.x,w.y,w.w,w.h,night?'#405863':rain?'#788c8d':'#c4d2cb');rect(c,w.x,w.y+33,w.w,w.h-33,night?'#4e6266':rain?'#8b9c95':'#b8c4af');for(let i=0;i<8;i++)for(let j=0;j<3;j++){rect(c,w.x+9+i*24,w.y+42+j*20,8,10,night?(i===3&&j===1?'#c7b782':'#657570'):'#9baea2');}rect(c,w.x+w.w/2-2,w.y,4,w.h,'#b2a381');line(c,w.x,w.y+34,w.x+w.w,w.y+34,'#b2a381',3);box(c,w.x-8,w.sill,w.w+16,6,8,night?'#9c9275':'#c5ab80','#8c7b5c','#e2cdab');for(const x of[w.x-17,w.x+w.w+10]){rect(c,x,w.y-5,8,w.h+11,night?'#a8ad98':'#e8e0c7');line(c,x+3,w.y,x+3,w.sill,night?'#959f8c':'#d6cfb6');}line(c,w.x-20,w.y-10,w.x+w.w+23,w.y-10,'#a48d6a',3);if(rain){for(let i=0;i<26;i++){const x=w.x+hash(i+80)*w.w,y=w.y+(hash(i+13)*w.h+time*21)%w.h;line(c,x,y,x-1,y+5,'#bccdca');}}}
function bunkDesk(c,u,night,phase,st){const d=u.far?6:10,wood=night?'#8b7858':'#ad875e',lite=night?'#baa17a':'#d7b88b';const s=u.scale,bedY=u.mattressY+Math.round(13*s),railY=u.railY;for(const x of[u.x,u.x+u.w-6]){box(c,x,railY-7,6,u.floor-railY+7,d,wood,'#756247',lite);for(let j=0;j<4;j++)line(c,x+2,railY+25+j*42*s,x+2,railY+37+j*42*s,night?'#98815c':'#bf9c70');}box(c,u.x+4,bedY,u.w-10,Math.max(4,7*s),d,wood,'#766248',lite);cushion(c,u.x+8,u.mattressY,u.w-19,13*s,night?'#b8b69d':'#e2ddc5');cushion(c,u.x+12,u.mattressY-5*s,29*s+9,12*s,night?'#c6c5aa':'#eee6cf');line(c,u.x+5,railY,u.x+u.w-5,railY,lite,Math.max(1,3*s));for(let i=1;i<5;i++)line(c,u.x+u.w*i/5,railY+2,u.x+u.w*i/5,bedY,lite,Math.max(1,2*s));const ladderX=u.x+u.w-(u.far?15:24);for(let y=bedY+7;y<u.floor-8;y+=35*s)line(c,ladderX,y,u.x+u.w-6,y,lite,Math.max(1,2*s));line(c,ladderX,bedY+7,ladderX,u.floor,lite,Math.max(1,2*s));
  if(u.id!=='A'){const dd={x:u.x+12,top:u.deskY,w:u.w-41,depth:u.far?5:10,floor:u.floor,scale:s};deskBase(c,dd,night);deskTop(c,dd,night);books(c,dd.x+5,dd.top-1,u.far?3:4,u.far?.7:1);phone(c,dd.x+dd.w-20,dd.top-4);chair(c,u.x+20,u.floor-53*s,u.floor,u.far?24:39,night);if(u.id==='B')folded(c,u.x+u.w-63,u.mattressY-6,41);if(u.id==='C')box(c,dd.x+dd.w-23,dd.top-10,15,9,3,'#92a69b','#71887e','#b6c9b8');if(u.id==='D')rect(c,dd.x+27,dd.top-3,19,2,'#e7ddc5');}
  // Individual A/B/C/D tags use the native pixel grid, not anti-aliased text.
  const glyphs={A:['010','101','111','101','101'],B:['110','101','110','101','110'],C:['011','100','100','100','011'],D:['110','101','101','101','110']};rect(c,u.x+10,bedY+13,10,9,night?'#a99d7e':'#e3d7b7');glyphs[u.id].forEach((row,yy)=>[...row].forEach((v,xx)=>{if(v==='1')rect(c,u.x+13+xx,bedY+15+yy,1,1,'#8b8167');}));
}
function bunkCurtain(c,u,night,handVisible){
  const left=u.x+4,right=u.x+Math.round(u.w*.53),top=u.railY-5,bottom=u.mattressY+39;
  poly(c,[[left,top],[right,top],[right-1,bottom-2],[right-8,bottom+2],[left+1,bottom]],night?'#9fa991':'#b6c1a7');
  for(let x=left+7;x<right-5;x+=12)line(c,x,top+3,x-1,bottom-3,night?'#b4bca3':'#ced5bd');
  line(c,right,top,right-1,bottom-2,night?'#8e9b84':'#a4b398');
  if(handVisible){line(c,right-1,u.mattressY+7,right+10,u.mattressY+10,PEOPLE.skin,3);disc(c,right+11,u.mattressY+10,2,PEOPLE.skinLight);}
}
function dormRack(c,phase,time,wet,x){const y=166,w=74;
  // A wall-mounted rail with brackets; every garment hangs from a visible
  // hanger instead of floating as a cape.
  rect(c,x-5,y,4,10,'#8e937d');rect(c,x+w+1,y,4,10,'#8e937d');
  line(c,x-3,y,x+w+3,y,'#7c836e',3);line(c,x-3,y-1,x+w+3,y-1,'#c6ccb1',1);
  const sway=Math.round(Math.sin(time*.7));
  const hanger=(hx,len,color,shade)=>{
    line(c,hx,y-5,hx,y-1,'#8a8a72',2);
    line(c,hx-2,y-7,hx,y-4,'#8a8a72',1);
    line(c,hx,y-1,hx-9,y+7,'#9a9a80',2);
    line(c,hx,y-1,hx+9,y+7,'#9a9a80',2);
    poly(c,[[hx-9,y+6],[hx+9,y+6],[hx+8,y+len],[hx+5+sway,y+len+4],[hx-3+sway,y+len+3],[hx-8,y+len]],color);
    poly(c,[[hx-9,y+6],[hx-14,y+13],[hx-12,y+21],[hx-7,y+13]],shade||color);
    poly(c,[[hx+9,y+6],[hx+14,y+13],[hx+12,y+21],[hx+7,y+13]],shade||color);
    line(c,hx+1,y+9,hx+2+sway,y+len-1,mix(color,'#6c7a6b',.3),1);
    line(c,hx-4,y+10,hx-3+sway,y+len-2,mix(color,'#f1efd8',.25),1);
  };
  hanger(x+16,26,wet?'#78928c':'#bec9b1');
  if(!wet)hanger(x+44,20,'#d6dcc4');
  if(phase===5)hanger(x+60,16,'#c2c8b0');
  if(wet){alpha(c,.45,()=>{line(c,x+14,y+36,x+14,y+42,'#a9bcb5',1);line(c,x+21,y+38,x+21,y+44,'#a9bcb5',1);});}}
function dormShelf(c,night){const b=DORM.shelf;box(c,b.x,b.y,b.w,b.h,5,night?'#8c7959':'#ae8c63','#776449','#ceb186');rect(c,b.x+3,b.y+4,b.w-6,b.h-8,night?'#777a61':'#c5b38a');for(let i=0;i<3;i++){const y=b.y+28+i*29;rect(c,b.x+2,y,b.w-4,3,night?'#9d8762':'#b79468');books(c,b.x+5,y,3,.75);}}
function lamp(c,night,bent,raised){const x=74,baseY=raised?310:315,hx=bent?12:0;if(raised){box(c,x-15,310,31,5,3,'#b9a47c','#8c7b5e','#e2d6b6');line(c,x-12,313,x+13,313,'#eee5ce');}rect(c,x-9,baseY-3,19,3,night?'#b7986b':'#a98b62');line(c,x,baseY-3,x,baseY-30,'#b69a70',3);line(c,x,baseY-30,x+hx,baseY-40,'#b69a70',3);poly(c,[[x-10+hx,baseY-49],[x+9+hx,baseY-49],[x+14+hx,baseY-34],[x-14+hx,baseY-34]],night?'#c9ac79':'#bca47b');line(c,x-13+hx,baseY-34,x+13+hx,baseY-34,night?'#ffe6aa':'#e0c69a',2);if(night){c.save();c.beginPath();c.rect(DORM.desk.x,DORM.desk.top-13,DORM.desk.w+12,13);c.clip();alpha(c,.25,()=>oval(c,x+35+hx,314,bent?45:75,12,'#ffe1a0'));c.restore();alpha(c,.05,()=>oval(c,x+25,421,70,6,'#e3c48d'));}}
function laptop(c,x,y,open){if(open){poly(c,[[x-20,y],[x+23,y],[x+28,y-4],[x-17,y-4]],'#87988d');poly(c,[[x-18,y-3],[x+22,y-3],[x+25,y-28],[x-14,y-28]],'#61776e');poly(c,[[x-14,y-7],[x+18,y-7],[x+20,y-24],[x-11,y-24]],'#b9cbb8');line(c,x-8,y-19,x+13,y-19,'#dce4cb');line(c,x-9,y-14,x+10,y-14,'#dce4cb');}else{box(c,x-20,y-4,44,4,4,'#7d9188','#61756d','#aabbb0');line(c,x-10,y-4,x+12,y-4,'#bdcabb');}}
function door(c,open,night){const d=DORM.door;rect(c,d.x,d.y,d.w,d.floor-d.y,open?(night?'#6e7b73':'#d1d0bb'):(night?'#937e5c':'#bc9c70'));line(c,d.x-3,d.y-4,d.x-3,d.floor,'#b69b72',6);line(c,d.x-3,d.y-4,768,d.y-4,'#bca278',6);if(open){poly(c,[[d.x+4,d.y+6],[d.x+25,d.y+17],[d.x+25,d.floor],[d.x+4,d.floor-3]],night?'#9e8863':'#c6a67b');line(c,d.x+19,d.y+135,d.x+23,d.y+135,'#d6c199',2);}else{rect(c,d.x+9,d.y+16,d.w-18,d.floor-d.y-34,night?'#9b8762':'#c3a378');line(c,d.x+7,d.y+164,d.x+19,d.y+164,'#ded0a8',2);} }
function coat(c,x,y,taken=false){if(taken)return;line(c,x-8,y-6,x,y-12,'#9d9e85');line(c,x,y-12,x+9,y-6,'#9d9e85');poly(c,[[x-14,y],[x-3,y-7],[x+8,y-3],[x+18,y+6],[x+16,y+41],[x+7,y+43],[x+5,y+60],[x-9,y+59],[x-11,y+36],[x-18,y+32]],'#6e817b');line(c,x,y-1,x+1,y+50,'#99a99a');}
function wallPeg(c,x,y){rect(c,x-1,y-1,2,6,'#6d5c46');disc(c,x,y-1,4,'#9a8869');disc(c,x,y-1,2,'#c1ae86');}
function carriedUmbrella(c,x,y){
  // Furled umbrella in a fist: the shaft disappears into the hand and the
  // canopy hangs below it, clear of the sleeve and leg.
  line(c,x,y-3,x,y+7,'#68766b',2);
  poly(c,[[x-4,y+5],[x+4,y+5],[x+3,y+40],[x+2,y+49],[x,y+53],[x-2,y+49],[x-3,y+40]],'#8f9e92');
  line(c,x,y+7,x,y+47,'#6f7d71',1);
  line(c,x+2,y+12,x+2,y+41,'#aab6a9',1);
  line(c,x-2,y+15,x-2,y+38,'#79877a',1);
  line(c,x-4,y+18,x+4,y+18,'#c2b993',1);
  poly(c,[[x-1,y+53],[x+1,y+53],[x,y+57]],'#5f6b61');
  line(c,x,y+57,x,y+60,'#5f6b61',1);
  line(c,x,y+60,x+3,y+61,'#5f6b61',1);
}
function hungUmbrella(c,x,y){
  // Crook handle over the peg, then a furled canopy with fabric folds and a ferrule.
  line(c,x-5,y+5,x-3,y+1,'#7c8a7d',2);line(c,x-3,y+1,x+2,y+1,'#7c8a7d',2);
  line(c,x+2,y+1,x+4,y+5,'#7c8a7d',2);line(c,x+4,y+5,x+4,y+13,'#68766b',2);
  poly(c,[[x-1,y+11],[x+7,y+11],[x+7,y+21],[x+6,y+34],[x+5,y+44],[x+3,y+51],
    [x+1,y+44],[x,y+34],[x-1,y+21]],'#8f9e92');
  line(c,x+3,y+12,x+3,y+49,'#6f7d71',1);
  line(c,x+6,y+14,x+5,y+44,'#adb9ac',1);
  line(c,x,y+18,x+1,y+38,'#79877a',1);
  line(c,x-1,y+26,x+7,y+26,'#c2b993',1);
  poly(c,[[x+2,y+51],[x+4,y+51],[x+3,y+57]],'#5f6b61');
  line(c,x+3,y+57,x+3,y+61,'#5f6b61',1);
  line(c,x+3,y+61,x+6,y+62,'#5f6b61',1);
}
function bunkSheet(c,u){const x=u.x,y=u.mattressY,w=u.w;
  // Pulled tight over the mattress: long centre crease, turned pillow and a
  // sage blanket folded at the foot. Overhang stops above the A tag.
  poly(c,[[x+10,y+1],[x+w-12,y+1],[x+w-7,y+5],[x+w-10,y+11],[x+13,y+11],[x+7,y+5]],'#ebe5ce');
  poly(c,[[x+7,y+5],[x+13,y+11],[x+w-10,y+11],[x+w-7,y+5],[x+w-18,y+7],[x+16,y+7]],'#d8d1b7');
  line(c,x+16,y+3,x+w-18,y+3,'#f6f1de',1);
  poly(c,[[x+w*.38,y],[x+w*.62,y],[x+w*.60,y+7],[x+w*.40,y+7]],'#f2edda');
  line(c,x+w*.40,y+1,x+w*.42,y+6,'#d5cfb8',1);line(c,x+w*.58,y+1,x+w*.60,y+6,'#d5cfb8',1);
  poly(c,[[x+26,y+2],[x+32,y-5],[x+88,y-5],[x+95,y+1],[x+89,y+7],[x+31,y+7]],'#f5f0dd');
  line(c,x+34,y-2,x+84,y-2,'#fffaf0',1);line(c,x+32,y+4,x+90,y+4,'#d3ccb4',1);
  box(c,x+w-78,y-4,66,10,3,'#b6c0a7','#97a38c','#ccd4ba');
  line(c,x+w-72,y-1,x+w-18,y-1,'#a2ae98',1);line(c,x+w-72,y+4,x+w-18,y+4,'#cfd6bd',1);
}
function bunkSleeper(c,u,time){const x=u.x,y=u.mattressY,bob=Math.sin(time*1.3)>.45?1:0;
  // Pillow, duvet and a profile head; the breathing lift stays on the body.
  poly(c,[[x+28,y+5],[x+34,y-6],[x+92,y-6],[x+98,y+3],[x+90,y+9],[x+34,y+9]],'#f0ead5');
  line(c,x+36,y-3,x+88,y-3,'#faf5e2',1);line(c,x+34,y+4,x+90,y+4,'#d6cfb6',1);
  poly(c,[[x+72,y+7],[x+82,y-2+bob],[x+104,y-9+bob],[x+140,y-12+bob],[x+172,y-8+bob],[x+196,y+2],[x+198,y+10],[x+74,y+10]],'#b9c2a9');
  line(c,x+86,y-4+bob,x+170,y-8+bob,'#d3dac2',1);
  line(c,x+108,y-5+bob,x+104,y+8,'#a4b098',1);line(c,x+142,y-6+bob,x+140,y+7,'#a4b098',1);
  poly(c,[[x+168,y-7],[x+196,y-2],[x+198,y+10],[x+166,y+9]],'#aab49d');
  line(c,x+170,y-5,x+194,y+1,'#c6ceb6',1);
  const hy=y-13+bob;
  poly(c,[[x+66,hy+2],[x+64,hy-3],[x+69,hy-8],[x+78,hy-10],[x+86,hy-7],[x+89,hy-3],[x+87,hy+2],[x+82,hy+5],[x+72,hy+5]],PEOPLE.skin);
  poly(c,[[x+62,hy-4],[x+67,hy-11],[x+78,hy-14],[x+87,hy-10],[x+82,hy-6],[x+74,hy-4],[x+67,hy+1]],PEOPLE.hair);
  line(c,x+71,hy-9,x+78,hy-11,'#77796c',1);
  line(c,x+84,hy-3,x+87,hy-3,'#4b4d47',1);
  line(c,x+85,hy+1,x+88,hy+1,'#b08270',1);
  line(c,x+88,hy-5,x+89,hy-2,'#d8b899',1);
  line(c,x+70,hy+2,x+84,hy+4,'#cbb094',1);
}

function drawDorm(c,st,act){const v=sceneVisualState(act,st),{f,night,rain,open,away,byDoor,seated,calling}=v;wall(c,night);floor(c,352,night);dormWindow(c,night,rain,st.time);clock(c,512,73,...v.clockTime,night);door(c,open,night);if(act>=3)dormRack(c,act,st.time,rain,v.rackX);
  // Back pair first; the foreground pair overlap only their outside posts.
  for(const u of DORM.units.filter(u=>u.far))bunkDesk(c,u,night,act,st);
  for(const u of DORM.units.filter(u=>!u.far))bunkDesk(c,u,night,act,st);
  if(f.bedMade)bunkSheet(c,DORM.units[0]);
  // Beds and their curtains stay behind everyone standing on the floor.
  if(night)bunkSleeper(c,DORM.units[1],st.time);
  if(act>=3)bunkCurtain(c,DORM.units[1],night,act===3&&st.action==='lamp');
  dormShelf(c,night);rect(c,202,281,11,15,night?'#b1b198':'#d6cfb4');rect(c,205,286,1,4,'#898d76');rect(c,209,286,1,4,'#898d76');if(f.chargerPlugged){line(c,208,296,208,302,'#8f9b83');line(c,208,302,113,302,'#8f9b83');}if(act===5){wallPeg(c,676,226);coat(c,676,236,v.coatTaken);wallPeg(c,699,242);if(v.umbrellaOnHook)hungUmbrella(c,699,242);}
  // One unobstructed central route to the door. Packing boxes stay underneath
  // their owner's desk rather than blocking the centre of the room.
  if(act===2){box(c,53,374,47,42,6,'#bb9d70','#947e5a','#d4b889');box(c,545,389,40,28,5,'#b99c73','#947d5a','#d4b88e');}
  const d=DORM.desk;chair(c,DORM.chair.x,DORM.chair.seat,DORM.chair.floor,DORM.chair.width,night);
  let person;
  // The seated body goes down before the desk so the table occludes the lap;
  // only the hands are redrawn above the desktop afterwards.
  if(seated){const lampAction=st.action==='lamp';person={x:158,floorY:418,height:212,pose:calling?'call':'write',seatY:365,deskY:318,shirt:'#a8b59f',pants:'#8b9388',time:st.time,nearHand:st.action==='keys'?{x:204,y:307}:{x:212,y:309},farHand:lampAction?{x:87,y:281}:undefined};drawChapterFigure(c,person,'body');}
  deskBase(c,d,night);
  if(act===2&&!f.firstMeal){const holding=!f.sheetPlaced&&!f.bedMade;person=v.bedsideCall?{x:168,floorY:277,height:212,pose:'call',seatY:209,deskY:207,shirt:'#a7b59e',pants:'#8b9388',facing:1,time:st.time,nearHand:{x:200,y:125},farHand:{x:181,y:189},phoneInHand:true}:{x:252,floorY:418,height:212,shirt:'#a7b59e',pants:'#8b9388',pose:'idle',facing:-1,time:st.time,nearHand:holding?{x:277,y:289}:undefined,farHand:holding?{x:230,y:291}:undefined};
    if(holding){
      // Forearms stay behind the duvet; only the palms come over its face,
      // so the bundle reads as gripped at both edges instead of pierced.
      drawChapterFigure(c,person,'body');
      drawChapterFigure(c,person,'hands');
      c.save();c.globalAlpha=.12;
      poly(c,[[232,279],[246,271],[272,271],[284,277],[285,295],[278,303],[240,305],[230,299],[228,287]],'#4b4d47');
      c.restore();
      poly(c,[[230,276],[244,268],[270,268],[282,274],[283,292],[276,300],[238,302],[228,296],[226,284]],'#e9e4cd');
      poly(c,[[230,276],[244,268],[270,268],[282,274],[276,279],[252,274],[236,278],[228,283]],'#f5efdb');
      poly(c,[[228,294],[238,302],[276,300],[283,292],[272,288],[252,294],[234,288]],'#d5cfb5');
      line(c,230,287,281,284,'#b4bfa9',2);line(c,240,272,241,299,'#d3cdb5');line(c,266,270,268,300,'#efe9d4');
      drawChapterFigure(c,person,'palms');
    }else{drawChapterFigure(c,person);if(v.bedsideCall){const u=DORM.units[0];line(c,u.x+5,u.railY,u.x+u.w-5,u.railY,'#d7b88b',3);}}
    drawChapterFigure(c,{x:700,floorY:413,height:210,style:'roomie',shirt:'#b7ad94',pants:'#6d7568',facing:-1,time:st.time});}
  deskTop(c,d,night);
  if(act===3&&st.action==='cup'){
    drawChapterFigure(c,{x:590,floorY:418,height:207,shirt:'#a8b59f',pants:'#8b9388',pose:'walk',facing:1,time:st.time});
    person={x:516,floorY:418,height:207,style:'roomie',shirt:'#b7ad94',pants:'#6d7568',facing:1,time:st.time,nearHand:CONTACTS.cupHand};
    drawChapterFigure(c,person);
  }
  // Everything on the desktop uses its actual top plane (y306..318).
  rect(c,194,310,42,2,P.paper);line(c,199,307,229,307,'#b6b69b');books(c,47,311,2,.8);cup(c,200,313,st.time);if(v.phoneOnDesk)phone(c,111,305,calling);
  if(act===4){const laptopOpen=f.laptopOpen!==undefined?!!f.laptopOpen:!(f.assignmentSent||f.laptopClosed||calling||f.homeCallDone);laptop(c,f.mealCollected?152:177,313,laptopOpen);if(f.mealCollected)box(c,178,305,30,8,4,'#d5c49e','#a99673','#eee1bf');}if(act===2){keys(c,197,305);if(!f.firstMeal)keys(c,220,305);}if(act===5){if(v.keysOnDesk){if(v.pairedKeys)keys(c,204,305,true);else{keys(c,196,305);keys(c,215,305);}}rect(c,161,310,19,2,'#d4c8a6');}if(act===3&&f.alarmOnPillow)phone(c,100,200);
  if(act>=3)cup(c,v.cupX,313,st.time);
  if(act===3&&st.action==='cup')drawChapterFigure(c,person,'palms');
  const bent=!!(f.lampAdjusted||f.lampInward||st.action==='lamp');lamp(c,night||rain,bent,v.lampRaised);
  if(person&&seated){c.save();c.beginPath();c.rect(0,0,768,318);c.clip();drawChapterFigure(c,person,'hands');c.restore();if(person.pose==='write'&&!['lamp','cup','keys'].includes(st.action))line(c,person.nearHand.x,person.nearHand.y+1,person.nearHand.x+6,person.nearHand.y-3,'#797c67');}
  // No sleeping roommate is drawn in act five; its empty workstations make
  // the quiet speakerphone call plausible.
  if(v.roommateVisible){
    const rx=f.leaving?680:688;
    drawChapterFigure(c,{x:rx,floorY:413,height:210,style:'roomie',shirt:'#b7ad94',pants:'#6d7568',pose:f.leaving?'walk':'idle',backpack:true,facing:1,time:st.time});
    if(byDoor||st.kind==='leave'){
      const px=f.leaving?724:730,facing=f.leaving?1:-1;
      if(f.umbrellaTaken||v.coatTaken)carriedUmbrella(c,px+24,346);
      drawChapterFigure(c,{x:px,floorY:413,height:212,pose:f.leaving?'walk':'idle',shirt:v.coatTaken?'#6e817b':'#a8b59f',pants:'#8b9388',backpack:true,facing,time:st.time});
    }
  }
  if(act===4&&st.action==='coat'&&st.dialogueIndex<5)drawChapterFigure(c,{x:690,floorY:414,height:207,shirt:'#a8b59f',pants:'#8b9388',backpack:true,facing:-1,time:st.time});
  if(act===4&&(f.mealArrived||f.mealCollected)){box(c,286,392,24,23,4,'#c6ae80','#a58c64','#e4d2ad');line(c,292,390,300,390,'#9c8a67');}
  // Daylight is local; night keeps a readable cool ambient value. Neither
  // branch draws a lamp cone through a solid tabletop.
  if(!night&&!rain)alpha(c,.08,()=>poly(c,[[289,154],[482,154],[590,420],[382,420]],'#f5e4b8'));
  if(rain)alpha(c,.06,()=>rect(c,0,0,768,432,'#768e8b'));
  dust(c,st.time,night);
}

function panelBase(c){rect(c,0,0,768,432,'#d9d5bf');rect(c,0,299,768,133,'#b2ad96');for(let i=0;i<8;i++)line(c,i*112,432,i*112+45,299,'#c9c3ab');}
function travelPanel(c,st){const name=st.scene?.panel?.scene||st.action;panelBase(c);
  if(name==='station'){rect(c,0,0,768,104,'#acb7ad');for(const x of[82,349,618])rect(c,x,0,12,299,'#9b9d87');rect(c,263,128,247,17,'#8c9d91');rect(c,287,151,12,148,'#8b9b8e');rect(c,472,151,12,148,'#8b9b8e');drawChapterFigure(c,{x:379,floorY:402,height:211,backpack:true,pants:'#8b9388',time:st.time});drawChapterFigure(c,{x:559,floorY:392,height:214,older:true,shirt:'#b3ab8e',pants:'#8a8371',time:st.time});suitcase(c,185,358,false);}
  else if(name==='train'){rect(c,0,0,768,432,'#84928a');for(const x of[52,329,608]){box(c,x,52,203,173,7,'#b0b4a0','#7c897b','#d1cbb0');rect(c,x+9,62,185,152,'#344d5c');line(c,x+10,165,x+194,165,'#667968');}rect(c,0,294,768,138,'#969782');for(const x of[49,328,607]){box(c,x,278,174,64,11,'#8c9d86','#657c6e','#b6c2a7');rect(c,x+12,341,8,68,'#6d806f');}drawChapterFigure(c,{x:410,floorY:413,height:211,pose:'sit',seatY:343,deskY:296,shirt:'#a8b59f',nearHand:{x:434,y:350},farHand:{x:404,y:352},pants:'#8b9388',time:st.time});folded(c,460,326,64);}
  else if(name==='arrival'){rect(c,0,0,768,134,'#b6c6c0');poly(c,[[0,30],[768,30],[700,148],[53,148]],'#b4af98');for(const x of[55,358,708])rect(c,x,137,12,165,'#a7a58d');rect(c,600,184,116,60,'#adbca6');for(let i=0;i<5;i++)line(c,615,194+i*9,698,194+i*9,'#d2d7be');drawChapterFigure(c,{x:381,floorY:412,height:212,backpack:true,pants:'#8b9388',time:st.time});suitcase(c,465,363,false);}
  else if(name==='bus'){rect(c,0,0,768,432,'#c3c7af');rect(c,43,47,415,184,'#a9bbb1');for(let i=0;i<7;i++){const x=48+i*61;rect(c,x,92,48,135,i%2?'#b7bd9f':'#aab59c');rect(c,x+8,107,12,17,'#dae0c9');}rect(c,496,32,13,366,'#8f9b84');line(c,498,90,715,90,'#98a28a',5);box(c,571,252,144,88,11,'#96aa8e','#718874','#bac8ab');drawChapterFigure(c,{x:446,floorY:414,height:212,backpack:true,nearHand:{x:491,y:234},pants:'#8b9388',time:st.time});suitcase(c,316,360,false);}
  else if(name==='checkin'){
    rect(c,0,0,768,299,'#e1d8bf');
    rect(c,58,54,211,122,'#b8b59b');
    for(let i=0;i<5;i++)line(c,78,75+i*16,247,75+i*16,'#dedcc0');
    const person={x:481,floorY:415,height:211,backpack:true,nearHand:{x:441,y:308},pants:'#8b9388',time:st.time};
    drawChapterFigure(c,person);
    drawChapterFigure(c,{x:304,floorY:393,height:205,older:true,shirt:'#b3ab8e',pants:'#8a8371',time:st.time});
    const d={x:196,top:313,w:263,depth:16,floor:418};
    deskBase(c,d);
    deskTop(c,d);
    rect(c,368,307,44,2,P.paper);
    keys(c,429,305);
    drawChapterFigure(c,person,'hands');
  }
  else if(name==='stairs'){rect(c,0,0,768,432,'#d9d2bb');for(let i=0;i<7;i++){const x=140+i*69,y=402-i*32;rect(c,x,y,70,432-y,'#b4a48a');line(c,x,y,x+69,y,'#e0c9a2',3);}line(c,179,279,645,65,'#8a8f79',5);for(let i=0;i<6;i++)line(c,205+i*77,268-i*35,205+i*77,355-i*35,'#9a9b83',3);drawChapterFigure(c,{x:390,floorY:306,height:211,pose:'idle',backpack:true,nearHand:{x:416,y:218},pants:'#8b9388',time:st.time});uprightCase(c,398,226);drawChapterFigure(c,{x:390,floorY:306,height:211,pose:'idle',backpack:true,nearHand:{x:416,y:218},time:st.time},'hands');}
  else drawHome(c,st);
}

export function drawThreeScene(ctx,act,options={}){ctx.imageSmoothingEnabled=false;const st={time:Number(options.time)||0,actTime:Number(options.actTime)||0,action:String(options.action||''),kind:String(options.kind||''),heartSeen:!!options.heartSeen,phase:options.phase||'',dialogueIndex:Number(options.dialogueIndex)||0,gazeTime:Number(options.gazeTime)||0,scene:options.scene||{}};if(st.kind==='panel'||st.scene.panel)travelPanel(ctx,st);else if(act===0)drawHome(ctx,st);else if(act===1)meadow(ctx,st);else drawDorm(ctx,st,act);}
