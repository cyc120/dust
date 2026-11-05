import { C, rect, line, poly, disc, grain, lamp, figure, clamp } from './home-pixels.js';
import { drawWoodenCar } from './inside.js';

// This is the same room throughout the chapter. These are drawing-space
// anchors, not measurements or a second copy of the house's floor plan.
export const BEDROOM_ANCHORS = Object.freeze({
  ports: Object.freeze([{ id: 'to-hall', to: 'hall', x: 728, y: 258, label: '去走廊' }]),
  rest: Object.freeze({ x: 35, y: 98 }),
  focus: Object.freeze({ x: 340, y: 282 }),
  start: Object.freeze({ x: 416, y: 335 }),
  desk: Object.freeze({ x: 232, y: 276 }),
  river: Object.freeze({ x: 286, y: 393 }),
});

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
  for (const y of [374, 404]) line(ctx, 0, y, 768, y, '#a78c69');
  for (let i = -1; i < 9; i++) {
    const x = i * 103 + 31;
    line(ctx, x, 354, x - 34, 432, '#b09370');
    line(ctx, x + 1, 354, x - 33, 432, '#d2b28b');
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
  const gap = act === 5 ? 0 : act === 2 ? 3 : 5;
  rect(ctx, 226 - gap, 53, gap, 165, night ? '#778183' : '#8c9a93');
  rect(ctx, 222 - gap, 91, 3, 12, '#c4b494');
  rect(ctx, 51, 222, 187, 7, '#e7cfaa');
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
  const hours = [8.2, 15.6, 17.3, 16.2, 22.4, 9.2];
  const a = hours[act] / 12 * Math.PI * 2 - Math.PI / 2;
  line(ctx, cx, cy, cx + Math.cos(a) * 7, cy + Math.sin(a) * 7, '#8f7c60');
  line(ctx, cx, cy, cx + Math.cos(a * 3) * 10, cy + Math.sin(a * 3) * 10, '#a38e6d');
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
  const left = young ? 425 : 407, right = young ? 660 : 674;
  shadow(ctx, [[left+8,397],[right-3,396],[right+16,412],[left-2,414]], .16);
  rect(ctx, left+5, 260, 9, 145, '#a7835c');
  rect(ctx, left+10, 254, 39, 12, '#c7a67a');
  rect(ctx, left+11, 258, 5, 66, '#d7b98c');
  line(ctx, left+17, 265, left+44, 265, '#b79164');
  poly(ctx, [[left+12,314],[left+32,296],[right-17,296],[right,320],[right,351],[left+12,351]], '#d6c5a5');
  poly(ctx, [[left+13,314],[left+35,302],[right-19,302],[right-2,320],[left+13,333]], '#f3e9d1');
  rect(ctx, left+13, 334, right-left-12, 12, '#e2d6bc');
  line(ctx, left+15, 337, right-3, 337, '#c3b69b');
  poly(ctx, [[left+23,309],[left+40,297],[left+83,300],[left+96,317],[left+77,328],[left+31,324]], '#fff1d8');
  line(ctx, left+32, 322, left+76, 326, '#ded1b5');
  const blanket = act < 2 ? '#c4cbbb' : '#adbbaa';
  const blanketLight = act < 2 ? '#dce0cc' : '#c6d0bc';
  poly(ctx, [[left+91,307],[left+122,303],[right-18,308],[right-1,326],[right-1,365],[left+81,361],[left+84,333]], blanket);
  poly(ctx, [[left+97,311],[left+125,307],[right-22,312],[right-8,328],[right-8,357],[left+89,353]], blanketLight);
  line(ctx, left+92, 351, right-8, 356, '#9daa95', 3);
  line(ctx, left+128, 310, left+137, 350, '#b0bdac');
  line(ctx, right-39, 316, right-28, 354, '#b5c1ae');
  for (let x = left+111; x < right-22; x += 32) rect(ctx, x, 329 + (x%3), 5, 1, '#e0e5d1');
  rect(ctx, left+8, 359, right-left-4, 12, '#b18b5e');
  rect(ctx, left+9, 358, right-left-6, 2, '#d3b386');
  rect(ctx, left+12, 371, 9, 33, '#a37e55');
  rect(ctx, right-14, 371, 9, 33, '#a37e55');
  ctx.save();
  ctx.globalAlpha = .23;
  poly(ctx, [[left+10,402],[left+24,402],[left+28,406],[left+8,406]], '#796046');
  poly(ctx, [[right-17,402],[right-3,402],[right+1,406],[right-19,406]], '#796046');
  ctx.restore();
  line(ctx, left+17, 384, right-10, 384, '#ad8960', 4);
  grain(ctx, left+20, 363, right-left-34, 5, 22);
  if (young) {
    // Just a short low guard remains; this is no longer a newborn's cot.
    rect(ctx, left+5, 321, 6, 65, '#b99366');
    rect(ctx, left+69, 330, 5, 49, '#b99366');
    line(ctx, left+9, 328, left+71, 336, '#d1b181', 5);
    line(ctx, left+12, 331, left+69, 338, '#e3c798');
  }
  if (act === 3) paper(ctx, right-61, 312, 35, 18, 1);
  if (act >= 3) {
    // Everyday jacket on a bed corner, rather than a wall of teenage symbols.
    poly(ctx, [[right-20,347],[right-3,348],[right+1,380],[right-8,385],[right-15,368],[right-24,380],[right-31,375]], '#aaa89b');
    line(ctx, right-15, 353, right-11, 376, '#c0beae');
  }
}

