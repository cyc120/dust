import { rect, line, poly, disc, PEOPLE } from './home-pixels.js?v=cleanup-20261116';
import { drawChapterFigure } from './chapter-three-figures.js?v=cleanup-20261116';
import { DORM } from './chapter-three-geometry.js?v=cleanup-20261116';
import { getGeometry, rentalLayout } from './chapter-four-geometry.js?v=cleanup-20261116';

const PALETTE = {
  plaster: '#e5dfcc', plasterShade: '#d4ceba', tile: '#b8b6a5', tileLine: '#d0cdbc',
  wood: '#b49a76', woodDark: '#89795e', woodLight: '#d4bea0', paper: '#f0e9d5',
  sage: '#a8b7a1', sageDark: '#839782', ink: '#68695c', cloth: '#b7c5b1',
};
const clamp = (value, low = 0, high = 1) => Math.max(low, Math.min(high, value));
const mix = (a, b, amount) => '#' + [1, 3, 5].map(index => Math.round(parseInt(a.slice(index, index + 2), 16) * (1 - amount) + parseInt(b.slice(index, index + 2), 16) * amount).toString(16).padStart(2, '0')).join('');
const hash = value => { const seed = Math.sin(value * 71.3 + 17.8) * 4387.1; return seed - Math.floor(seed); };

function translucent(ctx, opacity, draw) {
  ctx.save();
  ctx.globalAlpha = opacity;
  draw();
  ctx.restore();
}

function oval(ctx, x, y, radiusX, radiusY, color) {
  for (let row = -Math.ceil(radiusY); row <= radiusY; row++) {
    const half = Math.floor(radiusX * Math.sqrt(Math.max(0, 1 - row * row / (radiusY * radiusY))));
    rect(ctx, x - half, y + row, half * 2 + 1, 1, color);
  }
}

function box(ctx, x, y, width, height, depth = 7, front = PALETTE.wood, side = PALETTE.woodDark, top = PALETTE.woodLight) {
  const rise = Math.round(depth * .55);
  poly(ctx, [[x + width, y], [x + width + depth, y - rise], [x + width + depth, y + height - rise], [x + width, y + height]], side);
  rect(ctx, x, y, width, height, front);
  poly(ctx, [[x, y], [x + depth, y - rise], [x + width + depth, y - rise], [x + width, y]], top);
}

function shadow(ctx, x, y, width, depth = 12) {
  translucent(ctx, .12, () => poly(ctx, [[x, y], [x + width, y], [x + width + depth, y - 6], [x + depth, y - 6]], '#56584b'));
}

function floor(ctx, y = 303, warm = false) {
  rect(ctx, 0, y, 768, 432 - y, warm ? '#b8af99' : PALETTE.tile);
  line(ctx, 0, y, 768, y, '#a49c85', 3);
  for (let row = y + 30; row < 432; row += 38) line(ctx, 0, row, 768, row, PALETTE.tileLine);
  for (let column = -2; column < 11; column++) line(ctx, column * 108, 432, column * 108 + 83, y, '#ccc9b7');
}

function wall(ctx, floorY = 303) {
  rect(ctx, 0, 0, 768, 432, PALETTE.plaster);
  rect(ctx, 0, 0, 768, 17, '#d4cfbc');
  rect(ctx, 0, 17, 18, floorY - 17, '#d9d2bc');
  line(ctx, 18, 17, 18, floorY, '#eee6d2');
  floor(ctx, floorY);
}

function courtyard(ctx, x, y, width, height, night, season = 'summer') {
  rect(ctx, x, y, width, height, night ? '#4a5d60' : '#bfcecb');
  rect(ctx, x, y + height * .22, width, height * .57, night ? '#7b867c' : '#d3d4bf');
  line(ctx, x, y + height * .24, x + width, y + height * .24, night ? '#64756e' : '#b6c0af', 3);
  const spacing = width / 6;
  for (let column = 0; column < 6; column++) {
    for (let row = 0; row < 3; row++) {
      const left = x + 9 + column * spacing, top = y + height * .29 + row * height * .145;
      rect(ctx, left, top, spacing * .43, height * .092, night && (column + row) % 4 === 0 ? '#d7c595' : '#8fa397');
      rect(ctx, left + 2, top + 2, 2, height * .06, night ? '#a9b397' : '#c0c9b4');
    }
  }
  rect(ctx, x, y + height * .79, width, height * .21, night ? '#7e8876' : '#a9b69a');
  const leaves = season === 'spring' ? '#93ac82' : season === 'winter' ? '#b9b6a1' : '#8eaa83';
  line(ctx, x + width * .73, y + height, x + width * .73, y + height * .55, '#8c8870', 2);
  for (let index = 0; index < 8; index++) oval(ctx, x + width * .73 + Math.sin(index * 1.6) * 22, y + height * .55 + Math.cos(index * 2.1) * 14, 12, 9, leaves);
  const cycleX = x + width * .29, cycleY = y + height - 8;
  for (const offset of [-9, 11]) {
    disc(ctx, cycleX + offset, cycleY, 6, '#748676');
    disc(ctx, cycleX + offset, cycleY, 4, '#afbaa4');
  }
  line(ctx, cycleX - 9, cycleY, cycleX + 2, cycleY - 9, '#7a8672');
  line(ctx, cycleX + 2, cycleY - 9, cycleX + 11, cycleY, '#7a8672');
  line(ctx, cycleX - 9, cycleY, cycleX + 11, cycleY, '#7a8672');
  line(ctx, cycleX + 2, cycleY - 9, cycleX + 7, cycleY - 12, '#7a8672');
}

function windowFrame(ctx, x, y, width, height, state, open = false) {
  const night = isNight(state);
  const season = state.stageId === 'spring' ? 'spring' : state.stageId === 'window' ? 'winter' : 'summer';
  box(ctx, x - 6, y - 6, width + 12, height + 12, 6, '#b6ae92', '#968f74', '#d8d2b9');
  courtyard(ctx, x, y, width, height, night, season);
  const middle = x + Math.round(width * (open ? .67 : .5));
  rect(ctx, middle - 2, y, 5, height, '#b3ab8d');
  line(ctx, x, y + height * .35, x + width, y + height * .35, '#b7b297', 3);
  line(ctx, x + 2, y + 2, x + width - 3, y + 2, '#e8e5d0', 2);
  if (open) {
    line(ctx, middle + 3, y + 3, middle + 3, y + height - 1, '#e9e7cd');
    line(ctx, x + width * .5, y + 4, x + width * .5, y + height - 4, '#b0b49a');
  }
  box(ctx, x - 9, y + height, width + 18, 7, 8, '#b9ae8e', '#92876e', '#e1d4b5');
  line(ctx, x + width - 16, y + height * .65, x + width - 16, y + height * .65 + 13, '#9e9d86', 2);
}

function chair(ctx, centerX, seatY, floorY, width = 43, folding = false) {
  const x = centerX - width / 2;
  const color = folding ? '#919c8e' : '#ac906a';
  shadow(ctx, x - 2, floorY, width + 8);
  for (const leg of [x + 4, x + width - 7]) rect(ctx, leg, seatY - 53, 4, floorY - seatY + 53, color);
  box(ctx, x, seatY, width, 5, 4, folding ? '#b8b9a0' : '#bba17a', '#85775b', '#d7c29b');
  line(ctx, x + 4, seatY - 47, x + width - 4, seatY - 47, color, 4);
  line(ctx, x + 4, seatY - 32, x + width - 4, seatY - 32, color, 3);
  if (folding) {
    line(ctx, x + 5, seatY + 5, x + width - 3, floorY, '#879385', 3);
    line(ctx, x + width - 5, seatY + 5, x + 3, floorY, '#879385', 3);
  } else line(ctx, x + 7, seatY + 30, x + width - 5, seatY + 30, '#9f855f', 2);
}

