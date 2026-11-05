import { C, rect, line, poly, disc, grain, lamp, figure, clamp } from './home-pixels.js';

// Each room is a little inhabited stage, not a plan view. The door points are
// shared with the controller, so the visible opening and the route agree.
export const COMMON_ANCHORS = Object.freeze({
  hall: { ports: [
    { id:'h-a', to:'bedroom', x:116, y:255, label:'卧室', exitX:222, exitY:283 },
    { id:'h-p', to:'parents', x:604, y:214, label:'父母的房间' },
    { id:'h-t', to:'bath', x:647, y:319, label:'洗手间' },
    { id:'h-l', to:'living', x:365, y:371, label:'客厅' },
  ], rest:{x:293,y:114}, focus:{x:385,y:285} },
  living: { ports: [
    { id:'l-h', to:'hall', x:679, y:221, label:'走廊' },
    { id:'l-k', to:'kitchen', x:712, y:322, label:'厨房' },
    { id:'l-b', to:'balcony', x:82, y:250, label:'阳台' },
  ], rest:{x:70,y:116}, focus:{x:478,y:286} },
  kitchen: { ports:[{id:'k-l',to:'living',x:74,y:278,label:'回客厅'}], rest:{x:167,y:120}, focus:{x:512,y:277} },
  balcony: { ports:[{id:'b-l',to:'living',x:690,y:275,label:'回屋里'}], rest:{x:93,y:229}, focus:{x:339,y:256} },
  parents: { ports:[{id:'p-h',to:'hall',x:88,y:279,label:'回走廊'}], rest:{x:283,y:122}, focus:{x:448,y:287} },
  bath: { ports:[{id:'t-h',to:'hall',x:82,y:274,label:'回走廊'}], rest:{x:247,y:119}, focus:{x:432,y:258} },
});

const ages=[4,8,13,16,18,18];
const heights=[111,143,172,191,196,196];
const shadow='#77715f';

function alpha(c,a,fn){c.save();c.globalAlpha=a;fn();c.restore();}
function peopleVisible(o){return !/^(empty|away|outside|no-people)$/.test(o.action);}

function roomBase(c,{night=false,floor=340,wood=false}={}){
  rect(c,0,0,768,432,night?'#aaa18e':C.wall);
  rect(c,0,0,768,20,night?'#968b77':'#d5c6a9');
  line(c,0,20,768,20,night?'#c5b698':'#eee3cd');
  rect(c,0,floor,768,432-floor,wood?'#b9a080':night?'#a59e8d':'#c7c0ae');
  rect(c,0,floor-8,768,8,night?'#8e8069':'#b29b78');
  line(c,0,floor-9,768,floor-9,'#ddc8a6');
  if(wood){
    for(let y=floor+13;y<432;y+=24){line(c,0,y,768,y,'#a68d70');for(let x=(y%48)*8;x<768;x+=179)line(c,x,y-22,x,y,'#b09a7d');}
    for(let i=0;i<12;i++){const x=(i*147+43)%768,y=floor+15+(i*17)%77;rect(c,x,y,24+i%3*11,1,'#cbb395');}
  }else{
    for(let y=floor+22;y<432;y+=30)line(c,0,y,768,y,'#aaa691');
    for(let x=-80;x<850;x+=111)line(c,384+(x-384)*.68,floor,x,432,'#b2ad98');
  }
  alpha(c,.06,()=>poly(c,[[0,floor],[768,floor],[768,floor+14],[0,floor+21]],shadow));
}

function shadeSide(c,side='right',night=false){
  const fill=night?'#9b9485':'#d2c9b6';
  if(side==='right')poly(c,[[704,20],[768,0],[768,432],[704,341]],fill);
  else poly(c,[[0,0],[50,22],[50,341],[0,432]],fill);
}

function frame(c,x,y,w,h,{open=true,night=false,inside='#b7ad97',leaf=false}={}){
  rect(c,x-8,y-7,w+16,h+14,'#987b58');
  rect(c,x-5,y-4,w+10,h+8,'#c5a47a');
  rect(c,x,y,w,h,inside);
  rect(c,x,y,w,4,'#826d50');
  line(c,x-5,y-3,x+w+5,y-3,'#e4c9a1',2);
  rect(c,x-5,y,3,h,'#e1c29a');
  rect(c,x+w+1,y,4,h,'#a68a68');
  rect(c,x-8,y+h,w+16,5,'#b39b79');
  if(!open){
    rect(c,x+2,y+4,w-4,h-5,night?'#ae9574':'#c7a67c');
    grain(c,x+6,y+9,w-12,h-20,7);
    rect(c,x+10,y+20,w-20,h*.35,'#b79770');
    line(c,x+11,y+22,x+w-11,y+22,'#dbc09a');
    rect(c,x+w-20,y+h*.53,12,3,'#b7b2a0');
    rect(c,x+w-18,y+h*.53+2,3,6,'#8f8066');
    line(c,x+2,y+h-2,x+w-2,y+h-2,night?'#e9d6a7':'#b6b3a4');
  }else if(leaf){
    poly(c,[[x,y],[x+22,y+7],[x+22,y+h-7],[x,y+h]],'#b99972');
    line(c,x+20,y+10,x+20,y+h-10,'#d8bb92',2);
  }
}