function bedside(ctx, act, time, night) {
  const x = act === 0 ? 371 : 353, w = 54, top = 340;
  shadow(ctx, [[x+2,402],[x+w,402],[x+w+8,411],[x-1,411]], .13);
  poly(ctx, [[x,top],[x+5,top-6],[x+w-3,top-6],[x+w,top]], '#e0bf94');
  rect(ctx, x, top, w, 5, '#cba576');
  rect(ctx, x+3, top+5, w-6, 55, '#bd9669');
  rect(ctx, x+7, top+10, w-14, 22, '#cca87d');
  line(ctx, x+8, top+32, x+w-8, top+32, '#ad865d');
  rect(ctx, x+23, top+18, 11, 3, '#ab845c');
  rect(ctx, x+23, top+18, 10, 1, '#e1bf91');
  rect(ctx, x+8, top+38, w-16, 13, '#c8a579');
  rect(ctx, x+5, top+59, 6, 9, '#9f7a51');
  rect(ctx, x+w-12, top+59, 6, 9, '#9f7a51');
  line(ctx, x+11, top+47, x+37, top+47, '#d7b78a');
  if (act === 0) {
    lamp(ctx, 385, top, night);
    drawWoodenCar(ctx, 416, 338, .16, 0);
  } else {
    // The lamp moved to the desk once reading became part of daily life.
    rect(ctx, x+14, top-3, 22, 3, '#b2b598');
    rect(ctx, x+15, top-5, 20, 2, '#e9e0c7');
  }
}

function paper(ctx, x, y, w = 35, h = 18, style = 0) {
  poly(ctx, [[x,y],[x+w-3,y-2],[x+w,y+h-2],[x+2,y+h]], '#c8bea5');
  poly(ctx, [[x,y-2],[x+w-3,y-3],[x+w-1,y+h-4],[x+1,y+h-2]], '#f1e9d3');
  for (let i = 0; i < 3; i++) line(ctx, x+5, y+3+i*4, x+w-8-(i%2)*4, y+2+i*4, style ? '#b5b19e' : '#c6c1ad');
  if (style) rect(ctx, x+6, y+11, w-16, 1, '#a9b19a');
}

function chair(ctx, act) {
  if (act === 0) return;
  const x = act >= 4 ? 300 : act >= 2 ? 286 : 281;
  const seat = act === 1 ? 355 : 343;
  shadow(ctx, [[x-19,404],[x+29,404],[x+35,412],[x-23,412]], .1);
  rect(ctx, x+22, seat-67, 6, 126, '#a5825a');
  rect(ctx, x+16, seat-68, 14, 8, '#bb986d');
  rect(ctx, x+18, seat-58, 7, 39, '#c1a177');
  rect(ctx, x-21, seat, 49, 7, '#b49165');
  rect(ctx, x-21, seat, 48, 2, '#d9bd92');
  rect(ctx, x-18, seat+7, 6, 399-seat-4, '#9d7c57');
  rect(ctx, x+17, seat+7, 6, 399-seat-4, '#9d7c57');
  line(ctx, x-15, seat+32, x+20, seat+32, '#ae8a61', 3);
}

