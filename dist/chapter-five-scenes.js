import { rect, line, poly, disc, PEOPLE } from './home-pixels.js?v=cleanup-20261116';
import { drawChapterFigure } from './chapter-three-figures.js?v=cleanup-20261116';
import { drawFourScene, travelDustPosition as fourTravelDustPosition } from './chapter-four-scenes.js?v=cleanup-20261116';
import { drawBedroom } from './home-bedroom.js?v=cleanup-20261116';
import { drawCommonRoom } from './home-common.js?v=cleanup-20261116';
import { drawWoodenCar } from './inside.js';
import { getGeometry, rentalState, rentalLayout, homeLayout, carPosition, neighborDoorOpen } from './chapter-five-geometry.js?v=ch5-20261118';

const P = {
  wall: '#e6dfcf', shade: '#d8d1bf', wood: '#b89d78', dark: '#8d7b60',
  light: '#dac4a1', cloth: '#e7e0cc', sage: '#a7b5a0', sageDark: '#859582',
  ink: '#777668', floor: '#c2b69d', paper: '#eee8d6', skin: PEOPLE.skin,
};
const clamp = (value, low = 0, high = 1) => Math.max(low, Math.min(high, value));
const hash = value => { const n = Math.sin(value * 71.3 + 17.8) * 4387.1; return n - Math.floor(n); };
const opacity = (c, amount, draw) => { c.save(); c.globalAlpha *= amount; draw(); c.restore(); };
const eventHere = (s, room) => s.event?.room === room;
const progress = s => clamp(Number(s.event?.progress) || 0);
const lineIndex = s => Number(s.event?.line) || 0;

