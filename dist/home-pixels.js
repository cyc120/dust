export const C={wall:'#e8ddc9',shade:'#c9beaa',floor:'#c7c0ae',wood:'#b58b60',woodLight:'#d6b689',woodDark:'#80674e',cream:'#f0e6cf',ink:'#625b53',sage:'#a8b2a0',blue:'#9ca9aa'};
export const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
export function rect(c,x,y,w,h,color){c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));}
export function line(c,x0,y0,x1,y1,color,w=1){let x=Math.round(x0),y=Math.round(y0);x1=Math.round(x1);y1=Math.round(y1);const dx=Math.abs(x1-x),dy=-Math.abs(y1-y),sx=x<x1?1:-1,sy=y<y1?1:-1;let e=dx+dy;c.fillStyle=color;for(let i=0;i<4000;i++){c.fillRect(x,y,w,w);if(x===x1&&y===y1)break;const t=2*e;if(t>=dy){e+=dy;x+=sx;}if(t<=dx){e+=dx;y+=sy;}}}
export function poly(c,pts,color){c.fillStyle=color;const lo=Math.ceil(Math.min(...pts.map(p=>p[1]))),hi=Math.floor(Math.max(...pts.map(p=>p[1])));for(let y=lo;y<=hi;y++){const xs=[];pts.forEach((a,i)=>{const b=pts[(i+1)%pts.length];if((a[1]<=y&&b[1]>y)||(b[1]<=y&&a[1]>y))xs.push(a[0]+(y-a[1])/(b[1]-a[1])*(b[0]-a[0]));});xs.sort((a,b)=>a-b);for(let i=0;i+1<xs.length;i+=2)c.fillRect(Math.ceil(xs[i]),y,Math.floor(xs[i+1])-Math.ceil(xs[i])+1,1);}}
export function disc(c,x,y,r,color){for(let j=-Math.ceil(r);j<=r;j++){const half=Math.floor(Math.sqrt(Math.max(0,r*r-j*j)));rect(c,x-half,y+j,half*2+1,1,color);}}
export function grain(c,x,y,w,h,seed=1){for(let i=0;i<h;i+=6){const s=Math.sin((i+seed)*7.13)*.5+.5;rect(c,x+s*w*.3,y+i,w*(.2+s*.45),1,i%3?'#a7825a':'#d2b18a');}}
export function lamp(c,x,y,on=true){rect(c,x-9,y-3,18,3,'#997858');rect(c,x-2,y-28,4,26,'#b99b75');poly(c,[[x-10,y-46],[x+9,y-46],[x+16,y-27],[x-16,y-27]],'#cdb18a');line(c,x-15,y-27,x+15,y-27,on?'#ffedbd':'#e2d2b5',2);if(on){c.save();c.globalAlpha=.06;poly(c,[[x-14,y-25],[x+14,y-25],[x+95,y+38],[x-90,y+38]],'#ffe2a0');c.restore();}}
// Shared native-pixel palette: figures use the same quiet values as the room.
export const PEOPLE = Object.freeze({
  skin: '#ecd9b8', skinLight: '#f0e0c4', skinShade: '#d7c6a6',
  hair: '#63615a', hairLight: '#726f65', hairShade: '#535149',
  eye: '#504e46', mouth: '#b2957c', shoe: '#d7dac8', sole: '#e8e5d5',
});

function naturalTint(value, toward, amount) {
  const from = /^#[0-9a-f]{6}$/i.test(value || '') ? value : '#b1b4a0';
  const a = [1, 3, 5].map(i => parseInt(from.slice(i, i + 2), 16));
  const b = [1, 3, 5].map(i => parseInt(toward.slice(i, i + 2), 16));
  return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * amount).toString(16).padStart(2, '0')).join('');
}