function town(c,x,y,w,h,t,night=false){
  c.save();c.beginPath();c.rect(x,y,w,h);c.clip();
  rect(c,x,y,w,h,night?'#77858d':'#b6c3c2');
  rect(c,x,y+h*.58,w,h*.42,night?'#8a9189':'#b3b8aa');
  const blocks=[[.04,.42,.20,.66],[.24,.30,.16,.74],[.51,.10,.19,.94],[.76,.36,.24,.68]];
  blocks.forEach((b,i)=>{
    const bx=x+b[0]*w,by=y+b[1]*h,bw=b[2]*w,bh=b[3]*h;
    rect(c,bx,by,bw,bh,night?(i%2?'#718080':'#7d8986'):(i%2?'#97aaa9':'#9eadac'));
    rect(c,bx+2,by-3,bw-4,3,night?'#83918f':'#acb9b5');
    for(let py=by+12;py<y+h;py+=17)for(let px=bx+5;px<bx+bw-4;px+=10)rect(c,px,py,4,6,night&&((px+py+i)%4<1)?'#d4bd85':night?'#8e9e98':'#bdc9c0');
  });
  line(c,x-5,y+h*.74,x+w+5,y+h*.82,night?'#66746f':'#92a198');
  for(let i=0;i<8;i++){
    const tx=x+i*w/7,ty=y+h-8+Math.sin(i*1.7)*8;
    disc(c,tx,ty,18+i%3*4,night?'#697c70':'#8f9e7e');
    disc(c,tx-5,ty-5,12+i%3*3,night?'#758676':'#a0ae89');
  }
  c.restore();
}

function windowBox(c,x,y,w,h,o,{curtains=true,side='both'}={}){
  rect(c,x-7,y-7,w+14,h+16,'#b39168');
  town(c,x,y,w,h,o.time,o.night);
  rect(c,x+w*.48,y,5,h,'#c4a77e');
  line(c,x+w*.48+1,y,x+w*.48+1,y+h,'#e7d0aa');
  rect(c,x,y+h*.61,w,5,'#b89b74');
  line(c,x,y+h*.61,x+w,y+h*.61,'#e2c9a4');
  rect(c,x-10,y+h,w+20,8,'#d4bd98');
  line(c,x-10,y+h,x+w+10,y+h,'#f1e1bf',2);
  if(curtains){
    const sway=Math.sin(o.time*.85)*2;
    if(side!=='right'){
      poly(c,[[x-11,y-12],[x+25,y-12],[x+19+sway,y+h-14],[x-15+sway,y+h-5]],'#ded6bf');
      line(c,x-2,y-10,x+2+sway,y+h-12,'#c6c2ad');
      line(c,x+14,y-8,x+10+sway,y+h-18,'#eee6ce',2);
    }
    if(side!=='left'){
      poly(c,[[x+w-24,y-12],[x+w+13,y-12],[x+w+17-sway,y+h],[x+w-18-sway,y+h-11]],'#e8dfc7');
      line(c,x+w-12,y-8,x+w-4-sway,y+h-12,'#cbc7b0');
      line(c,x+w+5,y-8,x+w+8-sway,y+h-9,'#f2e9d3',2);
    }
    rect(c,x-18,y-15,w+36,3,'#a68965');
  }
}

function mug(c,x,y,color='#d7d9c7',steam=false,t=0){
  rect(c,x-6,y-14,13,14,color);rect(c,x-5,y-15,11,2,'#f0ead8');
  line(c,x+7,y-11,x+11,y-11,color,2);line(c,x+11,y-11,x+11,y-4,color,2);line(c,x+7,y-4,x+11,y-4,color,2);
  line(c,x-4,y-1,x+4,y-1,'#aaa992');
  if(steam)steamWisp(c,x,y-18,t,2);
}

function steamWisp(c,x,y,t,count=3){
  for(let i=0;i<count;i++){
    const phase=(t*.35+i*.31)%1,yy=y-phase*27,xx=x+Math.sin(phase*5+i)*3;
    alpha(c,(1-phase)*.17,()=>{line(c,xx,yy,xx+Math.sin(t+i)*3,yy-5,'#f4ebd3',2);});
  }
}

function bowl(c,x,y,{food=true,hot=false,t=0}={}){
  poly(c,[[x-13,y-8],[x+14,y-8],[x+10,y+3],[x-9,y+3]],'#deddd0');
  rect(c,x-11,y-9,23,3,'#f0e9d7');
  if(food)rect(c,x-8,y-8,17,2,'#ddd3b5');
  line(c,x-8,y+3,x+9,y+3,'#b5b5a4');
  if(hot)steamWisp(c,x,y-11,t,2);
}

function chair(c,x,y,{back=true,wood='#ab885e'}={}){
  if(back){rect(c,x-18,y-109,4,105,wood);rect(c,x+16,y-109,4,105,wood);rect(c,x-18,y-110,38,8,'#c19b70');rect(c,x-17,y-90,35,5,wood);}
  rect(c,x-21,y-65,44,7,'#c4a377');rect(c,x-19,y-59,5,61,wood);rect(c,x+15,y-59,5,61,wood);
}

function paper(c,x,y,w=43,h=24,seed=0){
  poly(c,[[x,y],[x+w,y+1],[x+w-1,y+h],[x-1,y+h-1]],'#eee6cf');
  for(let i=0;i<4;i++)rect(c,x+5,y+5+i*4,w-12-(i+seed)%3*5,1,'#b2ab97');
  line(c,x+w-4,y+h-4,x+w,y+h,'#d2c7ad');
}

function hangingLamp(c,x,y,on=true){
  line(c,x,22,x,y-15,'#a79b80',2);
  poly(c,[[x-18,y-15],[x+18,y-15],[x+23,y-1],[x-23,y-1]],'#d1c2a1');
  line(c,x-23,y,x+23,y,on?'#f5e2b2':'#e4d9bd',2);
}

function nightVeil(c,o){
  if(o.night)alpha(c,.06,()=>rect(c,0,0,768,432,'#36414b'));
}