function oval(c, x, y, rx, ry, color) {
  for (let dy = -Math.ceil(ry); dy <= ry; dy++) {
    const half = Math.floor(rx * Math.sqrt(Math.max(0, 1 - dy * dy / (ry * ry))));
    rect(c, x - half, y + dy, half * 2 + 1, 1, color);
  }
}
function box(c, x, y, w, h, d = 8, front = P.wood, top = P.light, side = P.dark) {
  const rise = Math.round(d * .55);
  poly(c, [[x + w, y], [x + w + d, y - rise], [x + w + d, y + h - rise], [x + w, y + h]], side);
  rect(c, x, y, w, h, front);
  poly(c, [[x, y], [x + d, y - rise], [x + w + d, y - rise], [x + w, y]], top);
  line(c, x, y, x + w, y, '#e4cfac');
}
function woodGrain(c, x, y, w, h) {
  for (let row = 0; row < h; row += 9) line(c, x + hash(row) * w * .3, y + row, x + w * (.5 + hash(row + 7) * .4), y + row, row % 2 ? '#c0a985' : '#b19773');
}
function floor(c, y = 301) {
  rect(c, 0, y, 768, 432 - y, P.floor);
  line(c, 0, y, 768, y, '#a99a7e', 3);
  for (let row = y + 27; row < 432; row += 32) line(c, 0, row, 768, row, '#d4c8ac');
  for (let column = -1; column < 9; column++) line(c, column * 119, 432, column * 119 + 64, y, '#cdbfa1');
  opacity(c, .16, () => {
    for (let i = 0; i < 47; i++) rect(c, 14 + hash(i) * 735, y + hash(i + 39) * (430 - y), 8 + hash(i + 15) * 17, 1, '#ad9c7d');
  });
}
function shell(c, floorY = 301) {
  rect(c, 0, 0, 768, 432, P.wall);
  rect(c, 0, 0, 768, 18, P.shade);
  rect(c, 0, 18, 17, floorY - 18, '#dcd4c2');
  rect(c, 752, 18, 16, floorY - 18, '#cec8b5');
  line(c, 17, 18, 17, floorY, '#f0e7d3');
  floor(c, floorY);
}
function courtyard(c, x, y, w, h, s) {
  rect(c, x, y, w, h, '#c1cfcd');
  rect(c, x, y + h * .22, w, h * .64, '#c5c8bb');
  line(c, x, y + h * .22, x + w, y + h * .22, '#d9d7c3', 3);
  const winter = s.flags?.chairNearWindow;
  for (let col = 0; col < 6; col++) {
    for (let row = 0; row < 3; row++) {
      rect(c, x + 12 + col * w / 6, y + h * .3 + row * h * .16, w * .064, h * .11, '#8fa49a');
      line(c, x + 13 + col * w / 6, y + h * .3 + row * h * .16, x + 13 + col * w / 6, y + h * .39 + row * h * .16, '#bdc9b9');
    }
  }
  rect(c, x, y + h * .87, w, h * .13, '#adb7a0');
  const tx = x + w * .71;
  line(c, tx, y + h, tx - 8, y + h * .44, '#96917a', 3);
  for (let i = 0; i < 13; i++) {
    const lx = tx + Math.sin(i * 2.2) * w * .14, ly = y + h * .5 + Math.cos(i * 1.7) * h * .18;
    if (!winter || i % 3) oval(c, lx, ly, 12 + hash(i) * 9, 8 + hash(i + 2) * 5, winter ? '#b9bea9' : i % 3 ? '#a6b69a' : '#b8c3a5');
    else line(c, tx, y + h * .63, lx, ly, '#a39c83', 2);
  }
  for (const dx of [-8, 10]) { disc(c, x + 42 + dx, y + h - 8, 6, '#7f9586'); disc(c, x + 42 + dx, y + h - 8, 4, '#bcc6ae'); }
  line(c, x + 34, y + h - 8, x + 43, y + h - 18, '#819483');
  line(c, x + 43, y + h - 18, x + 52, y + h - 8, '#819483');
}
function window(c, x, y, w, h, s, open = s.flags?.windowOpen) {
  box(c, x - 7, y - 6, w + 14, h + 12, 6, '#b7ae93', '#d7d0b8', '#948e77');
  courtyard(c, x, y, w, h, s);
  const mid = x + w * (open ? .68 : .5);
  rect(c, mid, y, 5, h, '#b0ac93');
  line(c, x, y + h * .34, x + w, y + h * .34, '#b1b59b', 3);
  line(c, x + 2, y + 2, x + w - 3, y + 2, '#f0ead3', 2);
  if (open) line(c, x + w * .49, y + 2, x + w * .49, y + h - 2, '#bcc3a9', 2);
  box(c, x - 10, y + h + 7, w + 20, 6, 8, '#b6a987', '#e0d4b4', '#90856c');
}
function curtain(c, x, top, height, s, wide = 22) {
  const sway = s.flags?.windowOpen ? Math.sin((s.time || 0) * .65) * 2 : 0;
  poly(c, [[x, top], [x + wide, top], [x + wide - 2 + sway, top + height], [x + 3 + sway, top + height - 1]], P.cloth);
  for (let i = 4; i < wide; i += 5) line(c, x + i, top + 4, x + i + sway, top + height - 4, i % 2 ? '#d3d2ba' : '#f0e9d5');
}
function door(c, x, y, w, h, open = true) {
  box(c, x - 5, y - 6, w + 10, h + 8, 5, '#b29b77', '#d8c09b', '#908264');
  rect(c, x + 2, y, w - 4, h - 1, open ? '#c4c6b3' : '#bead8c');
  if (open) {
    rect(c, x + 9, y + 14, w - 22, h - 15, '#d9d7bf');
    rect(c, x + 10, y + h * .66, w - 23, h * .34, '#b5b39d');
    poly(c, [[x + w - 12, y + 2], [x + w + 5, y + 13], [x + w + 5, y + h - 5], [x + w - 12, y + h - 1]], '#baac8d');
    disc(c, x + w - 10, y + h * .58, 2, '#e0d1ae');
  } else {
    rect(c, x + 11, y + 16, w - 24, h * .42, '#cbbb9b');
    rect(c, x + 11, y + h * .55, w - 24, h * .35, '#b4a483');
    disc(c, x + w - 16, y + h * .57, 3, '#d2c49f');
  }
  line(c, x - 5, y + h, x + w + 8, y + h, '#d9c9a7', 3);
}
function table(c, item, topOnly = false) {
  if (!topOnly) {
    for (const x of [item.x + 8, item.x + item.w - 12]) rect(c, x, item.top + 5, 6, item.floor - item.top - 5, '#a78e68');
    rect(c, item.x + 5, item.top + 6, item.w - 10, 12, '#ae9470');
  }
  box(c, item.x, item.top, item.w, 5, item.depth || 14);
  line(c, item.x + 18, item.top - 2, item.x + item.w - 22, item.top - 2, '#c2aa83');
}
function chair(c, x, seat = 352, floorY = 414, w = 43) {
  for (const leg of [x - w / 2 + 4, x + w / 2 - 6]) rect(c, leg, seat - 56, 4, floorY - seat + 56, '#ad936d');
  line(c, x - w / 2 + 4, seat - 49, x + w / 2 - 4, seat - 49, '#b6a17b', 4);
  line(c, x - w / 2 + 4, seat - 35, x + w / 2 - 4, seat - 35, '#b6a17b', 3);
  box(c, x - w / 2, seat, w, 5, 5);
}
function armchair(c, item, front = false) {
  const x = item.x, y = item.seat;
  if (!front) {
    for (const dx of [-31, 28]) rect(c, x + dx, y - 3, 5, item.floor - y + 2, '#9d8968');
    box(c, x - 37, item.top, 68, y - item.top, 9, '#9fae97', '#bac5aa', '#849681');
    rect(c, x - 28, item.top + 9, 47, 44, '#aab79f');
    line(c, x - 26, item.top + 10, x + 17, item.top + 10, '#c4ccb3');
    box(c, x - 32, y - 3, 62, 8, 12, '#adb89e', '#c1c9ac', '#929e86');
  } else {
    for (const dx of [-38, 31]) {
      box(c, x + dx, y - 14, 9, 6, 17, '#af9570', '#d3b994', '#8c7859');
      rect(c, x + dx + 2, y - 9, 4, item.floor - y + 9, '#a18a67');
      line(c, x + dx + 2, y - 15, x + dx + 7, y - 15, '#e4ca9e');
    }
  }
}
function cup(c, x, y, sage = false, inverted = false) {
  oval(c, x + 6, y + 1, 9, 2, '#b4a383');
  rect(c, x, y - 14, 13, 14, sage ? '#a4b3a0' : '#e7dfc7');
  rect(c, x + 1, y - 14, 11, 2, inverted ? '#e6ddc4' : '#f1e9d3');
  if (!inverted) rect(c, x + 3, y - 13, 7, 1, '#a2a58c');
  line(c, x + 13, y - 11, x + 17, y - 11, sage ? '#91a18c' : '#c7c7ad', 2);
  line(c, x + 17, y - 11, x + 17, y - 4, sage ? '#91a18c' : '#c7c7ad', 2);
  line(c, x + 13, y - 4, x + 17, y - 4, sage ? '#91a18c' : '#c7c7ad', 2);
}
function bowl(c, x, y, s) {
  oval(c, x, y + 3, 17, 4, '#b8b79b');
  poly(c, [[x - 19, y - 7], [x + 19, y - 7], [x + 13, y + 3], [x - 12, y + 3]], '#dddcc0');
  oval(c, x, y - 7, 19, 4, '#efe5c9');
  oval(c, x, y - 7, 15, 2, '#d5c49b');
  for (let i = 0; i < 3; i++) {
    const rise = ((s.time || 0) * 5 + i * 8) % 26;
    opacity(c, .13 * (1 - rise / 26) * Math.max(.15, 1 - (s.time || 0) / 130), () => line(c, x - 8 + i * 8, y - 11 - rise, x - 5 + i * 8, y - 21 - rise, '#ffefd2', 2));
  }
}
function book(c, x, y, w = 39, open = false) {
  box(c, x, y, w, 4, 4, '#9eae9a', '#dcdcc5', '#879780');
  if (open) {
    poly(c, [[x, y], [x + w * .47, y - 3], [x + w * .5, y + 1], [x + 2, y + 3]], '#eee7cf');
    poly(c, [[x + w * .5, y + 1], [x + w * .52, y - 3], [x + w, y], [x + w - 2, y + 3]], '#e4dfc7');
    line(c, x + w * .5, y - 2, x + w * .5, y + 3, '#b7b79e');
  }
}
function books(c, x, y, count = 5) {
  for (let i = 0; i < count; i++) {
    const h = 22 + hash(i + 3) * 13;
    rect(c, x + i * 8, y - h, 6, h, ['#b2a68c', '#91a59a', '#a8b298', '#a58f77'][i % 4]);
    line(c, x + i * 8 + 1, y - h + 5, x + i * 8 + 4, y - h + 5, '#d4d6bb');
  }
}
function coat(c, x, y) {
  line(c, x + 13, y - 31, x + 13, y - 22, '#908b73', 2);
  line(c, x + 13, y - 22, x - 5, y - 11, '#a7ad95', 2);
  line(c, x + 13, y - 22, x + 30, y - 11, '#a7ad95', 2);
  poly(c, [[x + 4, y - 13], [x + 11, y - 9], [x + 20, y - 13], [x + 32, y - 4], [x + 34, y + 34], [x + 25, y + 34], [x + 24, y + 13], [x + 24, y + 64], [x + 1, y + 64], [x + 1, y + 12], [x - 1, y + 36], [x - 10, y + 36], [x - 7, y - 4]], '#a5b7a8');
  line(c, x + 12, y - 7, x + 12, y + 59, '#879d8c');
  line(c, x - 7, y + 30, x - 1, y + 30, '#ccd3b9', 2);
}
function cloth(c, x, y, w, h = 6) {
  box(c, x, y, w, h, 6, '#dddcc3', '#eee7d1', '#bebfa5');
  line(c, x + 4, y + 2, x + w - 3, y + 2, '#c7cbb1');
}
function person(c, s, options, layer = 'all') {
  const appearance = {
    floorY: 414, height: Number(s.act) >= 4 ? 181 : Number(s.act) >= 3 ? 194 : 202,
    time: s.time || 0, style: Number(s.act) >= 3 ? 'elder' : 'youth',
    shirt: P.sage, pants: '#8b9586', ...options,
  };
  if (!options.footDrawn || !['all', 'body'].includes(layer)) return drawChapterFigure(c, appearance, layer);
  // Keep the seat and hip fixed while the nearer calf draws back from the car.
  c.save();
  c.beginPath();
  c.rect(0, 0, 768, 432);
  c.rect(options.x - 50, 368, 25, 49);
  c.clip('evenodd');
  const joints = drawChapterFigure(c, appearance, layer);
  c.restore();
  poly(c, [[options.x - 43, 365], [options.x - 34, 365], [options.x - 21, 405], [options.x - 29, 407]], appearance.pants);
  line(c, options.x - 39, 368, options.x - 25, 400, '#9da58f');
  poly(c, [[options.x - 29, 403], [options.x - 21, 403], [options.x - 12, 408], [options.x - 12, 412], [options.x - 30, 412]], '#bbae93');
  rect(c, options.x - 30, 412, 18, 2, '#d3c8ae');
  return joints;
}
function car(c, s, roomId) {
  const p = carPosition(s, roomId);
  if (!p || p.hidden) return;
  if (p.wrapped) {
    cloth(c, p.x - 16, p.y - 5, 35, 10);
    line(c, p.x - 12, p.y - 3, p.x + 13, p.y + 2, '#bac6ae');
  } else drawWoodenCar(c, p.x, p.y, p.scale);
}
function light(c, s, windowX = 174, windowY = 221, width = 291) {
  opacity(c, s.flags?.windowOpen ? .10 : .055, () => poly(c, [[windowX, windowY], [windowX + width, windowY], [windowX + width + 151, 432], [windowX + 25, 432]], '#fff0be'));
  for (let i = 0; i < 11; i++) {
    const x = windowX + 4 + (hash(i + 43) * width + (s.time || 0) * .8) % (width + 24);
    const y = windowY + 9 + hash(i + 16) * (414 - windowY) + Math.sin((s.time || 0) * .22 + i) * 3;
    opacity(c, .28, () => rect(c, x, y, 1, 1, '#fff4d6'));
  }
  const sway = Math.sin((s.time || 0) * .17);
  opacity(c, .06, () => {
    for (let i = 0; i < 5; i++) poly(c, [[windowX + 43 + i * 31, 358], [windowX + 64 + i * 32, 351], [windowX + 101 + i * 25 + sway * 5, 411], [windowX + 79 + i * 27, 414]], '#748b70');
  });
}

