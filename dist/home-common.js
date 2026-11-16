import { C, rect, line, poly, disc, grain, lamp, figure, clamp } from './home-pixels.js?v=cleanup-20261116';

// Each room is a little inhabited stage, not a plan view. The door points are
// shared with the controller, so the visible opening and the route agree.
export const COMMON_ANCHORS = Object.freeze({
  hall: { ports: [
    { id:'h-a', to:'bedroom', x:114, y:288, floorY:384, label:'卧室', exitX:206, exitY:360 },
    { id:'h-p', to:'parents', x:550, y:258, floorY:342, label:'父母的房间' },
    { id:'h-t', to:'bath', x:695, y:306, floorY:402, label:'洗手间' },
    { id:'h-l', to:'living', x:365, y:371, floorY:420, label:'客厅' },
  ], rest:{x:112,y:180}, focus:{x:385,y:285} },
  living: { ports: [
    { id:'l-h', to:'hall', x:653, y:221, floorY:345, label:'走廊' },
    { id:'l-k', to:'kitchen', x:729, y:322, floorY:359, label:'厨房' },
    { id:'l-b', to:'balcony', x:82, y:250, floorY:333, label:'阳台' },
  ], rest:{x:190,y:116}, focus:{x:478,y:286} },
  kitchen: { ports:[{id:'k-l',to:'living',x:74,y:278,floorY:353,label:'回客厅'}], rest:{x:167,y:168}, focus:{x:512,y:277} },
  balcony: { ports:[{id:'b-l',to:'living',x:690,y:275,floorY:359,label:'回屋里'}], rest:{x:605,y:208}, focus:{x:339,y:256} },
  parents: { ports:[{id:'p-h',to:'hall',x:88,y:279,floorY:356,label:'回走廊'}], rest:{x:283,y:74}, focus:{x:448,y:287} },
  bath: { ports:[{id:'t-h',to:'hall',x:82,y:274,floorY:357,label:'回走廊'}], rest:{x:255,y:232}, focus:{x:432,y:258} },
});

// Contact geometry in the same logical pixels used by the drawing below.
// These are the visible upper edges, not the centre of the dust sprite.
// The controller applies the sprite radius once when settling on a surface.
const surface=(id,x1,x2,y1,y2=y1)=>Object.freeze({id,x1,x2,y1,y2});
export const COMMON_SURFACES = Object.freeze({
  hall:Object.freeze([
    surface('floor',22,746,420),
    surface('bedroom-frame',37,193,432-46*(120/285)-240,432-46*(120/285)-240+138*.14),
    surface('shoe-cabinet',217,268,241),
  ]),
  living:Object.freeze([
    surface('floor',22,746,420),
    surface('wall-seam',182,196,118),
    surface('sofa-back',177,330,260),
    surface('sofa-left-arm',157,179,298),
    surface('sofa-right-arm',323,345,298),
    surface('sofa-seat-left',178,249,326),
    surface('sofa-seat-right',253,323,326),
    surface('low-table',286,369,363),
    surface('sideboard',388,533,253),
    surface('dining-table',394,614,300),
  ]),
  kitchen:Object.freeze([
    surface('floor',22,746,420),
    surface('fridge',145,209,170),
    surface('microwave',252,324,151),
    surface('counter-left',211,367,279),
    surface('sink-dry-edge',453,532,279),
    surface('counter-return',640,736,279),
  ]),
  balcony:Object.freeze([
    surface('floor',22,746,420),
    surface('inner-sill',30,632,210),
    surface('stool',94,141,365),
  ]),
  parents:Object.freeze([
    surface('floor',22,746,420),
    surface('wardrobe',166,305,76),
    surface('bed-quilt',318,580,355),
    surface('bedside-cabinet',684,743,326),
  ]),
  bath:Object.freeze([
    surface('floor',22,746,420),
    surface('mirror-shelf',247,386,234),
    surface('basin-left-dry-rim',236,261,294),
    surface('basin-right-dry-rim',383,393,294),
  ]),
});

const ages=[4,8,13,16,18,18];
const heights=[111,143,172,191,196,196];
const childShirts=['#b7bdab','#b6bdaa','#b3c0b7','#b1bca8','#a8b3a0','#a8b3a0'];
const shadow='#77715f';

function alpha(c,a,fn){c.save();c.globalAlpha=a;fn();c.restore();}
function peopleVisible(o){return !/^(empty|away|outside|no-people)$/.test(o.action);}

// Local furniture uses one oblique projection: a depth of d always recedes
// (+d,-0.55d). Front edges stay horizontal; supports share their top's corners.
function topPlane(c,x,y,w,d,color){
  const rise=Math.round(d*.55);
  poly(c,[[x,y],[x+w,y],[x+w+d,y-rise],[x+d,y-rise]],color);
}
function box(c,x,y,w,h,d,{front='#bc986c',top='#d9ba91',side='#a07f58',edge='#e3c9a2'}={}){
  const rise=Math.round(d*.55);
  poly(c,[[x+w,y],[x+w+d,y-rise],[x+w+d,y+h-rise],[x+w,y+h]],side);
  rect(c,x,y,w,h,front);
  topPlane(c,x,y,w,d,top);
  line(c,x,y,x+w,y,edge);
}
function cushion(c,x,y,w,h,d,{front='#b8c1a6',top='#d0d7ba',side='#9eac92',edge='#dde1c8'}={}){
  const rise=Math.round(d*.55),r=Math.min(3,Math.floor(h/3));
  poly(c,[[x+w-r,y+1],[x+w+d-r,y-rise+1],[x+w+d,y-rise+r],
    [x+w+d-2,y+h-rise-r],[x+w-r,y+h-1]],side);
  poly(c,[[x+r,y],[x+w-r,y],[x+w,y+r],[x+w-1,y+h-r],
    [x+w-r-2,y+h],[x+r+1,y+h],[x,y+h-r],[x,y+r]],front);
  poly(c,[[x+r,y],[x+w-r,y],[x+w+d-r,y-rise],
    [x+d+r,y-rise],[x+d,y-rise+r],[x,y+r]],top);
  line(c,x+r+1,y+1,x+w-r-2,y+1,edge);
  line(c,x+r+2,y+h-2,x+w-r-3,y+h-2,front);
}
function contact(c,x,y,w,d,a=.12){
  const rise=Math.round(d*.55);
  alpha(c,a*.45,()=>poly(c,[[x-5,y+2],[x+w+5,y+3],[x+w+d+13,y-rise+6],[x+d-4,y-rise+2]],shadow));
  alpha(c,a,()=>poly(c,[[x,y],[x+w,y],[x+w+d+3,y-rise+2],[x+d,y-rise]],shadow));
}
function oval(c,x,y,rx,ry,color){
  for(let i=-Math.ceil(ry);i<=Math.ceil(ry);i++){
    const half=Math.round(rx*Math.sqrt(Math.max(0,1-i*i/(ry*ry))));
    rect(c,x-half,y+i,half*2+1,1,color);
  }
}
function leg(c,x,y,h,w=6,color='#a28057'){
  box(c,x,y,w,h,3,{front:color,top:'#c4a177',side:'#8e7353',edge:'#c3a177'});
}