function stool(ctx, x, y = 364) {
  box(ctx, x, y, 38, 6, 6, '#b29a75', '#8e7d5d', '#d1bd98');
  for (const leg of [x + 3, x + 31]) rect(ctx, leg, y + 6, 4, 414 - y - 6, '#aa916c');
  line(ctx, x + 6, y + 31, x + 34, y + 31, '#ac9470', 2);
}

function tableBase(ctx, table) {
  shadow(ctx, table.x - 2, table.floor, table.w + 10);
  for (const x of [table.x + 7, table.x + table.w - 13]) rect(ctx, x, table.top + 7, 6, table.floor - table.top - 7, '#a18b67');
  rect(ctx, table.x + 5, table.top + 7, table.w - 10, 13, '#b39a75');
  line(ctx, table.x + 13, table.top + 15, table.x + table.w - 13, table.top + 15, '#c0aa84');
}

function tableTop(ctx, table) {
  box(ctx, table.x, table.top, table.w, 5, table.depth, '#b59b75', '#8f7b5b', '#d3bd94');
  line(ctx, table.x + 19, table.top - 2, table.x + table.w - 17, table.top - 2, '#c5ad85');
  rect(ctx, table.x + 10, table.top - 1, 16, 2, '#dcd8bd');
  rect(ctx, table.x + 9, table.top + 2, 3, 5, '#d3d0b5');
}

function book(ctx, x, y, width = 38, color = '#a8b7a5') {
  box(ctx, x, y, width, 5, 3, color, '#879784', '#d9dec5');
  line(ctx, x + 4, y + 2, x + width - 2, y + 2, '#eee8d1');
}

function bookRow(ctx, x, baseY, count = 6, scale = 1) {
  for (let index = 0; index < count; index++) {
    const height = (18 + hash(index + 4) * 15) * scale;
    const left = x + index * 8 * scale;
    rect(ctx, left, baseY - height, 6 * scale, height, ['#b6aa8d', '#99afa3', '#b8bca0', '#a6937f'][index % 4]);
    line(ctx, left + scale, baseY - height + 4 * scale, left + 4 * scale, baseY - height + 4 * scale, '#dbdbc2');
  }
}

function cup(ctx, x, y, inverted = false) {
  oval(ctx, x + 5, y + 1, 8, 2, '#aa9c7d');
  rect(ctx, x, y - 13, 10, 13, '#e6ddc5');
  rect(ctx, x, y - 13, 10, 2, inverted ? '#e9dfc4' : '#f6eed8');
  if (inverted) oval(ctx, x + 5, y - 14, 5, 2, '#d1c6ad');
  line(ctx, x + 10, y - 10, x + 13, y - 10, '#d4c7ab');
  line(ctx, x + 13, y - 10, x + 13, y - 4, '#d4c7ab');
}

function bowl(ctx, x, y, width = 21, filled = false) {
  oval(ctx, x + width / 2, y, width / 2, 4, '#f0e4c8');
  poly(ctx, [[x, y], [x + width, y], [x + width - 5, y + 10], [x + 5, y + 10]], '#dbd1b6');
  line(ctx, x + 5, y + 10, x + width - 4, y + 10, '#a79f87', 2);
  if (filled) oval(ctx, x + width / 2, y - 1, width / 2 - 3, 2, '#d0bc89');
}

function keyRing(ctx, x, y, together) {
  disc(ctx, x, y, 5, '#b1a47c');
  disc(ctx, x, y, 3, '#e1d6b6');
  line(ctx, x + 3, y + 2, x + 16, y + 6, '#9c9f89', 2);
  line(ctx, x + 13, y + 5, x + 13, y + 9, '#9c9f89', 2);
  if (together) {
    line(ctx, x + 3, y - 2, x + 17, y - 6, '#b4a779', 2);
    line(ctx, x + 14, y - 5, x + 15, y - 2, '#b4a779', 2);
  }
}

function jacket(ctx, x, y, color = '#92a69d') {
  poly(ctx, [[x + 5, y + 7], [x + 16, y], [x + 28, y + 3], [x + 36, y + 14], [x + 33, y + 42], [x + 26, y + 48], [x + 27, y + 75], [x + 9, y + 73], [x + 6, y + 41], [x, y + 26]], color);
  poly(ctx, [[x + 27, y + 14], [x + 39, y + 22], [x + 38, y + 43], [x + 33, y + 48], [x + 28, y + 38]], mix(color, '#e5e4cc', .3));
  line(ctx, x + 16, y + 7, x + 17, y + 67, mix(color, '#586f65', .36));
  line(ctx, x + 30, y + 43, x + 38, y + 43, '#d2dcc4', 2);
}

function phone(ctx, x, y) {
  box(ctx, x, y, 14, 5, 2, '#65776d', '#53645e', '#abb7a2');
  rect(ctx, x + 3, y - 1, 8, 2, '#c2d1bb');
}

function carton(ctx, x, y, width = 53, height = 48, collapsed = false) {
  if (collapsed) {
    box(ctx, x, y + height - 9, width + 12, 8, 9, '#b6a17c', '#9a8766', '#d3bf95');
    line(ctx, x + 7, y + height - 10, x + width, y + height - 10, '#a18d68');
    return;
  }
  box(ctx, x, y, width, height, 10, '#b8a17b', '#9b8867', '#d3bd94');
  rect(ctx, x + width * .44, y, 7, height, '#cfbd98');
  line(ctx, x + 8, y + height * .65, x + width - 9, y + height * .65, '#ac956f');
}

function door(ctx, x, y, width, bottom, open, inset = false) {
  const height = bottom - y;
  rect(ctx, x - 6, y - 6, width + 12, height + 6, '#b6ab8e');
  rect(ctx, x, y, width, height, open ? '#9a9f8d' : '#bcac8a');
  if (open) {
    rect(ctx, x + 4, y + 4, width - 8, height - 5, inset ? '#a7aa95' : '#b7b9a3');
    poly(ctx, [[x, y], [x + 26, y + 7], [x + 26, bottom - 7], [x, bottom]], '#a69573');
    line(ctx, x + 23, y + 11, x + 23, bottom - 9, '#c0b18c', 2);
    disc(ctx, x + 19, y + height * .57, 2, '#d5cca9');
    line(ctx, x + 27, bottom - 3, x + width, bottom - 3, '#d4c8ab', 3);
  } else {
    rect(ctx, x + 9, y + 13, width - 18, height * .43, '#c8b796');
    rect(ctx, x + 9, y + height * .55, width - 18, height * .37, '#b3a17f');
    disc(ctx, x + width - 17, y + height * .57, 3, '#d4c9a3');
    line(ctx, x + width - 17, y + height * .57, x + width - 26, y + height * .57, '#b3ae90', 2);
  }
  line(ctx, x - 6, bottom, x + width + 6, bottom, '#d3c5a8', 3);
}