function rental(c, id, s) {
  const clean = rentalState(s);
  drawFourScene(c, id, clean);
  const active = eventHere(s, id), target = s.event?.target;
  if (id === 'room') {
    const n = rentalLayout(s), t = n.table;
    const breakfast = s.flags?.guestsSeated && !s.flags?.guestsAway;
    if (breakfast) {
      const poses = [
        { x: n.chair.x + 5, height: 193, style: 'elder', shirt: '#b8af96', pose: 'sit', seatY: n.chair.seat, nearHand: { x: t.x + 122, y: t.top - 8 }, farHand: { x: t.x + 84, y: t.top - 10 } },
        { x: t.x - 24, height: 189, style: 'elder', shirt: '#a3afa0', pose: 'sit', seatY: 360, nearHand: { x: t.x + 14, y: t.top - 8 }, farHand: { x: t.x - 6, y: t.top - 9 } },
        { x: t.x + t.w + 39, height: 202, style: 'youth', pose: 'sit', seatY: 364, facing: -1, nearHand: { x: t.x + t.w - 10, y: t.top - 8 }, farHand: { x: t.x + t.w - 27, y: t.top - 10 } },
      ];
      for (const p of poses) person(c, s, { ...p, deskY: t.top }, 'body');
      table(c, t, true);
      for (const dx of [31, 111, 191]) { bowl(c, t.x + dx, t.top - 9, s); cup(c, t.x + dx + 20, t.top - 4); }
      rect(c, t.x + 163, t.top - 19, 23, 10, '#6d7b71');
      rect(c, t.x + 165, t.top - 18, 19, 7, '#b5bfa9');
      for (const p of poses) person(c, s, { ...p, deskY: t.top }, 'hands');
    } else {
      if (s.stageId === '5-00') {
        cloth(c, t.x + 110, t.top - 7, 75, 4);
        for (let i = 0; i < 3; i++) cup(c, t.x + 119 + i * 23, t.top - 3, false, true);
        opacity(c, .14, () => rect(c, 0, 0, 768, 432, '#56645c'));
      } else if (s.stageId === '5-01') {
        for (let i = 0; i < 3; i++) cup(c, t.x + 55 + i * 55, t.top - 4, i === 1);
        if (active) person(c, s, { x: 477, nearHand: { x: 462, y: 339 }, farHand: { x: 489, y: 339 } });
      } else if (active && s.flags?.ownerRoom === 'room') person(c, s, { x: target === 'car' ? 143 : target === 'coat' ? 609 : 444, facing: target === 'car' ? -1 : 1, nearHand: target === 'car' ? { x: 95, y: 264 } : undefined, farHand: target === 'car' ? { x: 75, y: 266 } : undefined });
    }
    if (['5-11', '5-12-prep'].includes(s.stageId)) box(c, 451, 364, 35, 43, 6, '#b4a080', '#d2bc94', '#938166');
    car(c, s, id);
  } else if (active || s.flags?.ownerRoom === id || s.flags?.familyARoom === id || s.flags?.familyBRoom === id) {
    const points = { hall: 474, landing: 415, kitchen: 432, bath: 532 };
    if (s.flags?.ownerRoom === id) person(c, s, { x: points[id] || 450, pose: /coat|door|lintel/.test(target) ? 'walk' : 'stand' });
    if (s.flags?.familyARoom === id) person(c, s, { x: 237, height: 189, style: 'elder', shirt: '#b8af96' });
    if (s.flags?.familyBRoom === id) person(c, s, { x: 548, height: 184, style: 'elder', shirt: '#a3afa0' });
    if (s.stageId === '5-01' && ['hall', 'landing'].includes(id)) {
      box(c, 443, 337, 37, 5, 6);
      for (const x of [446, 473]) rect(c, x, 342, 4, 39, '#a68e68');
    }
  }
}