function desk(ctx, act, time, night, action) {
  if (act === 0) return;
  const top = act === 1 ? 298 : 284;
  shadow(ctx, [[59,400],[272,400],[286,415],[49,414]], .11);
  rect(ctx, 73, top+8, 8, 398-top-8, '#ac885d');
  rect(ctx, 249, top+8, 8, 398-top-8, '#a78259');
  rect(ctx, 78, top+49, 174, 7, '#b38f63');
  rect(ctx, 83, top+12, 58, 29, '#cba77a');
  line(ctx, 84, top+40, 140, top+40, '#ad875e');
  rect(ctx, 107, top+22, 13, 3, '#af895e');
  rect(ctx, 108, top+22, 11, 1, '#dfbf90');
  poly(ctx, [[56,top],[68,top-11],[263,top-11],[275,top]], '#dec29a');
  rect(ctx, 56, top, 219, 7, '#bc9567');
  line(ctx, 57, top, 273, top, '#efdab6');
  grain(ctx, 65, top+2, 195, 3, 9);
  rect(ctx, 66, top-9, 177, 1, '#e9cfa8');
  lamp(ctx, 87, top-5, night || act === 2 || act === 4);
  // Cable stays behind a leg, with no wire lying across the player's path.
  line(ctx, 85, top+8, 85, 368, '#9f8d71');
  line(ctx, 85, 368, 79, 371, '#9f8d71');
  if (act === 1) {
    paper(ctx, 167, top-12, 50, 19);
    rect(ctx, 224, top-7, 18, 2, '#a39976');
    rect(ctx, 225, top-8, 13, 1, '#c5b18b');
    rect(ctx, 205, top-14, 6, 3, '#d8b9a3');
  } else if (act === 2) {
    paper(ctx, 144, top-12, 51, 20);
    rect(ctx, 206, top-10, 19, 9, '#767c74');
    rect(ctx, 208, top-9, 15, 6, '#b7c6b7');
    if (Math.sin(time*.7) > .78 && /phone|message|call|focus|listen/.test(action)) rect(ctx, 209, top-8, 11, 1, '#e4e9d6');
    line(ctx, 232, top-8, 247, top-9, '#9d987b');
  } else if (act === 3) {
    paper(ctx, 145, top-12, 44, 18, 1);
    paper(ctx, 186, top-8, 43, 17);
    line(ctx, 244, top-12, 251, top-17, '#817f70', 2);
    line(ctx, 251, top-17, 260, top-12, '#817f70', 2);
    rect(ctx, 241, top-12, 4, 8, '#92978a');
    rect(ctx, 258, top-12, 4, 8, '#92978a');
  } else {
    const tidy = act === 5 || /sort|tidy|整理/.test(action);
    for (let i = 0; i < 3; i++) paper(ctx, 133+i, top-15-i*2, 38, 18, 1);
    for (let i = 0; i < 2; i++) paper(ctx, 196+i*(tidy?0:5), top-12-i*2, 42, 18);
    line(ctx, 242, top-9, 258, top-12, '#92947b', 2);
    if (!tidy) paper(ctx, 218, top-5, 35, 15);
  }
  // Paper only lifts a pixel; no object trembles in a permanent animation.
  if (/page|flip|read|翻/.test(action) && Math.sin(time*1.2) > .8) {
    poly(ctx, [[173,top-11],[183,top-16],[190,top-10]], '#faf0d8');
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
    paintKneeling(c, 70, 167, time);
    copyActor(ctx, x, feet, age===4?1:1.14);
  } else paintKneeling(ctx, x, feet, time);
}