function floatingAir(ctx, state, night) {
  const time = state.time || 0;
  const direction = state.flags?.waterTested ? -1 : 1;
  for (let index = 0; index < 18; index++) {
    const x = 18 + (hash(index + 3) * 730 + direction * time * (1 + hash(index) * .8) + 10000) % 730;
    const y = 28 + hash(index + 21) * 350 + Math.sin(time * .25 + index) * 4;
    translucent(ctx, night ? .18 : .27, () => rect(ctx, x, y, 1, 1, '#fff0ca'));
  }
}

function isNight(state) {
  return ['first-night', 'supper', 'familiar', 'home-night'].includes(state.stageId);
}

function eventHere(state, room) {
  return state.event?.room === room;
}

function actor(ctx, options, state, layer = 'all') {
  return drawChapterFigure(ctx, { height: 202, floorY: 414, shirt: '#a8b6a0', pants: '#8c9688', time: state.time || 0, ...options }, layer);
}

function schoolHall(ctx, state) {
  wall(ctx, 326);
  windowFrame(ctx, 108, 54, 315, 204, state, true);
  rect(ctx, 101, 265, 334, 5, '#d5cdb3');
  if (state.flags?.yearsPassed) {
    for (const [x, y] of [[113, 265], [192, 265], [332, 264], [409, 265]]) line(ctx, x, y, x + 8, y - 1, '#a1a58f', 2);
  }
  line(ctx, 0, 300, 768, 300, '#b9b59f', 2);
  door(ctx, 610, 84, 129, 384, state.flags?.doorOpen !== false);
  rect(ctx, 655, 100, 30, 14, '#c9c3ab');
  line(ctx, 660, 106, 679, 106, '#9f9e87');
  for (let step = 0; step < 5; step++) {
    const y = 350 + step * 15;
    rect(ctx, 0, y, 83 - step * 12, 15, '#aca68f');
    line(ctx, 0, y, 83 - step * 12, y, '#d5c9aa', 2);
  }
  line(ctx, 16, 307, 78, 340, '#919b85', 4);
  for (const x of [23, 48, 73]) line(ctx, x, 312 + x * .3, x, 401, '#99a08a', 3);
  if (state.stageId === 'graduation') {
    carton(ctx, 511, 340, 57, 43);
    if (!state.flags?.packed) carton(ctx, 463, 363, 39, 30);
  }
  if (eventHere(state, 'schoolhall')) {
    const personX = state.event.target === 'window' ? 480 : 583;
    actor(ctx, { x: personX, floorY: 418, pose: 'walk', backpack: state.stageId === 'spring', nearHand: state.event.target === 'window' ? { x: 449, y: 280 } : undefined }, state);
    actor(ctx, { x: personX + 95, floorY: 414, height: 198, style: 'roomie', shirt: '#b6af95', pants: '#788578' }, state);
  }
  if (state.stageId === 'window') {
    for (let index = 0; index < 9; index++) rect(ctx, 124 + hash(index) * 277, 174 + hash(index + 8) * 63, 1, 2, '#d3dfd0');
  }
}

function dormFurniture(ctx, unit, empty, state) {
  const scale = unit.scale;
  const beamY = unit.mattressY + 12 * scale;
  for (const x of [unit.x, unit.x + unit.w - 6]) box(ctx, x, unit.railY - 7, 6, unit.floor - unit.railY + 7, unit.far ? 5 : 8, '#b1956f', '#8c795b', '#d4bd94');
  box(ctx, unit.x + 5, beamY, unit.w - 11, 6 * scale, 7 * scale, '#b1956f', '#897659', '#d4bd94');
  rect(ctx, unit.x + 9, unit.mattressY, unit.w - 22, 12 * scale, empty ? '#ccc9ad' : '#e3dfc6');
  if (!empty) {
    bookRow(ctx, unit.x + 16, unit.deskY - 3, unit.far ? 3 : 5, scale);
    rect(ctx, unit.x + 24, unit.mattressY - 5 * scale, 28 * scale, 9 * scale, '#ece5cf');
  }
  line(ctx, unit.x + 5, unit.railY, unit.x + unit.w - 5, unit.railY, '#d9c39b', Math.max(1, 3 * scale));
  for (let index = 1; index < 5; index++) line(ctx, unit.x + unit.w * index / 5, unit.railY, unit.x + unit.w * index / 5, beamY, '#d1bb94', Math.max(1, 2 * scale));
  const ladderX = unit.x + unit.w - (unit.far ? 16 : 25);
  line(ctx, ladderX, beamY, ladderX, unit.floor, '#b39b76', 3 * scale);
  for (let y = beamY + 10 * scale; y < unit.floor - 5; y += 34 * scale) line(ctx, ladderX, y, unit.x + unit.w - 7, y, '#cfbb96', Math.max(1, 2 * scale));
  const table = { x: unit.x + 15, top: unit.deskY, w: unit.w - 43, depth: 9 * scale, floor: unit.floor };
  tableBase(ctx, table);
  tableTop(ctx, table);
  if (state.flags?.curtainRemoved && unit.id === 'A') {
    rect(ctx, unit.x + 5, unit.railY - 3, unit.w - 12, 2, '#e5d8b8');
    line(ctx, unit.x + 12, unit.railY - 8, unit.x + 15, unit.railY - 8, '#c4baa0');
  }
}

function dorm(ctx, state) {
  wall(ctx, 352);
  windowFrame(ctx, 288, 43, 194, 112, state, true);
  const empty = !!state.flags?.emptyDesks;
  for (const index of [2, 3, 0, 1]) dormFurniture(ctx, DORM.units[index], empty, state);
  box(ctx, 218, 233, 31, 78, 7, '#b69c72', '#8d7b5a', '#d1bb92');
  line(ctx, 219, 260, 248, 260, '#d8c49d', 2);
  line(ctx, 219, 287, 248, 287, '#d8c49d', 2);
  if (!empty) bookRow(ctx, 222, 284, 3, .8);
  jacket(ctx, 216, 205);
  door(ctx, 708, 99, 60, 402, state.flags?.doorOpen !== false);
  if (!state.flags?.packed) {
    carton(ctx, 305, 376, 67, 39);
    carton(ctx, 564, 380, 47, 35);
  }
  const sheetAction = eventHere(state, 'dorm') && state.event.target === 'bed' && !state.flags?.sheetFolded;
  if (sheetAction) {
    actor(ctx, { x: 170, floorY: 207, height: 160, pose: 'kneel', seatY: 190, deskY: 201, nearHand: { x: 203, y: 185 }, farHand: { x: 185, y: 185 } }, state);
    actor(ctx, { x: 274, nearHand: { x: 237, y: 281 }, farHand: { x: 215, y: 280 }, style: 'roomie', shirt: '#b6af95' }, state, 'body');
    poly(ctx, [[185, 183], [211, 183], [251, 275], [239, 289], [214, 282], [200, 226]], '#eae3cb');
    line(ctx, 192, 190, 224, 279, '#c8cdb5', 2);
    line(ctx, 204, 188, 241, 278, '#f7f0d9', 2);
    actor(ctx, { x: 274, nearHand: { x: 237, y: 281 }, farHand: { x: 215, y: 280 }, style: 'roomie', shirt: '#b6af95' }, state, 'hands');
  } else if (eventHere(state, 'dorm') && !empty) {
    actor(ctx, { x: state.event.target === 'coat' ? 310 : 371, nearHand: state.event.target === 'coat' ? { x: 266, y: 271 } : undefined }, state);
    if (!state.flags?.packed) actor(ctx, { x: 634, height: 198, style: 'roomie', shirt: '#b6af95', facing: -1 }, state);
  }
  if (state.flags?.sheetFolded && !empty) {
    box(ctx, 281, 385, 63, 14, 5, '#cfceb3', '#acb197', '#ede7cf');
    line(ctx, 289, 389, 336, 389, '#e1ddc4');
  }
  if (empty) {
    rect(ctx, 73, 314, 38, 1, '#c2b18e');
    rect(ctx, 536, 314, 25, 1, '#c3b48d');
    translucent(ctx, .08, () => poly(ctx, [[288, 155], [482, 155], [610, 420], [370, 420]], '#fff1c4'));
  }
}

