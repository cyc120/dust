import { C, rect, line, poly, disc, grain, lamp, figure, pixelHead, clamp } from './home-pixels.js?v=cleanup-20261116';
import { drawWoodenCar } from './inside.js';

// Drawing and interaction share these dimensions. Surface coordinates describe
// the painted upper outline; the movement layer places the grain above it.
export const BEDROOM_LAYOUT = Object.freeze({
  floorY: 420,
  door: Object.freeze({ x: 685, top: 40, floorY: 353 }),
  wardrobe: Object.freeze({ x: -24, top: 110, width: 58, height: 294, depth: 26 }),
  windowSill: Object.freeze({ x: 51, y: 222, width: 187 }),
  toy: Object.freeze({ x: 416, y: 335, scale: .16 }),
});
const wardrobeRoofY = BEDROOM_LAYOUT.wardrobe.top - Math.round(BEDROOM_LAYOUT.wardrobe.depth * .55);

export const BEDROOM_ANCHORS = Object.freeze({
  ports: Object.freeze([{ id: 'to-hall', to: 'hall', x: 728, y: 258, floorY: BEDROOM_LAYOUT.door.floorY, label: '去走廊' }]),
  rest: Object.freeze({ x: 35, y: wardrobeRoofY - 2 }),
  focus: Object.freeze({ x: 313, y: 318 }),
  start: Object.freeze({ x: BEDROOM_LAYOUT.toy.x, y: BEDROOM_LAYOUT.toy.y }),
  desk: Object.freeze({ x: 232, y: 276 }),
  river: Object.freeze({ x: 252, y: 382 }),
  floorWork: Object.freeze({ x: 356, y: 383 }),
});

export function bedroomSurfaces(act = 0) {
  const young = act === 0, left = young ? 430 : 414, right = young ? 630 : 631;
  const deskTop = act === 1 ? 298 : 284, bedsideX = young ? 365 : 349, bedsideWidth = young ? 52 : 58;
  const { wardrobe, windowSill, door } = BEDROOM_LAYOUT;
  const surfaces = [
    { id: 'floor', x1: 22, x2: 746, y1: BEDROOM_LAYOUT.floorY, y2: BEDROOM_LAYOUT.floorY },
    { id: 'wardrobe', x1: 22, x2: wardrobe.x + wardrobe.width + wardrobe.depth, y1: wardrobeRoofY, y2: wardrobeRoofY },
    { id: 'window-sill', x1: windowSill.x, x2: windowSill.x + windowSill.width, y1: windowSill.y, y2: windowSill.y },
    { id: 'door-frame', x1: door.x, x2: 746, y1: door.top, y2: door.top },
    { id: 'bedside-near', x1: bedsideX, x2: bedsideX + 18, y1: 343, y2: 333 },
    { id: 'bedside', x1: bedsideX + 18, x2: bedsideX + bedsideWidth + 18, y1: 333, y2: 333 },
    { id: 'bed-head-near', x1: left - 6, x2: left + 40, y1: 258, y2: 233 },
    { id: 'bed-head', x1: left + 40, x2: left + 46, y1: 233, y2: 233 },
    { id: 'bed', x1: left + 46, x2: right + 46, y1: 303, y2: 303 },
  ];
  if (act > 0) surfaces.push(
    { id: 'desk-near', x1: 56, x2: 80, y1: deskTop, y2: deskTop - 13 },
    { id: 'desk', x1: 80, x2: 287, y1: deskTop - 13, y2: deskTop - 13 },
  );
  if (young) {
    const edge = [[168,409],[186,382],[220,380],[253,385],[294,380],[328,387],[365,386],[392,414]];
    for (let i = 0; i < edge.length - 1; i++) surfaces.push({ id: 'river-blanket-' + i, x1: edge[i][0], x2: edge[i+1][0], y1: edge[i][1], y2: edge[i+1][1] });
  }
  return surfaces;
}

const hash = n => {
  const v = Math.sin(n * 71.17 + 17.83) * 4318.173;
  return v - Math.floor(v);
};

let actorSurface = null;
function actorContext() {
  if (!actorSurface) {
    if (typeof OffscreenCanvas !== 'undefined') actorSurface = new OffscreenCanvas(140, 180);
    else if (typeof document !== 'undefined') {
      actorSurface = document.createElement('canvas');
      actorSurface.width = 140;
      actorSurface.height = 180;
    }
  }
  if (!actorSurface) return null;
  const c = actorSurface.getContext('2d');
  c.clearRect(0, 0, 140, 180);
  c.imageSmoothingEnabled = false;
  return c;
}

function copyActor(ctx, x, feet, scale) {
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(actorSurface, Math.round(x-70*scale), Math.round(feet-167*scale), Math.round(140*scale), Math.round(180*scale));
  ctx.restore();
}

function shadow(ctx, points, alpha = .12) {
  ctx.save();
  ctx.globalAlpha = alpha;
  poly(ctx, points, '#645343');
  ctx.restore();
}

// All solid furniture uses the same shallow oblique depth axis. Front
// edges stay horizontal; a back corner is always (+depth, -.55*depth).
function furnitureBox(ctx, x, y, w, h, depth, front, side, top) {
  const dy = Math.round(depth * .55);
  poly(ctx, [[x+w,y],[x+w+depth,y-dy],[x+w+depth,y+h-dy],[x+w,y+h]], side);
  rect(ctx, x, y, w, h, front);
  poly(ctx, [[x,y],[x+depth,y-dy],[x+w+depth,y-dy],[x+w,y]], top);
}

function furnitureLeg(ctx, x, y, ground, width = 6, light = false) {
  const front = light ? '#b89770' : '#ad895f';
  furnitureBox(ctx, x, y, width, ground-y, 3, front, '#927451', '#cfb18a');
  shadow(ctx, [[x-1,ground],[x+width+1,ground],[x+width+5,ground-2],[x+2,ground-2]], .14);
}