function roomBase(c,{night=false,floor=340,wood=false}={}){
  rect(c,0,0,768,432,night?'#aaa18e':C.wall);
  rect(c,0,0,768,20,night?'#968b77':'#d5c6a9');
  line(c,0,20,768,20,night?'#c5b698':'#eee3cd');
  rect(c,0,floor,768,432-floor,wood?'#b9a080':night?'#a59e8d':'#c7c0ae');
  rect(c,0,floor-8,768,8,night?'#8e8069':'#b29b78');
  line(c,0,floor-9,768,floor-9,'#ddc8a6');
  if(wood){
    for(let y=floor+20;y<432;y+=28){line(c,0,y,768,y,'#ac9579');for(let x=(y%56)*8-60;x<840;x+=216)line(c,x+47,y-26,x,y,'#b49e82');}
    for(let i=0;i<12;i++){const x=(i*147+43)%768,y=floor+15+(i*17)%77;rect(c,x,y,24+i%3*11,1,'#cbb395');}
  }else{
    for(let y=floor+31;y<432;y+=34)line(c,0,y,768,y,'#b3ae9b');
    for(let x=-40;x<1010;x+=136)line(c,x,floor,x-(432-floor)/.55,432,'#b9b39f');
  }
  alpha(c,.06,()=>poly(c,[[0,floor],[768,floor],[768,floor+14],[0,floor+21]],shadow));
}

function shadeSide(c,side='right',night=false){
  const fill=night?'#9b9485':'#d2c9b6';
  if(side==='right')poly(c,[[704,20],[768,0],[768,432],[704,341]],fill);
  else poly(c,[[0,0],[50,22],[50,341],[0,432]],fill);
}

function frame(c,x,y,w,h,{open=true,night=false,inside='#b7ad97',leaf=false,handleLeft=false}={}){
  rect(c,x-8,y-7,w+16,h+14,'#987b58');
  rect(c,x-5,y-4,w+10,h+8,'#c5a47a');
  rect(c,x,y,w,h,inside);
  poly(c,[[x,y],[x+w,y],[x+w+6,y-3],[x+6,y-3]],'#b29a77');
  poly(c,[[x,y],[x+6,y-3],[x+6,y+h-3],[x,y+h]],'#cbb18a');
  poly(c,[[x+w,y],[x+w+6,y-3],[x+w+6,y+h-3],[x+w,y+h]],'#948368');
  rect(c,x,y,w,3,'#a18d6c');
  line(c,x-5,y-3,x+w+5,y-3,'#e4c9a1',2);
  rect(c,x-5,y,3,h,'#e1c29a');
  rect(c,x+w+1,y,4,h,'#a68a68');
  box(c,x-8,y+h,w+10,5,6,{front:'#b39b79',top:'#d1bc99',side:'#998365',edge:'#dfcbaa'});
  if(!open){
    rect(c,x+2,y+4,w-4,h-5,night?'#ae9574':'#c7a67c');
    grain(c,x+6,y+9,w-12,h-20,7);
    rect(c,x+10,y+20,w-20,h*.35,'#b79770');
    line(c,x+11,y+22,x+w-11,y+22,'#dbc09a');
    const hx=handleLeft?x+11:x+w-20;
    rect(c,hx,y+h*.53,12,3,'#b7b2a0');
    rect(c,hx+2,y+h*.53+2,3,6,'#8f8066');
    line(c,x+2,y+h-2,x+w-2,y+h-2,night?'#e9d6a7':'#b6b3a4');
  }else if(leaf){
    poly(c,[[x,y],[x+20,y-10],[x+20,y+h-10],[x,y+h]],'#b99972');
    line(c,x+18,y-7,x+18,y+h-12,'#d8bb92',2);
    line(c,x,y,x+20,y-10,'#e2c9a3');
  }
}

function wallQuad(c,x1,x2,top1,top2,bot1,bot2,color){
  poly(c,[[x1,top1],[x2,top2],[x2,bot2],[x1,bot1]],color);
}

// A side wall recedes: its floor join is a slanted line. Door sills sit on that
// line and heads stay parallel to it, while both jambs remain vertical.
function hallSill(side,x){
  return side==='left'?432-x*(120/285):312+(x-478)*(120/290);
}