function bed(ctx, layout, flags) {
  const { x, y, w, floor: ground } = layout;
  shadow(ctx, x - 2, ground, w + 9);
  for (const leg of [x + 8, x + w - 12]) rect(ctx, leg, y + 20, 6, ground - y - 20, '#9f9071');
  box(ctx, x, y + 13, w, 28, 13, '#b6a385', '#8f8063', '#cfbea0');
  box(ctx, x + 4, y, w - 8, 15, 14, '#dad8bf', '#b7bba3', '#e8e6d0');
  box(ctx, x + w - 64, y - 8, 49, 11, 8, '#e9e3cc', '#c6c8af', '#f2ecd7');
  if (flags.bedMade) {
    poly(ctx, [[x + 5, y + 3], [x + 118, y + 3], [x + 134, y - 6], [x + 10, y - 6]], '#b0bba4');
    rect(ctx, x + 5, y + 4, 113, 23, '#b3bea7');
    line(ctx, x + 14, y + 13, x + 104, y + 13, '#d0d4bb');
  } else carton(ctx, x + 41, y + 46, 69, 40, true);
}

function room(ctx, state) {
  const flags = state.flags || {};
  const { table, chair: seat, book: volume, shelf, bed: mattress } = rentalLayout(state);
  wall(ctx, 303);
  windowFrame(ctx, 70, 43, 310, 174, state, !!flags.windowOpen);
  if (flags.shelfAdded) {
    const sway = Math.sin((state.time || 0) * .7) * 2;
    line(ctx, 48, 31, 402, 31, '#b1a285', 3);
    for (const side of [52, 385]) {
      poly(ctx, [[side, 35], [side + 18, 35], [side + 17 + sway, 290], [side + 4, 291]], '#d0d2b9');
      for (let offset = 4; offset < 17; offset += 5) line(ctx, side + offset, 39, side + offset + sway, 286, '#bbc2a9');
    }
  }
  bed(ctx, mattress, flags);
  line(ctx, 668, 176, 668, 413, '#8d9d89', 4);
  line(ctx, 630, 180, 710, 180, '#94a18d', 4);
  line(ctx, 651, 182, 644, 192, '#abb49b');
  jacket(ctx, 651, 217);
  line(ctx, 652, 183, 681, 183, '#d3d3b8');
  line(ctx, 651, 183, 637, 192, '#d3d3b8');
  line(ctx, 681, 183, 694, 192, '#d3d3b8');
  line(ctx, 637, 192, 694, 192, '#d3d3b8');
  for (const x of [647, 686]) line(ctx, 668, 402, x, 414, '#8a9986', 3);
  door(ctx, 725, 119, 43, 385, true, true);
  if (flags.shelfAdded) {
    box(ctx, shelf.x, shelf.y, shelf.w, shelf.floor - shelf.y, 9, '#ac9675', '#87795e', '#d1bd98');
    for (const y of [271, 316, 362]) {
      rect(ctx, shelf.x + 5, y - 35, shelf.w - 9, 35, '#9b896d');
      rect(ctx, shelf.x + 3, y, shelf.w - 6, 4, '#ccb690');
      bookRow(ctx, shelf.x + 8, y - 2, y === 316 ? 4 : 6, .8);
    }
  }
  if (flags.tableMoved) {
    for (const x of [98, 300]) line(ctx, x, 411, x + 10, 411, '#a19e8a', 2);
  }
  chair(ctx, seat.x, seat.seat, seat.floor, seat.w);
  if (flags.foldChair && flags.foldChairOpen && state.motion?.id !== 'table') chair(ctx, table.x - 24, 360, 414, 39, true);
  if (flags.stoolBorrowed && !flags.stoolReturned) stool(ctx, table.x + table.w + 20);
  tableBase(ctx, table);

  const cookingTogether = state.stageId === 'lunch' && !flags.vegetablesReady;
  const washingUp = state.stageId === 'afternoon' && !flags.dishesClean;
  const leavingTogether = state.stageId === 'afternoon' && state.event?.id === 'hotel';
  const dining = ['lunch', 'afternoon'].includes(state.stageId) && !!flags.guestsArrived && !flags.guestsAway && !leavingTogether;
  const targetId = eventHere(state, 'room') ? state.event.target : null;
  let seatedPerson = null;
  if (dining) {
    const north = { x: seat.x + 5, height: 196, older: true, shirt: '#b6ad95', pants: '#8b8978', pose: 'sit', seatY: seat.seat, deskY: table.top, nearHand: { x: table.x + 125, y: table.top - 7 }, farHand: { x: table.x + 83, y: table.top - 9 } };
    const west = { x: table.x - 24, height: 191, older: true, shirt: '#a1aea0', pants: '#858e7e', pose: state.event?.id === 'wipe-table' ? 'stand' : 'sit', seatY: 360, deskY: table.top, nearHand: { x: table.x + 21, y: table.top - 7 }, farHand: { x: table.x - 6, y: table.top - 8 } };
    if (!cookingTogether) actor(ctx, north, state, 'body');
    actor(ctx, west, state, 'body');
    if (flags.guestsSeated && !washingUp) {
      seatedPerson = { x: table.x + table.w + 39, pose: 'sit', seatY: 364, deskY: table.top, nearHand: { x: table.x + table.w - 8, y: table.top - 7 }, farHand: { x: table.x + table.w - 25, y: table.top - 8 } };
      actor(ctx, seatedPerson, state, 'body');
    } else if (state.stageId === 'lunch' && flags.soupServed) {
      const person = { x: table.x + table.w + 43, nearHand: { x: table.x + table.w + 1, y: 302 }, farHand: { x: table.x + table.w - 20, y: 300 } };
      actor(ctx, person, state);
      bowl(ctx, table.x + table.w - 28, 297, 35, true);
    }
    tableTop(ctx, table);
    if (!cookingTogether) actor(ctx, north, state, 'hands');
    actor(ctx, west, state, 'hands');
  } else {
    if (eventHere(state, 'room') && ['table', 'book', 'bowl', 'chair'].includes(targetId)) {
      seatedPerson = { x: seat.x + 10, pose: state.stageId === 'supper' ? 'sit' : 'write', seatY: seat.seat, deskY: table.top, nearHand: { x: table.x + 120, y: table.top - 7 }, farHand: { x: table.x + 82, y: table.top - 9 } };
      actor(ctx, seatedPerson, state, 'body');
    } else if (eventHere(state, 'room')) {
      const positions = { window: 425, coat: 608, bed: 447, shelf: 143 };
      const position = positions[targetId] || 445;
      const hand = targetId === 'window' ? { x: 380, y: 264 } : targetId === 'coat' ? { x: 655, y: 266 } : undefined;
      actor(ctx, { x: position, nearHand: hand, phoneInHand: /phone|call|invite/.test(state.event.id || '') }, state);
    }
    tableTop(ctx, table);
  }

  if (flags.bookMoved || !flags.tableCleared) book(ctx, volume.x, volume.y, volume.w);
  if (flags.keyPlaced || flags.keysTogether) keyRing(ctx, table.x + 75, table.top - 7, !!flags.keysTogether);
  if (flags.panelsChecked) {
    rect(ctx, table.x + 164, table.top - 6, 35, 2, '#e7e1cb');
    line(ctx, table.x + 170, table.top - 7, table.x + 190, table.top - 7, '#b4b69d');
  }
  if (flags.thirdBowl && !flags.cupsClean) {
    for (let index = 0; index < 3; index++) bowl(ctx, table.x + 86 + index * 36, table.top - 7, 21, dining);
  } else if (!flags.tableCleared) cup(ctx, table.x + 181, table.top - 2);
  if (dining && (flags.firstDish || flags.soupServed)) {
    for (const [x, color] of [[table.x + 95, '#9ea783'], [table.x + 155, '#b89d79']]) {
      oval(ctx, x, table.top - 12, 18, 5, '#e8dfc3');
      oval(ctx, x, table.top - 13, 14, 3, color);
    }
    if (flags.soupServed) bowl(ctx, table.x + 165, table.top - 18, 37, true);
    const chopsticksY = flags.chopsticksWaiting ? table.top - 7 : table.top - 12;
    line(ctx, table.x + 59, chopsticksY, table.x + 85, chopsticksY - 1, '#9b8666');
    line(ctx, table.x + 59, chopsticksY + 3, table.x + 85, chopsticksY + 2, '#9b8666');
  }
  if (flags.cupsClean) {
    rect(ctx, table.x + 111, table.top - 9, 75, 7, '#e4dfc7');
    for (let index = 0; index < 3; index++) cup(ctx, table.x + 119 + index * 23, table.top - 4, true);
  }
  if (flags.alarmSet) phone(ctx, table.x + 32, table.top - 7);
  if (seatedPerson) actor(ctx, seatedPerson, state, 'hands');
  if (['movein', 'first-night'].includes(state.stageId)) {
    carton(ctx, 412, 364, 53, 50, !!flags.cartonsFlat);
    if (state.stageId === 'movein' && targetId === 'chair') {
      actor(ctx, { x: 442, height: 195, style: 'roomie', shirt: '#b4ae94', pose: 'sit', seatY: 364, deskY: 310, nearHand: { x: 432, y: 332 }, farHand: { x: 461, y: 334 } }, state);
      line(ctx, 416, 365, 450, 369, '#b29a72', 2);
    }
  }
  if (flags.twoCupsReady && !flags.cupsClean) {
    cup(ctx, table.x + 119, table.top - 3);
    cup(ctx, table.x + 148, table.top - 3);
  }
  if (state.stageId === 'visit' && flags.guestsArrived) {
    actor(ctx, { x: 477, height: 196, older: true, shirt: '#b9b19a', pose: 'sit', seatY: 361, deskY: table.top, nearHand: { x: 454, y: 329 }, farHand: { x: 494, y: 333 } }, state);
  }
  if (flags.shelfAdded) {
    rect(ctx, 670, 313, 1, 12, '#a9aa91');
    rect(ctx, 680, 309, 2, 18, '#b0af96');
  }
  if (!isNight(state)) translucent(ctx, .07, () => poly(ctx, [[71, 218], [380, 218], [537, 430], [153, 430]], '#fff0be'));
}