function roomShell(ctx, night) {
  rect(ctx, 0, 0, 768, 432, night ? '#c9c2af' : '#e8ddc9');
  rect(ctx, 0, 0, 768, 22, night ? '#bcb5a2' : '#ded1b8');
  rect(ctx, 0, 22, 678, 183, night ? '#d2cbb8' : '#ece2cf');
  rect(ctx, 0, 205, 678, 141, night ? '#c9c1ad' : '#e5d8bf');
  poly(ctx, [[678,22],[768,0],[768,348],[678,346]], night ? '#b6b09f' : '#d8cbb2');
  line(ctx, 678, 22, 678, 346, night ? '#b6ab94' : '#d2bea0');
  rect(ctx, 0, 346, 768, 7, '#b9956c');
  rect(ctx, 0, 346, 678, 2, '#ddc49b');
  rect(ctx, 0, 353, 768, 79, '#bd9f79');
  rect(ctx, 0, 353, 768, 2, '#d8bd98');
  // The floor shares the furniture's parallel depth axis rather than
  // converging towards a different vanishing point in every row.
  for (const y of [377, 404]) line(ctx, 0, y, 768, y, '#ad916e');
  for (let i = -2; i < 9; i++) {
    const x = i * 112 + 31;
    line(ctx, x, 432, x + 142, 354, '#b09470');
    line(ctx, x + 1, 432, x + 143, 354, '#d0b18a');
  }
  for (let i = 0; i < 24; i++) {
    const y = 360 + hash(i + 60) * 69;
    const x = 23 + hash(i + 44) * 695;
    rect(ctx, x, y, 8 + hash(i + 16) * 24, 1, i % 3 ? '#c8a982' : '#b49470');
  }
  // A worn, clean corner rather than cracks or general grime.
  rect(ctx, 663, 342, 11, 2, '#c0a783');
  rect(ctx, 665, 340, 5, 1, '#e0c9a5');
}

function outside(ctx, act, night) {
  rect(ctx, 57, 53, 172, 166, night ? '#677782' : '#aab9b8');
  rect(ctx, 57, 53, 172, 59, night ? '#72818a' : '#b9c8c3');
  // Distant flats are deliberately lower contrast than the opposite wall.
  for (const [x, y, w, h] of [[144,93,26,124],[186,80,29,137],[114,125,22,92]]) {
    rect(ctx, x, y, w, h, night ? '#6d7d83' : '#9eafae');
    rect(ctx, x + 3, y - 4, w - 6, 4, night ? '#708088' : '#a8b7b2');
    for (let yy = y + 12; yy < 208; yy += 17) {
      rect(ctx, x + 5, yy, 4, 6, night && (yy + x) % 4 ? '#bdad83' : '#aebeba');
      rect(ctx, x + 15, yy, 4, 6, night ? '#8b9695' : '#b7c3bc');
    }
  }
  poly(ctx, [[57,190],[82,177],[112,184],[134,177],[154,185],[174,177],[196,184],[229,176],[229,219],[57,219]], night ? '#697875' : '#9eab98');
  // The near neighbour catches reflected morning light; no western sunrise.
  rect(ctx, 57, 116, 63, 103, night ? '#92928a' : '#d0c6aa');
  rect(ctx, 58, 116, 62, 4, night ? '#9c9c91' : '#ddd3b8');
  rect(ctx, 68, 138, 27, 37, night ? '#697d84' : '#9aaba9');
  rect(ctx, 70, 140, 23, 33, night ? '#7f8989' : '#b7c6bb');
  rect(ctx, 81, 140, 2, 33, '#c7bda1');
  rect(ctx, 69, 156, 25, 2, '#c3b79d');
  line(ctx, 62, 185, 112, 185, '#aaa38d');
  line(ctx, 71, 183, 71, 194, '#999b91');
  line(ctx, 105, 183, 105, 194, '#999b91');
  rect(ctx, 65, 194, 47, 5, night ? '#88918b' : '#b5b9a2');
  rect(ctx, 75, 197, 13, 16, night ? '#96978d' : '#d3cdb5');
  rect(ctx, 92, 197, 14, 11, night ? '#818f8a' : '#a7b6a1');
  if (act >= 2) {
    // A small new wall repair is the only long-term change outside.
    rect(ctx, 100, 125, 12, 7, night ? '#a39c8c' : '#ddd2b5');
  }
}

