export const C={wall:'#e8ddc9',shade:'#c9beaa',floor:'#c7c0ae',wood:'#b58b60',woodLight:'#d6b689',woodDark:'#80674e',cream:'#f0e6cf',ink:'#625b53',sage:'#a8b2a0',blue:'#9ca9aa'};
export const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
export function rect(c,x,y,w,h,color){c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));}
export function line(c,x0,y0,x1,y1,color,w=1){let x=Math.round(x0),y=Math.round(y0);x1=Math.round(x1);y1=Math.round(y1);const dx=Math.abs(x1-x),dy=-Math.abs(y1-y),sx=x<x1?1:-1,sy=y<y1?1:-1;let e=dx+dy;c.fillStyle=color;for(let i=0;i<4000;i++){c.fillRect(x,y,w,w);if(x===x1&&y===y1)break;const t=2*e;if(t>=dy){e+=dy;x+=sx;}if(t<=dx){e+=dx;y+=sy;}}}
export function poly(c,pts,color){c.fillStyle=color;const lo=Math.ceil(Math.min(...pts.map(p=>p[1]))),hi=Math.floor(Math.max(...pts.map(p=>p[1])));for(let y=lo;y<=hi;y++){const xs=[];pts.forEach((a,i)=>{const b=pts[(i+1)%pts.length];if((a[1]<=y&&b[1]>y)||(b[1]<=y&&a[1]>y))xs.push(a[0]+(y-a[1])/(b[1]-a[1])*(b[0]-a[0]));});xs.sort((a,b)=>a-b);for(let i=0;i+1<xs.length;i+=2)c.fillRect(Math.ceil(xs[i]),y,Math.floor(xs[i+1])-Math.ceil(xs[i])+1,1);}}
export function disc(c,x,y,r,color){for(let j=-Math.ceil(r);j<=r;j++){const half=Math.floor(Math.sqrt(Math.max(0,r*r-j*j)));rect(c,x-half,y+j,half*2+1,1,color);}}
export function grain(c,x,y,w,h,seed=1){for(let i=0;i<h;i+=6){const s=Math.sin((i+seed)*7.13)*.5+.5;rect(c,x+s*w*.3,y+i,w*(.2+s*.45),1,i%3?'#a7825a':'#d2b18a');}}
export function lamp(c,x,y,on=true){rect(c,x-9,y-3,18,3,'#997858');rect(c,x-2,y-28,4,26,'#b99b75');poly(c,[[x-10,y-46],[x+9,y-46],[x+16,y-27],[x-16,y-27]],'#cdb18a');line(c,x-15,y-27,x+15,y-27,on?'#ffedbd':'#e2d2b5',2);if(on){c.save();c.globalAlpha=.06;poly(c,[[x-14,y-25],[x+14,y-25],[x+95,y+38],[x-90,y+38]],'#ffe2a0');c.restore();}}
function figureRaw(c,x,y,{height=155,age=30,pose='idle',facing=1,shirt='#b1b4a0',trousers='#777d76',time=0,gesture=0}={}){
 c.save();c.translate(Math.round(x),Math.round(y));c.scale(facing,1);const s=height/155;c.scale(s,s);const young=age<10,head=young?16:12,top=-155,bob=pose==='walk'?Math.sin(time*6)*1.2:Math.sin(time*1.2)*.45,seated=pose==='sit'||pose==='write';
 c.globalAlpha=.12;poly(c,[[-24,1],[18,1],[28,5],[-19,8]],'#50493f');c.globalAlpha=1;
 const hip=seated?-48:-64,neck=seated?-102:-117;
 if(seated){poly(c,[[-17,hip],[13,hip],[28,-37],[11,-31],[-8,-36]],trousers);line(c,22,-35,27,-7,trousers,8);line(c,-7,-34,-3,-5,trousers,8);rect(c,22,-7,18,6,'#746b5a');rect(c,-8,-6,16,6,'#746b5a');}
 else {const step=pose==='walk'?Math.sin(time*6)*7:0;poly(c,[[-15,hip],[1,hip],[-2,-8+step],[-13,-8+step]],trousers);poly(c,[[2,hip],[16,hip],[15,-7-step],[4,-7-step]],'#6e756e');rect(c,-17,-8+step,21,7,'#746b5a');rect(c,4,-7-step,23,7,'#746b5a');}
 poly(c,[[-18,neck+5],[14,neck+4],[20,hip+2],[-19,hip+2]],shirt);line(c,-12,neck+10,-9,hip-2,'#c3c6b2');line(c,15,neck+14,17,hip,'#929b8c',2);
 const hy=neck-head+1+bob;disc(c,0,hy,head,'#e7c3a0');disc(c,2,hy-1,head-2,'#edd1af');disc(c,-head+1,hy+2,3,'#dfb493');
 poly(c,[[-head,hy-3],[-head+2,hy-head+4],[-4,hy-head-1],[8,hy-head+1],[head,hy-head+7],[head,hy-5],[5,hy-9],[-3,hy-9]],'#645747');rect(c,-head,hy-6,4,10,'#645747');rect(c,5,hy,2,2,'#8b7460');rect(c,11,hy+5,2,1,'#c4957b');rect(c,7,hy+8,4,1,'#bb9479');
 const reach=pose==='reach'||pose==='write'||gesture>0;const armY=neck+15;
 line(c,13,armY,reach?28:22,reach?armY+10:hip-3,'#d6b58e',6);line(c,reach?28:22,reach?armY+10:hip-3,reach?48:22,reach?armY+4:hip+9,'#ebcba8',5);disc(c,reach?49:22,reach?armY+4:hip+10,3,'#efd2b0');
 line(c,-15,armY,-21,hip-2,'#a2aa98',7);disc(c,-21,hip+4,3,'#e4c29f');
 c.restore();
}
let figureCanvas=null,figureContext=null;
export function figure(c,x,y,options={}){
 if(!figureCanvas){figureCanvas=document.createElement('canvas');figureCanvas.width=160;figureCanvas.height=210;figureContext=figureCanvas.getContext('2d');}
 const scale=(options.height||155)/155;figureContext.clearRect(0,0,160,210);figureContext.imageSmoothingEnabled=false;
 figureRaw(figureContext,70,180,{...options,height:155});c.save();c.imageSmoothingEnabled=false;c.drawImage(figureCanvas,Math.round(x-70*scale),Math.round(y-180*scale),Math.round(160*scale),Math.round(210*scale));c.restore();
}