function oldHouse(c, id, s) {
  const key = id.slice(4);
  if (key === 'bedroom') drawBedroom(c, { act: 5, time: s.time || 0, action: 'empty', doorOpen: true });
  else drawCommonRoom(c, key, { act: 5, time: s.time || 0, action: 'empty', childPresent: false, doorOpen: true });
  if (key === 'hall') {
    const supports = getGeometry(id, s).surfaces;
    const p = supports.find(item => item.id === 'coat');
    if (p) coat(c, p.x1 + 2, p.y - 35);
  }
  const active = eventHere(s, id), f = s.flags || {}, step = lineIndex(s);
  if (key === 'hall') {
    for (let i = 0; i < 5; i++) {
      line(c, 193, 225 - i * 18, 207 + (i % 2) * 4, 225 - i * 18, i === 4 ? '#b4ab8e' : '#9f9b82');
      rect(c, 210, 224 - i * 18, 3, 1, '#c5bba1');
    }
  }
  if (s.stageId === '5-05' && key === 'kitchen') {
    const low = f.potLow || step >= 3;
    if (!low) {
      box(c, 158, 147, 35, 21, 5, '#a4aaa0', '#c9cdb5', '#859286');
      line(c, 169, 143, 183, 143, '#9b9b82', 3);
    }
    if (active) {
      const p = { x: low ? 379 : 210, height: 212, pose: low ? 'kneel' : 'stand', nearHand: low ? { x: 382, y: 361 } : { x: 193, y: 190 }, farHand: low ? { x: 360, y: 361 } : { x: 169, y: 181 } };
      person(c, s, p);
      person(c, s, { x: 105, height: 183, style: 'elder', shirt: '#b8af97', facing: 1, nearHand: { x: 155, y: 284 } });
      if (low) {
        rect(c, 330, 297, 81, 95, '#89947f');
        box(c, 350, 363, 35, 19, 5, '#a4aaa0', '#c9cdb5', '#859286');
      }
      for (let i = 0; i < 3; i++) { oval(c, 560, 276 - i * 4, 16, 3, '#e5dec5'); line(c, 546, 280 - i * 4, 574, 280 - i * 4, '#b9bca2'); }
    }
  } else if (s.stageId === '5-06' && ['living', 'balcony'].includes(key)) {
    if (!f.sheetFolded) {
      const left = key === 'balcony' ? 378 : 350, right = key === 'balcony' ? 648 : 593;
      person(c, s, { x: left - 24, height: 185, style: 'elder', nearHand: { x: left + 19, y: 294 }, farHand: { x: left + 33, y: 295 } });
      person(c, s, { x: right + 27, facing: -1, nearHand: { x: right - 18, y: 292 }, farHand: { x: right - 31, y: 292 } });
      const bottom = 356 + Math.sin((s.time || 0) * .5) * 2;
      poly(c, [[left + 17, 291], [right - 17, 289], [right - 18, bottom], [left + 24, bottom + 6]], '#e8e4d0');
      poly(c, [[left + 17, 291], [right - 17, 289], [right - 24, 298], [left + 27, 300]], '#f1ebd8');
      for (let i = 0; i < 4; i++) line(c, left + 42 + i * 38, 301, left + 49 + i * 36, bottom - 4, '#d4dac3');
    } else if (key === 'living') cloth(c, 220, 254, 75, 9);
    box(c, key === 'balcony' ? 558 : 334, key === 'balcony' ? 210 : 357, 48, 14, 7, '#b49a76', '#cbb797', '#99876c');
  } else if (key === 'bedroom' && ['5-07', '5-08', '5-09'].includes(s.stageId)) {
    const moved = f.furnitureMoved;
    if (moved) {
      rect(c, 0, 107, 61, 288, '#ede4cf');
      line(c, 0, 396, 74, 395, '#bba88b', 2);
      line(c, 17, 403, 48, 403, '#a5967b');
    } else {
      rect(c, 0, 117, 29, 257, '#8e795e');
      for (let y = 146; y < 360; y += 48) line(c, 0, y, 28, y, '#bfa17a', 3);
    }
    box(c, 103, 380, 61, 29, 11, '#b6a080', '#d5bd96', '#968467');
    if (s.stageId === '5-08') {
      const repairing = f.carLocation === 'hands-old';
      const p = { x: 285, pose: 'kneel', nearHand: repairing ? { x: 330, y: 342 } : { x: 321, y: 389 }, farHand: repairing ? { x: 345, y: 342 } : { x: 342, y: 390 } };
      chair(c, 417, 357, 414, 46);
      person(c, s, p);
      person(c, s, { x: 416, height: 179, style: 'elder', pose: 'sit', seatY: 357, facing: -1, nearHand: { x: 351, y: 340 }, farHand: { x: 371, y: 342 }, shirt: '#b8b09a' });
    } else if (active) {
      person(c, s, { x: moved ? 606 : 383, pose: 'stand', nearHand: moved ? undefined : { x: 431, y: 298 } });
      cloth(c, 486, 299, 66, 7);
      book(c, 559, 297, 42);
    }
  } else if (active) {
    const positions = { hall: 312, living: 567, balcony: 390, parents: 625, bath: 460, kitchen: 374, bedroom: 386 };
    person(c, s, { x: positions[key] || 410, style: Number(s.act) > 1 ? 'elder' : 'youth' });
  }
  if (!active) {
    if (f.ownerRoom === id) person(c, s, { x: key === 'living' ? 570 : key === 'hall' ? 311 : 425, pose: key === 'hall' ? 'walk' : 'stand' });
    if (f.familyARoom === id) {
      const atTable = key === 'living';
      if (key === 'bedroom') chair(c, 417, 357, 414, 46);
      person(c, s, { x: atTable ? 533 : key === 'bedroom' ? 417 : 350, height: 181, style: 'elder', shirt: '#b8b09a', pose: atTable || key === 'bedroom' ? 'sit' : 'stand', seatY: key === 'bedroom' ? 357 : 362, deskY: 300 });
    }
    if (f.familyBRoom === id) person(c, s, { x: key === 'kitchen' ? 556 : 601, height: 178, style: 'elder', shirt: '#abb5a0' });
  }
  car(c, s, id);
  if (key === 'living' && f.sheetFolded) cloth(c, 220, 254, 75, 8);
}