function windowAndCurtains(ctx, act, time, night, doorOpen) {
  rect(ctx, 45, 42, 198, 189, '#a68b68');
  rect(ctx, 50, 46, 188, 178, '#d5bb95');
  rect(ctx, 54, 50, 178, 172, '#ead6b2');
  outside(ctx, act, night);
  ctx.save();
  ctx.globalAlpha = night ? .06 : .10;
  poly(ctx, [[60,56],[90,56],[191,216],[163,216]], '#f4efda');
  poly(ctx, [[200,56],[216,56],[229,81],[229,105]], '#f4efda');
  ctx.restore();
  rect(ctx, 139, 49, 5, 173, '#bda17b');
  rect(ctx, 139, 50, 1, 171, '#ebd6b2');
  rect(ctx, 55, 137, 177, 5, '#bba17c');
  rect(ctx, 55, 137, 177, 1, '#ead4ae');
  // Centimetre-sized drawing gaps follow each act's opening table.
  const gap = [6, 8, 3, 5, 3, 0][act];
  rect(ctx, 226 - gap, 53, gap, 165, night ? '#778183' : '#8c9a93');
  rect(ctx, 222 - gap, 91, 3, 12, '#c4b494');
  rect(ctx, BEDROOM_LAYOUT.windowSill.x, BEDROOM_LAYOUT.windowSill.y, BEDROOM_LAYOUT.windowSill.width, 7, '#e7cfaa');
  rect(ctx, 45, 229, 199, 5, '#c8a87e');
  line(ctx, 48, 230, 238, 230, '#ebd5b2');
  line(ctx, 68, 225, 126, 225, '#f4e2bf');
  rect(ctx, 99, 228, 19, 1, '#bca480');

  const sway = Math.round(Math.sin(time * .55) * (doorOpen ? 3 : 1));
  const nearSway = Math.round(Math.sin(time * .55 - .35) * (doorOpen ? 2 : .5));
  line(ctx, 32, 32, 256, 32, '#9f825f', 3);
  rect(ctx, 28, 30, 7, 7, '#ad9069');
  rect(ctx, 255, 30, 7, 7, '#ad9069');
  poly(ctx, [[36,35],[80,35],[77,139],[80+sway,220],[63+sway,237],[36,231]], '#e6ddc6');
  poly(ctx, [[42,37],[54,37],[53,183],[59+sway,232],[45,229]], '#f3ead3');
  poly(ctx, [[66,36],[73,36],[69,155],[73+nearSway,231],[65+nearSway,235],[63,171]], '#cfc4aa');
  line(ctx, 39, 221, 76+sway, 227, '#c9b79b', 2);
  const halfDrawn = act === 3;
  const edge = halfDrawn ? 184 : 211;
  poly(ctx, [[edge,35],[250,35],[250,231],[228,236],[edge-sway,222],[edge+5,142]], '#e3d9be');
  poly(ctx, [[edge+18,37],[edge+27,37],[edge+24,168],[edge+28-sway,230],[edge+20-sway,233]], '#f2e7ce');
  line(ctx, edge-sway+3, 226, 246, 227, '#c7b397', 2);
  line(ctx, 64+sway, 233, 70+sway, 234, '#bfa68c');
}

function doorway(ctx, act, doorOpen, night) {
  // Its centre stays well above the bed, so a floating grain can reach it.
  rect(ctx, 691, 46, 77, 308, '#a68d6c');
  rect(ctx, 697, 51, 71, 300, doorOpen ? (night ? '#8c8c7c' : '#c5c0a7') : '#b89c76');
  if (doorOpen) {
    rect(ctx, 708, 57, 60, 233, night ? '#a0a18d' : '#d5d2bb');
    rect(ctx, 708, 290, 60, 60, night ? '#999883' : '#c7bea5');
    line(ctx, 708, 289, 768, 289, '#ad9e80', 3);
    line(ctx, 722, 292, 724, 350, '#b7ac91');
    line(ctx, 753, 292, 752, 350, '#b7ac91');
    poly(ctx, [[698,52],[712,61],[712,344],[698,352]], '#ab8b61');
    line(ctx, 711, 64, 711, 343, '#c9aa7e');
    rect(ctx, 708, 221, 5, 3, '#d1bc98');
    rect(ctx, 697, 349, 71, 4, '#d8c9ab');
  } else {
    rect(ctx, 701, 55, 67, 289, '#c1a37b');
    rect(ctx, 709, 65, 47, 112, '#c8ad86');
    rect(ctx, 710, 66, 45, 1, '#dbc19b');
    rect(ctx, 709, 192, 47, 135, '#c3a37a');
    line(ctx, 708, 178, 757, 178, '#ae8e68');
    line(ctx, 707, 327, 757, 327, '#ad8c66');
    grain(ctx, 714, 76, 31, 88, 5);
    rect(ctx, 709, 218, 6, 5, '#8f7c61');
    rect(ctx, 709, 217, 15, 3, '#c9b395');
    rect(ctx, 711, 218, 12, 1, '#e0ceb0');
    rect(ctx, 699, 345, 69, 3, night ? '#d8c49c' : '#a18b6c');
    rect(ctx, 700, 349, 68, 2, '#8d7d64');
  }
  rect(ctx, 685, 42, 9, 313, '#c4a57a');
  rect(ctx, 685, 42, 3, 309, '#ddc49c');
  rect(ctx, 685, 40, 83, 8, '#d1b48b');
  line(ctx, 688, 48, 768, 48, '#a88c66');
  // Pencil marks stay on the stationary trim, never on the moving door.
  const marks = [286, 251, 218, 200, 192];
  const count = Math.min(act + 1, marks.length);
  for (let i = 0; i < count; i++) {
    rect(ctx, 680, marks[i], 9 + (i % 2) * 2, 1, i === count-1 ? '#8e8874' : '#b8aa8d');
    rect(ctx, 676, marks[i]-1, 2, 1, '#b3a186');
  }
}