function kitchen(ctx, state) {
  const flags = state.flags || {};
  wall(ctx, 302);
  windowFrame(ctx, 65, 55, 161, 127, state, flags.windowOpen !== false);
  rect(ctx, 35, 214, 533, 89, '#d6d6c0');
  for (let y = 215; y < 304; y += 22) line(ctx, 36, y, 564, y, '#c1c7af');
  for (let x = 36; x < 564; x += 44) line(ctx, x, 215, x, 303, '#c5cab3');
  box(ctx, 49, 313, 139, 103, 8, '#c0bd9e', '#939c85', '#d8d6bb');
  for (const x of [58, 122]) {
    rect(ctx, x, 329, 52, 76, '#b2b89a');
    rect(ctx, x + 42, 339, 2, 13, '#d3d5b7');
  }
  box(ctx, 499, 316, 56, 100, 8, '#ced1ba', '#9da993', '#e1e1c8');
  line(ctx, 501, 349, 552, 349, '#a3af99', 2);
  rect(ctx, 542, 360, 3, 22, '#b0baa2');
  rect(ctx, 506, 325, 16, 11, '#dfe0c7');
  box(ctx, 607, 217, 68, 199, 8, '#c0bb9b', '#8e9982', '#dad6b7');
  rect(ctx, 616, 232, 49, 170, '#afb598');
  rect(ctx, 655, 302, 3, 13, '#d7d9b9');
  door(ctx, 710, 130, 58, 416, true, true);
  const cookingLunch = state.stageId === 'lunch' && !flags.soupServed;
  const washingUp = state.stageId === 'afternoon' && !flags.dishesClean;
  const active = eventHere(state, 'kitchen') || cookingLunch || washingUp;
  const repairing = ['leak', 'repair'].includes(state.stageId);
  const targetId = eventHere(state, 'kitchen') ? state.event.target : washingUp ? 'sink' : 'counter';
  const atSink = active && ['sink', 'side-view'].includes(targetId);
  let person = null;
  if (atSink && repairing && !flags.waterTested) {
    person = { x: 313, height: 200, pose: 'kneel', nearHand: { x: 287, y: 376 }, farHand: { x: 267, y: 375 }, shirt: state.stageId === 'repair' ? '#9fac96' : '#a8b6a0' };
    actor(ctx, person, state, 'body');
  } else if (active) {
    person = { x: targetId === 'counter' ? 448 : targetId === 'fridge' ? 469 : 305, nearHand: targetId === 'counter' ? { x: 455, y: 301 } : targetId === 'fridge' ? { x: 516, y: 305 } : { x: 278, y: 301 }, farHand: targetId === 'sink' ? { x: 250, y: 300 } : undefined };
    actor(ctx, person, state, 'body');
  }
  tableTop(ctx, { x: 49, top: 305, w: 506, depth: 15 });
  oval(ctx, 247, 299, 50, 12, '#a2afa4');
  oval(ctx, 247, 299, 42, 8, '#bdc8b4');
  line(ctx, 254, 290, 254, 269, '#9caaa0', 4);
  line(ctx, 254, 269, 274, 269, '#aab7a8', 4);
  line(ctx, 274, 269, 274, 280, '#aab7a8', 3);
  line(ctx, 247, 277, 259, 277, '#bfc5ad', 3);
  const basinInSink = !!flags.basinUnderTap && !flags.basinAside;
  if (basinInSink) {
    oval(ctx, 249, 298, 30, 7, '#9caeaa');
    oval(ctx, 249, 297, 25, 5, '#b8cbc1');
  }
  if (flags.basinAside) oval(ctx, 168, 297, 28, 7, '#a8bcb1');
  if (state.stageId === 'leak' && !flags.waterOff) {
    const drop = ((state.time || 0) * 22) % 17;
    rect(ctx, 274, 282 + drop, 1, 2, '#c7d8cc');
  }
  if (state.stageId === 'repair' && flags.kitchenWater && !flags.waterTested) line(ctx, 274, 280, 274, 299, '#cadbd0', 2);
  if (repairing && !flags.waterTested) {
    rect(ctx, 188, 326, 117, 82, '#7d8e7d');
    poly(ctx, [[188, 326], [209, 336], [209, 407], [188, 407]], '#bac0a2');
    line(ctx, 241, 325, 241, 369, '#a5b5a7', 3);
    line(ctx, 241, 369, 274, 369, '#a5b5a7', 3);
    disc(ctx, 263, 369, 5, flags.waterOff ? '#a39572' : '#9cae99');
    if (state.stageId === 'repair') {
      box(ctx, 559, 381, 46, 28, 5, '#8f9e8d', '#758875', '#aabb9f');
      line(ctx, 574, 375, 591, 375, '#758875', 3);
      rect(ctx, 339, 296, 32, 5, '#e6e4ce');
      disc(ctx, 352, 296, 5, '#847e65');
      disc(ctx, 352, 296, 2, '#e6e4ce');
      line(ctx, 363, 291, 379, 288, '#9ba696', 3);
    }
  } else if (flags.washerChanged) {
    rect(ctx, 339, 297, 32, 3, '#e7e4cd');
    disc(ctx, 352, 296, 4, '#8d866d');
    disc(ctx, 352, 296, 2, '#e7e4cd');
  }
  box(ctx, 361, 293, 72, 10, 5, '#8e9d8b', '#778b78', '#c0c8ac');
  oval(ctx, 398, 290, 26, 6, '#737f70');
  box(ctx, 374, 269, 43, 20, 3, '#9aab9a', '#798e80', '#c6d1bb');
  line(ctx, 364, 273, 374, 273, '#879783', 3);
  line(ctx, 417, 273, 427, 273, '#879783', 3);
  line(ctx, 388, 264, 403, 264, '#94a28e', 3);
  box(ctx, 88, 278, 56, 23, 4, '#d6d8bb', '#abb69b', '#ece9d0');
  oval(ctx, 116, 276, 26, 5, '#e6e5ca');
  rect(ctx, 110, 268, 11, 6, '#a8b69b');
  if (['supper', 'lunch'].includes(state.stageId)) {
    for (let index = 0; index < 3; index++) {
      const rise = ((state.time || 0) * 6 + index * 10) % 28;
      translucent(ctx, .18 * (1 - rise / 28), () => line(ctx, 385 + index * 8, 263 - rise, 390 + index * 8, 250 - rise, '#fff0d0', 2));
    }
  }
  if ((flags.mealPacked || flags.mealBox) && !flags.mealTaken) {
    box(ctx, 459, 293, 29, 10, 4, '#c4cdb2', '#a3b49b', '#e1e3c8');
    line(ctx, 461, 294, 486, 294, '#94aa95');
  }
  if (flags.basinClean) oval(ctx, 168, 297, 25, 6, '#c0d1c5');
  if (person) actor(ctx, person, state, atSink && repairing && !flags.waterTested ? 'all' : 'hands');
  if (state.stageId === 'lunch' && !flags.vegetablesReady) actor(ctx, { x: 569, height: 192, older: true, shirt: '#b4ad94', facing: -1, nearHand: { x: 538, y: 302 } }, state);
}