function living(c, s) {
  const n = homeLayout(s), f = s.flags || {};
  shell(c);
  window(c, n.window.x, n.window.y, n.window.w, n.window.h, s);
  line(c, n.window.x - 26, 29, n.window.x + n.window.w + 26, 29, '#ac9d82', 3);
  curtain(c, n.window.x - 23, 33, 260, s, 24);
  curtain(c, n.window.x + n.window.w + 2, 33, 260, s, 24);
  door(c, 698, 113, 61, 242, true);
  line(c, 628, 204, 675, 204, '#b29f7e', 3);
  coat(c, 638, 218);
  const shelf = n.shelf;
  box(c, shelf.x, shelf.top, shelf.w, shelf.floor - shelf.top, 8, '#ab9472', '#d4bf98', '#88785c');
  for (const y of [235, 287, 340, 391]) {
    rect(c, shelf.x + 5, y - 39, shelf.w - 9, 38, '#968669');
    rect(c, shelf.x + 3, y, shelf.w - 6, 4, '#c4af88');
    if (y !== 287 || f.carLocation !== 'shelf-home') books(c, shelf.x + 8, y - 1, y === 340 ? 4 : 5);
  }
  chair(c, n.guest.x, n.guest.seat, n.floor, n.guest.w);
  table(c, n.table);
  book(c, 155, n.table.top - 5);
  const seated = s.stageId === '5-15' && f.ownerRoom === 'NR' && f.breakfastReady;
  if (seated) {
    const p = { x: n.guest.x, pose: 'sit', seatY: n.guest.seat, deskY: n.table.top, nearHand: { x: 204, y: n.table.top - 8 }, farHand: { x: 178, y: n.table.top - 9 } };
    person(c, s, p, 'body');
    table(c, n.table, true);
    person(c, s, p, 'hands');
    bowl(c, 224, n.table.top - 10, s);
    book(c, 155, n.table.top - 5);
  }
  const workCupHome = ['home', 'table', 'home-table', 'kitchen', 'home-kitchen', 'side'].includes(f.cupLocation) || Number(s.act) >= 4;
  if (workCupHome && !['kitchen', 'home-kitchen', 'side'].includes(f.cupLocation) && Number(s.act) < 4) cup(c, 271, n.table.top - 3, true);
  const hasChair = f.chairAdded || Number(s.act) >= 4;
  if (hasChair) {
    armchair(c, n.chair);
    table(c, { x: n.side.x, top: n.side.top, w: n.side.w, floor: n.floor, depth: 9 });
    cup(c, n.side.x + (f.cupNearer ? 30 : 9), n.side.top - 3, true);
    if (f.ownerAlive === false || f.ownerRoom !== 'NR' || f.blanketFolded) {
      if (!f.blanketFolded) cloth(c, n.chair.x - 34, n.chair.seat - 19, 29, 5);
    } else {
      let hands = { nearHand: { x: n.chair.x + 8, y: n.chair.seat - 13 }, farHand: { x: n.chair.x - 22, y: n.chair.seat - 14 } };
      const holdingCar = f.carLocation === 'lap';
      const adjusting = eventHere(s, 'NR') && /cloth|clothes|tuck|adjust|hem|衣/.test(s.event.id || '');
      if (holdingCar) hands = { nearHand: { x: n.chair.x - 13, y: n.chair.seat - 12 }, farHand: { x: n.chair.x - 32, y: n.chair.seat - 12 } };
      if (adjusting) hands = { nearHand: { x: n.chair.x - 17, y: n.chair.seat - 7 }, farHand: { x: n.chair.x - 42, y: n.chair.seat + 7 } };
      const p = { x: n.chair.x - 5, footDrawn: f.footDrawn === true, pose: 'sit', style: 'elder', seatY: n.chair.seat, deskY: n.chair.seat - 8, facing: -1, shirt: '#a8b39e', ...hands };
      person(c, s, p, 'body');
      if (holdingCar || Number(s.act) === 5) {
        poly(c, [[n.chair.x - 39, n.chair.seat - 8], [n.chair.x + 17, n.chair.seat - 8], [n.chair.x + 20, n.chair.seat + 14], [n.chair.x - 34, n.chair.seat + 12]], '#d2d4bb');
        line(c, n.chair.x - 30, n.chair.seat - 4, n.chair.x - 23, n.chair.seat + 10, '#e8e2c8');
      }
      if (s.stageId === '5-22') book(c, n.chair.x - 32, n.chair.seat - 11, 40, f.reading === true);
      if (holdingCar) {
        line(c, n.side.x + 31, n.side.top - 5, n.side.x + 49, n.side.top - 7, '#929c8a', 2);
        rect(c, n.side.x + 42, n.side.top - 9, 9, 3, '#b9a17c');
      }
      car(c, s, 'NR');
      person(c, s, p, 'hands');
    }
    armchair(c, n.chair, true);
    if (f.chairNearWindow) for (const x of [n.chair.x - 28, n.chair.x + 31]) line(c, x, 410, x + 9, 410, '#a69b83');
  }
  if (!hasChair && !seated && f.ownerRoom === 'NR') {
    const handlingCar = eventHere(s, 'NR') && s.event.target === 'car';
    person(c, s, { x: handlingCar ? 130 : 555, facing: handlingCar ? -1 : 1, nearHand: handlingCar ? { x: 90, y: 279 } : undefined, farHand: handlingCar ? { x: 70, y: 279 } : undefined });
  }
  if (f.neighborRoom === 'NR' && Number(s.act) === 3) person(c, s, { x: 359, height: 188, style: 'elder', facing: -1, shirt: '#b9af98', nearHand: { x: 322, y: 297 } });
  const childPresent = f.childRoom === 'NR';
  if (childPresent) {
    const floorCar = f.carLocation === 'floor-home';
    const final = Number(s.act) === 5;
    const p = carPosition(s, 'NR');
    const helping = s.stageId === '5-18' && lineIndex(s) >= 3;
    const childX = floorCar ? (p?.x || 308) - 46 : final ? 295 : helping ? n.chair.x - 65 : n.chair.x - 43;
    const reaching = f.childPose === 'reaching' || eventHere(s, 'NR') && /dust|light|hand|伸/.test(s.event.id || '');
    const childOptions = {
      x: childX, height: final ? 128 : 116, style: 'youth', floorY: 414,
      pose: floorCar && !reaching ? 'kneel' : 'stand', facing: floorCar ? 1 : -1,
      shirt: '#bcc4ac', pants: '#a4b29c',
      nearHand: reaching ? { x: childX + 32, y: 337 } : floorCar ? { x: (p?.x || 300) - 18, y: 396 } : helping ? { x: 434, y: 340 } : f.carLocation === 'child' ? { x: (p?.x || childX) + 4, y: final ? 347 : 360 } : reaching ? { x: childX + 35, y: 342 } : undefined,
      farHand: floorCar ? { x: (p?.x || 300) - 28, y: 398 } : helping ? { x: 426, y: 341 } : f.carLocation === 'child' ? { x: (p?.x || childX) - 8, y: final ? 348 : 361 } : undefined,
    };
    person(c, s, childOptions);
    if (f.carLocation === 'child' || helping) {
      car(c, s, 'NR');
      person(c, s, childOptions, 'palms');
    }
    if (Number(s.act) === 4 && f.neighborRoom === 'NR') {
      const p = { x: 177, height: 187, style: 'elder', pose: 'sit', seatY: 352, deskY: 296, nearHand: { x: 227, y: 289 }, farHand: { x: 207, y: 290 }, shirt: '#b9af98' };
      person(c, s, p, 'body');
      table(c, n.table, true);
      person(c, s, p, 'hands');
    }
  }
  if (f.ownerAlive === false && (f.relativeRoom === 'NR' || f.neighborRoom === 'NR')) {
    const p = { x: 345, height: 192, style: 'elder', shirt: '#b8b6a1', nearHand: { x: 303, y: 290 }, farHand: { x: 286, y: 291 } };
    person(c, s, p);
    person(c, s, { x: 128, height: 177, style: 'elder', pose: 'stand', shirt: '#a9b39e', nearHand: { x: 179, y: 292 } });
    if (f.blanketFolded) cloth(c, 113, n.table.top - 8, 67, 7);
    if (f.booksSorted) { book(c, 183, n.table.top - 7, 30); book(c, 183, n.table.top - 12, 31); }
  }
  if (f.boxOpen || f.carLocation === 'box-final') {
    const b = n.box;
    box(c, b.x, b.top, b.w, b.h, b.depth, '#c0ae8b', '#e4d5b5', '#a08f70');
    poly(c, [[b.x + 3, b.top - 1], [b.x + 11, b.top - 6], [b.x + b.w + 8, b.top - 6], [b.x + b.w - 1, b.top - 1]], '#e7e0ca');
    const closed = f.boxOpen === false && Number(s.cinematic?.elapsed) >= 15;
    if (closed) box(c, b.x - 1, b.top - 3, b.w + 2, 4, b.depth + 1, '#c0ae8b', '#ddc9a6', '#a08f70');
    else {
      box(c, b.x + b.w + 22, b.top + 2, b.w, 3, b.depth, '#c0ae8b', '#dbc7a3', '#a08f70');
      if (f.carLocation === 'box-final') car(c, s, 'NR');
      rect(c, b.x, b.top + 4, b.w, b.h - 4, '#b6a17e');
      line(c, b.x + 2, b.top + 3, b.x + b.w - 1, b.top + 3, '#e6d3ad');
    }
  }
  if (!['lap', 'child', 'box-final'].includes(f.carLocation)) car(c, s, 'NR');
  if (f.carLocation === 'luggage' && carPosition(s, 'NR')) box(c, 550, 367, 59, 41, 9, '#b5a081', '#d2bc95', '#968369');
  if (f.glassesAside) {
    oval(c, n.side.x + 39, n.side.top - 4, 5, 2, '#929b84');
    oval(c, n.side.x + 52, n.side.top - 4, 5, 2, '#929b84');
    line(c, n.side.x + 44, n.side.top - 4, n.side.x + 47, n.side.top - 4, '#929b84');
  }
  light(c, s);
}