function drawHall(c,o){
  roomBase(c,{night:o.night,floor:312});
  poly(c,[[0,20],[285,79],[285,312],[0,432]],o.night?'#b0a58e':'#d7ccb6');
  poly(c,[[478,79],[768,16],[768,432],[478,312]],o.night?'#9e9684':'#cbc2ad');
  rect(c,285,79,193,234,o.night?'#aaa08b':'#ded2b9');
  line(c,285,79,285,312,'#c2af90',2);line(c,478,79,478,312,'#a89a80',2);
  for(let i=0;i<7;i++)line(c,285+i*32,313,30+i*117,432,'#aba38d');
  [328,348,375,409].forEach(y=>line(c,0,y,768,y,'#b3aa94'));
  frame(c,326,103,105,208,{open:o.act===5,night:o.night,inside:'#a9aba0',leaf:true});
  if(o.act===5){rect(c,330,109,92,196,'#b4b9ad');rect(c,335,110,61,190,'#c3c5b7');line(c,335,280,394,280,'#999e90');}
  // Child's door occupies the nearer west wall, revealing a small slice only.
  frame(c,58,119,151,228,{open:o.doorOpen,night:o.night,inside:'#b5ad96',leaf:true});
  if(o.doorOpen){
    rect(c,82,153,105,117,o.night?'#9ba7a7':'#b9c6c2');
    rect(c,125,153,4,117,'#c4ac88');rect(c,79,269,110,5,'#d5c09a');
    poly(c,[[80,152],[94,152],[90,294],[76,290]],'#ded6bf');
    rect(c,117,296,78,34,'#c8b08d');rect(c,117,292,78,7,'#e0d2b8');
    rect(c,91,293,23,34,'#b38e63');rect(c,93,291,21,4,'#d3b183');
    if(o.act>0)rect(c,87,276,32,6,'#c3a277');
    rect(c,58,119,18,228,'#b79a73');
  }
  // Northern east doorway and a lower foreground wet-room entrance.
  frame(c,526,112,91,188,{open:true,night:o.night,inside:'#cfc4ac',leaf:true});
  rect(c,555,221,52,46,'#c4c1aa');rect(c,551,217,61,9,'#ded2bb');
  rect(c,577,202,25,15,'#e3dac3');line(c,554,254,607,258,'#aaa98f');
  frame(c,622,145,110,262,{open:true,night:o.night,inside:'#b7c1b8',leaf:true});
  rect(c,659,294,65,6,'#e5e3d3');poly(c,[[660,300],[723,300],[712,315],[671,315]],'#d5d8cb');
  line(c,690,314,690,375,'#989f91',3);rect(c,670,248,39,29,'#9daea9');
  // A slim cabinet, hooks, and a mirror make the corridor feel lived in.
  poly(c,[[221,235],[270,246],[270,328],[221,342]],'#b49368');
  poly(c,[[217,234],[265,244],[274,238],[226,228]],'#d5b58a');
  line(c,227,270,263,278,'#dbc29a');line(c,227,302,263,307,'#8f7657');
  rect(c,239,269,15,3,'#a6987c');
  poly(c,[[239,151],[268,156],[268,211],[239,215]],'#a88964');
  poly(c,[[242,155],[265,159],[265,207],[242,210]],o.night?'#87958e':'#aebfba');
  line(c,244,160,263,164,'#d4ded1');
  for(let i=0;i<3;i++){rect(c,236+i*10,127+i*2,4,7,'#a38a65');line(c,238+i*10,134+i*2,241+i*10,139+i*2,'#a79570');}
  line(c,247,138,246,151,'#9b947c');rect(c,243,151,8,4,'#b4ae98');
  const markY=[277,258,240,220,211];
  for(let i=0;i<=Math.min(o.act,4);i++)rect(c,212,markY[i],8+i,1,i===o.act?'#877963':'#b0a184');
  poly(c,[[332,329],[404,329],[421,350],[320,350]],'#9e9781');
  for(let i=0;i<6;i++)line(c,330+i*13,333,325+i*15,347,'#b7ac91');
  hangingLamp(c,380,79,o.night);
  if(!o.night)alpha(c,.08,()=>poly(c,[[65,121],[140,119],[437,432],[213,432]],'#f9edcd'));
  if(o.act===0&&peopleVisible(o)){
    const px=407+Math.sin(o.time*.45)*8;
    figure(c,px,357,{height:172,age:30,pose:'walk',facing:-1,time:o.time,shirt:'#aab29c'});
    poly(c,[[px-25,267],[px+15,266],[px+18,302],[px-27,305]],'#ddd5bc');
    line(c,px-24,278,px+13,280,'#b8c1ac');
  }else if(o.act===2&&o.beat>0&&o.childPresent!==false&&peopleVisible(o)){
    figure(c,364,369,{height:172,age:13,pose:'idle',facing:-1,time:o.time,shirt:'#acb4a2'});
  }
  // Foreground framing, deliberately only at the outermost edges.
  rect(c,0,0,15,432,'#a78a66');rect(c,751,0,17,432,'#9b8262');
  nightVeil(c,o);
}

function sofa(c,x,y,child=false,t=0){
  alpha(c,.13,()=>poly(c,[[x-8,y+51],[x+181,y+51],[x+200,y+61],[x+5,y+65]],shadow));
  rect(c,x+9,y+43,7,17,'#8e785b');rect(c,x+159,y+43,7,17,'#8e785b');
  rect(c,x,y-59,175,94,'#929b86');
  poly(c,[[x,y-59],[x+162,y-63],[x+175,y-51],[x+175,y+35],[x,y+35]],'#a6af99');
  rect(c,x+10,y-45,72,58,'#b4bba5');rect(c,x+87,y-45,74,58,'#b1b9a1');
  line(c,x+11,y-44,x+81,y-44,'#c7cbb5');line(c,x+89,y-44,x+159,y-44,'#c7cbb5');
  rect(c,x+8,y+7,158,30,'#b6bca5');line(c,x+10,y+9,x+163,y+9,'#d0d1b9',2);
  line(c,x+85,y+11,x+85,y+36,'#969f88');
  rect(c,x-8,y-20,23,66,'#9ba48e');rect(c,x+158,y-20,24,66,'#9aa38d');
  rect(c,x-7,y-22,22,7,'#bdc3ac');rect(c,x+158,y-22,23,7,'#bdc3ac');
  if(child){poly(c,[[x+55,y-47],[x+105,y-54],[x+124,y-8],[x+62,y-1]],'#bfc3ab');line(c,x+62,y-44,x+101,y-49,'#d9d8bd');}
  else{rect(c,x+118,y-34,33,31,'#c4b99b');line(c,x+121,y-30,x+146,y-30,'#daceaf');}
}