function hall(ctx, state) {
  wall(ctx, 326);
  rect(ctx, 0, 17, 216, 309, '#d8d3c0');
  rect(ctx, 554, 17, 214, 309, '#d5d1bd');
  poly(ctx, [[215, 17], [302, 107], [302, 327], [215, 431]], '#ded7c1');
  poly(ctx, [[446, 107], [554, 17], [554, 431], [446, 327]], '#d1cbb6');
  door(ctx, 309, 110, 130, 326, state.flags?.doorOpen !== false, true);
  line(ctx, 215, 431, 302, 327, '#bab39a', 2);
  line(ctx, 446, 327, 554, 431, '#b4ae96', 2);
  rect(ctx, 36, 245, 86, 6, '#c2b59a');
  door(ctx, 0, 154, 96, 413, true, true);
  door(ctx, 676, 154, 92, 413, true, true);
  line(ctx, 565, 180, 586, 180, '#a39779', 3);
  line(ctx, 575, 180, 575, 191, '#a39779', 3);
  jacket(ctx, 557, 190);
  if (state.flags?.foldChair && !state.flags?.foldChairOpen) {
    line(ctx, 601, 311, 627, 406, '#8e9d89', 3);
    line(ctx, 626, 311, 603, 406, '#8e9d89', 3);
    rect(ctx, 594, 309, 40, 11, '#b9bba0');
    line(ctx, 597, 295, 631, 295, '#a6b096', 3);
  }
  if (state.flags?.shelfAdded) {
    line(ctx, 571, 267, 571, 286, '#a5a690');
    line(ctx, 581, 270, 581, 290, '#b6b29a');
  }
  if (eventHere(state, 'hall')) {
    actor(ctx, { x: 407, floorY: 414, pose: 'walk', backpack: state.stageId === 'commute' }, state);
    if (state.event.id === 'hotel') {
      actor(ctx, { x: 517, floorY: 414, height: 196, older: true, pose: 'walk', shirt: '#b6ad95', pants: '#8b8978' }, state);
      actor(ctx, { x: 620, floorY: 414, height: 191, older: true, pose: 'walk', shirt: '#a1aea0', pants: '#858e7e' }, state);
    }
  }
}

function bath(ctx, state) {
  wall(ctx, 307);
  rect(ctx, 86, 51, 682, 256, '#d9ddcb');
  for (let y = 63; y < 307; y += 31) line(ctx, 87, y, 768, y, '#c4cdb8');
  for (let x = 87; x < 768; x += 53) line(ctx, x, 51, x, 307, '#c8d0bb');
  box(ctx, 341, 82, 190, 155, 5, '#afbbaa', '#8d9e91', '#d5dbbf');
  rect(ctx, 348, 89, 176, 141, '#c0ccc0');
  poly(ctx, [[355, 95], [370, 95], [477, 224], [459, 224]], '#cad5c7');
  box(ctx, 392, 286, 68, 7, 5, '#bcc5aa', '#95a58f', '#e0e2c6');
  cup(ctx, 418, 284);
  oval(ctx, 437, 304, 91, 22, '#c2cdbd');
  oval(ctx, 437, 299, 76, 14, '#e1e6d1');
  oval(ctx, 437, 299, 58, 9, '#b9caba');
  for (const x of [397, 463]) rect(ctx, x, 321, 18, 88, '#bdc8b3');
  line(ctx, 444, 288, 444, 268, '#a2b2a3', 4);
  line(ctx, 444, 268, 465, 268, '#b7c5b3', 4);
  box(ctx, 200, 253, 87, 6, 5, '#b8c0a5', '#909f88', '#d8dcc0');
  rect(ctx, 224, 223, 18, 30, '#afbca8');
  rect(ctx, 227, 218, 12, 5, '#d4dcc5');
  rect(ctx, 251, 238, 16, 15, '#d3d9c0');
  door(ctx, 14, 115, 66, 413, true, true);
  if (eventHere(state, 'bath')) {
    actor(ctx, { x: 506, nearHand: { x: 469, y: 300 }, farHand: { x: 443, y: 298 } }, state);
    line(ctx, 465, 270, 465, 298, '#cfdfcf', 2);
  }
}