function bedroom(c, s) {
  const n = homeLayout(s), b = n.bed, cabinet = n.bedside;
  shell(c);
  window(c, 303, 45, 265, 166, s, false);
  curtain(c, 278, 34, 254, s, 24);
  curtain(c, 570, 34, 254, s, 24);
  door(c, 24, 101, 76, 254, true);
  box(c, b.x - 13, 237, 37, 122, 14, '#b39b78', '#d8c19b', '#907d60');
  for (const x of [b.x + 9, b.x + b.w - 12]) rect(c, x, b.top + 34, 7, 79, '#a58c67');
  box(c, b.x, b.top, b.w, b.h, 27, '#b0baa3', '#d4dbc0', '#8e9f89');
  poly(c, [[b.x + 54, b.top - 1], [b.x + b.w + 22, b.top - 13], [b.x + b.w + 20, b.top + 22], [b.x + 59, b.top + 37]], '#b8c4aa');
  for (let i = 0; i < 5; i++) line(c, b.x + 87 + i * 38, b.top + 2, b.x + 91 + i * 38, b.top + 30, '#a6b69d');
  box(c, b.x + 8, b.top - 8, 57, 10, 22, '#e4dfc8', '#f0e8d1', '#c4c6ab');
  box(c, cabinet.x, cabinet.top, cabinet.w, cabinet.h, 9);
  line(c, cabinet.x + 5, cabinet.top + 35, cabinet.x + cabinet.w - 4, cabinet.top + 35, '#9f8866');
  rect(c, cabinet.x + 27, cabinet.top + 19, 11, 3, '#947b59');
  cloth(c, cabinet.x + 13, cabinet.top - 8, 35, 7);
  rect(c, cabinet.x + 50, cabinet.top - 20, 20, 16, '#a1b09a');
  rect(c, cabinet.x + 53, cabinet.top - 18, 14, 11, '#dedcc1');
  line(c, cabinet.x + 60, cabinet.top - 16, cabinet.x + 60, cabinet.top - 12, '#777b65');
  line(c, cabinet.x + 60, cabinet.top - 12, cabinet.x + 64, cabinet.top - 12, '#777b65');
  if (s.stageId === '5-15' && !s.flags?.breakfastReady) {
    const p = { x: b.x + 38, pose: 'sit', height: 191, style: 'elder', floorY: 414, seatY: b.top, facing: -1, nearHand: { x: cabinet.x + 49, y: cabinet.top - 10 }, farHand: { x: b.x + 33, y: b.top - 8 } };
    person(c, s, p);
  }
  light(c, s, 303, 218, 265);
}
function kitchen(c, s) {
  shell(c);
  window(c, 99, 49, 183, 131, s, true);
  rect(c, 43, 218, 552, 85, '#d7d7c0');
  for (let y = 220; y < 305; y += 23) line(c, 43, y, 594, y, '#c4c9b2');
  for (let x = 43; x < 594; x += 45) line(c, x, 218, x, 303, '#c6cbb4');
  box(c, 54, 315, 143, 97, 9, '#bec0a2', '#dedcc1', '#9aa48c');
  box(c, 519, 315, 65, 97, 9, '#c5cbb4', '#e0e2c9', '#9fab96');
  const active = eventHere(s, 'NK');
  const p = { x: ['kitchen', 'home-kitchen'].includes(s.flags?.cupLocation) ? 459 : 316, nearHand: { x: 448, y: 300 }, farHand: { x: 425, y: 302 } };
  if (active) person(c, s, p, 'body');
  table(c, { x: 54, top: 306, w: 530, floor: 414, depth: 16 }, true);
  oval(c, 319, 301, 52, 11, '#99aa9e');
  oval(c, 319, 301, 45, 7, '#c0cbb7');
  line(c, 323, 289, 323, 265, '#9cab9d', 4);
  line(c, 323, 265, 343, 265, '#b0baaa', 4);
  line(c, 343, 265, 343, 279, '#b0baaa', 3);
  box(c, 92, 282, 48, 21, 5, '#a5b29c', '#d4dcc0', '#879b86');
  oval(c, 116, 279, 25, 5, '#d0d5b9');
  rect(c, 110, 271, 12, 6, '#9fae93');
  if (['kitchen', 'home-kitchen'].includes(s.flags?.cupLocation)) cup(c, 469, 302, true);
  if (active) person(c, s, p, 'hands');
  door(c, 698, 116, 61, 239, true);
  coat(c, 664, 217);
  light(c, s, 99, 188, 183);
}
function entrance(c, s) {
  shell(c);
  door(c, 315, 107, 128, 221, s.flags?.doorOpen !== false);
  door(c, 13, 116, 78, 241, true);
  door(c, 701, 116, 67, 241, true);
  line(c, 554, 180, 608, 180, '#af9b77', 4);
  coat(c, 569, 188);
  table(c, { x: 609, top: 348, w: 92, depth: 9, floor: 414 });
  if (s.flags?.carLocation === 'luggage' && carPosition(s, 'NH')) {
    box(c, 621, 314, 62, 32, 9, '#b4a080', '#d0ba95', '#958467');
    car(c, s, 'NH');
  }
  if (s.flags?.ownerAlive === false) {
    box(c, 621, 321, 30, 25, 7, '#b4b9a0', '#cbd2b7', '#909f86');
    line(c, 630, 319, 645, 319, '#929d86', 2);
  }
  if (eventHere(s, 'NH')) person(c, s, { x: 488, pose: 'walk', floorY: 414 });
}
function landing(c, s) {
  shell(c, 329);
  window(c, 54, 56, 192, 168, s, true);
  door(c, 414, 106, 128, 245, s.flags?.doorOpen !== false);
  door(c, 258, 107, 77, 245, neighborDoorOpen(s));
  rect(c, 601, 52, 131, 299, '#a0aaa0');
  rect(c, 608, 59, 116, 285, '#b5beb1');
  line(c, 665, 59, 665, 343, '#8b9a8b', 2);
  rect(c, 633, 32, 57, 15, '#8d9c88');
  rect(c, 660, 36, 3, 7, '#d4d5b8');
  rect(c, 662, 40, 4, 3, '#d4d5b8');
  rect(c, 748, 239, 9, 25, '#879c89');
  rect(c, 750, 242, 5, 8, '#cccaac');
  if (eventHere(s, 'NE')) person(c, s, { x: 365, pose: 'walk', height: 187 });
}
function bath(c, s) {
  shell(c);
  for (let x = 25; x < 746; x += 45) line(c, x, 20, x, 301, '#cbd0bb');
  for (let y = 22; y < 303; y += 29) line(c, 24, y, 746, y, '#cbd0bb');
  box(c, 285, 74, 204, 150, 4, '#b8c0ac', '#dce0c9', '#99aa99');
  rect(c, 292, 81, 190, 136, '#b7ccc1');
  opacity(c, .19, () => poly(c, [[292, 81], [354, 81], [445, 217], [387, 217]], '#e0ebd6'));
  box(c, 270, 250, 179, 6, 10, '#b0ba9f', '#d5d9bf', '#8da18a');
  cup(c, 386, 247, true);
  oval(c, 410, 310, 107, 26, '#e0e1ca');
  oval(c, 410, 305, 92, 19, '#a4b8aa');
  oval(c, 410, 306, 78, 13, '#c2d1bf');
  line(c, 415, 293, 415, 266, '#9bb3a4', 5);
  line(c, 415, 266, 443, 266, '#b7cbb7', 4);
  rect(c, 349, 337, 15, 75, '#b7c5ae');
  rect(c, 459, 337, 15, 75, '#b7c5ae');
  door(c, 24, 103, 76, 254, true);
  coat(c, 99, 214);
}
function neighbor(c, s) {
  shell(c);
  window(c, 88, 47, 190, 131, s, false);
  door(c, 665, 112, 87, 242, neighborDoorOpen(s));
  box(c, 160, 220, 329, 192, 12, '#a8ae95', '#d0c6a3', '#87957e');
  rect(c, 168, 230, 312, 71, '#b9b89a');
  const active = eventHere(s, 'neighbor');
  if (active) {
    const p = { x: 373, pose: 'kneel', height: 191, style: 'elder', nearHand: { x: 402, y: 352 }, farHand: { x: 386, y: 351 } };
    person(c, s, p);
    person(c, s, { x: 541, height: 188, style: 'elder', facing: -1, nearHand: { x: 478, y: 299 }, farHand: { x: 490, y: 313 }, shirt: '#b8af98' });
    rect(c, 306, 321, 92, 85, '#82927d');
    poly(c, [[402, 320], [439, 328], [439, 408], [402, 405]], '#c0b99b');
    line(c, 405, 347, 414, 348, '#94a28c', 3);
  }
  table(c, { x: 160, top: 308, w: 329, depth: 12, floor: 414 }, true);
  coat(c, 582, 220);
  box(c, 198, 287, 36, 18, 5, '#a3b198', '#c4cdb1', '#87997f');
}
function elders(c, id, s) {
  const entry = id === 'elder-entry';
  shell(c);
  window(c, 80, 48, entry ? 194 : 346, 162, s, true);
  if (entry) {
    door(c, 413, 110, 132, 240, true);
    table(c, { x: 579, top: 349, w: 108, depth: 10, floor: 414 });
    coat(c, 600, 210);
    box(c, 594, 321, 53, 26, 8, '#b4a080', '#d0ba95', '#958467');
  } else {
    door(c, 667, 110, 85, 244, true);
    table(c, { x: 173, top: 307, w: 371, depth: 19, floor: 414 });
    cup(c, 331, 304);
    coat(c, 594, 211);
    car(c, s, id);
    if (eventHere(s, id)) {
      person(c, s, { x: 575, style: 'elder', height: 183, nearHand: { x: 534, y: 303 }, shirt: '#bcb39c' });
      person(c, s, { x: 116, height: 194, nearHand: { x: 173, y: 304 } });
    }
  }
}
function office(c, id, s) {
  const state = rentalState(s);
  drawFourScene(c, id, state);
  if (id === 'office') {
    const active = eventHere(s, id);
    const a = { x: 207, height: 194, style: 'elder', pose: 'sit', seatY: 364, deskY: 314, nearHand: { x: 297, y: 307 }, farHand: { x: 272, y: 307 }, shirt: '#a9b6a1' };
    const b = { x: 467, height: 195, style: 'roomie', pose: 'sit', seatY: 360, deskY: 314, facing: -1, nearHand: { x: 402, y: 310 }, farHand: { x: 417, y: 310 }, shirt: '#b6b29b' };
    chair(c, a.x, 364, 414, 44);
    chair(c, b.x, 360, 414, 44);
    if (active) { person(c, s, a, 'body'); person(c, s, b, 'body'); }
    table(c, { x: 107, top: 314, w: 315, depth: 15, floor: 414 }, true);
    for (let i = 0; i < 3; i++) { box(c, 282, 307 - i * 2, 65, 2, 8, '#dfddc4', '#eee6ce', '#b1b59b'); line(c, 292, 304 - i * 2, 323, 304 - i * 2, '#b6b99d'); }
    if (!['bag', 'work-bag', 'home', 'table', 'home-table', 'kitchen', 'home-kitchen', 'side'].includes(s.flags?.cupLocation)) cup(c, 382, 310, true);
    if (['bag', 'work-bag'].includes(s.flags?.cupLocation)) {
      box(c, 363, 291, 35, 19, 7, '#a5b39a', '#c0cbb0', '#889c83');
      line(c, 370, 282, 392, 282, '#90a187', 2);
      line(c, 370, 282, 370, 292, '#90a187', 2);
      line(c, 392, 282, 392, 292, '#90a187', 2);
    }
    if (active) { person(c, s, a, 'hands'); person(c, s, b, 'hands'); }
  }
}