function wallDetails(ctx, act, night) {
  const cx = 324, cy = 83;
  disc(ctx, cx, cy + 1, 17, '#bda483');
  disc(ctx, cx, cy, 14, night ? '#ded4bb' : '#f2e8d0');
  for (const [dx,dy] of [[0,-11],[11,0],[0,11],[-11,0]]) rect(ctx,cx+dx,cy+dy,1,2,'#ad9979');
  const [hour, minute] = night ? (act === 1 ? [19, 10] : [22, 10]) :
    [[9, 10], [16, 20], [17, 10], [16, 40], [18, 20], [8, 40]][act];
  const hourAngle = ((hour % 12) + minute / 60) / 12 * Math.PI * 2 - Math.PI / 2;
  const minuteAngle = minute / 60 * Math.PI * 2 - Math.PI / 2;
  line(ctx, cx, cy, cx + Math.cos(hourAngle) * 7, cy + Math.sin(hourAngle) * 7, '#8f7c60');
  line(ctx, cx, cy, cx + Math.cos(minuteAngle) * 10, cy + Math.sin(minuteAngle) * 10, '#a38e6d');
  rect(ctx, cx-1, cy-1, 2, 2, '#8c785d');
  if (act < 2) {
    rect(ctx, 470, 89, 58, 45, '#d5c7a8');
    rect(ctx, 472, 87, 58, 45, '#eee6ce');
    rect(ctx, 475, 88, 7, 2, '#d8caaa');
    rect(ctx, 518, 88, 7, 2, '#d8caaa');
    disc(ctx, 512, 100, 5, '#d4b67a');
    line(ctx, 482, 119, 494, 107, '#b8b89b');
    line(ctx, 494, 107, 507, 120, '#b8b89b');
    line(ctx, 484, 120, 509, 120, '#b8b89b');
    rect(ctx, 492, 116, 5, 7, '#c8af95');
  } else {
    rect(ctx, 477, 89, 57, 38, '#ddd2b7');
    rect(ctx, 478, 89, 55, 5, '#c3b79e');
    for (let y = 101; y < 122; y += 6) for (let x = 484; x < 530; x += 7) rect(ctx, x, y, 2, 2, '#bcb39b');
    rect(ctx, 488, 110, 5, 1, '#ab977e');
  }
}

function bed(ctx, act) {
  const young = act === 0;
  const left = young ? 430 : 414, right = young ? 630 : 631;
  const width = right-left, depth = 46, dy = 25, ground = 405;
  shadow(ctx, [[left-5,ground],[right+8,ground],[right+depth+12,ground-dy+2],[left+depth-3,ground-dy+2]], .085);

  // Rear feet are translated by exactly the same depth as the mattress.
  furnitureLeg(ctx, left+8+depth, 360-dy, ground-dy, 7);
  furnitureLeg(ctx, right-12+depth, 360-dy, ground-dy, 7);
  furnitureBox(ctx, left+3+depth, 349-dy, width-6, 12, 3, '#ad875c', '#97724c', '#c7a579');
  furnitureLeg(ctx, left+8, 359, ground, 7, true);
  furnitureLeg(ctx, right-12, 359, ground, 7, true);

  // A complete, thick head panel spans the bed's depth, not an isolated L.
  const hx = left-6;
  furnitureBox(ctx, hx, 258, 6, 105, depth, '#c5a074', '#b28d63', '#ddc298');
  poly(ctx, [[hx+11,265],[hx+46,246],[hx+46,325],[hx+11,344]], '#c5a57b');
  line(ctx, hx+12, 266, hx+45, 248, '#d9bb91');
  line(ctx, hx+11, 343, hx+45, 325, '#a8845b');
  furnitureBox(ctx, left-1, 348, width+2, 15, depth, '#b99569', '#a58258', '#d6b58a');
  line(ctx, left+2, 351, right-2, 351, '#d0ae80');
  grain(ctx, left+8, 353, width-18, 6, 22);

  // Four mattress corners share one plane, with a shallow cotton side wall.
  furnitureBox(ctx, left, 329, width, 15, depth, '#e2d6bd', '#cfc3a9', '#f2e8d3');
  line(ctx, left+2, 340, right-1, 340, '#c9bea6');
  line(ctx, right, 340, right+depth-2, 316, '#bbaf97');
  line(ctx, left+4, 328, right-3, 328, '#fbf0db');

  // A softly filled pillow has a rounded seam and a raised centre, not the
  // right-angled front and side walls of another wooden box.
  const px = left+13, py = 324, pw = young ? 55 : 64, pd = 32, pdy = 18;
  shadow(ctx,[[px+3,py+4],[px+pw-2,py+4],[px+pw+pd+2,py-pdy+5],[px+pd+2,py-pdy+5]],.045);
  poly(ctx,[[px+1,py-1],[px+pw,py-1],[px+pw,py+1],[px+pw-4,py+4],[px+4,py+4],[px+1,py+2]],'#e7dcc5');
  poly(ctx,[[px+pw-1,py-2],[px+pw+pd-1,py-pdy+1],[px+pw+pd-2,py-pdy+4],[px+pw-3,py+3]],'#e5dac3');
  poly(ctx,[[px+3,py],[px+pw-4,py],[px+pw,py-2],[px+pw+pd-1,py-pdy+2],[px+pw+pd-5,py-pdy],[px+pd+4,py-pdy],[px+pd,py-pdy+2],[px,py-3]],'#f8efda');
  poly(ctx,[[px+7,py-3],[px+pw-6,py-3],[px+pw+pd-7,py-pdy+3],[px+pd+7,py-pdy+3]],'#fff4e0');
  line(ctx,px+7,py+2,px+pw-8,py+2,'#dfd3bb');

  const fold = left+(young?79:87), blanket = act<2?'#bec9b3':'#b6c3ac';
  const blanketTop = act<2?'#d7dfc8':'#cad5be';
  const far=328-dy;
  poly(ctx,[[right+1,329],[right+depth,far+1],[right+depth+1,far+4],[right+depth+1,337],[right+depth-2,341],[right+4,364],[right+1,361]],'#acb9a1');
  poly(ctx,[[fold+1,328],[right-1,328],[right+1,331],[right+1,360],[right-2,365],[right-12,366],[right-29,363],[fold+8,363],[fold+3,360]],blanket);
  poly(ctx,[[fold+2,328],[right-2,328],[right+1,326],[right+depth+1,far+2],[right+depth-2,far],[fold+depth+4,far],[fold+depth+1,far+2],[fold,326]],blanketTop);
  poly(ctx,[[fold+3,327],[fold+depth+3,far+1],[fold+depth+8,far+1],[fold+8,327]],'#e2e7d3');
  line(ctx,fold+8,359,right-29,360,'#a8b69c');
  line(ctx,right-29,360,right-5,362,'#a8b69c');
  line(ctx,right+5,360,right+depth-3,339,'#9cab93');
  line(ctx,fold+31,332,fold+33,351,'#b0bea5');
  line(ctx,right-23,333,right-21,352,'#aebda4');
  // Only two quiet creases follow the mattress plane; the cloth is not tiled.
  line(ctx,fold+31,325,fold+48,316,'#b8c7ad');
  line(ctx,fold+48,316,fold+depth+27,far+3,'#b8c7ad');
  line(ctx,fold+58,318,right-8,319,'#d7dfc6');
  line(ctx,right-8,319,right+14,317,'#d7dfc6');
  if (young) {
    furnitureBox(ctx, left+8, 318, 4, 44, 3, '#bc976b', '#a7835b', '#ddbd91');
    furnitureBox(ctx, left+67, 318, 4, 44, 3, '#bc976b', '#a7835b', '#ddbd91');
    furnitureBox(ctx, left+10, 318, 60, 5, 3, '#d0ad7e', '#ac865c', '#e5cba3');
  }
  if (act === 3) paper(ctx, right-61, 321, 35, 18, 1);
  if (act >= 3) {
    poly(ctx, [[right-21,344],[right-4,343],[right+3,374],[right-6,380],[right-14,365],[right-22,376],[right-29,371]], '#a8aa9b');
    line(ctx, right-15, 349, right-10, 371, '#c3c6b4');
  }
}