// x/y are the head's centre, so the floor-level child can share this artwork.
// Every feature is mirrored around the centre line: the reference faces read
// as calm and front-facing instead of a three-quarter view.
export function pixelHead(c, x, y, {
  age = 30, facing = 1, time = 0, mood = 'calm', look = 0,
  role = age < 22 ? 'child' : 'father',
} = {}) {
  const growth = clamp((age - 4) / 14);
  const r = Math.round(16 - 2.8 * growth);
  const little = age < 10, mother = role === 'mother';
  c.save(); c.translate(Math.round(x), Math.round(y));
  c.scale(facing < 0 ? -1 : 1, 1);

  // One rounded skull curve, shared by both sides of the face.
  poly(c, [
    [-r + 3, -r + 7], [-r + 7, -r + 2], [-3, -r], [3, -r],
    [r - 7, -r + 2], [r - 3, -r + 7], [r, -2], [r, 4],
    [r - 4, r - 3], [4, r - 1], [0, r], [-4, r - 1],
    [-r + 4, r - 3], [-r, 4], [-r, -2],
  ], PEOPLE.skin);

  // Short hair follows the skull: a soft top, a low fringe, short sideburns.
  const lift = little ? 2 : 1;
  poly(c, [
    [-r, 0], [-r, -r + 6], [-r + 5, -r - lift + 1], [-4, -r - lift],
    [4, -r - lift], [r - 5, -r - lift + 1], [r, -r + 6], [r, 0],
    [r - 2, 0], [r - 3, -3], [r - 6, -5], [4, -6],
    [2, -5], [0, -4], [-2, -5], [-4, -6], [-r + 6, -5],
    [-r + 3, -3], [-r + 2, 0],
  ], PEOPLE.hair);
  rect(c, -r, 0, 2, 2, PEOPLE.hairShade);
  rect(c, r - 2, 0, 2, 2, PEOPLE.hairShade);
  rect(c, -3, -r - lift + 1, 6, 1, PEOPLE.hairLight);

  // Small ears peek out below the hair, one on each side.
  rect(c, -r - 2, 2, 2, 3, PEOPLE.skin);
  rect(c, r + 1, 2, 2, 3, PEOPLE.skin);
  rect(c, -r - 2, 4, 2, 1, PEOPLE.skinShade);
  rect(c, r + 1, 4, 2, 1, PEOPLE.skinShade);

  // Her hair falls along both cheeks and tapers at the jaw.
  if (mother) {
    poly(c, [[-r - 1, -2], [-r + 2, -2], [-r + 2, r - 4],
      [-r + 1, r - 1], [-r, r], [-r - 1, r]], PEOPLE.hair);
    poly(c, [[r - 2, -2], [r + 1, -2], [r + 1, r],
      [r, r], [r - 1, r - 1], [r - 2, r - 4]], PEOPLE.hair);
  }

  const down = look === 'down', up = look === 'up';
  const gaze = typeof look === 'number' ? Math.sign(look) : 0;
  const eyeY = (down ? 2 : up ? -1 : 0) + (mood === 'reserved' ? 1 : 0);
  const gap = Math.max(3, Math.round(r * 0.28));
  const blinkAt = (time + age * 0.13) % 7.7;
  const blink = blinkAt > 7.55;
  const eyeH = blink ? 1 : 2;
  // Equal eyes on both sides of the nose line; gaze moves them together.
  rect(c, -gap - 1 + gaze, eyeY, 2, eyeH, PEOPLE.eye);
  rect(c, gap + gaze, eyeY, 2, eyeH, PEOPLE.eye);

  // The nose is one pale step; the mouth is a small centred smile.
  rect(c, 0, eyeY + 3, 1, 1, PEOPLE.skinShade);
  const mouthY = (little ? 7 : 6) + (down ? 1 : 0);
  if (mood === 'reserved') {
    rect(c, -1, mouthY, 3, 1, PEOPLE.mouth);
  } else {
    rect(c, -2, mouthY, 4, 1, PEOPLE.mouth);
    if (mood === 'warm' || mood === 'curious' || little) {
      rect(c, -3, mouthY - 1, 1, 1, PEOPLE.mouth);
      rect(c, 2, mouthY - 1, 1, 1, PEOPLE.mouth);
    }
  }
  c.restore();
}