export function drawFiveScene(ctx, roomId, options = {}) {
  const state = { time: 0, flags: {}, ...options };
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (['room', 'hall', 'kitchen', 'bath', 'landing'].includes(roomId)) rental(ctx, roomId, state);
  else if (roomId.startsWith('old-')) oldHouse(ctx, roomId, state);
  else if (roomId.startsWith('elder-')) elders(ctx, roomId, state);
  else if (roomId === 'office' || roomId === 'officehall') office(ctx, roomId, state);
  else {
    const painters = { NR: living, NP: bedroom, NK: kitchen, NH: entrance, NT: bath, NE: landing, neighbor };
    (painters[roomId] || living)(ctx, state);
  }
  ctx.restore();
}

export function drawFiveForeground(ctx, roomId, state = {}, dust = {}) {
  const inside = getGeometry(roomId, state).colliders.some(item => dust.x > item.x && dust.x < item.x + item.w && dust.y > item.y && dust.y < item.y + item.h);
  if (!inside) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(Math.floor(dust.x) - 5, Math.floor(dust.y) - 5, 11, 11);
  ctx.clip();
  drawFiveScene(ctx, roomId, state);
  ctx.restore();
}

export const travelDustPosition = fourTravelDustPosition;

function travelStreet(c, s, night = false) {
  rect(c, 0, 0, 768, 432, night ? '#82978e' : '#c5cfbf');
  const drift = ((s.time || 0) * 12) % 161;
  for (let column = -1; column < 6; column++) {
    const x = column * 161 - drift;
    rect(c, x + 8, 71, 145, 236, column % 2 ? '#cac9b1' : '#bfc5af');
    for (let row = 0; row < 4; row++) {
      rect(c, x + 24, 93 + row * 43, 25, 29, night && row % 2 ? '#d0bd91' : '#93a998');
      rect(c, x + 88, 93 + row * 43, 28, 29, '#9aac9b');
    }
    rect(c, x + 14, 267, 132, 40, '#a3b095');
    line(c, x + 20, 271, x + 140, 271, '#c1c3a5', 3);
  }
  rect(c, 0, 308, 768, 124, '#afb09a');
  line(c, 0, 318, 768, 318, '#d1cdb1', 4);
}
function travelBackground(c, travel, s, label, id) {
  if (/电梯|elevator/.test(label + id)) {
    shell(c, 335);
    box(c, 221, 49, 325, 289, 8, '#a4afa1', '#d2d5bc', '#839784');
    rect(c, 234, 62, 294, 265, '#bcc5b5');
    line(c, 381, 63, 381, 327, '#8b9f8d', 3);
    rect(c, 347, 24, 67, 20, '#718b79');
    for (const [x, y, w, h] of [[371, 28, 13, 2], [382, 30, 2, 5], [371, 35, 13, 2], [371, 37, 2, 4], [371, 41, 13, 2]]) rect(c, x, y, w, h, '#d9d5ad');
    rect(c, 567, 155, 17, 64, '#9baa98');
    for (const y of [166, 190]) disc(c, 575, y, 3, y === 166 ? '#ded9b0' : '#b4c0aa');
    line(c, 255, 279, 503, 279, '#98aa96', 5);
    line(c, 250, 284, 508, 284, '#d8dbc3', 2);
  } else if (/楼梯|stairs/.test(label + id)) {
    shell(c, 303);
    for (let step = 0; step < 8; step++) {
      const x = 83 + step * 85, y = 412 - step * 30;
      rect(c, x, y, 87, 432 - y, '#b4aa8d');
      line(c, x, y, x + 85, y, '#d7c8a4', 3);
    }
    line(c, 100, 277, 751, 45, '#919f88', 5);
    for (let step = 0; step < 7; step++) line(c, 137 + step * 90, 263 - step * 32, 137 + step * 90, 361 - step * 32, '#a1aa90', 3);
  } else if (/站台|进站/.test(label)) {
    rect(c, 0, 0, 768, 432, '#c6cfbf');
    rect(c, 0, 55, 768, 218, '#b3c0af');
    rect(c, 0, 172, 768, 119, '#b0b49d');
    for (let col = 0; col < 6; col++) {
      box(c, 18 + col * 135, 91, 104, 76, 4, '#95a99b', '#b9c8b6', '#7d9585');
      rect(c, 25 + col * 135, 99, 88, 59, '#b4c7bd');
    }
    rect(c, 286, 74, 98, 217, '#a9b8a4');
    line(c, 335, 79, 335, 284, '#7f9685', 3);
    rect(c, 302, 105, 24, 64, '#a0b8aa');
    rect(c, 344, 105, 24, 64, '#a0b8aa');
    rect(c, 0, 291, 768, 141, '#bbb79c');
    line(c, 0, 307, 768, 307, '#e3cf95', 4);
    for (let i = 0; i < 30; i++) rect(c, i * 28, 316, 12, 2, '#c5b68c');
    rect(c, 0, 12, 768, 16, '#a0ac96');
    for (const x of [87, 640]) rect(c, x, 27, 9, 271, '#a1af99');
    if (/进站/.test(label)) {
      for (const x of [185, 473]) { line(c, x, 210, x, 300, '#879c8b', 4); line(c, x, 213, x + 170, 213, '#a6b69c', 5); }
    }
  } else if (/列车|车厢|夜里|train|rail/.test(label)) {
    const night = /夜|night/.test(label);
    rect(c, 0, 0, 768, 432, night ? '#9aa89b' : '#d4d8c0');
    box(c, 75, 33, 605, 242, 8, '#b1b69d', '#d8d8bc', '#8f9d86');
    rect(c, 86, 43, 582, 220, night ? '#495e61' : '#becdca');
    const move = ((s.time || 0) * 23) % 197;
    for (let i = -1; i < 6; i++) {
      const x = i * 197 - move;
      rect(c, x, 177, 162, 87, night ? '#687f76' : '#a8b89d');
      if (night) for (let j = 0; j < 3; j++) rect(c, x + 11 + j * 38, 203, 8, 3, '#c2b995');
      line(c, x + 145, 95, x + 145, 264, night ? '#71877c' : '#8fa48e', 3);
      line(c, x + 128, 105, x + 163, 105, night ? '#71877c' : '#8fa48e', 3);
    }
    rect(c, 86, 246, 582, 17, '#aeb6a0');
    line(c, 376, 43, 376, 264, '#abb5a0', 5);
    box(c, 73, 270, 610, 7, 8, '#aba68a', '#d8c9a7', '#8d927a');
  } else if (/通勤|回家的路|搬家路上|moving-van/.test(label + id)) {
    travelStreet(c, s);
    rect(c, 0, 0, 768, 31, '#b3bda8');
    rect(c, 43, 0, 14, 282, '#a1b19c');
    rect(c, 617, 0, 15, 282, '#a1b19c');
    box(c, 42, 283, 591, 8, 7, '#a6b09a', '#d1d5b9', '#879d86');
    line(c, 563, 12, 563, 308, '#aabca8', 6);
    line(c, 566, 12, 566, 305, '#d0dac0', 2);
    line(c, 613, 166, 767, 166, '#a6b79e', 6);
  } else if (/门口|门前|入户|门厅|走廊|原住处|新居|门槛/.test(label)) {
    shell(c);
    door(c, 319, 61, 175, 272, !/old-lock/.test(id));
    window(c, 66, 70, 160, 140, s, true);
    line(c, 0, 334, 768, 334, '#ccb998', 4);
    if (/门槛/.test(label)) box(c, 288, 331, 241, 9, 19, '#a78f6c', '#d3b890', '#89775b');
  } else travelStreet(c, s);
}