function bedside(ctx, act, time, night) {
  const x = act===0?365:349, w = act===0?52:58, top = 343, depth = 18, dy = 10;
  shadow(ctx, [[x-2,405],[x+w+3,405],[x+w+depth+6,397],[x+depth-3,397]], .085);
  furnitureLeg(ctx, x+5+depth, 390-dy, 405-dy, 5);
  furnitureLeg(ctx, x+w-10+depth, 390-dy, 405-dy, 5);
  furnitureLeg(ctx, x+5, 391, 405, 5, true);
  furnitureLeg(ctx, x+w-10, 391, 405, 5, true);
  furnitureBox(ctx, x+2, top+4, w-4, 49, depth-2, '#c3a073', '#a9875f', '#cfad80');
  furnitureBox(ctx, x, top, w, 4, depth, '#c6a073', '#b08c61', '#e0c49c');
  line(ctx, x+1, top, x+w-2, top, '#ecd2ad');
  rect(ctx, x+7, top+9, w-14, 20, '#cfac7f');
  line(ctx, x+8, top+29, x+w-8, top+29, '#ae895d');
  rect(ctx, x+w/2-6, top+17, 12, 3, '#a88258');
  rect(ctx, x+w/2-5, top+17, 10, 1, '#e5c69b');
  rect(ctx, x+7, top+34, w-14, 13, '#b69469');
  rect(ctx, x+9, top+35, w-18, 10, '#d0ae80');
  line(ctx, x+10, top+45, x+w-9, top+45, '#a78156');
  if (act === 0) {
    lamp(ctx, 385, 340, night);
    drawWoodenCar(ctx, BEDROOM_LAYOUT.toy.x, BEDROOM_LAYOUT.toy.y, BEDROOM_LAYOUT.toy.scale, 0);
  } else {
    furnitureBox(ctx, x+12, 340, 25, 3, 6, '#d8d7bf', '#abae96', '#e9e7d0');
    line(ctx, x+14, 341, x+35, 341, '#b4b89d');
  }
}

function paper(ctx, x, y, w = 35, h = 18, style = 0) {
  const depth = Math.max(5,Math.round(h*.65)), dy = Math.round(depth*.55);
  furnitureBox(ctx, x, y, w, 1, depth, '#d3c9af', '#c7bea5', '#f2ead5');
  for (let i=0; i<3; i++) {
    const yy=y-2-i*2, offset=Math.round((2+i*2)/.55);
    line(ctx,x+4+offset,yy,x+w-6-(i%2)*3+offset,yy,style?'#aeb6a0':'#c1c1ab');
  }
  if(style && dy>5) line(ctx,x+depth-1,y-dy+2,x+w+depth-8,y-dy+2,'#b6c1a6');
}

// Supports are behind the sitter. The tabletop is drawn later in front of
// the resting hands; a rear leg must never be painted across a person's shin.
function deskSupports(ctx, act) {
  if(act===0) return;
  const top=act===1?298:284, depth=24, dy=13, ground=401;
  shadow(ctx, [[59,ground],[263,ground],[295,ground-dy+2],[77,ground-dy+2]], .07);
  furnitureLeg(ctx, 68+depth, top+7-dy, ground-dy, 7);
  furnitureLeg(ctx, 245+depth, top+7-dy, ground-dy, 7);
  furnitureBox(ctx, 72+depth, top+63-dy, 176, 4, 3, '#ae8a61', '#95754e', '#c5a67d');
  furnitureLeg(ctx, 68, top+7, ground, 7, true);
  furnitureLeg(ctx, 245, top+7, ground, 7, true);
}

function chair(ctx, act) {
  if (act === 0) return;
  const x = act >= 4 ? 300 : act >= 2 ? 286 : 281;
  const seat = act === 1 ? 355 : 343;
  const depth=16, dy=9, ground=401;
  shadow(ctx, [[x-23,ground],[x+29,ground],[x+48,ground-dy+2],[x-4,ground-dy+2]], .065);
  furnitureLeg(ctx,x-19+depth,seat+4-dy,ground-dy,5);
  furnitureLeg(ctx,x+20+depth,seat+4-dy,ground-dy,5);
  furnitureBox(ctx,x+20,seat-58,5,58,depth,'#b58f63','#a17e55','#d7b88e');
  poly(ctx,[[x+26,seat-49],[x+36,seat-55],[x+36,seat-22],[x+26,seat-16]],'#c5a77c');
  line(ctx,x+27,seat-48,x+35,seat-53,'#dfc49b');
  furnitureLeg(ctx,x-19,seat+4,ground,5,true);
  furnitureLeg(ctx,x+20,seat+4,ground,5,true);
  furnitureBox(ctx,x-17,seat+29,37,3,2,'#b28d61','#9c7a52','#c8a97f');
  furnitureBox(ctx,x-22,seat,49,5,depth,'#bc976a','#a58055','#ddbf96');
  line(ctx,x-20,seat,x+24,seat,'#ead1ac');
}