function drawLiving(c,o){
  roomBase(c,{night:o.night,floor:345});shadeSide(c,'right',o.night);
  // The sliding door is a real dark/light threshold, with only one open half.
  frame(c,30,84,139,249,{open:true,night:o.night,inside:o.night?'#7c8985':'#afbfbb'});
  town(c,36,88,126,187,o.time,o.night);
  rect(c,37,275,125,52,o.night?'#a4a897':'#c5c7af');
  rect(c,104,89,5,238,'#c4b08d');line(c,108,90,108,328,'#ead6b2');
  rect(c,159,89,3,238,'#d6c1a0');
  poly(c,[[27,70],[57,70],[50+Math.sin(o.time*.8)*2,331],[23,329]],'#ded7c1');
  line(c,38,79,35+Math.sin(o.time)*2,319,'#bfc4b1');
  alpha(c,o.night?.035:.11,()=>poly(c,[[34,294],[103,294],[393,431],[143,431]],'#fff0cb'));
  sofa(c,165,316,o.act===0,o.time);
  if(o.act===0){
    if(peopleVisible(o)&&o.childPresent!==false)
    figure(c,296+Math.sin(o.time*.5)*13,386,{height:114,age:4,pose:'walk',time:o.time,shirt:'#d1bd8e',trousers:'#929e86'});
    poly(c,[[147,370],[227,364],[256,390],[171,398]],'#aebdb7');
    line(c,166,376,229,373,'#cbd3c1');
  }
  // Low table, in front of the sofa but outside the diagonal route.
  rect(c,294,365,6,37,'#997b55');rect(c,374,354,6,39,'#997b55');
  poly(c,[[283,344],[369,339],[386,351],[299,361]],'#d1b084');
  poly(c,[[299,361],[386,351],[386,356],[299,366]],'#aa875d');
  line(c,287,345,368,340,'#e5c79e');
  if(o.act===3)paper(c,313,345,34,15,1);else mug(c,339,349,'#d1d4bf',false,o.time);
  frame(c,625,65,94,191,{open:true,night:o.night,inside:o.night?'#a5987e':'#cbbda0',leaf:true});
  rect(c,651,91,46,105,o.night?'#a0937a':'#d0c4ac');
  line(c,654,199,700,199,'#a18e6d');
  rect(c,652,198,44,35,'#b69c75');rect(c,651,196,47,4,'#d3b78e');
  // Kitchen opening turns slightly toward us on the foreground side wall.
  poly(c,[[701,232],[768,249],[768,398],[701,355]],'#9c835f');
  poly(c,[[708,242],[768,257],[768,390],[708,353]],o.night?'#bbab87':'#c7bea5');
  poly(c,[[718,289],[768,300],[768,347],[718,327]],'#a7a18a');
  line(c,718,289,768,300,'#e1d5b9',3);
  if(o.night)alpha(c,.12,()=>poly(c,[[708,299],[768,314],[768,432],[620,432]],'#f9d897'));
  // Small household cabinet, with a shallow bowl rather than a wall of props.
  rect(c,391,177,139,60,'#b08b5d');rect(c,388,173,145,7,'#d4b58a');
  rect(c,399,183,59,48,'#bc986c');rect(c,463,183,59,48,'#bc986c');
  rect(c,448,202,8,3,'#9a8b6e');rect(c,465,202,8,3,'#9a8b6e');grain(c,400,184,50,43,2);
  poly(c,[[423,168],[458,168],[452,174],[430,174]],'#d7d4bd');
  // Quiet clock and a small television with no readable broadcast image.
  disc(c,500,81,24,'#ae9673');disc(c,500,81,21,'#e9e0c9');
  for(let i=0;i<12;i++){const a=i*Math.PI/6;rect(c,500+Math.sin(a)*17,81-Math.cos(a)*17,2,2,'#9f967f');}
  const a=o.night?2.4:o.act===0?4.9:1.7;line(c,500,81,500+Math.sin(a)*11,81-Math.cos(a)*11,'#807a66',2);line(c,500,81,509,75,'#807a66');
  rect(c,544,112,61,49,'#756f60');rect(c,548,116,53,40,o.night?'#88938c':'#9eaaa2');
  rect(c,551,137,46,17,o.night?'#7e8983':'#b0b9ac');line(c,557,128,591,128,'#b8c1b1');
  line(c,561,163,588,163,'#9e947b',2);
  // Back chairs and sitters are below the dining surface in the depth order.
  chair(c,478,381);chair(c,589,389);
  const dining=peopleVisible(o)&&(o.act===1||(o.act!==3&&!o.night));
  if(dining){
    if(o.act===1){
      if(o.childPresent!==false)figure(c,453,380,{height:178,age:8,pose:'write',facing:1,time:o.time,shirt:'#b6bdaa'});
      figure(c,586,391,{height:234,age:34,pose:'write',facing:-1,time:o.time,shirt:'#b4b29b'});
    }else{
      if(o.act===0||o.childPresent!==false)figure(c,471,382,{height:o.act===0?232:heights[o.act]*1.20,age:o.act===0?30:ages[o.act],pose:'sit',facing:1,time:o.time,gesture:o.act===5?1:0,shirt:'#abb5a1'});
      figure(c,592,391,{height:234,age:35+o.act*3,pose:'sit',facing:-1,time:o.time,gesture:o.beat%3===1?1:0,shirt:'#c1b69c'});
    }
  }
  if(o.act===3&&peopleVisible(o))figure(c,267,366,{height:190,age:43,pose:'sit',facing:1,time:o.time,shirt:'#afb59d'});
  // The tabletop covers seated laps and legs, leaving hands and faces nearby.
  alpha(c,.13,()=>poly(c,[[391,391],[627,383],[651,403],[412,416]],shadow));
  rect(c,416,303,8,104,'#99764f');rect(c,604,299,8,96,'#99764f');rect(c,444,294,6,89,'#a18057');
  poly(c,[[394,280],[590,271],[628,297],[423,313]],'#cfab7b');
  poly(c,[[423,313],[628,297],[628,306],[423,322]],'#a98156');
  line(c,398,280,589,272,'#e4c59a',2);grain(c,434,285,132,21,3);
  if(o.act===1){
    paper(c,461,282,72,23);line(c,496,283,496,306,'#c3b79c');
    rect(c,505,289,19,1,'#a5a691');
  }else{
    bowl(c,474,286,{hot:!o.night,t:o.time});bowl(c,574,291,{t:o.time});
    if(o.act===0||o.act===2)bowl(c,524,307,{t:o.time});
    if(o.act>=4){paper(c,430,286,41,25,2);paper(c,432,284,41,25,3);rect(c,443,294,14,1,'#8d9c8b');}
    line(c,494,289,505,277,'#8b7555');line(c,497,290,508,278,'#a58a61');
  }
  mug(c,603,287,'#c8cebb',false,o.time);
  hangingLamp(c,497,58,!o.night||o.act>=4);
  if(o.night)alpha(c,.08,()=>poly(c,[[476,60],[518,60],[655,345],[368,345]],'#f9dda0'));
  if(o.act===5)alpha(c,.11,()=>poly(c,[[188,390],[324,369],[419,386],[278,413]],'#e4e3cd'));
  nightVeil(c,o);
}