function landing(ctx, state) {
  wall(ctx, 328);
  windowFrame(ctx, 57, 63, 248, 164, state, true);
  door(ctx, 465, 112, 126, 359, state.flags?.doorOpen !== false, true);
  rect(ctx, 501, 128, 50, 17, '#d4ccb2');
  line(ctx, 511, 135, 543, 135, '#ada78f');
  for (let index = 0; index < 6; index++) {
    const x = 640 + index * 22, y = 352 + index * 12;
    rect(ctx, x, y, 768 - x, 432 - y, '#a9a38d');
    line(ctx, x, y, 768, y, '#d5c9ac', 2);
  }
  line(ctx, 650, 317, 768, 373, '#8b9988', 4);
  for (const x of [658, 698, 739]) line(ctx, x, 320 + (x - 650) * .47, x, 430, '#9aa58e', 3);
  line(ctx, 0, 301, 458, 301, '#b1ac95', 2);
  if (eventHere(state, 'landing')) {
    actor(ctx, { x: 443, floorY: 414, pose: 'walk' }, state);
    if (state.stageId === 'visit' && !state.flags?.guestsAway) {
      actor(ctx, { x: 355, floorY: 408, height: 191, older: true, shirt: '#b8b098' }, state);
      actor(ctx, { x: 270, floorY: 409, height: 185, older: true, shirt: '#a4b0a1' }, state);
      carton(ctx, 366, 370, 40, 38);
    }
  }
}

function paperStack(ctx, x, y, width, rows = 4) {
  for (let index = 0; index < rows; index++) {
    rect(ctx, x + index % 2, y - index * 2, width, 2, index % 2 ? '#e4dfc9' : '#f1ead5');
  }
  line(ctx, x + 7, y - rows * 2 + 2, x + width - 9, y - rows * 2 + 2, '#b9c1aa');
}

function office(ctx, state) {
  const flags = state.flags || {};
  wall(ctx, 302);
  windowFrame(ctx, 137, 35, 520, 131, state);
  line(ctx, 31, 209, 725, 209, '#cbd0b9');
  door(ctx, 13, 114, 67, 413, true, true);
  const farDesk = { x: 458, top: 282, w: 229, depth: 14, floor: 385 };
  chair(ctx, 545, 339, 385, 37);
  tableBase(ctx, farDesk);
  tableTop(ctx, farDesk);
  box(ctx, 582, 226, 58, 47, 4, '#8fa398', '#758c83', '#b7c8b4');
  rect(ctx, 586, 230, 50, 38, '#a8beb2');
  rect(ctx, 606, 273, 7, 7, '#849b8d');
  paperStack(ctx, 475, 279, 57);
  const mainDesk = { x: 107, top: 314, w: 315, depth: 18, floor: 414 };
  chair(ctx, 172, 362, 414, 44);
  jacket(ctx, 145, 295);
  if (flags.pagesCompared && !flags.lunchBreak) chair(ctx, 305, 362, 414, 43);
  tableBase(ctx, mainDesk);
  const active = eventHere(state, 'office');
  const paperAction = active && ['paper', 'desk', 'paper-view'].includes(state.event.target);
  const person = { x: 187, pose: 'write', seatY: 362, deskY: 314, nearHand: { x: 246, y: 305 }, farHand: { x: 216, y: 303 } };
  if (active && state.event.target === 'coat') actor(ctx, { x: 251, nearHand: { x: 210, y: 309 } }, state);
  else if (active) actor(ctx, person, state, 'body');
  if (flags.pagesCompared && !flags.lunchBreak) actor(ctx, { x: 309, height: 200, style: 'roomie', shirt: '#b9b39b', pose: 'write', seatY: 362, deskY: 314, nearHand: { x: 350, y: 305 }, farHand: { x: 320, y: 303 } }, state, 'body');
  tableTop(ctx, mainDesk);
  box(ctx, 112, 235, 64, 58, 5, '#8c9e93', '#71887f', '#b1c3b0');
  rect(ctx, 117, 240, 54, 45, '#b8cdbb');
  line(ctx, 123, 250, 160, 250, '#d3dfc9');
  line(ctx, 123, 258, 155, 258, '#9cb29f');
  rect(ctx, 138, 294, 9, 13, '#8a9f8d');
  rect(ctx, 125, 307, 35, 3, '#acbaa4');
  paperStack(ctx, 204, 309, 64, flags.papersDelivered ? 1 : 6);
  paperStack(ctx, 280, 309, 67, flags.papersRecalled ? 7 : 4);
  if (flags.paperHoles || flags.papersRedone) {
    rect(ctx, 352, 306, 28, 3, '#e9e2cd');
    for (const x of [358, 364, 370]) rect(ctx, x, 305, 1, 1, '#a6a98e');
    line(ctx, 360, 302, 366, 300, '#a0a38b');
    line(ctx, 366, 300, 368, 303, '#a0a38b');
  }
  if (paperAction && /page|paper|staple|compare/.test(state.event.id || '')) {
    poly(ctx, [[233, 304], [238, 263], [270, 270], [267, 306]], '#f0e9d5');
    line(ctx, 244, 274, 264, 278, '#b1b99f');
    line(ctx, 242, 283, 263, 287, '#b1b99f');
    rect(ctx, 237, 297, 2, 2, '#a3a78d');
  }
  if (flags.breadHalf || flags.lunchBreak) {
    poly(ctx, [[365, 300], [395, 297], [413, 303], [401, 311], [371, 311]], '#d2c39d');
    rect(ctx, 375, 295, 23, 9, '#c6aa75');
    line(ctx, 378, 298, 394, 298, '#e0c58c');
  }
  if (flags.papersDelivered) {
    book(ctx, 290, 306, 49, flags.notebookClosed ? '#98aa99' : '#d6dbc0');
    line(ctx, 297, 304, 333, 304, '#b8c2a6');
  }
  if (active && state.event.target !== 'coat') actor(ctx, person, state, 'hands');
  if (flags.pagesCompared && !flags.lunchBreak) actor(ctx, { x: 309, height: 200, style: 'roomie', shirt: '#b9b39b', pose: 'write', seatY: 362, deskY: 314, nearHand: { x: 350, y: 305 }, farHand: { x: 320, y: 303 } }, state, 'hands');
  cup(ctx, 396, 306);
  box(ctx, 712, 299, 44, 82, 4, '#b8baa2', '#929e87', '#d6d7bb');
  box(ctx, 715, 280, 37, 20, 3, '#9aaa99', '#7e9383', '#d3dbc4');
}

function officeHall(ctx, state) {
  wall(ctx, 324);
  windowFrame(ctx, 87, 70, 249, 168, state);
  door(ctx, 632, 99, 126, 409, true, true);
  rect(ctx, 670, 115, 46, 17, '#d5d0b6');
  line(ctx, 678, 122, 710, 122, '#acaa91');
  box(ctx, 392, 327, 67, 85, 8, '#b6bda5', '#8e9f89', '#d9dfc4');
  box(ctx, 394, 302, 64, 24, 6, '#a6b5a2', '#839b89', '#d2ddc6');
  rect(ctx, 408, 293, 43, 11, '#e8e8d0');
  rect(ctx, 405, 311, 40, 5, '#748d7c');
  if (eventHere(state, 'officehall')) actor(ctx, { x: 545, pose: 'walk' }, state);
}