function limb(c, a, b, startWidth, endWidth, color) {
  const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len;
  poly(c, [[a.x + nx * startWidth / 2, a.y + ny * startWidth / 2],
    [b.x + nx * endWidth / 2, b.y + ny * endWidth / 2],
    [b.x - nx * endWidth / 2, b.y - ny * endWidth / 2],
    [a.x - nx * startWidth / 2, a.y - ny * startWidth / 2]], color);
}

function pixelHand(c, x, y, pointing = false) {
  poly(c, [[x - 3, y - 2], [x + 2, y - 2], [x + 5, y],
    [x + 5, y + 2], [x + 2, y + 4], [x - 2, y + 3],
    [x - 4, y + 1]], PEOPLE.skin);
  rect(c, x - 2, y - 2, 4, 2, PEOPLE.skinLight);
  line(c, x + 1, y + 3, x + 4, y + 2, PEOPLE.skinShade);
  if (pointing) {
    line(c, x + 3, y + 1, x + 8, y + 3, PEOPLE.skin);
    rect(c, x + 7, y + 3, 2, 1, PEOPLE.skinLight);
  }
}

function figureRaw(c, x, y, {
  age = 30, pose = 'idle', facing = 1,
  shirt = '#b1b4a0', trousers = '#777d76', time = 0, gesture = 0, handY,
  role = age < 22 ? 'child' : 'father', mood = 'calm', look = 0, sleeves = 'long',
} = {}) {
  c.save(); c.translate(Math.round(x), Math.round(y));
  c.scale(facing < 0 ? -1 : 1, 1);
  const growth = clamp((age - 4) / 14);
  const headR = Math.round(16 - 2.8 * growth);
  const writing = pose === 'write', reading = pose === 'read', listening = pose === 'listen';
  const seated = pose === 'sit' || writing || reading || listening;
  const walking = pose === 'walk', holding = pose === 'hold';
  const tablePose = writing || reading || listening;
  const reach = tablePose || pose === 'reach' || holding || gesture > 0;
  const stride = walking ? Math.sin(time * 5.6) * 4.6 : 0;
  const breath = Math.sin(time * 1.55) * .28;
  const pelvis = walking ? Math.cos(time * 11.2) * .45 : 0;
  const hip = (seated ? -48 : -64) + pelvis;
  const neck = (seated ? -102 : -121 - 7 * growth) + breath + pelvis;
  const shoulder = neck + 13;
  const lean = tablePose ? 2 : mood === 'reserved' ? -1 : 0;
  const cloth = naturalTint(shirt, '#e8e2cd', .12);
  const clothLit = naturalTint(cloth, '#f0e6cf', .20);
  const clothShade = naturalTint(cloth, '#8b9684', .28);
  const pants = naturalTint(trousers, '#d3d7c4', .15);
  const pantsLit = naturalTint(pants, '#dce0cd', .17);
  const pantsShade = naturalTint(pants, '#6f7d70', .25);

  c.save(); c.globalAlpha = .09;
  poly(c, [[-21, 1], [18, 1], [27, 5], [-15, 7]], '#77806c'); c.restore();

  function shoe(sx, sy, front = false) {
    poly(c, [[sx, sy - 6], [sx + 7, sy - 6], [sx + 10, sy - 4],
      [sx + 15, sy - 3], [sx + 16, sy - 1], [sx + 15, sy + 1],
      [sx - 1, sy + 1], [sx - 1, sy - 3]], front ? PEOPLE.shoe : '#c7cdbb');
    rect(c, sx + 1, sy - 5, 7, 2, '#e1e1cd');
    line(c, sx, sy, sx + 15, sy, PEOPLE.sole);
    line(c, sx + 4, sy - 5, sx + 8, sy - 4, '#b9c1ad');
    line(c, sx + 5, sy - 3, sx + 9, sy - 2, '#c8ceb9');
    line(c, sx + 9, sy - 6, sx + 11, sy - 3, '#c4cab6');
  }

  if (seated) {
    // Lap, knees and shins preserve the chair/foot anchors used by the rooms.
    poly(c, [[-15, hip], [9, hip - 1], [27, -40], [29, -34],
      [21, -30], [7, -34], [-12, -39]], pantsShade);
    poly(c, [[-12, -40], [-2, -37], [-2, -28], [-1, -7],
      [-10, -6], [-12, -28]], pantsShade);
    poly(c, [[0, hip + 2], [10, hip], [28, -40], [29, -32],
      [28, -8], [19, -7], [18, -31], [10, -34], [-2, -38]], pants);
    poly(c, [[23, -33], [27, -33], [27, -12], [24, -11]], pantsLit);
    line(c, 9, -39, 20, -35, pantsLit);
    line(c, 19, -29, 25, -28, pantsShade);
    shoe(-11, 0); shoe(18, -1, true);
  } else {
    const farLift = walking ? Math.max(0, stride) * .48 : 0;
    const nearLift = walking ? Math.max(0, -stride) * .48 : 0;
    const farKnee = -32 + stride * .26, nearKnee = -32 - stride * .26;
    if (age < 7) {
      poly(c, [[-14, hip], [-1, hip], [-2, -32], [-13, -32]], pantsShade);
      poly(c, [[1, hip], [15, hip], [15, -32], [3, -32]], pants);
      limb(c, {x:-9,y:-32}, {x:-10-stride*.30,y:-7-farLift}, 7, 6, PEOPLE.skinShade);
      limb(c, {x:9,y:-32}, {x:9+stride*.30,y:-7-nearLift}, 7, 6, PEOPLE.skin);
      line(c, -13, -33, -2, -33, pantsLit);
      line(c, 3, -33, 14, -33, pantsLit);
      line(c, 2+stride*.30, -13-nearLift, 14+stride*.30, -13-nearLift, pantsLit, 2);
    } else {
      poly(c, [[-14, hip], [-1, hip], [-3-stride*.20, farKnee],
        [-3-stride*.30, -7-farLift], [-13-stride*.30, -7-farLift],
        [-14-stride*.20, farKnee]], pantsShade);
      poly(c, [[1, hip], [15, hip], [15+stride*.20, nearKnee],
        [15+stride*.30, -7-nearLift], [5+stride*.30, -7-nearLift],
        [3+stride*.20, nearKnee]], pants);
      line(c, 9, hip+9, 11+stride*.2, -14-nearLift, pantsLit, 2);
      line(c, 5, nearKnee+2, 12, nearKnee+3, pantsShade);
      line(c, 6+stride*.30, -13-nearLift, 15+stride*.30, -13-nearLift, pantsLit, 2);
    }
    shoe(-16-stride*.30, -farLift); shoe(2+stride*.30, -nearLift, true);
  }

  const wristY = Number.isFinite(handY) ? handY : tablePose ? -83 :
    holding ? -96 : reach ? (seated ? -80 : age < 10 ? -89 : -98) : hip + 8;
  const wristX = writing ? 49 : reading ? 43 : listening ? 33 : holding ? 28 : reach ? 44 : 21+stride*.35;
  const nearShoulder = {x:15+lean,y:shoulder};
  const nearElbow = {
    x: reach ? (holding ? 23 : 27) : 24+stride*.16,
    y: tablePose ? Math.max(shoulder+12,wristY-1) : reach ? (shoulder+wristY)*.5+10 : shoulder+27,
  };
  const nearWrist = {x:wristX,y:wristY};
  const farShoulder = {x:-15+lean,y:shoulder+1};
  const farElbow = tablePose ? {x:-22,y:Math.max(shoulder+13,wristY-3)} :
    holding ? {x:-19,y:shoulder+25} : {x:-23-stride*.16,y:shoulder+27};
  const farWrist = tablePose ? {x:-3,y:wristY+1} : holding ? {x:3,y:wristY+1} :
    {x:-21-stride*.43,y:hip+(seated?4:7)};

  function arm(a, b, d, far = false, pointing = false) {
    const base = far ? clothShade : cloth;
    const rolled = sleeves === 'rolled';
    limb(c, a, b, 10, 8, base); disc(c, b.x, b.y, 4, base);
    if (rolled) {
      limb(c, b, d, 6, 4, far ? PEOPLE.skinShade : PEOPLE.skin);
      const cuff = {x:b.x+(d.x-b.x)*.24,y:b.y+(d.y-b.y)*.24};
      limb(c, b, cuff, 8, 7, base);
      limb(c, {x:cuff.x-1,y:cuff.y-1}, cuff, 7, 7, clothLit);
      if (!far) line(c, b.x+1, b.y-1, d.x-2, d.y-1, PEOPLE.skinLight, 2);
    } else {
      limb(c, b, d, 8, 6, base);
      const cuff = {x:d.x+(b.x-d.x)*.13,y:d.y+(b.y-d.y)*.13};
      limb(c, cuff, d, 7, 6, far ? cloth : clothLit);
      if (!far) {
        line(c, b.x-1, b.y-2, d.x-4, d.y-2, clothLit, 2);
        line(c, b.x, b.y+2, b.x+4, b.y+2, clothShade);
      }
    }
    if (!far) line(c, a.x-1, a.y, b.x-1, b.y-4, clothLit, 2);
    pixelHand(c, d.x, d.y, pointing);
  }

  arm(farShoulder, farElbow, farWrist, true);
  // Neck, shoulder slope, side plane and hem stay one soft connected body.
  rect(c, -4+lean, neck-4, 8, 13, PEOPLE.skinShade);
  rect(c, -2+lean, neck-3, 6, 12, PEOPLE.skin);
  poly(c, [[-6+lean,neck+3],[5+lean,neck+3],[14+lean,neck+8],
    [19+lean,shoulder+4],[18,hip-3],[15,hip+3],[-15,hip+3],
    [-19,hip-2],[-18+lean,shoulder+2],[-13+lean,neck+7]], cloth);
  poly(c, [[13+lean,shoulder+4],[18+lean,shoulder+5],[18,hip-3],
    [15,hip+3],[10,hip+2],[12,hip-13]], clothShade);
  poly(c, [[-11+lean,neck+8],[-5+lean,neck+6],[-3,hip-11],
    [-6,hip-3],[-12,hip-4]], clothLit);
  poly(c, [[-6+lean,neck+3],[lean,neck+8],[5+lean,neck+3],
    [8+lean,neck+5],[lean,neck+12],[-9+lean,neck+6]], clothLit);
  line(c, -12, hip-1, 10, hip-1, naturalTint(cloth, '#a5ae96', .22));
  line(c, -7+lean, neck+6, lean, neck+10, clothLit);
  line(c, 7, hip-12, 12, hip-10, clothShade);
  line(c, 12+lean, shoulder+5, 14, shoulder+14, clothShade);
  if (seated) {
    line(c, -8, hip-13, -1, hip-15, clothShade);
    line(c, 4, hip-8, 12, hip-6, clothLit);
  }
  const headLook = look === 0 && writing ? 'down' : look;
  pixelHead(c, lean, neck-headR+2, {age,time,role,mood,look:headLook});
  arm(nearShoulder, nearElbow, nearWrist, false, reading || writing);
  c.restore();
}

let figureCanvas = null, figureContext = null;
export function figure(c, x, y, options = {}) {
  if (!figureCanvas) {
    figureCanvas = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(160, 210) : document.createElement('canvas');
    figureCanvas.width = 160; figureCanvas.height = 210;
    figureContext = figureCanvas.getContext('2d');
  }
  const scale = (options.height || 155) / 155;
  figureContext.clearRect(0, 0, 160, 210);
  figureContext.imageSmoothingEnabled = false;
  figureRaw(figureContext, 70, 180, options);
  c.save(); c.imageSmoothingEnabled = false;
  c.drawImage(figureCanvas, Math.round(x-70*scale), Math.round(y-180*scale),
    Math.round(160*scale), Math.round(210*scale));
  c.restore();
}