function tileWall(c,x,y,w,h){
  rect(c,x,y,w,h,'#d6d6c6');
  for(let yy=y;yy<y+h;yy+=31)line(c,x,yy,x+w,yy,'#bec4b4');
  for(let xx=x;xx<x+w;xx+=48)line(c,xx,y,xx,y+h,'#c2c8ba');
}

function drawKitchen(c,o){
  roomBase(c,{night:o.night,floor:350});shadeSide(c,'right',o.night);
  frame(c,25,115,103,238,{open:true,night:o.night,inside:o.night?'#a79a80':'#d7c9aa',leaf:false});
  rect(c,42,176,69,95,'#bcad8e');rect(c,46,210,64,8,'#d4b58b');
  tileWall(c,200,135,510,158);
  windowBox(c,326,61,171,122,o,{curtains:false});
  // A fixed borrowed-light pane is distinct from the exterior south window.
  rect(c,172,54,78,64,'#b6b7a6');rect(c,177,59,68,53,'#cbd4c8');
  rect(c,178,77,66,2,'#b7c3b7');line(c,179,61,240,110,'#dce0cf');
  // L counter: a long back segment and a near right return.
  rect(c,219,281,469,111,'#bcab89');
  for(let i=0;i<5;i++){
    const x=226+i*91;rect(c,x,294,83,87,i%2?'#c5b493':'#cdbb98');
    line(c,x+7,303,x+75,303,'#decdac');rect(c,x+59,307,13,3,'#9b9681');
  }
  rect(c,211,274,486,12,'#e1dbc5');line(c,212,274,698,274,'#f0e9d2',2);
  poly(c,[[660,275],[768,306],[768,426],[660,389]],'#b7a584');
  poly(c,[[653,271],[768,301],[768,313],[653,285]],'#e0d7bf');
  line(c,658,273,768,303,'#f2e8ce',2);
  line(c,692,303,692,396,'#a09073');line(c,740,317,740,414,'#a09073');
  // Steel sink, subtle dark water and a working tap.
  poly(c,[[371,273],[453,273],[465,282],[383,285]],'#a5aea4');
  poly(c,[[382,275],[445,275],[451,279],[389,282]],'#858f89');
  line(c,382,275,446,275,'#d1d7ca');
  line(c,418,271,418,243,'#b6bdb0',4);line(c,418,243,438,243,'#cbd1c2',4);line(c,437,243,437,252,'#b6bdb0',3);
  if(!o.night&&o.act<3){line(c,437,254,437,276,'#c7d7cc');rect(c,436,260+o.time*11%12,2,4,'#e2e9da');}
  else{const yy=253+(o.time*.3%1)*24;alpha(c,.6,()=>rect(c,438,yy,1,2,'#d7e2d4'));}
  // Stove and a lid, with local, slow steam rather than room-filling smoke.
  poly(c,[[542,272],[628,272],[639,282],[550,284]],'#b0b3a6');
  for(const x of [565,610]){disc(c,x,278,9,'#73786c');disc(c,x,278,5,'#a7a998');}
  poly(c,[[551,250],[591,250],[588,272],[555,272]],'#aaa995');
  rect(c,548,248,46,4,'#c3c2ab');disc(c,571,244,4,'#838a7a');line(c,552,259,541,256,'#7c8275',3);
  if(!o.night||o.act===4)steamWisp(c,573,241,o.time,4);
  rect(c,621,284,5,3,'#827e6d');rect(c,630,284,5,3,'#827e6d');
  // Tall refrigerator tucks behind the door rather than blocking the route.
  rect(c,145,170,67,216,'#b9c2b4');rect(c,149,174,59,207,'#d1d7c7');
  line(c,149,243,208,243,'#a6b19f',2);rect(c,199,217,4,17,'#969f8d');rect(c,199,254,4,23,'#969f8d');
  rect(c,159,188,24,30,'#e5ddc6');rect(c,164,193,15,1,'#b7b59d');rect(c,164,200,12,1,'#b7b59d');disc(c,179,188,3,'#9ca68a');
  // Microwave on a shallow shelf. Its warm little door marks the late meal.
  rect(c,246,199,83,7,'#b99b71');rect(c,252,151,72,48,'#cbd0c0');
  rect(c,258,158,51,33,o.night&&o.act===4?'#c2ad79':'#7f8b82');
  rect(c,262,162,43,25,o.night&&o.act===4?'#e0c38a':'#8f9c91');
  rect(c,313,160,5,8,'#9caa99');disc(c,315,180,4,'#a5af9e');
  if(o.night&&o.act===4)bowl(c,284,179,{food:true,t:o.time});
  rect(c,277,206,5,14,'#a68b65');rect(c,313,206,5,14,'#a68b65');
  // Washer's round front is quiet and ordinary, never a quest target.
  rect(c,333,297,83,91,'#cbd0bf');disc(c,375,344,29,'#b4c0b2');disc(c,375,344,23,'#81968c');disc(c,375,344,18,'#a7b8aa');
  line(c,361,332,382,329,'#c2d0bf',2);rect(c,340,304,44,4,'#b1bca9');disc(c,399,307,5,'#b0baa7');
  // Cloth and board add soft shapes to the hard tile rhythm.
  poly(c,[[474,184],[501,184],[505+Math.sin(o.time*.7),230],[476,228]],'#b8c4b2');
  line(c,482,188,483,226,'#e0dfc6');line(c,493,188,495,228,'#8fa68f');line(c,476,205,502,205,'#a8b9a3');
  rect(c,499,229,23,43,'#b58f62');disc(c,510,229,6,'#b58f62');disc(c,510,228,2,'#897b60');grain(c,503,238,15,29,1);
  if(o.act===4&&o.night&&peopleVisible(o)){
    const supper=o.childPresent!==false&&(o.beat>=2||/late|supper|meal|夜食/.test(o.action));
    figure(c,472,420,{height:204,age:supper?18:45,pose:'reach',facing:-1,time:o.time,shirt:supper?'#a8b3a0':'#b9b49a'});
    figure(c,633,417,{height:199,age:47,pose:'idle',facing:-1,time:o.time,shirt:'#c4b99e'});
    mug(c,613,282,'#d0d4bd');
  }else if(peopleVisible(o)){
    figure(c,499+Math.sin(o.time*.35)*3,417,{height:198,age:33+o.act*3,pose:o.act<2?'write':'reach',facing:-1,time:o.time,shirt:'#adb29b'});
    if(o.act===1&&o.childPresent!==false){figure(c,335,420,{height:143,age:8,pose:'idle',facing:1,time:o.time,shirt:'#c3b993'});}
    if(o.act===3&&o.childPresent!==false&&(o.beat>=2||/cup|water|拿杯/.test(o.action))){figure(c,355,420,{height:194,age:16,pose:'reach',facing:1,time:o.time,shirt:'#b1bca8'});mug(c,391,282,'#d5dac6');}
  }
  hangingLamp(c,447,37,true);
  if(o.night)alpha(c,.07,()=>poly(c,[[422,40],[471,40],[656,351],[243,351]],'#ffe3a8'));
  rect(c,0,0,13,432,'#aa8d65');nightVeil(c,o);
}