export function drawFourScene(ctx, roomId, options = {}) {
  const state = { time: 0, flags: {}, ...options };
  ctx.imageSmoothingEnabled = false;
  ctx.save();
  const painters = { schoolhall: schoolHall, dorm, room, hall, kitchen, bath, landing, office, officehall: officeHall };
  (painters[roomId] || room)(ctx, state);
  if (isNight(state)) {
    line(ctx, 430, 17, 430, 32, '#b4b39c');
    oval(ctx, 430, 34, 23, 5, '#ddd9ba');
    oval(ctx, 430, 36, 19, 3, '#f4eccd');
    translucent(ctx, .19, () => rect(ctx, 0, 0, 768, 432, '#53655f'));
    translucent(ctx, .055, () => oval(ctx, 375, 226, 300, 200, '#f5e7ba'));
  }
  floatingAir(ctx, state, isNight(state));
  ctx.restore();
}

export function drawFourForeground(ctx, roomId, state = {}, dust = {}) {
  // Occlude dust only while it is geometrically inside a foreground solid.
  // Surface-bound dust sits one pixel above these edges and stays visible.
  const solids = getGeometry(roomId, state).colliders;
  const solid = solids.find(item => dust.x > item.x && dust.x < item.x + item.w && dust.y > item.y && dust.y < item.y + item.h);
  if (!solid) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(Math.floor(dust.x) - 5, Math.floor(dust.y) - 5, 11, 11);
  ctx.clip();
  drawFourScene(ctx, roomId, state);
  ctx.restore();
}

function travelStreet(ctx, state, index, evening) {
  rect(ctx, 0, 0, 768, 432, evening ? '#abb6a5' : '#c6d0bd');
  rect(ctx, 0, 70, 768, 238, '#d3d1b8');
  const offset = ((state.time || 0) * 6) % 150;
  for (let column = -1; column < 6; column++) {
    const x = column * 151 - offset;
    rect(ctx, x + 5, 85, 139, 168, column % 2 ? '#c6c6ad' : '#bdc4ab');
    for (let row = 0; row < 3; row++) {
      rect(ctx, x + 22, 107 + row * 42, 26, 30, '#94aa9b');
      rect(ctx, x + 81, 107 + row * 42, 28, 30, '#9bac99');
    }
    rect(ctx, x + 12, 255, 126, 34, column % 2 ? '#a8b295' : '#a1ad96');
    rect(ctx, x + 25, 267, 44, 22, '#d0cfad');
  }
  rect(ctx, 0, 309, 768, 123, '#acae99');
  line(ctx, 0, 318, 768, 318, '#c6c6ad', 4);
  for (let column = -1; column < 8; column++) line(ctx, column * 125 - offset, 432, column * 125 + 54 - offset, 319, '#c0c1a8');
  if (index % 2) {
    rect(ctx, 0, 0, 768, 24, '#9aa994');
    rect(ctx, 44, 0, 12, 291, '#a7b49d');
    rect(ctx, 612, 0, 14, 292, '#a7b49d');
    line(ctx, 0, 291, 768, 291, '#adb99f', 8);
  }
}

function travelClothTop(travel) {
  const peek = travel.pose === 'peek' ? 1 : travel.pose === 'fold' ? -1 : 0;
  const sway = Math.sin((Number(travel.elapsed) || 0) * 3.2) * (peek < 0 ? 1 : 3);
  return 330 + peek * 15 + sway;
}

export function travelDustPosition(travel = {}) {
  const top = travelClothTop(travel);
  const depth = travel.pose === 'peek' ? 22 : travel.pose === 'fold' ? 88 : 48;
  return { x: 385 + clamp(Number(travel.foldX) || 0, -1, 1) * 35, y: top + depth };
}

export function drawFourTravel(ctx, travel = {}, options = {}) {
  const state = { time: 0, flags: {}, ...options };
  const index = Number(travel.index) || 0;
  const segment = typeof travel.segment === 'string' ? travel.segment : travel.segment?.label || travel.segment?.id || '';
  const evening = travel.kind === 'home';
  const stairs = /楼梯|stairs|平台/.test(segment) || index === 1;
  const register = /值班|登记|register|钥匙/.test(segment) || travel.kind === 'graduate' && index === 2;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (stairs) {
    wall(ctx, 301);
    for (let step = 0; step < 8; step++) {
      const x = 83 + step * 85, y = 412 - step * 30;
      rect(ctx, x, y, 87, 432 - y, '#b4aa8d');
      line(ctx, x, y, x + 85, y, '#d7c8a4', 3);
    }
    line(ctx, 100, 277, 751, 45, '#919f88', 5);
    for (let step = 0; step < 7; step++) line(ctx, 137 + step * 90, 263 - step * 32, 137 + step * 90, 361 - step * 32, '#a1aa90', 3);
  } else if (register) {
    wall(ctx, 294);
    box(ctx, 130, 286, 441, 11, 22, '#af9977', '#89785b', '#d7c19c');
    for (const x of [146, 549]) rect(ctx, x, 297, 9, 119, '#a68c66');
    rect(ctx, 252, 274, 134, 4, '#e9e4cd');
    for (let row = 0; row < 4; row++) line(ctx, 270, 264 - row * 7, 362, 264 - row * 7, '#b5b89e');
    keyRing(ctx, 424, 278, false);
    box(ctx, 78, 76, 191, 103, 5, '#b4b69d', '#939c84', '#d0d0b3');
    for (let row = 0; row < 5; row++) line(ctx, 95, 96 + row * 13, 248, 96 + row * 13, '#dcddc1');
    poly(ctx, [[768, 360], [611, 329], [492, 297], [443, 291], [448, 271], [504, 276], [628, 296], [768, 317]], '#9aafa0');
    poly(ctx, [[448, 273], [441, 269], [428, 273], [420, 280], [427, 289], [443, 292], [450, 286]], PEOPLE.skin);
    line(ctx, 430, 276, 438, 283, PEOPLE.skinShade);
    line(ctx, 440, 271, 446, 283, PEOPLE.skinShade);
    line(ctx, 447, 274, 451, 287, '#d0d8bd', 2);
    line(ctx, 390, 278, 407, 272, '#879b87', 2);
  } else travelStreet(ctx, state, index, evening);

  const top = travelClothTop(travel);
  poly(ctx, [[116, 432], [177, top + 20], [306, top - 14], [430, top + 6], [553, top - 15], [703, top + 17], [768, top + 58], [768, 432]], '#8da79c');
  poly(ctx, [[116, 432], [190, top + 38], [327, top + 3], [398, top + 22], [508, top + 8], [665, top + 39], [768, top + 76], [768, 432]], '#a8bbae');
  poly(ctx, [[187, top + 45], [324, top + 10], [392, top + 29], [504, top + 14], [665, top + 45], [715, top + 70], [632, top + 57], [502, top + 29], [393, top + 43], [322, top + 25]], '#768f83');
  line(ctx, 193, top + 43, 323, top + 7, '#c6d0b9', 2);
  line(ctx, 324, top + 7, 393, top + 26, '#c6d0b9', 2);
  line(ctx, 393, top + 26, 503, top + 11, '#c6d0b9', 2);
  for (let index = 0; index < 22; index++) {
    const x = 196 + index * 22;
    const y = top + 77 + Math.sin(index * .8) * 12;
    line(ctx, x, y, x + 2, y + 1, '#bac9b5');
  }
  if (evening) translucent(ctx, .09, () => rect(ctx, 0, 0, 768, 432, '#b79d7b'));
  ctx.restore();
}