function desk(ctx, act, time, night, action) {
  if (act === 0) return;
  const top = act === 1 ? 298 : 284;
  const width=207, depth=24;
  furnitureBox(ctx,56,top+6,width,7,depth,'#b28c60','#9d7b53','#c6a278');
  furnitureBox(ctx,81,top+13,59,26,8,'#c7a478','#ac8a61','#d2b387');
  line(ctx,83,top+38,138,top+38,'#aa845a');
  rect(ctx,104,top+23,13,3,'#a98258');
  line(ctx,106,top+23,115,top+23,'#e1c095');
  furnitureBox(ctx,56,top,width,6,depth,'#c09a6e','#ac865b','#e0c39b');
  line(ctx,57,top,261,top,'#efd8b5');
  line(ctx,263,top,286,top-13,'#d1af82');
  line(ctx,83,top-10,265,top-10,'#e9d0aa');
  line(ctx,78,top-5,135,top-5,'#d6b58a');
  shadow(ctx,[[77,top-4],[97,top-4],[102,top-7],[82,top-7]],.08);
  lamp(ctx, 87, top-5, night || act === 2 || act === 4);
  // Cable stays behind a leg, with no wire lying across the player's path.
  line(ctx,85,top+13,85,365,'#9f8d71');
  line(ctx,85,365,91,365,'#9f8d71');
  if (act === 1) {
    paper(ctx,167,top-3,50,19);
    line(ctx,230,top-4,247,top-4,'#a39976',2);
    line(ctx,232,top-5,243,top-5,'#d0bb94');
    furnitureBox(ctx,216,top-3,6,2,4,'#d7bda6','#bba38c','#ecdbc4');
  } else if (act === 2) {
    paper(ctx,144,top-3,51,20);
    furnitureBox(ctx,206,top-2,19,2,7,'#747e73','#667066','#9dafa1');
    poly(ctx,[[209,top-3],[214,top-6],[229,top-6],[224,top-3]],'#bacabe');
    if(Math.sin(time*.7)>.78&&/phone|message|call|focus|listen/.test(action)) line(ctx,215,top-5,224,top-5,'#e5ebd8');
    line(ctx,238,top-5,253,top-5,'#9d987b');
  } else if (act === 3) {
    paper(ctx,145,top-4,44,18,1);
    paper(ctx,190,top-1,43,17);
    line(ctx,244,top-5,251,top-10,'#817f70',2);
    line(ctx,251,top-10,260,top-5,'#817f70',2);
    furnitureBox(ctx,241,top-3,4,3,3,'#8e9788','#7d877a','#b1baa7');
    furnitureBox(ctx,258,top-3,4,3,3,'#8e9788','#7d877a','#b1baa7');
  } else {
    const tidy = act === 5 || /sort|tidy|整理/.test(action);
    for(let i=0;i<3;i++) paper(ctx,133+i,top-3-i,38,18,1);
    for(let i=0;i<2;i++) paper(ctx,196+i*(tidy?0:5),top-2-i,42,18);
    line(ctx,246,top-5,260,top-5,'#92947b',2);
    if(!tidy) paper(ctx,218,top,35,15);
  }
  // Paper only lifts a pixel; no object trembles in a permanent animation.
  if (/page|flip|read|翻/.test(action) && Math.sin(time*1.2) > .8) {
    poly(ctx,[[180,top-4],[189,top-10],[194,top-4]],'#faf0d8');
  }
}

function riverBlanket(ctx, act) {
  if (act !== 0) return;
  shadow(ctx, [[175,384],[379,390],[399,419],[157,418]], .06);
  poly(ctx, [[186,382],[220,380],[253,385],[294,380],[328,387],[365,386],[392,414],[359,418],[317,414],[278,419],[237,413],[199,417],[168,409]], '#b2c4bd');
  poly(ctx, [[187,385],[219,383],[251,388],[293,383],[326,390],[363,389],[383,411],[357,414],[318,411],[278,416],[237,410],[199,414],[176,407]], '#d1ddd0');
  line(ctx, 182, 406, 239, 409, '#a7bcb3', 2);
  line(ctx, 249, 389, 271, 411, '#bccfc4');
  line(ctx, 320, 391, 336, 411, '#bccfc4');
  // One ordinary slipper becomes a boat only in the child's conversation.
  poly(ctx, [[214,371],[225,368],[237,373],[244,385],[240,391],[222,391],[216,385]], '#b59c7c');
  poly(ctx, [[218,373],[227,371],[235,375],[238,383],[223,385]], '#dbccb2');
  line(ctx, 221, 380, 235, 379, '#a28c70', 3);
}

function kneelingChild(ctx, x, feet, age, time) {
  const c = actorContext();
  if (c) {
    paintKneeling(c, 70, 167, time, age);
    copyActor(ctx, x, feet, age===4?1:1.14);
  } else paintKneeling(ctx, x, feet, time, age);
}