function drawBalcony(c,o){
  roomBase(c,{night:o.night,floor:344});
  // Glass and distant town occupy the upper portion; a real parapet below.
  rect(c,37,24,587,195,'#aa9678');
  town(c,48,35,564,181,o.time,o.night);
  const sky=o.night?'#7f8c91':'#bbc8c4';
  rect(c,48,35,564,38,sky);
  for(const x of [48,228,416,605]){rect(c,x,35,5,183,'#c2ad8b');line(c,x+1,36,x+1,214,'#ead5af');}
  rect(c,47,183,566,6,'#c2ad8b');line(c,47,183,611,183,'#e7d2ac');
  rect(c,37,219,588,125,o.night?'#b0ad97':'#d1cbb4');rect(c,30,210,602,11,'#dfd1b4');
  line(c,31,210,631,210,'#efe2c5',2);line(c,40,321,620,321,'#c0b99f');
  alpha(c,o.night?.025:.10,()=>poly(c,[[47,221],[224,221],[546,432],[262,432]],'#f9edcb'));
  // A fine outside wire and tree crowns make the third-floor height legible.
  c.save();c.beginPath();c.rect(48,35,564,175);c.clip();
  line(c,49,193,612,207,o.night?'#65766c':'#889c84');
  for(let i=0;i<9;i++){
    const x=72+i*65,y=219+Math.sin(i*1.3)*8;
    disc(c,x,y,31,o.night?'#6e806c':'#8da27d');disc(c,x-8,y-12,22,o.night?'#7c8e76':'#a4b58b');
  }c.restore();
  // Only the west half is hung with clothes; the doorway remains navigable.
  line(c,42,61,343,76,'#9e977b',2);line(c,39,92,320,104,'#b2a88a');
  const sway=Math.sin(o.time*.8)*2;
  const shirts=[{x:96,y:85,w:66,col:'#e4dbc2'},{x:196,y:91,w:70,col:'#b8c3ad'},{x:278,y:96,w:42,col:'#b7c4bb'}];
  shirts.forEach((s,i)=>{
    line(c,s.x-10,s.y-14,s.x,s.y-25,'#8f927c');line(c,s.x,s.y-25,s.x+11,s.y-13,'#8f927c');
    poly(c,[[s.x-11,s.y-13],[s.x+12,s.y-13],[s.x+s.w*.52,s.y+8],[s.x+s.w*.30,s.y+24],[s.x+18,s.y+16],[s.x+21+sway,s.y+111],[s.x-24+sway,s.y+112],[s.x-19,s.y+17],[s.x-32,s.y+25],[s.x-44,s.y+8]],s.col);
    line(c,s.x-13,s.y+3,s.x-12+sway,s.y+104,i===0?'#cfcbb3':'#9eaf99');
    line(c,s.x+9,s.y+6,s.x+11+sway,s.y+103,'#d5dbc5');
    rect(c,s.x-18,s.y-18,4,10,'#a5946c');rect(c,s.x+11,s.y-17,4,10,'#b29e73');
  });
  // A hanging basket is seen edge-on; a little stool stays off the passage.
  poly(c,[[53,239],[83,239],[79,260],[57,261]],'#b9a782');
  line(c,58,242,78,242,'#d1bd98');rect(c,61,232,4,13,'#a98d61');rect(c,71,233,4,10,'#b9a276');
  rect(c,102,370,6,36,'#a38a60');rect(c,145,365,6,35,'#a38a60');
  poly(c,[[94,356],[137,351],[155,363],[109,373]],'#c3a175');line(c,97,356,136,352,'#ddc097');
  // Aloe: stiff leaves, with barely perceptible tip movement.
  poly(c,[[531,359],[574,359],[569,394],[538,394]],'#b99e7e');rect(c,527,355,52,7,'#d1b390');
  rect(c,532,356,42,3,'#807b5c');
  const tip=Math.sin(o.time*.7)*.8;
  [[548,293+tip],[519,313],[570,305],[539,316],[581,325],[553,311]].forEach(([x,y],i)=>poly(c,[[550,358],[x,y],[x+5,y+5],[557,360]],i%2?'#91a386':'#7f9879'));
  // Houseward doorway gives a warm, partially occluded view back inside.
  frame(c,643,112,112,247,{open:true,night:o.night,inside:o.night?'#a89b80':'#d4c4a5',leaf:true});
  rect(c,669,197,67,62,'#b69f7a');rect(c,669,193,67,8,'#d3b38b');
  poly(c,[[658,317],[747,317],[747,352],[658,352]],'#c4bca8');
  if((o.act===0||o.act===5)&&peopleVisible(o)){
    figure(c,429,416,{height:196,age:30+o.act*3,pose:'reach',facing:-1,time:o.time,shirt:'#b2b7a1'});
    if(o.act===0)poly(c,[[380,294],[427,290],[433,340],[389,344]],'#ddd4bc');
  }
  if(o.act===1&&peopleVisible(o)){
    if(o.childPresent!==false)figure(c,395,414,{height:145,age:8,pose:'reach',facing:-1,time:o.time,shirt:'#c6bd99'});
    figure(c,518,414,{height:196,age:34,pose:'idle',facing:-1,time:o.time,shirt:'#b4bba6'});
  }
  // Rails cast subtle straight marks rather than a dramatic cage of shadows.
  alpha(c,o.night?.02:.07,()=>{line(c,225,348,366,432,'#8d917a',3);line(c,414,347,555,432,'#8d917a',3);});
  nightVeil(c,o);
}