function wallDoor(c,side,x1,x2,height,{open=false,night=false,glass=false,leaf=false,inside='#b7ad97',detail=null}={}){
  const sill=x=>hallSill(side,x);
  const b1=sill(x1),b2=sill(x2);
  // The head leans slightly the other way from the sill, so the door widens
  // toward the near edge instead of becoming a leaning parallelogram.
  const rise=(x2-x1)*(side==='left'?.14:-.10);
  const t1=b1-height,t2=t1+rise,topAt=x=>t1+(x-x1)/(x2-x1)*rise;
  const railY=(x,f)=>topAt(x)+(sill(x)-topAt(x))*f;
  // A shallow stone threshold overlaps the hall floor at the wall base.
  wallQuad(c,x1-8,x2+8,b1+2,b2+2,b1+7,b2+7,night?'#8d8068':'#ad9a7d');
  wallQuad(c,x1-9,x2+9,t1-8,t2-8,b1+2,b2+2,'#987b58');
  wallQuad(c,x1-5,x2+5,t1-4,t2-4,b1+1,b2+1,night?'#ab8c66':'#c5a47a');
  wallQuad(c,x1,x2,t1,t2,b1,b2,inside);
  wallQuad(c,x1,x2,t1,t2,t1+4,t2+4,night?'#8b7a61':'#a18d6c');
  const b3=sill(x1+3),t3=topAt(x1+3),b4=sill(x2-3),t4=topAt(x2-3);
  wallQuad(c,x1,x1+3,t1+4,t3+4,b1,b3,night?'#a38663':'#e1c29a');
  wallQuad(c,x2-3,x2,t4+4,t2+4,b4,b2,'#a68a68');
  if(open){
    if(detail)detail({x1,x2,t1,t2,b1,b2,sill,height});
    if(leaf){
      const dir=side==='left'?1:-1,ex=x2+20*dir;
      poly(c,[[x2,t2],[ex,t2+7],[ex,b2+7],[x2,b2]],night?'#a98c68':'#bb9a72');
      line(c,ex-2,t2+7,ex-2,b2+6,night?'#c0a37b':'#d8bb92',2);
      line(c,x2,t2,ex,t2+7,'#e2c9a3');
      rect(c,x2+5*dir,(t2+b2)*.5,3,7,'#9c8663');
    }
  }else{
    const px1=x1+1,px2=x2-1,pt1=topAt(px1)+4,pt2=topAt(px2)+4;
    wallQuad(c,px1,px2,pt1,pt2,b1-1,b2-1,night?'#ad9370':'#c1a077');
    line(c,px1,pt1,px2,pt2,night?'#c4aa82':'#ddbe92');
    const st1=x1+(x2-x1)*.28,st2=x1+(x2-x1)*.72;
    for(const sx of [st1,st2])line(c,sx,topAt(sx)+8,sx,sill(sx)-2,night?'#9d8563':'#b18f67');
    const rail1=railY(px1,.34),rail2=railY(px2,.34);
    line(c,px1+3,rail1,px2-3,rail2,night?'#9e8664':'#b59068');
    if(glass){
      const gx1=x1+7,gx2=x2-7;
      wallQuad(c,gx1,gx2,railY(gx1,.12),railY(gx2,.12),railY(gx1,.55),railY(gx2,.55),night?'#93a9a3':'#bfd0c8');
      line(c,gx1,railY(gx1,.12),gx2,railY(gx2,.12),night?'#c1d2ca':'#e2ece4');
      line(c,gx1+(gx2-gx1)/2,railY(gx1+(gx2-gx1)/2,.12),gx1+(gx2-gx1)/2,railY(gx1+(gx2-gx1)/2,.55),night?'#8ba199':'#adc1b9');
    }
    const hy=railY(x2,.56);
    rect(c,x2-13,hy,3,7,night?'#c7b083':'#d7c096');
    rect(c,x2-13,hy,3,1,'#efe0bb');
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

function chair(c,x,y,{back=true,wood='#ab885e',seatY}={}){
  const seat=seatY??y-65,d=14,rise=8;
  contact(c,x-20,y,41,d,.09);
  // Rear posts continue through the seat to the same recessed floor plane.
  leg(c,x-18+d,seat-rise-43,y-seat+43,4,wood);
  leg(c,x+16+d,seat-rise-43,y-seat+43,4,wood);
  if(back){
    box(c,x-18+d,seat-rise-44,38,11,3,{front:'#bd9a6e',top:'#d5b88d',side:'#9b7d57',edge:'#dbc098'});
    box(c,x-17+d,seat-rise-24,35,6,3,{front:'#b7976b',top:'#cdb188',side:'#957854',edge:'#d1b68d'});
  }
  leg(c,x-18,seat+6,y-seat-6,5,wood);leg(c,x+15,seat+6,y-seat-6,5,wood);
  box(c,x-21,seat,44,6,d,{front:'#b58f63',top:'#d2b286',side:'#9d7c55',edge:'#e0c198'});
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
  c.save();c.beginPath();c.moveTo(285,312);c.lineTo(478,312);c.lineTo(768,432);c.lineTo(0,432);c.closePath();c.clip();
  for(let x=210;x<1010;x+=126)line(c,x,312,x-120/.55,432,'#b4ac96');
  [345,381,417].forEach(y=>line(c,0,y,768,y,'#b8af99'));
  c.restore();
  frame(c,326,103,105,208,{open:false,night:o.night,inside:'#a9aba0',handleLeft:true});
  // The final morning opens the entrance only about 12 cm, with the leaf
  // still covering most of the opening. It is a wind inlet, never an exit.
  if(o.act===5){
    rect(c,328,108,14,199,'#9ea99e');
    rect(c,330,110,7,190,'#bdc5b7');
    line(c,340,108,340,307,'#8f8067',2);
    line(c,329,278,339,278,'#8e998c');
  }
  // The child's door opens onto the near west wall; only a slice of the room
  // shows, and its sill stays on the wall's slanted floor join.
  wallDoor(c,'left',46,184,232,{
    open:o.doorOpen,night:o.night,leaf:o.doorOpen,
    inside:o.night?'#828e8c':'#b3b3a1',
    detail:g=>{
      const s=g.sill;
      wallQuad(c,49,181,s(49)-30,s(181)-30,s(49),s(181),o.night?'#938974':'#b7a482');
      wallQuad(c,116,168,s(116)-126,s(168)-126,s(116)-48,s(168)-48,o.night?'#7f9698':'#b0c4c2');
      line(c,116,s(116)-126,168,s(168)-126,o.night?'#ccd8d0':'#dfe6d8');
      line(c,116,s(116)-48,168,s(168)-48,o.night?'#9eb0aa':'#cbd5c6');
      line(c,142,s(142)-126,142,s(142)-48,'#c3ab86');
      wallQuad(c,56,104,s(56)-52,s(104)-52,s(56)-4,s(104)-4,o.night?'#887d6a':'#c2b394');
      line(c,56,s(56)-52,104,s(104)-52,o.night?'#a19680':'#dbcdb0');
      line(c,58,s(58)-36,102,s(102)-36,o.night?'#9d8c74':'#ac8e66');
      rect(c,62,s(62)-42,8,2,o.night?'#b9ad96':'#d8c9a9');
      rect(c,90,s(90)-42,8,2,o.night?'#b9ad96':'#d8c9a9');
      wallQuad(c,58,76,s(58)-49,s(76)-49,s(58)-38,s(76)-38,o.night?'#b3ad99':'#e4dac2');
      line(c,58,s(58)-38,76,s(76)-38,o.night?'#c6c0aa':'#f0e8d2');
      wallQuad(c,112,176,s(112)-24,s(176)-24,s(112)-7,s(176)-7,o.night?'#7f8674':'#a8b09a');
      line(c,112,s(112)-24,176,s(176)-24,o.night?'#959b87':'#c2c9b1');
    },
  });
  // The two doors on the right wall sit at different depths instead of
  // colliding: the parents' room is deeper, the wet room nearer the viewer.
  wallDoor(c,'right',500,600,196,{
    open:true,leaf:true,night:o.night,inside:o.night?'#a49b85':'#cfc4ac',
    detail:g=>{
      wallQuad(c,505,595,g.sill(505)-32,g.sill(595)-32,g.sill(505),g.sill(595),o.night?'#8f846f':'#b7a382');
      wallQuad(c,526,586,g.sill(526)-55,g.sill(586)-55,g.sill(526)-31,g.sill(586)-31,o.night?'#929d87':'#bac5a8');
      line(c,527,g.sill(527)-55,585,g.sill(585)-55,o.night?'#b1b9a0':'#dde2ca');
    },
  });
  wallDoor(c,'right',648,742,238,{
    open:true,leaf:true,night:o.night,inside:o.night?'#9ea99b':'#cbd3c2',
    detail:g=>{
      for(const h of [62,94,126,158,190])line(c,654,g.sill(654)-h,736,g.sill(736)-h,o.night?'#8c9a8c':'#b7c3b2');
      wallQuad(c,654,736,g.sill(654)-35,g.sill(736)-35,g.sill(654),g.sill(736),o.night?'#8f9b8b':'#bdc8b5');
      wallQuad(c,669,716,g.sill(669)-96,g.sill(716)-96,g.sill(669)-83,g.sill(716)-83,o.night?'#b3c1ae':'#e0e5d2');
      line(c,690,g.sill(690)-101,690,g.sill(690)-119,o.night?'#9dafa0':'#b5c8b6',3);
    },
  });
  // The very shallow shoe cabinet stands against the wall on short feet.
  contact(c,220,343,47,17,.11);
  leg(c,239,330,4,4);leg(c,268,330,4,4);
  leg(c,222,339,4,4);leg(c,251,339,4,4);
  box(c,220,245,45,94,17,{front:'#ba9669',top:'#d6b68a',side:'#987650',edge:'#e1c39a'});
  box(c,217,241,51,5,17,{front:'#c29d70',top:'#dfbf94',side:'#9e7d56',edge:'#ead0a9'});
  rect(c,225,255,35,32,'#c49f73');rect(c,225,293,35,35,'#bd986d');
  line(c,226,256,258,256,'#d9b88e');line(c,226,294,258,294,'#d1af84');
  rect(c,235,266,15,3,'#a6987c');rect(c,235,304,15,3,'#a6987c');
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
    figure(c,px,357,{height:172,age:30,role:'father',mood:'warm',look:1,sleeves:'rolled',pose:'walk',facing:-1,time:o.time,shirt:'#aab29c'});
    poly(c,[[px-25,267],[px+15,266],[px+18,302],[px-27,305]],'#ddd5bc');
    line(c,px-24,278,px+13,280,'#b8c1ac');
  }else if(o.act===2&&o.beat>0&&o.childPresent!==false&&peopleVisible(o)){
    figure(c,364,369,{height:172,age:13,role:'child',mood:'reserved',look:-1,sleeves:'long',pose:'idle',facing:-1,time:o.time,shirt:childShirts[o.act]});
  }
  // Foreground framing, deliberately only at the outermost edges.
  rect(c,0,0,15,432,'#a78a66');rect(c,751,0,17,432,'#9b8262');
  nightVeil(c,o);
}

function sofa(c,x,y,child=false,t=0){
  const d=20;
  contact(c,x-5,y+58,184,d,.12);
  leg(c,x+28,y+37,11,7,'#8e785b');leg(c,x+174,y+37,11,7,'#8e785b');
  leg(c,x+7,y+47,11,7,'#927a58');leg(c,x+153,y+47,11,7,'#927a58');
  box(c,x,y+22,173,25,d,{front:'#98a18c',top:'#b7bea7',side:'#84917d',edge:'#b9c2a9'});
  // Back cushions rest against a padded back with a visible narrow top face.
  box(c,x+12,y-56,153,72,8,{front:'#a9b29a',top:'#c6cbb2',side:'#929e87',edge:'#d0d4bc'});
  cushion(c,x+19,y-49,67,58,5,{front:'#b6bea6',top:'#cbd0b7',side:'#a0ac94',edge:'#d5d8c0'});
  cushion(c,x+91,y-49,66,58,5,{front:'#b1baa1',top:'#c8ceb4',side:'#9ba88e',edge:'#d1d7bb'});
  // The two seat pads share one plane and a shallow, rounded-looking edge.
  cushion(c,x+13,y+10,71,13,19,{front:'#aab59b',top:'#c1c8ad',side:'#94a185',edge:'#d6dabf'});
  cushion(c,x+88,y+10,70,13,19,{front:'#a8b298',top:'#bdc6aa',side:'#929f83',edge:'#d2d8b9'});
  // Both arms have the same depth; the near faces finish at the front rail.
  cushion(c,x-8,y-18,22,65,20,{front:'#a0ab92',top:'#c1c9af',side:'#88967e',edge:'#d2d8ba'});
  cushion(c,x+158,y-18,22,65,20,{front:'#9ca88f',top:'#bec7ab',side:'#84937b',edge:'#cfd7b7'});
  if(child){
    cushion(c,x+61,y-35,46,39,5,{front:'#c2c8ad',top:'#d5d7bc',side:'#a8b49a',edge:'#dce0c6'});
    line(c,x+66,y-31,x+102,y-31,'#d8dcc0');
  }else{
    cushion(c,x+113,y-31,31,29,4,{front:'#c4b99b',top:'#d8ccb0',side:'#a99f85',edge:'#e0d3b7'});
    line(c,x+117,y-25,x+139,y-25,'#d9cfb4');
  }
}

function diningTable(c,front=false){
  const x=394,y=300,w=220,d=38,rise=21,h=101;
  if(!front){
    contact(c,x+6,y+h+6,w-12,d,.13);
    leg(c,x+9+d,y+7-rise,h-7,7);leg(c,x+w-15+d,y+7-rise,h-7,7);
    // Rear apron and bracing sit behind the people.
    box(c,x+7+d,y+8-rise,w-14,12,3,{front:'#b18b5e',top:'#caa576',side:'#97764e',edge:'#caa778'});
  }else{
    leg(c,x+9,y+7,h,7);leg(c,x+w-15,y+7,h,7);
    box(c,x,y,w,7,d,{front:'#ad8458',top:'#d6b486',side:'#94734d',edge:'#e7caa0'});
    rect(c,x+9,y+8,w-20,10,'#b68e61');line(c,x+10,y+8,x+w-12,y+8,'#c8a373');
    line(c,x+49,y-4,x+114,y-4,'#ccaa7d');
  }
}

function tableSheet(c,x,y,w,d=16,seed=0){
  topPlane(c,x,y,w,d,'#eee6cf');
  line(c,x,y,x+w,y,'#d4c8ad');
  const rise=d*.55;
  for(let i=0;i<3;i++){
    const yy=y-3-i*3,offset=(y-yy)*2;
    line(c,x+offset+5,yy,x+w+offset-8-(i+seed)%3*4,yy,'#b9b09a');
  }
}

function drawLiving(c,o){
  roomBase(c,{night:o.night,floor:345});
  // The east return uses the same shallow 0.55 rise as the furniture depth.
  // A steep, full-height diagonal here made the kitchen opening read as stairs.
  poly(c,[[704,20],[768,0],[768,380],[704,345]],o.night?'#9b9485':'#d2c9b6');
  // The sliding door is a real dark/light threshold, with only one open half.
  frame(c,30,84,139,249,{open:true,night:o.night,inside:o.night?'#7c8985':'#afbfbb'});
  town(c,36,88,126,187,o.time,o.night);
  rect(c,37,275,125,52,o.night?'#a4a897':'#c5c7af');
  rect(c,104,89,5,238,'#c4b08d');line(c,108,90,108,328,'#ead6b2');
  rect(c,159,89,3,238,'#d6c1a0');
  poly(c,[[27,70],[57,70],[50+Math.sin(o.time*.8)*2,331],[23,329]],'#ded7c1');
  line(c,38,79,35+Math.sin(o.time)*2,319,'#bfc4b1');
  alpha(c,o.night?.035:.11,()=>poly(c,[[34,294],[103,294],[393,431],[143,431]],'#fff0cb'));
  // A tiny old nail and rough paint seam are a real high resting ledge on
  // the west wall, clear of the balcony glass and the sliding door opening.
  line(c,182,118,196,118,o.night?'#91836b':'#b6a080');
  rect(c,185,116,3,3,o.night?'#82765f':'#9b8768');
  line(c,183,119,195,119,o.night?'#c1b497':'#e2d2b3');
  sofa(c,165,316,o.act===0,o.time);
  if(o.act===0){
    if(peopleVisible(o)&&o.childPresent!==false)
    figure(c,296+Math.sin(o.time*.5)*13,386,{height:114,age:4,role:'child',mood:'curious',look:1,sleeves:'rolled',pose:'walk',time:o.time,shirt:childShirts[o.act],trousers:'#929e86'});
    poly(c,[[147,370],[227,364],[256,390],[171,398]],'#aebdb7');
    line(c,166,376,229,373,'#cbd3c1');
  }
  // Four legs attach directly below the four corners of one thick tabletop.
  contact(c,289,407,79,18,.12);
  leg(c,310,358,39,5);leg(c,379,358,39,5);
  leg(c,292,368,39,5);leg(c,361,368,39,5);
  box(c,286,363,83,5,18,{front:'#b08a5d',top:'#d8b78b',side:'#96734d',edge:'#e9cea4'});
  rect(c,294,369,67,6,'#b68e61');
  if(o.act===3)tableSheet(c,307,361,34,11,1);else mug(c,339,361,'#d1d4bf',false,o.time);
  // H joins L without a door. Plaster reveals and the continuing floor mark
  // the passage; there is no wooden door frame, leaf, handle or threshold.
  rect(c,600,137,95,208,o.night?'#9b8f77':'#ad9f85');
  rect(c,596,137,4,208,o.night?'#b4a98f':'#e3d5b8');
  rect(c,600,133,95,4,o.night?'#a99c81':'#d5c6a7');
  rect(c,604,145,87,181,o.night?'#9a8c75':'#b4a68b');
  rect(c,604,308,87,33,o.night?'#8b8170':'#97886f');
  line(c,604,308,691,308,o.night?'#a89a7e':'#8a7d64',2);
  line(c,604,149,691,149,o.night?'#8f816a':'#a4967b',2);
  rect(c,629,173,29,37,o.night?'#8f8069':'#a99572');
  rect(c,632,176,23,31,o.night?'#b3a386':'#c9ba99');
  poly(c,[[695,137],[700,134],[700,345],[695,345]],o.night?'#a99d84':'#d1c1a2');
  // Kitchen opening turns toward us on the foreground side wall; its sill
  // follows the same receding floor join as the wall it cuts through.
  const ks=x=>345+(x-704)*.55;
  wallQuad(c,701,768,ks(701)-190,ks(768)-190,ks(701)+3,ks(768)+3,'#9c835f');
  wallQuad(c,705,768,ks(705)-184,ks(768)-184,ks(705)+1,ks(768)+1,'#c5b28f');
  wallQuad(c,709,768,ks(709)-178,ks(768)-178,ks(709),ks(768),o.night?'#948770':'#ad9e82');
  wallQuad(c,709,768,ks(709)-178,ks(768)-178,ks(709)-156,ks(768)-156,o.night?'#80725c':'#8b7c63');
  wallQuad(c,709,768,ks(709)-78,ks(768)-78,ks(709)-52,ks(768)-52,o.night?'#82745c':'#93805f');
  line(c,709,ks(709)-78,768,ks(768)-78,'#e2d2ae',3);
  wallQuad(c,709,768,ks(709)-44,ks(768)-44,ks(709),ks(768),o.night?'#887e6a':'#9c8e73');
  wallQuad(c,705,711,ks(705)-184,ks(711)-184,ks(705),ks(711),o.night?'#a38663':'#e0c49d');
  line(c,711,ks(711)-180,711,ks(711)-2,o.night?'#8a7b63':'#9b8c70',2);
  if(o.night)alpha(c,.12,()=>poly(c,[[709,334],[768,410],[768,432],[620,432]],'#f9d897'));
  // This is a floor-standing cabinet: its feet and wall contact remain visible.
  contact(c,393,351,135,18,.10);
  leg(c,411,336,5,6);leg(c,529,336,5,6);
  leg(c,397,346,5,6);leg(c,515,346,5,6);
  box(c,391,257,139,89,18,{front:'#ba9569',top:'#d6b78c',side:'#98774f',edge:'#e4c79e'});
  box(c,388,253,145,5,18,{front:'#bd996d',top:'#ddbf95',side:'#9c7b53',edge:'#ead1aa'});
  rect(c,399,267,59,68,'#c3a074');rect(c,463,267,59,68,'#c3a074');
  line(c,400,268,456,268,'#d5b58b');line(c,464,268,520,268,'#d5b58b');
  line(c,458,266,458,337,'#a5845c');
  rect(c,448,294,8,3,'#9a8b6e');rect(c,465,294,8,3,'#9a8b6e');
  oval(c,450,247,19,4,'#d7d4bd');line(c,435,249,465,249,'#b7b79e');
  // Quiet clock and a small television with no readable broadcast image.
  disc(c,500,81,24,'#ae9673');disc(c,500,81,21,'#e9e0c9');
  for(let i=0;i<12;i++){const a=i*Math.PI/6;rect(c,500+Math.sin(a)*17,81-Math.cos(a)*17,2,2,'#9f967f');}
  const [hours,minutes]=o.night?(o.act===1?[19,10]:[22,10]):[[9,10],[16,20],[17,10],[16,40],[18,20],[8,40]][o.act];
  const hourAngle=(hours%12+minutes/60)*Math.PI/6,minuteAngle=minutes*Math.PI/30;
  line(c,500,81,500+Math.sin(hourAngle)*11,81-Math.cos(hourAngle)*11,'#807a66',2);
  line(c,500,81,500+Math.sin(minuteAngle)*17,81-Math.cos(minuteAngle)*17,'#807a66');
  rect(c,544,112,61,49,'#756f60');rect(c,548,116,53,40,o.night?'#88938c':'#9eaaa2');
  rect(c,551,137,46,17,o.night?'#7e8983':'#b0b9ac');line(c,557,128,591,128,'#b8c1b1');
  line(c,561,163,588,163,'#9e947b',2);
  // Back chairs and sitters are below the dining surface in the depth order.
  diningTable(c,false);
  if(o.act===1){chair(c,453,391,{seatY:326});chair(c,586,397,{seatY:323});}
  else{chair(c,471,393,{seatY:323});chair(c,592,400,{seatY:323});}
  const dining=peopleVisible(o)&&(o.act===1||(o.act!==3&&!o.night));
  if(dining){
    if(o.act===1){
      if(o.childPresent!==false)figure(c,453,380,{height:178,age:8,role:'child',mood:'curious',look:1,sleeves:'long',pose:'read',gesture:1,handY:-83,facing:1,time:o.time,shirt:childShirts[o.act]});
      figure(c,586,391,{height:234,age:34,role:'mother',mood:'warm',look:1,sleeves:'long',pose:'listen',gesture:1,handY:-72,facing:-1,time:o.time,shirt:'#b4b29b'});
    }else{
      if(o.act===0||o.childPresent!==false)figure(c,471,382,{height:o.act===0?232:heights[o.act]*1.20,age:o.act===0?30:ages[o.act],role:o.act===0?'father':'child',mood:o.act===0?'warm':o.act===5?'calm':'reserved',look:o.act===0?-1:o.act===5?1:0,sleeves:'long',pose:o.act===5?'listen':'sit',facing:1,time:o.time,gesture:o.act===5?1:0,shirt:o.act===0?'#abb5a1':childShirts[o.act]});
      figure(c,592,391,{height:234,age:35+o.act*3,role:'mother',mood:o.act===4?'calm':'warm',look:1,sleeves:'long',pose:'listen',facing:-1,time:o.time,gesture:o.beat%3===1?1:0,shirt:'#c1b69c'});
    }
  }
  if(o.act===3&&peopleVisible(o))figure(c,267,366,{height:190,age:43,role:'father',mood:'calm',look:0,sleeves:'rolled',pose:'sit',facing:1,time:o.time,shirt:'#afb59d'});
  // The horizontal front apron hides laps; the surface remains at hand height.
  diningTable(c,true);
  if(o.act===1){
    tableSheet(c,451,297,76,26);
    line(c,489,297,515,283,'#c3b79c');
    line(c,508,291,528,291,'#a5a691');
  }else{
    bowl(c,474,286,{hot:!o.night,t:o.time});bowl(c,574,291,{t:o.time});
    if(o.act===0||o.act===2)bowl(c,524,298,{t:o.time});
    if(o.act>=4){tableSheet(c,430,298,41,22,2);tableSheet(c,433,296,41,22,3);line(c,455,290,469,290,'#8d9c8b');}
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
  // The return recedes to the right/rear, sharing the main run's depth plane.
  contact(c,219,394,431,32,.11);
  contact(c,648,394,88,92,.10);
  box(c,219,286,429,106,32,{front:'#c2b18f',top:'#d6c9aa',side:'#a49375',edge:'#dfd4b9'});
  box(c,648,286,88,106,92,{front:'#b9a887',top:'#d4c7a8',side:'#a08e72',edge:'#e0d4b8'});
  // A recessed toe-kick and real inset door panels tie the carcass to the floor.
  rect(c,224,381,511,11,'#9e9278');line(c,224,381,735,381,'#b8a78a');
  for(let i=0;i<5;i++){
    const x=226+i*89,cw=i===4?58:80;rect(c,x,301,cw,73,i%2?'#c7b694':'#cebc99');
    line(c,x+1,302,x+cw-3,302,'#e0ccaa');line(c,x+cw-2,304,x+cw-2,372,'#ab9778');
    rect(c,x+cw-21,310,13,3,'#9b9681');rect(c,x+cw-21,309,13,1,'#d8d3ba');
  }
  rect(c,658,303,68,70,'#c2b18e');line(c,659,304,724,304,'#dac5a2');rect(c,700,312,15,3,'#a1987b');
  box(c,211,279,437,7,32,{front:'#c6bda4',top:'#e5dfc8',side:'#aaa18c',edge:'#f0e9d2'});
  box(c,648,279,88,7,92,{front:'#c2b99f',top:'#e2dcc4',side:'#aaa18b',edge:'#efe7cf'});
  // The tiny join reads as a stone joint, not a broken or downward-sloping slab.
  line(c,648,279,680,261,'#d4ccb3');
  // Steel sink, subtle dark water and a working tap.
  topPlane(c,371,282,82,14,'#b4bdb0');
  topPlane(c,381,280,63,10,'#8b9990');
  line(c,372,282,452,282,'#d1d7ca');line(c,390,275,453,275,'#a1afa2');
  line(c,418,271,418,243,'#b6bdb0',4);line(c,418,243,438,243,'#cbd1c2',4);line(c,437,243,437,252,'#b6bdb0',3);
  if(!o.night&&o.act<3){line(c,437,254,437,276,'#c7d7cc');rect(c,436,260+o.time*11%12,2,4,'#e2e9da');}
  else{const yy=253+(o.time*.3%1)*24;alpha(c,.6,()=>rect(c,438,yy,1,2,'#d7e2d4'));}
  // Stove and a lid, with local, slow steam rather than room-filling smoke.
  box(c,542,282,86,3,14,{front:'#9da394',top:'#bec1b0',side:'#899283',edge:'#d2d4bf'});
  for(const x of [565,610]){oval(c,x,277,10,4,'#737e70');oval(c,x,277,6,2,'#a3ad99');}
  poly(c,[[551,250],[591,250],[588,277],[555,277]],'#aaa995');
  poly(c,[[582,251],[591,250],[588,276],[581,277]],'#909780');
  oval(c,571,250,23,5,'#c3c2ab');line(c,552,249,587,249,'#d7d6bb');
  oval(c,571,245,4,2,'#838a7a');line(c,552,259,541,256,'#7c8275',3);
  if(!o.night||o.act===4)steamWisp(c,573,241,o.time,4);
  rect(c,621,284,5,3,'#827e6d');rect(c,630,284,5,3,'#827e6d');
  // A shaded side, top seam and feet keep the refrigerator off the wall plane.
  contact(c,145,389,64,12,.13);
  leg(c,149,383,6,4,'#8e9b8b');leg(c,198,383,6,4,'#8e9b8b');
  box(c,145,170,64,213,12,{front:'#c6d0bd',top:'#e0e5d2',side:'#a7b7a4',edge:'#e6ead7'});
  rect(c,149,175,56,65,'#d3dcc9');rect(c,149,246,56,131,'#ced8c4');
  line(c,149,242,205,242,'#a6b69f',2);rect(c,198,217,4,17,'#98a58f');rect(c,198,254,4,23,'#98a58f');
  line(c,150,176,203,176,'#e5ead7');line(c,150,247,203,247,'#e2e7d4');
  rect(c,159,188,24,30,'#e5ddc6');rect(c,164,193,15,1,'#b7b59d');rect(c,164,200,12,1,'#b7b59d');disc(c,179,188,3,'#9ca68a');
  // The shelf has two brackets; the microwave's feet really touch its top.
  box(c,246,203,83,6,15,{front:'#b99b71',top:'#d5b68c',side:'#9b7e56',edge:'#e0c59b'});
  rect(c,253,209,5,15,'#a68b65');rect(c,318,209,5,15,'#a68b65');
  line(c,254,222,266,209,'#b59b74',3);line(c,319,222,331,209,'#b59b74',3);
  rect(c,257,199,4,4,'#929c8b');rect(c,314,199,4,4,'#929c8b');
  box(c,252,151,72,48,12,{front:'#cbd0c0',top:'#e0e4d1',side:'#a7b3a1',edge:'#e9ead8'});
  rect(c,258,158,51,33,o.night&&o.act===4?'#c2ad79':'#7f8b82');
  rect(c,262,162,43,25,o.night&&o.act===4?'#e0c38a':'#8f9c91');
  rect(c,313,160,5,8,'#9caa99');disc(c,315,180,4,'#a5af9e');
  if(o.night&&o.act===4)bowl(c,284,179,{food:true,t:o.time});
  // Cloth and board add soft shapes to the hard tile rhythm.
  poly(c,[[474,184],[501,184],[505+Math.sin(o.time*.7),230],[476,228]],'#b8c4b2');
  line(c,482,188,483,226,'#e0dfc6');line(c,493,188,495,228,'#8fa68f');line(c,476,205,502,205,'#a8b9a3');
  rect(c,499,229,23,43,'#b58f62');disc(c,510,229,6,'#b58f62');disc(c,510,228,2,'#897b60');grain(c,503,238,15,29,1);
  if(o.act===4&&o.night&&peopleVisible(o)){
    // A dialogue line number cannot change who is standing in the kitchen.
    // The controller marks the later meal explicitly; 'talk' stays two adults.
    const supper=o.childPresent!==false&&o.action==='supper';
    figure(c,472,420,{height:204,age:supper?18:45,role:supper?'child':'father',mood:supper?'reserved':'calm',look:supper?0:1,sleeves:supper?'long':'rolled',pose:supper?'hold':'reach',handY:-105,facing:-1,time:o.time,shirt:supper?childShirts[o.act]:'#b9b49a'});
    figure(c,633,417,{height:199,age:47,role:'mother',mood:supper?'warm':'calm',look:1,sleeves:'rolled',pose:'idle',facing:-1,time:o.time,shirt:'#c4b99e'});
    mug(c,613,282,'#d0d4bd');
  }else if(peopleVisible(o)){
    figure(c,499+Math.sin(o.time*.35)*3,417,{height:198,age:33+o.act*3,role:'mother',mood:o.act<2?'warm':'calm',look:1,sleeves:'rolled',pose:'reach',handY:-112,facing:-1,time:o.time,shirt:'#adb29b'});
    if(o.act===1&&o.childPresent!==false){figure(c,335,420,{height:143,age:8,role:'child',mood:'curious',look:1,sleeves:'long',pose:'idle',facing:1,time:o.time,shirt:childShirts[o.act]});}
    if(o.act===3&&o.childPresent!==false&&(o.beat>=2||/cup|water|拿杯/.test(o.action))){figure(c,355,420,{height:194,age:16,role:'child',mood:'reserved',look:0,sleeves:'long',pose:'hold',handY:-110,facing:1,time:o.time,shirt:childShirts[o.act]});mug(c,391,282,'#d5dac6');}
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
    const wireY=61+(s.x-42)/301*15;
    line(c,s.x,wireY+1,s.x,s.y-25,'#93957c');
    line(c,s.x,wireY+1,s.x+3,wireY-1,'#93957c');
    line(c,s.x-10,s.y-14,s.x,s.y-25,'#8f927c');line(c,s.x,s.y-25,s.x+11,s.y-13,'#8f927c');
    poly(c,[[s.x-11,s.y-13],[s.x+12,s.y-13],[s.x+s.w*.52,s.y+8],[s.x+s.w*.30,s.y+24],[s.x+18,s.y+16],[s.x+21+sway,s.y+111],[s.x-24+sway,s.y+112],[s.x-19,s.y+17],[s.x-32,s.y+25],[s.x-44,s.y+8]],s.col);
    line(c,s.x-13,s.y+3,s.x-12+sway,s.y+104,i===0?'#cfcbb3':'#9eaf99');
    line(c,s.x+9,s.y+6,s.x+11+sway,s.y+103,'#d5dbc5');
    rect(c,s.x-18,s.y-18,4,10,'#a5946c');rect(c,s.x+11,s.y-17,4,10,'#b29e73');
  });
  // A hanging basket is seen edge-on; a little stool stays off the passage.
  poly(c,[[53,239],[83,239],[79,260],[57,261]],'#b9a782');
  line(c,58,242,78,242,'#d1bd98');rect(c,61,232,4,13,'#a98d61');rect(c,71,233,4,10,'#b9a276');
  contact(c,96,407,43,16,.11);
  leg(c,115,361,37,5,'#a38a60');leg(c,150,361,37,5,'#a38a60');
  leg(c,99,370,37,5,'#a38a60');leg(c,134,370,37,5,'#a38a60');
  box(c,94,365,47,5,16,{front:'#b28b60',top:'#d8b68b',side:'#96734d',edge:'#e8cba1'});
  // Aloe: stiff leaves, with barely perceptible tip movement.
  alpha(c,.12,()=>oval(c,552,395,28,5,shadow));
  poly(c,[[529,359],[575,359],[569,394],[537,394]],'#bda180');
  poly(c,[[559,360],[575,359],[569,394],[556,394]],'#a38d70');
  line(c,537,364,541,389,'#cdb593');
  oval(c,551,357,27,6,'#d8b992');oval(c,551,357,21,4,'#807b5c');
  line(c,529,360,573,360,'#c2a17b');
  const tip=Math.sin(o.time*.7)*.8;
  [[548,293+tip],[519,313],[570,305],[539,316],[581,325],[553,311]].forEach(([x,y],i)=>poly(c,[[550,358],[x,y],[x+5,y+5],[557,360]],i%2?'#91a386':'#7f9879'));
  // Houseward doorway gives a warm, partially occluded view back inside.
  frame(c,643,112,112,247,{open:true,night:o.night,inside:o.night?'#a89b80':'#d4c4a5',leaf:false});
  rect(c,669,197,67,62,'#b69f7a');rect(c,669,193,67,8,'#d3b38b');
  poly(c,[[658,317],[747,317],[747,352],[658,352]],'#c4bca8');
  // The return side of the same D5 sliding door: left half open, right glass
  // panel fixed in view. Both panels stay on the horizontal track.
  alpha(c,.14,()=>rect(c,701,115,49,239,'#b2c7c1'));
  rect(c,698,115,4,239,'#c4b08d');line(c,701,116,701,353,'#ead6b2');
  line(c,709,161,744,135,o.night?'#babdaa':'#dedfcb');
  rect(c,643,113,112,3,'#bfa884');rect(c,643,356,112,3,'#b7a17f');
  line(c,643,359,755,359,'#d9c6a5');
  if((o.act===0||o.act===5)&&peopleVisible(o)){
    figure(c,429,416,{height:196,age:30+o.act*3,role:'father',mood:o.act===0?'warm':'calm',look:1,sleeves:'rolled',pose:'reach',facing:-1,time:o.time,shirt:'#b2b7a1'});
    if(o.act===0)poly(c,[[380,294],[427,290],[433,340],[389,344]],'#ddd4bc');
  }
  if(o.act===1&&peopleVisible(o)){
    if(o.childPresent!==false)figure(c,395,414,{height:145,age:8,role:'child',mood:'curious',look:1,sleeves:'long',pose:'reach',facing:-1,time:o.time,shirt:childShirts[o.act]});
    figure(c,518,414,{height:196,age:34,role:'mother',mood:'warm',look:1,sleeves:'long',pose:'idle',facing:-1,time:o.time,shirt:'#b4bba6'});
  }
  // Rails cast subtle straight marks rather than a dramatic cage of shadows.
  alpha(c,o.night?.02:.07,()=>{line(c,225,348,366,432,'#8d917a',3);line(c,414,347,555,432,'#8d917a',3);});
  nightVeil(c,o);
}

function drawParents(c,o){
  roomBase(c,{night:o.night,floor:354,wood:true});shadeSide(c,'left',o.night);
  frame(c,27,119,110,237,{open:true,night:o.night,inside:'#b8ad96',leaf:true});
  rect(c,61,185,57,106,'#b8a281');line(c,60,227,117,227,'#d9bd94');
  // A broad front, narrow shaded side and four feet belong to one carcass.
  contact(c,169,358,133,19,.12);
  leg(c,191,343,5,6);leg(c,309,343,5,6);
  leg(c,172,353,5,6);leg(c,290,353,5,6);
  box(c,169,80,133,273,19,{front:'#bd986a',top:'#d7b68a',side:'#9b7951',edge:'#e1c399'});
  box(c,166,76,139,5,19,{front:'#c19c6e',top:'#dfbe92',side:'#9e7b53',edge:'#ead0a7'});
  rect(c,176,89,56,253,'#c4a074');rect(c,237,89,57,253,'#c09b6e');
  line(c,177,90,231,90,'#d7b78c');line(c,238,90,292,90,'#d4b288');
  line(c,234,88,234,344,'#a0825a');
  rect(c,225,203,4,26,'#9a9277');rect(c,242,203,4,26,'#9a9277');
  for(const yy of [118,166,241,297]){line(c,181,yy,211,yy,'#cba97e');line(c,251,yy+8,278,yy+8,'#c9a57b');}
  windowBox(c,514,43,196,170,o,{curtains:true});
  alpha(c,o.night?.025:.08,()=>poly(c,[[520,181],[657,181],[489,432],[281,432]],'#fff0cf'));
  // Front footboard is horizontal. Every rear corner derives from (+88,-48).
  const bx=318,by=356,bw=262,bd=88,br=48;
  contact(c,bx+4,423,bw-8,bd,.13);
  leg(c,bx+12+bd,by+29-br,38,8,'#97764f');leg(c,bx+bw-20+bd,by+29-br,38,8,'#97764f');
  // Complete headboard, held behind the pillow end of the mattress.
  box(c,bx+bd,211,bw,112,8,{front:'#b28d60',top:'#d4b184',side:'#97734e',edge:'#e0bf95'});
  box(c,bx+bd-4,207,bw+8,7,8,{front:'#bd986b',top:'#ddbd91',side:'#9f7b53',edge:'#e9cfa5'});
  line(c,bx+bd+13,228,bx+bd+bw-14,228,'#c8a778');
  line(c,bx+bd+13,285,bx+bd+bw-14,285,'#a78257');
  leg(c,bx+12,by+29,38,8,'#97764f');leg(c,bx+bw-20,by+29,38,8,'#97764f');
  box(c,bx,by+19,bw,10,bd,{front:'#ac885d',top:'#c7a374',side:'#92724d',edge:'#d7b58b'});
  // Mattress has a real near edge and side; bedding is supported by that slab.
  box(c,bx,by,bw,19,bd,{front:'#d2c5a8',top:'#e6dec6',side:'#bdb69c',edge:'#f0e6cf'});
  line(c,bx+4,by+14,bx+bw-4,by+14,'#c1b79c');
  // Pillows are shallow cushions at the head end, not floating rectangles.
  cushion(c,390,328,88,10,25,{front:'#e1d8bf',top:'#f1e9d4',side:'#c9c4ac',edge:'#f6eedb'});
  cushion(c,503,328,90,10,25,{front:'#dcd3b9',top:'#ece3cc',side:'#c2bca3',edge:'#f3e9d3'});
  line(c,396,335,471,335,'#d0c8ae');line(c,509,335,586,335,'#ccc3a8');
  // A folded quilt covers the lower part; only its near and right edges hang.
  topPlane(c,bx,by-1,bw,49,'#bac5a8');
  rect(c,bx,by-1,bw,23,'#aab79a');
  poly(c,[[bx+bw,by-1],[bx+bw+49,by-28],[bx+bw+49,by-9],[bx+bw,by+22]],'#94a58b');
  line(c,bx+3,by,bx+bw-2,by,'#d4dbc0',2);
  line(c,bx+50,by-27,bx+bw+47,by-27,'#d5dbc0');
  for(let i=0;i<4;i++){
    const qx=bx+31+i*60;
    line(c,qx,by+3,qx+2,by+18,'#c3cdb0');
    line(c,qx+10,by-8,qx+30,by-19,'#aebda0');
  }
  // The cabinet is entirely to the right of the bed's projected side.
  contact(c,687,391,53,18,.10);
  leg(c,692,384,7,5);leg(c,731,384,7,5);
  box(c,687,330,53,54,18,{front:'#bb9568',top:'#d5b58a',side:'#98764f',edge:'#e2c398'});
  box(c,684,326,59,5,18,{front:'#c5a173',top:'#dfc096',side:'#a08056',edge:'#ecd1a9'});
  rect(c,693,340,40,22,'#c5a175');line(c,694,341,731,341,'#dbb98e');rect(c,708,350,14,3,'#9c9275');
  rect(c,693,369,40,9,'#b48e61');line(c,695,369,731,369,'#c7a474');
  lamp(c,721,326,!o.night||o.act>=3);mug(c,697,326,'#d6d8c3');
  // Glasses and a basket remain ordinary, with the basket tucked beneath bed.
  line(c,730,325,738,325,'#8b8e7b');line(c,740,324,747,324,'#8b8e7b');line(c,737,324,741,324,'#8b8e7b');
  contact(c,359,420,46,14,.07);
  box(c,359,402,46,18,14,{front:'#b3a58a',top:'#d1c0a0',side:'#998e75',edge:'#dbc9a8'});
  topPlane(c,365,401,31,10,'#ded8bf');
  if((o.act===1||o.act===2)&&!o.night&&peopleVisible(o)){
    figure(c,354,414,{height:195,age:34+o.act*3,role:'mother',mood:'calm',look:0,sleeves:'rolled',pose:'read',handY:-83,facing:1,time:o.time,shirt:'#c2baa1'});
    poly(c,[[386,316],[424,313],[429,329],[389,334]],'#c7cfba');
    line(c,394,317,420,317,'#e0e3cb');
  }else if(o.act===3&&peopleVisible(o)){
    figure(c,349,413,{height:193,age:42,role:'father',mood:'calm',look:0,sleeves:'rolled',pose:'read',handY:-78,facing:1,time:o.time,shirt:'#b4b7a0'});
    rect(c,385,314,17,12,'#aaa88d');disc(c,393,316,8,'#bdb69c');
  }
  if(o.act>=4)tableSheet(c,420,334,44,16,3);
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
  box(c,247,234,139,4,9,{front:'#c0b79b',top:'#e0d5b7',side:'#a39b83',edge:'#e8ddc1'});
  alpha(c,.09,()=>poly(c,[[248,303],[393,303],[417,290],[416,310],[390,324],[254,324]],'#889787'));
  // A single ceramic volume, with a recessed bowl and a thick front lip.
  poly(c,[[236,294],[393,294],[417,281],[260,281]],'#e8e8d7');
  poly(c,[[393,294],[417,281],[410,303],[385,317]],'#bac9ba');
  poly(c,[[236,294],[393,294],[385,317],[252,317]],'#d2dccd');
  oval(c,328,286,64,6,'#a7bcb0');oval(c,329,285,56,3,'#bdcec0');
  line(c,239,294,390,294,'#f1efdc',2);line(c,255,315,383,315,'#bdccbc');
  line(c,319,273,319,253,'#b3c0b2',4);line(c,319,253,333,253,'#d5dece',4);line(c,333,253,333,261,'#b9c7b7',2);
  line(c,321,317,321,335,'#a2b0a1',5);line(c,321,335,332,343,'#a2b0a1',5);
  line(c,332,343,346,343,'#a2b0a1',5);line(c,346,343,351,337,'#a2b0a1',5);
  line(c,351,337,351,329,'#a2b0a1',5);line(c,351,329,372,329,'#a2b0a1',5);
  disc(c,373,331,5,'#b7c4b2');disc(c,373,331,2,'#9aa997');
  rect(c,260,271,17,10,'#b8c9b2');rect(c,279,263,9,18,'#d2d8c4');
  if(o.act<2){
    contact(c,198,390,30,10,.08);
    leg(c,210,365,19,4,'#a8b496');leg(c,233,365,19,4,'#a8b496');
    leg(c,200,371,19,4,'#a8b496');leg(c,223,371,19,4,'#a8b496');
    box(c,196,366,33,5,10,{front:'#b6c1a3',top:'#d3d9bd',side:'#9ba98e',edge:'#e1e5cb'});
  }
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
  const state={act:clamp(Math.floor(o.act??0),0,5),time:o.time??0,night:!!o.night,doorOpen:o.doorOpen!==false,beat:o.beat??0,action:o.action??'',visited:o.visited,childPresent:o.childPresent!==false};
  ctx.save();ctx.imageSmoothingEnabled=false;
  const drawers={hall:drawHall,living:drawLiving,kitchen:drawKitchen,balcony:drawBalcony,parents:drawParents,bath:drawBath};
  (drawers[room]??drawLiving)(ctx,state);
  ctx.restore();
}