function paintKneeling(ctx, x, feet, time, age = 4) {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(feet));
  const skin='#ecd9b8', skinLit='#f0e0c4', skinShade='#d7c6a6';
  const cloth='#bec8b4', clothLit='#cbd3c0', clothShade='#abb8a3';
  const pants='#adb8a4', pantsLit='#c0c9b5', pantsShade='#9eaa98';
  shadow(ctx, [[-23,0],[37,-1],[48,3],[36,6],[-24,5]], .065);

  // Folded knees support the weight; the small cloth shoes follow the feet.
  poly(ctx, [[-13,-34],[1,-33],[7,-23],[-3,-15],[-16,-15],[-22,-23]], pantsShade);
  poly(ctx, [[-17,-21],[-7,-19],[-8,-8],[-18,-5],[-23,-9]], skinShade);
  poly(ctx, [[-23,-7],[-15,-8],[-7,-5],[-4,-2],[-6,0],[-24,0],[-25,-2]], '#bdc5b3');
  line(ctx, -22, -5, -12, -5, '#d8ddca');
  line(ctx, -23, 0, -6, 0, '#e1e0cd');

  poly(ctx, [[-3,-35],[11,-34],[26,-27],[30,-21],[24,-14],[9,-14],[-1,-21]], pants);
  poly(ctx, [[4,-32],[12,-31],[24,-26],[25,-22],[16,-21],[7,-24]], pantsLit);
  line(ctx, 9, -20, 19, -18, pantsShade);
  poly(ctx, [[22,-17],[26,-14],[23,-8],[18,-5],[13,-7],[15,-12]], skin);
  poly(ctx, [[15,-7],[22,-8],[29,-5],[32,-1],[30,1],[14,1],[11,-1]], '#c7ccbb');
  line(ctx, 17, -5, 26, -4, '#e1e3d1');
  line(ctx, 14, 0, 30, 0, '#e1e0cd');

  // One pixel of breathing moves head, neck and shoulders together.
  const breath = Math.round(Math.sin(time * .8) * .6);
  ctx.save();
  ctx.translate(0, breath);

  // The farther arm rests beside the knee rather than hanging as a stick.
  poly(ctx, [[-13,-52],[-18,-46],[-21,-34],[-19,-29],[-15,-31],[-15,-40],[-8,-48]], skinShade);
  poly(ctx, [[-20,-33],[-16,-31],[-15,-22],[-12,-19],[-13,-16],[-18,-17],[-21,-23]], skin);
  line(ctx, -17, -20, -14, -18, skinShade);

  // The selected character style uses three quiet cotton tones, not outlines.
  poly(ctx, [[-10,-59],[0,-64],[11,-65],[22,-60],[28,-49],[23,-43],[18,-44],[19,-29],[7,-24],[-12,-28],[-16,-45]], cloth);
  poly(ctx, [[-12,-48],[-7,-49],[-7,-32],[7,-28],[18,-30],[18,-26],[7,-22],[-12,-27]], clothShade);
  poly(ctx, [[-10,-59],[0,-63],[4,-59],[1,-49],[-8,-47],[-15,-50]], clothLit);
  poly(ctx, [[17,-61],[24,-57],[28,-49],[23,-44],[18,-46],[14,-54]], clothShade);
  line(ctx, -9, -47, -3, -47, clothLit);
  line(ctx, 19, -45, 25, -47, clothLit);
  line(ctx, -6, -53, -4, -34, clothLit);
  poly(ctx, [[2,-62],[9,-67],[18,-66],[23,-60],[18,-55],[9,-55]], '#dedcc7');

  // A visible neck joins the forward-leaning head to the shoulder line.
  poly(ctx, [[10,-69],[20,-68],[20,-61],[16,-57],[10,-58],[7,-62]], skinShade);
  poly(ctx, [[13,-68],[20,-67],[19,-61],[15,-59],[11,-60]], skin);
  // Standing, seated and kneeling versions now share the very same face.
  pixelHead(ctx,18,-78,{age,role:'child',facing:1,time,mood:'curious',look:'down'});

  // The near arm bends at the elbow, then narrows into a small open palm.
  poly(ctx, [[21,-47],[25,-48],[29,-42],[34,-34],[32,-30],[28,-31],[24,-39]], skinShade);
  poly(ctx, [[23,-46],[25,-46],[28,-40],[31,-34],[29,-33],[26,-38]], skinLit);
  poly(ctx, [[30,-34],[34,-33],[39,-26],[43,-21],[41,-17],[37,-20],[32,-27]], skin);
  line(ctx, 33, -31, 41, -21, skinLit, 2);
  poly(ctx, [[40,-22],[44,-21],[48,-17],[48,-15],[45,-13],[42,-15],[39,-19]], skinLit);
  line(ctx, 44, -18, 47, -15, skinShade);
  line(ctx, 42, -21, 45, -19, skinLit, 2);
  ctx.restore();
  ctx.restore();
}

function people(ctx, act, time, beat, action, doorOpen) {
  if (/^(empty|away|outside|no-people)$/.test(action)) return;
  if (act === 0) {
    if (/river|blanket|play|毯|河/.test(action) || beat >= 2) {
      kneelingChild(ctx, 294, 410, 4, time);
    } else {
      figure(ctx, 355, 405, {height:148,age:4,role:'child',pose:'reach',facing:-1,shirt:'#bec8b4',trousers:'#adb8a4',mood:'curious',time});
      if (/blow|吹/.test(action)) {
        rect(ctx,342,285,2,1,'#d7c6a6');
        line(ctx,338,289,335,289,'#b8a68a');
      }
    }
    return;
  }
  // At eight the first scene is already on the floor before its dialogue
  // starts. A hotspot must never make the child jump down from the chair.
  if (act === 1) {
    paper(ctx, 333, 391, 48, 16);
    kneelingChild(ctx, 292, 411, 8, time);
    return;
  }
  if (act === 3 && /privacy|argue|papers|parent|争|纸/.test(action)) {
    figure(ctx, 297, 405, {height:239,age:16,role:'child',pose:'reach',facing:1,shirt:'#aab9ae',trousers:'#8c9387',mood:'reserved',time});
    if (doorOpen) {
      figure(ctx, 375, 407, {height:245,age:42,role:'mother',pose:'reach',facing:-1,shirt:'#bac5b2',trousers:'#909589',mood:'calm',time});
      paper(ctx, 305, 255, 37, 20, 1);
    }
    return;
  }
  const height = [148,184,220,239,245,245][act];
  const age = [4,8,13,16,18,18][act];
  const seatedX = act >= 4 ? 304 : act >= 2 ? 291 : 286;
  const pose = /phone|message|call/.test(action)?'listen':/look|wait/.test(action)?'sit':/read/.test(action)?'read':'write';
  const deskY = act===1?298:284;
  // The body's age scale must not lift a writing hand off the fixed desk.
  const handY = pose==='write'||pose==='read'?(deskY-401)*155/height:undefined;
  figure(ctx, seatedX, 401, {height,age,role:'child',pose,facing:-1,shirt:act===1?'#bec8b4':act===2?'#b3c0b7':'#aebcac',trousers:act===1?'#adb8a4':'#8b9388',mood:act===1?'curious':act===2?'reserved':'calm',look:pose==='listen'?'down':undefined,time,handY});
}