function drawParents(c,o){
  roomBase(c,{night:o.night,floor:354,wood:true});shadeSide(c,'left',o.night);
  frame(c,27,119,110,237,{open:true,night:o.night,inside:'#b8ad96',leaf:true});
  rect(c,61,185,57,106,'#b8a281');line(c,60,227,117,227,'#d9bd94');
  // Wardrobe doors are broad quiet planes, not texture noise.
  rect(c,169,68,154,284,'#ac8960');rect(c,175,74,142,271,'#be9c71');
  line(c,246,75,246,345,'#967a55',2);rect(c,237,203,4,26,'#928970');rect(c,252,203,4,26,'#a2987c');
  grain(c,181,84,55,254,1);grain(c,256,84,48,254,4);
  rect(c,167,64,158,7,'#d3b285');line(c,170,65,322,65,'#e0c49a');
  windowBox(c,514,43,196,170,o,{curtains:true});
  alpha(c,o.night?.025:.08,()=>poly(c,[[520,181],[657,181],[489,432],[281,432]],'#fff0cf'));
  // Bed frame, headboard and a loosely folded quilt.
  rect(c,355,203,265,130,'#a7855d');rect(c,350,198,275,12,'#c5a174');
  line(c,356,203,617,203,'#dec097');grain(c,365,216,246,81,6);
  alpha(c,.15,()=>poly(c,[[311,388],[637,388],[665,411],[343,424]],shadow));
  rect(c,327,365,9,46,'#947450');rect(c,618,359,10,43,'#947450');
  poly(c,[[350,280],[615,276],[654,359],[318,374]],'#d4c8ac');
  poly(c,[[318,374],[654,359],[654,385],[319,402]],'#b8ae94');
  poly(c,[[351,280],[613,278],[640,329],[334,341]],'#e0d8bf');
  // Two pillows, varied rather than mirrored perfectly.
  poly(c,[[374,264],[460,263],[471,290],[365,292]],'#eee5cf');
  poly(c,[[489,265],[581,262],[595,289],[482,292]],'#e7ddc4');
  line(c,372,287,465,286,'#c8c3ab');line(c,489,286,589,284,'#c7bea4');
  poly(c,[[337,325],[635,316],[654,359],[320,375]],'#b4bca5');
  line(c,342,329,634,320,'#d1d3b8',2);line(c,329,359,645,347,'#9eaa93');
  poly(c,[[319,374],[654,359],[654,385],[319,401]],'#a8b39c');
  for(let i=0;i<5;i++)line(c,347+i*58,373-i*3,345+i*59,396-i*3,'#bfc7ad');
  // One compact bedside cabinet, actually attached to the mattress side.
  rect(c,650,290,73,100,'#b18e63');rect(c,646,284,81,9,'#d2b186');
  rect(c,658,303,57,31,'#bd9b70');rect(c,679,315,14,3,'#958b6c');
  grain(c,658,342,57,39,8);lamp(c,690,284,!o.night||o.act>=3);
  mug(c,665,286,'#d6d8c3');
  // Glasses and a cotton basket belong to routine, not to hidden revelations.
  line(c,701,284,711,284,'#8b8e7b');line(c,713,283,721,283,'#8b8e7b');line(c,710,283,714,283,'#8b8e7b');
  poly(c,[[358,386],[406,383],[408,402],[362,407]],'#b0a28a');
  line(c,363,391,403,387,'#d1bea0');rect(c,368,384,31,7,'#ded8bf');
  if((o.act===1||o.act===2)&&!o.night&&peopleVisible(o)){
    figure(c,354,414,{height:195,age:34+o.act*3,pose:'write',facing:1,time:o.time,shirt:'#c2baa1'});
    poly(c,[[386,316],[424,313],[429,329],[389,334]],'#c7cfba');
    line(c,394,317,420,317,'#e0e3cb');
  }else if(o.act===3&&peopleVisible(o)){
    figure(c,349,413,{height:193,age:42,pose:'sit',facing:1,time:o.time,shirt:'#b4b7a0'});
    rect(c,385,314,17,12,'#aaa88d');disc(c,393,316,8,'#bdb69c');
  }
  if(o.act>=4)paper(c,378,320,44,25,3);
  nightVeil(c,o);
}