function travelCloth(c, travel) {
  const point = travelDustPosition(travel);
  const top = point.y - (travel.pose === 'peek' ? 22 : travel.pose === 'fold' ? 88 : 48);
  const bundle = ['box', 'car'].includes(travel.carrier?.id);
  if (bundle) {
    box(c, 172, top + 30, 482, 133, 28, '#bba382', '#d5bf98', '#958267');
    poly(c, [[160, 432], [189, top + 28], [303, top - 10], [428, top + 6], [552, top - 11], [677, top + 32], [739, 432]], '#cbd0b8');
    poly(c, [[188, 432], [218, top + 39], [326, top + 5], [397, top + 22], [506, top + 8], [650, top + 45], [704, 432]], '#e1ddc6');
    line(c, 218, top + 39, 326, top + 5, '#f0e7cf', 2);
    line(c, 326, top + 5, 397, top + 22, '#f0e7cf', 2);
    line(c, 506, top + 8, 650, top + 45, '#b3bea4', 2);
    line(c, 669, top + 38, 669, 432, '#e5cfa5', 3);
  } else {
    poly(c, [[116, 432], [177, top + 20], [306, top - 14], [430, top + 6], [553, top - 15], [703, top + 17], [768, top + 58], [768, 432]], '#8da79c');
    poly(c, [[116, 432], [190, top + 38], [327, top + 3], [398, top + 22], [508, top + 8], [665, top + 39], [768, top + 76], [768, 432]], '#a8bbae');
    poly(c, [[187, top + 45], [324, top + 10], [392, top + 29], [504, top + 14], [665, top + 45], [715, top + 70], [632, top + 57], [502, top + 29], [393, top + 43], [322, top + 25]], '#768f83');
    line(c, 193, top + 43, 323, top + 7, '#c6d0b9', 2);
    line(c, 324, top + 7, 393, top + 26, '#c6d0b9', 2);
    line(c, 393, top + 26, 503, top + 11, '#c6d0b9', 2);
  }
  for (let i = 0; i < 19; i++) line(c, 196 + i * 22, top + 77 + Math.sin(i * .8) * 12, 198 + i * 22, top + 78 + Math.sin(i * .8) * 12, bundle ? '#c1c8ae' : '#bac9b5');
}

export function drawFiveTravel(ctx, travel = {}, options = {}) {
  const segment = travel.segment || {};
  const label = typeof segment === 'string' ? segment : segment.label || '';
  const id = typeof segment === 'object' ? segment.id || '' : '';
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  travelBackground(ctx, travel, options, label, id);
  travelCloth(ctx, travel);
  ctx.restore();
}