function foregroundWardrobe(ctx) {
  shadow(ctx,[[-24,410],[37,410],[67,397],[8,396]],.10);
  const { x, top, width, height, depth } = BEDROOM_LAYOUT.wardrobe;
  furnitureBox(ctx,x,top,width,height,depth,'#b7956b','#a3835b','#d5b990');
  furnitureBox(ctx,-24,404,58,6,26,'#a98961','#93754f','#bda078');
  rect(ctx,-18,117,45,279,'#bf9e74');
  line(ctx,28,117,28,395,'#9c7c55');
  line(ctx,1,118,1,394,'#b28f65');
  line(ctx,30,113,30,399,'#d5b68c');
  rect(ctx,19,248,4,19,'#977b57');
  line(ctx,20,250,20,264,'#e0c39a');
  for(let y=130;y<380;y+=43) line(ctx,8,y,13,y+23,'#b99569');
  line(ctx,35,113,57,101,'#b89569');
  line(ctx,35,394,57,382,'#98774f');
  line(ctx,2,109,56,95,'#e3cba8');
  rect(ctx,27,98,13,1,'#d9c7aa');
}

function lightAndMotes(ctx, act, time, night, doorOpen) {
  ctx.save();
  if (night) {
    ctx.globalAlpha = .15;
    rect(ctx, 0, 0, 768, 432, '#536272');
    ctx.globalAlpha = .055;
    poly(ctx, [[58,92],[216,91],[321,342],[130,379]], '#b9c9cd');
    ctx.globalAlpha = .09;
    poly(ctx, [[55,258],[80,235],[117,236],[202,307],[193,349],[55,338]], '#f6d292');
  } else if (act === 1 || act === 3) {
    ctx.globalAlpha = .018;
    poly(ctx, [[78,90],[188,90],[486,382],[335,413]], '#fff3d4');
    ctx.globalAlpha = act === 3 ? .065 : .045;
    poly(ctx, [[84,96],[181,96],[473,379],[340,404]], '#fff0ca');
    ctx.globalAlpha = .018;
    poly(ctx, [[89,100],[176,100],[460,376],[345,398]], '#fff4d9');
    ctx.globalAlpha = .045;
    poly(ctx, [[62,143],[114,142],[354,389],[271,408]], '#fff4d7');
  } else {
    // A broad, soft reflected patch on morning/dusk visits.
    ctx.globalAlpha = .04;
    poly(ctx, [[61,74],[224,74],[389,349],[238,370],[60,249]], '#fff3d6');
    ctx.globalAlpha = .03;
    poly(ctx, [[68,130],[215,130],[343,342],[200,358]], '#fff7e5');
  }
  const count = night ? 6 : 17;
  ctx.globalAlpha = night ? .18 : .27;
  for (let i = 0; i < count; i++) {
    const sx = 77 + hash(i+29)*285;
    const sy = 121 + ((hash(i+51)*181 + time*(.7+hash(i+3))) % 181);
    const drift = Math.sin(time*.29+i)*3 + (doorOpen?Math.sin(time*.17+i)*2:0);
    rect(ctx, sx+drift, sy, 1, 1, night ? '#eed9ac' : '#f8efd4');
  }
  ctx.restore();
  // Near-side curtain edge gives a little foreground depth without a vignette.
  poly(ctx, [[0,0],[12,0],[11,93],[15,175],[8,238],[0,243]], night ? '#beb8a4' : '#ded2b7');
  line(ctx, 10, 45, 12, 196, night ? '#d0c8b2' : '#f2e6ce', 2);
}

export function drawBedroom(ctx, o = {}) {
  const act = Math.round(clamp(Number(o.act) || 0, 0, 5));
  const time = Number.isFinite(o.time) ? o.time : 0;
  const night = Boolean(o.night);
  const doorOpen = o.doorOpen !== false;
  const beat = Number.isFinite(o.beat) ? o.beat : 0;
  const action = String(o.action || '');
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  roomShell(ctx, night);
  windowAndCurtains(ctx, act, time, night, doorOpen);
  wallDetails(ctx, act, night);
  doorway(ctx, act, doorOpen, night);
  riverBlanket(ctx, act);
  bed(ctx, act);
  bedside(ctx, act, time, night);
  deskSupports(ctx, act);
  chair(ctx, act);
  people(ctx, act, time, beat, action, doorOpen);
  // The desk edge overlaps the seated forearms, so hands really rest on it.
  desk(ctx, act, time, night, action);
  foregroundWardrobe(ctx);
  lightAndMotes(ctx, act, time, night, doorOpen);
  ctx.restore();
}