function drawBath(c,o){
  roomBase(c,{night:o.night,floor:350});
  tileWall(c,139,37,600,313);
  rect(c,132,26,615,10,'#bdbea9');
  // The only window is fixed, high and borrowed-light: never a street view.
  rect(c,526,57,151,68,'#b2b7a7');rect(c,533,64,137,53,o.night?'#becbbd':'#d6dfd0');
  for(let i=0;i<6;i++)rect(c,537+i*22,67,2,46,'#c4d1c2');
  rect(c,536,87,132,2,'#c0cdbd');line(c,539,69,661,110,'#e0e5d5');
  rect(c,702,41,24,23,'#b1bba9');for(let i=0;i<4;i++)rect(c,706,45+i*4,16,1,'#8f9e8e');
  frame(c,28,116,106,241,{open:true,night:o.night,inside:o.night?'#a89e87':'#cdc1a6',leaf:true});
  rect(c,50,181,68,101,'#b5a68a');rect(c,52,260,66,5,'#d3bb96');
  // Shallow basin and exposed pipe keep this compact wet room believable.
  rect(c,252,129,139,104,'#b4aa8a');rect(c,258,135,127,92,'#a4b7b0');
  line(c,264,141,374,215,'#c8d7ca');line(c,267,141,375,214,'#c8d7ca');
  rect(c,247,234,149,5,'#d8cdaf');
  poly(c,[[249,273],[388,273],[407,290],[236,291]],'#e5e4d4');
  poly(c,[[236,291],[407,290],[392,317],[252,317]],'#d1d8ca');
  poly(c,[[256,279],[381,279],[389,287],[248,287]],'#aabcb1');
  line(c,319,273,319,253,'#b3c0b2',4);line(c,319,253,333,253,'#d5dece',4);line(c,333,253,333,261,'#b9c7b7',2);
  line(c,321,317,321,345,'#a2b0a1',5);line(c,321,345,341,345,'#a2b0a1',5);
  rect(c,260,261,17,10,'#b8c9b2');rect(c,279,254,9,18,'#d2d8c4');
  if(o.act<2){rect(c,202,365,4,20,'#b7ba9f');rect(c,229,363,4,20,'#b7ba9f');poly(c,[[197,359],[226,356],[238,362],[205,366]],'#ccd0b6');}
  // A towel has a real hem and a little damp weight at one lower corner.
  line(c,442,177,506,177,'#a9b4a1',3);
  poly(c,[[448,178],[499,178],[499,253],[451,255]],'#bdcbb8');
  line(c,454,185,455,247,'#dbe0c9');line(c,480,183,481,250,'#a6bca5');line(c,451,247,497,246,'#d2dbc1',2);
  // Hand shower and hose, no figure or intrusive camera in this room.
  line(c,590,168,590,217,'#a4b2a2',3);poly(c,[[584,150],[598,154],[595,170],[584,167]],'#bac6b5');
  let px=590,py=215;for(let i=1;i<=16;i++){const xx=590+Math.sin(i/16*Math.PI)*25,yy=215+i*7;line(c,px,py,xx,yy,'#aebaa8',2);px=xx;py=yy;}
  line(c,590,327,568,327,'#9eac9a',3);rect(c,563,320,8,14,'#bdc9b6');
  // Low sanitary fixture in the depth plane, modestly occluded by the floor.
  poly(c,[[512,365],[594,359],[616,390],[516,399],[495,383]],'#d6ddcf');
  poly(c,[[530,369],[579,365],[590,385],[530,390],[516,381]],'#aebeb2');
  line(c,519,392,606,384,'#e5e8d6');
  poly(c,[[637,393],[660,390],[671,403],[647,407]],'#a6b29e');
  for(let i=0;i<4;i++)line(c,642+i*5,394,650+i*5,402,'#7d8e7b');
  // One falling drop, very local; there is no magical open drain passage.
  const d=(o.time*.27)%1;alpha(c,.62,()=>rect(c,333,263+d*20,1,3,'#e0e9da'));
  alpha(c,.07,()=>poly(c,[[302,369],[378,365],[425,394],[342,403]],'#e5e8d9'));
  rect(c,0,0,13,432,'#a28d6b');rect(c,751,0,17,432,'#b5ac94');
  nightVeil(c,o);
}

export function drawCommonRoom(ctx,room,o={}){
  const state={act:clamp(Math.floor(o.act??0),0,5),time:o.time??0,night:!!o.night,doorOpen:o.doorOpen!==false,beat:o.beat??0,action:o.action??'',visited:o.visited};
  ctx.save();ctx.imageSmoothingEnabled=false;
  const drawers={hall:drawHall,living:drawLiving,kitchen:drawKitchen,balcony:drawBalcony,parents:drawParents,bath:drawBath};
  (drawers[room]??drawLiving)(ctx,state);
  ctx.restore();
}