function paintKneeling(ctx, x, feet, time) {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(feet));
  shadow(ctx, [[-24,0],[47,0],[56,5],[-27,7]], .10);
  poly(ctx, [[-16,-37],[10,-33],[18,-17],[5,-6],[-21,-9]], '#8e9d87');
  poly(ctx, [[8,-30],[25,-27],[38,-10],[29,-3],[10,-8]], '#a6b296');
  rect(ctx, -22, -7, 28, 7, '#9b8b70');
  rect(ctx, 27, -5, 21, 6, '#9b8b70');
  poly(ctx, [[-15,-60],[5,-66],[22,-56],[29,-30],[6,-22],[-14,-30]], '#d2c18e');
  line(ctx, -10, -51, -7, -30, '#e6d6a7', 2);
  disc(ctx, 16, -76 + Math.sin(time*.6)*.4, 15, '#e5bf9b');
  disc(ctx, 17, -77, 13, '#efd0aa');
  disc(ctx, 4, -73, 3, '#e4bc98');
  poly(ctx, [[2,-80],[5,-88],[13,-93],[24,-90],[30,-84],[30,-78],[24,-80],[17,-85],[8,-82],[5,-71],[1,-72]], '#75644e');
  rect(ctx, 23, -76, 2, 2, '#8e775f');
  rect(ctx, 29, -71, 2, 1, '#c39b7a');
  rect(ctx, 24, -67, 3, 1, '#bd9276');
  rect(ctx, 25, -71, 4, 2, '#e4b59c');
  line(ctx, 17, -52, 30, -35, '#e4bf96', 6);
  line(ctx, 30, -35, 45, -20, '#edcba4', 5);
  disc(ctx, 46, -19, 3, '#f0d2ac');
  line(ctx, -9, -48, -17, -26, '#c8b780', 6);
  disc(ctx, -17, -22, 3, '#e7c29a');
  ctx.restore();
}

function people(ctx, act, time, beat, action, doorOpen) {
  if (/^(empty|away|outside|no-people)$/.test(action)) return;
  if (act === 0) {
    if (/river|blanket|play|毯|河/.test(action) || beat >= 2) {
      kneelingChild(ctx, 294, 410, 4, time);
    } else {
      figure(ctx, 355, 405, {height:148,age:4,pose:'reach',facing:-1,shirt:'#d3c18b',trousers:'#9aa88e',time});
      if (/blow|吹/.test(action)) {
        disc(ctx, 343, 285, 3, '#e7bda0');
        line(ctx, 338, 289, 335, 289, '#c59f7e');
      }
    }
    return;
  }
  if (act === 1 && /floor|why|地|问/.test(action)) {
    paper(ctx, 333, 391, 48, 16);
    kneelingChild(ctx, 292, 411, 8, time);
    return;
  }
  if (act === 3 && /privacy|argue|papers|parent|争|纸/.test(action)) {
    figure(ctx, 297, 405, {height:239,age:16,pose:'reach',facing:-1,shirt:'#aab9ae',trousers:'#8c9387',time});
    if (doorOpen) {
      figure(ctx, 375, 407, {height:245,age:42,pose:'reach',facing:-1,shirt:'#c5c0a5',trousers:'#909589',time});
      paper(ctx, 305, 255, 37, 20, 1);
    }
    return;
  }
  const height = [148,184,220,239,245,245][act];
  const age = [4,8,13,16,18,18][act];
  const seatedX = act >= 4 ? 304 : act >= 2 ? 291 : 286;
  figure(ctx, seatedX, 401, {height,age,pose:/look|wait|phone|message|call/.test(action)?'sit':'write',facing:-1,shirt:act===1?'#cec393':act===2?'#b3c0b7':'#aebcac',trousers:'#8b9388',time});
}

function foregroundWardrobe(ctx) {
  shadow(ctx, [[0,397],[45,396],[56,415],[0,419]], .16);
  poly(ctx, [[-18,101],[30,91],[45,98],[45,405],[-18,413]], '#ae8a60');
  poly(ctx, [[-18,101],[30,91],[45,98],[-2,108]], '#d0b188');
  rect(ctx, 0, 106, 34, 295, '#b9956c');
  line(ctx, 34, 106, 34, 397, '#92724e', 2);
  line(ctx, 4, 112, 4, 392, '#ceb087');
  rect(ctx, 24, 248, 4, 20, '#927552');
  rect(ctx, 25, 250, 1, 14, '#e3c49a');
  for (let y = 123; y < 382; y += 41) line(ctx, 9, y, 15, y+23, '#b28d61');
  line(ctx, 1, 101, 38, 97, '#dfc49d');
  rect(ctx, 25, 96, 11, 1, '#d7c4a7');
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
  chair(ctx, act);
  people(ctx, act, time, beat, action, doorOpen);
  // The desk edge overlaps the seated forearms, so hands really rest on it.
  desk(ctx, act, time, night, action);
  foregroundWardrobe(ctx);
  lightAndMotes(ctx, act, time, night, doorOpen);
  ctx.restore();
}
