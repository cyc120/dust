// Quiet, code-drawn interiors. Coordinates are the same 768 × 432 logical
// pixels as the desert; foreground story objects keep stable interaction points.
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const hash = n => {
  const s = Math.sin(n * 127.19 + 48.37) * 43758.5453;
  return s - Math.floor(s);
};

function rect(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function line(ctx, x0, y0, x1, y1, color, thickness = 1) {
  x0 = Math.round(x0); y0 = Math.round(y0);
  x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0), sx = x0 < x1 ? 1 : -1;
  const dy = -Math.abs(y1 - y0), sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  ctx.fillStyle = color;
  for (let guard = 0; guard < 3000; guard++) {
    ctx.fillRect(x0, y0, thickness, thickness);
    if (x0 === x1 && y0 === y1) break;
    const e = 2 * err;
    if (e >= dy) { err += dy; x0 += sx; }
    if (e <= dx) { err += dx; y0 += sy; }
  }
}

// Scanline polygons have genuinely square edges even before nearest-neighbor
// upscaling, unlike a smoothed Canvas path.
function polygon(ctx, points, color) {
  const minY = Math.ceil(Math.min(...points.map(p => p[1])));
  const maxY = Math.floor(Math.max(...points.map(p => p[1])));
  ctx.fillStyle = color;
  for (let y = minY; y <= maxY; y++) {
    const intersections = [];
    for (let i = 0; i < points.length; i++) {
      const a = points[i], b = points[(i + 1) % points.length];
      if ((a[1] <= y && b[1] > y) || (b[1] <= y && a[1] > y)) {
        intersections.push(a[0] + (y - a[1]) / (b[1] - a[1]) * (b[0] - a[0]));
      }
    }
    intersections.sort((a, b) => a - b);
    for (let i = 0; i + 1 < intersections.length; i += 2) {
      const left = Math.ceil(intersections[i]);
      ctx.fillRect(left, y, Math.floor(intersections[i + 1]) - left + 1, 1);
    }
  }
}

function disc(ctx, cx, cy, radius, color) {
  ctx.fillStyle = color;
  for (let y = -radius; y <= radius; y++) {
    const half = Math.floor(Math.sqrt(Math.max(0, radius * radius - y * y)));
    ctx.fillRect(Math.round(cx - half), Math.round(cy + y), half * 2 + 1, 1);
  }
}

function woodGrain(ctx, x, y, w, h, seed, dark = '#a27b4e', light = '#d3ae75') {
  for (let i = 0; i < Math.ceil(h / 5); i++) {
    const py = Math.round(y + i * 5 + hash(i + seed) * 2);
    const px = Math.round(x + hash(i + seed * 4) * w * .35);
    const len = Math.round(w * (.22 + hash(i + seed * 2) * .5));
    rect(ctx, px, py, len, 1, i % 3 ? dark : light);
  }
}

// The front wheel's axle is always (axleX, axleY). Both interior scenes use
// this shared little handmade car so the same imperfect object is recognisable.
export function drawWoodenCar(ctx, axleX, axleY, scale = 1, focus = 0) {
  ctx.save();
  ctx.translate(Math.round(axleX), Math.round(axleY));
  ctx.scale(scale, scale);
  rect(ctx, -94, 13, 136, 4, 'rgba(69,49,31,.19)');
  polygon(ctx, [[-94,-29],[-69,-40],[18,-39],[37,-25],[37,-10],[34,-8],[-91,-8],[-94,-11]], '#c79b63');
  polygon(ctx, [[-94,-29],[-69,-40],[18,-39],[36,-25],[9,-24],[-15,-29]], '#ebca91');
  rect(ctx, -92, -26, 127, 15, '#d3aa72');
  line(ctx, -90, -27, 31, -26, '#f2d8a5');
  line(ctx, -90, -10, 32, -10, '#b78b58');
  polygon(ctx, [[-69,-40],[-61,-56],[-25,-56],[-12,-38]], '#d3aa72');
  polygon(ctx, [[-61,-56],[-55,-59],[-22,-59],[-25,-56]], '#f0d6a2');
  line(ctx, -55, -58, -26, -58, '#f8e4bb');
  rect(ctx, -54, -52, 19, 11, '#8e7352');
  rect(ctx, -52, -50, 15, 2, '#af956b');
  line(ctx, -68, -38, -14, -38, '#b58c59');
  line(ctx, -13, -39, -13, -13, '#b78d5b');
  woodGrain(ctx, -88, -23, 115, 9, 19, '#c09863', '#e5c18a');
  rect(ctx, 27, -22, 6, 3, '#f4dba9');
  // Two wooden offcuts became wheels; the rear one is deliberately a pixel
  // smaller. The small, dark axle hole is a safe place for the grain to rest.
  disc(ctx, -70, 0, 12, '#93704b');
  disc(ctx, -70, -1, 10, '#d7b17b');
  disc(ctx, -70, 0, 7, '#c89e67');
  line(ctx, -76, -6, -68, -9, '#edd09b');
  line(ctx, -75, -3, -65, 4, '#b78d59');
  disc(ctx, -70, 0, 2, '#86613e');
  disc(ctx, 0, 0, 13, '#916d48');
  disc(ctx, 0, -1, 11, '#dbb57d');
  disc(ctx, 0, 0, 8, '#cba06a');
  line(ctx, -7, -7, 2, -10, '#f0d39e');
  line(ctx, -6, -3, 7, 4, '#b98d59');
  rect(ctx, -2, -1, 4, 3, '#765333');
  rect(ctx, -90, -15, 5, 2, '#bd905b');
  if (focus > 0) {
    ctx.globalAlpha = clamp(focus, 0, 1) * .15;
    polygon(ctx, [[-90,-24],[-66,-54],[-24,-55],[36,-24],[36,-10],[-90,-10]], '#ffdc9c');
  }
  ctx.restore();
}

export function drawPocket(ctx, { width = 768, height = 432, time = 0, focus = 0 } = {}) {
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.scale(width / 768, height / 432);
  rect(ctx, 0, 0, 768, 432, '#68786e');
  // The pocket's opening is a strip of the outside world far overhead.
  polygon(ctx, [[0,0],[768,0],[650,31],[426,71],[174,119],[0,148]], '#e1cfaa');
  polygon(ctx, [[0,0],[768,0],[715,14],[501,45],[180,103],[0,130]], '#dfd3b5');
  // Through the opening, new apartment blocks pass in the same blue-grey
  // evening as the town. Only the upper silhouettes fit through the slit.
  polygon(ctx, [[0,69],[53,69],[53,26],[91,26],[91,80],[159,80],[159,11],[197,11],[197,68],[222,68],[222,100],[0,136]], '#b2beb0');
  rect(ctx, 59, 36, 25, 2, '#c3cbb9');
  rect(ctx, 59, 52, 25, 2, '#c3cbb9');
  rect(ctx, 164, 24, 27, 2, '#cad0bc');
  rect(ctx, 164, 42, 27, 2, '#cad0bc');
  for (const x of [66,78,169,181]) rect(ctx, x, 61, 4, 5, '#e7d4a6');
  polygon(ctx, [[0,126],[211,90],[426,48],[710,11],[748,40],[450,92],[232,139],[0,178]], '#8d9887');
  line(ctx, 0, 137, 740, 13, '#b0b79e', 2);
  line(ctx, 0, 153, 746, 29, '#56685e', 3);
  // Fabric is quiet and regular, with only a few lighter worn threads.
  for (let y = 154; y < 432; y += 7) {
    line(ctx, 0, y, 768, y - 111, y % 14 ? '#6a7a70' : '#6c7d71');
  }
  for (let x = -90; x < 820; x += 13) {
    line(ctx, x, 136, x + 70, 432, '#617267');
  }
  polygon(ctx, [[0,154],[84,139],[121,432],[0,432]], '#52665c');
  polygon(ctx, [[0,171],[39,164],[72,432],[0,432]], '#5a6d61');
  polygon(ctx, [[768,35],[700,51],[670,432],[768,432]], '#52655b');
  polygon(ctx, [[768,49],[738,58],[711,432],[768,432]], '#5e7063');
  line(ctx, 75, 143, 111, 432, '#929e87', 3);
  line(ctx, 692, 55, 660, 432, '#9aa38a', 3);
  for (let i = 0; i < 21; i++) {
    const y = 148 + i * 14;
    const x = 75 + (y - 143) * .125;
    line(ctx, x - 5, y, x + 5, y - 2, '#c3c1a0', 2);
    const rx = 692 - (y - 55) * .085;
    line(ctx, rx - 5, y - 43, rx + 4, y - 45, '#c4c2a1', 2);
  }
  polygon(ctx, [[107,384],[405,353],[666,368],[664,432],[112,432]], '#56695c');
  line(ctx, 112, 389, 665, 372, '#9da48a', 2);
  for (let x = 125; x < 660; x += 18) line(ctx, x, 385 - (x - 125) * .03, x + 7, 384 - (x - 125) * .03, '#c9c29d', 2);
  // A large, worn button close to the viewer gives the grain its scale.
  disc(ctx, 166, 185, 31, '#4b6056');
  disc(ctx, 165, 182, 29, '#9aa38c');
  disc(ctx, 165, 182, 24, '#7d8e7b');
  disc(ctx, 165, 182, 21, '#929e86');
  for (const [x,y] of [[157,175],[172,175],[157,189],[172,189]]) disc(ctx, x, y, 3, '#4d6456');
  line(ctx, 158, 175, 172, 189, '#d3c9a2', 2);
  line(ctx, 172, 175, 158, 189, '#c5bd98', 2);
  line(ctx, 146, 165, 156, 158, '#bac2a4', 2);
  // A folded wrapping cloth, still creased from a worker's bag.
  polygon(ctx, [[209,285],[282,260],[362,282],[383,343],[318,367],[222,344]], '#a3976d');
  polygon(ctx, [[209,285],[275,291],[319,367],[222,344]], '#8f8663');
  polygon(ctx, [[275,291],[282,260],[362,282],[383,343],[319,367]], '#b0a079');
  line(ctx, 282, 263, 276, 291, '#c1b18a');
  line(ctx, 276, 291, 319, 363, '#93815e');
  line(ctx, 282, 286, 359, 286, '#c2ad7c');
  line(ctx, 241, 324, 288, 347, '#a59a74');
  // The light sways rather than the target: the player never has to chase a
  // moving hit area while a bus bumps along.
  const sweep = Math.round(Math.sin(time * .22) * 31);
  ctx.globalAlpha = .18;
  polygon(ctx, [[333+sweep,60],[457+sweep,39],[703,432],[531,432]], '#f5d393');
  ctx.globalAlpha = .10;
  polygon(ctx, [[432+sweep,42],[520+sweep,27],[768,432],[691,432]], '#ffe1a1');
  ctx.globalAlpha = 1;
  drawWoodenCar(ctx, 563, 310, 1.55, focus);
  // Tiny threads escaping the seams; these are peripheral, not collectible.
  line(ctx, 107, 324, 122, 312, '#b8bb9a');
  line(ctx, 122, 312, 128, 318, '#b8bb9a');
  line(ctx, 669, 308, 656, 299, '#adb798');
  for (let i = 0; i < 14; i++) {
    const x = 180 + hash(i + 930) * 445 + Math.sin(time * .19 + i) * 6;
    const y = 115 + ((hash(i + 219) * 240 + time * (2 + hash(i) * 3)) % 240);
    ctx.globalAlpha = .2 + hash(i + 72) * .2;
    rect(ctx, x, y, 1, 1, '#d6c29a');
  }
  ctx.restore();
}

// Room geometry is the single source of truth shared with the game. The toy
// coordinates name its front axle, not its bounding box. At scale .38 its
// 13-pixel wheel reaches the cabinet surface at y=264 exactly.
export const ROOM_LAYOUT = Object.freeze({
  start: Object.freeze({ x: 192, y: 167 }),
  cruiseY: 248,
  floorY: 407,
  toy: Object.freeze({ x: 373, y: 259, scale: .38 }),
  hand: Object.freeze({ x: 456, y: 256 }),
});
const ROOM = Object.freeze({
  cabinet: Object.freeze({ x: 298, right: 398, top: 264, foot: 404 }),
  bed: Object.freeze({ left: 397, right: 742, foot: 404 }),
  lamp: Object.freeze({ x: 314, baseY: 264 }),
});

function windowFrame(ctx, time, settled) {
  // A smaller window belongs to the wall beside the bed, rather than making
  // the whole wall read as a distant room in a wide architectural shot.
  rect(ctx, 48, 43, 164, 183, '#bb9b74');
  rect(ctx, 54, 49, 152, 171, '#ddc49c');
  rect(ctx, 60, 55, 140, 159, '#a5afb0');
  rect(ctx, 60, 55, 140, 57, settled > .5 ? '#8d9ca2' : '#a5b3b5');
  rect(ctx, 60, 112, 140, 49, '#b9beb1');
  rect(ctx, 60, 161, 140, 53, '#d3c3aa');
  // Ordinary new apartment buildings beyond the low roofs of the town.
  rect(ctx, 72, 114, 26, 100, '#94a2a1');
  rect(ctx, 75, 110, 20, 4, '#9caaa7');
  rect(ctx, 132, 91, 28, 123, '#8f9f9f');
  rect(ctx, 136, 87, 20, 4, '#9ca9a7');
  rect(ctx, 174, 137, 20, 77, '#9caaa5');
  for (let y = 124; y < 199; y += 14) {
    line(ctx, 74, y, 96, y, '#acb6ac');
    rect(ctx, 77, y + 4, 4, 6, y > 165 ? '#dfca97' : '#bdc6b5');
    rect(ctx, 88, y + 4, 4, 6, '#bdc4b4');
  }
  for (let y = 102; y < 205; y += 15) {
    line(ctx, 134, y, 158, y, '#adb8ae');
    rect(ctx, 137, y + 4, 4, 6, y > 158 ? '#dfc796' : '#bec7b7');
    rect(ctx, 149, y + 4, 4, 6, y % 2 ? '#d9c397' : '#bfc7b5');
  }
  polygon(ctx, [[60,192],[83,182],[109,188],[136,178],[165,187],[184,179],[200,190],[200,214],[60,214]], '#93998d');
  rect(ctx, 68, 194, 43, 20, '#aaa994');
  rect(ctx, 77, 198, 8, 12, '#e3c78f');
  line(ctx, 60, 160, 200, 169, '#a4afa2');
  rect(ctx, 126, 54, 5, 161, '#bda17b');
  rect(ctx, 127, 55, 1, 158, '#e6cda5');
  rect(ctx, 58, 132, 144, 5, '#c4a881');
  rect(ctx, 58, 132, 144, 1, '#e9d2ad');
  rect(ctx, 54, 214, 152, 8, '#e5cda6');
  rect(ctx, 45, 222, 170, 6, '#c7a77e');
  rect(ctx, 43, 228, 174, 3, '#b79770');
  const sway = Math.round(Math.sin(time * .55) * 2 * (1 - settled));
  polygon(ctx, [[40,39],[77,39],[73,143],[79+sway,210],[68+sway,221],[40,216]], '#e9dfc6');
  rect(ctx, 47, 45, 6, 161, '#f5ecd5');
  polygon(ctx, [[61,42],[68,42],[65,165],[71+sway,216],[63+sway,219]], '#d6cbb2');
  line(ctx, 42, 209, 76+sway, 214, '#c6a58e', 2);
  polygon(ctx, [[185,40],[219,40],[219,216],[204,220],[198-sway,209],[202,137]], '#e6dbc1');
  polygon(ctx, [[207,44],[213,44],[213,209],[207,213],[204,143]], '#f3e9d0');
  line(ctx, 201-sway, 212, 217, 209, '#c1a088', 2);
  line(ctx, 35, 36, 224, 36, '#b89970', 3);
  rect(ctx, 32, 34, 7, 7, '#bea17a');
  rect(ctx, 223, 34, 7, 7, '#bea17a');
}

function bedsideLamp(ctx) {
  const { x, baseY } = ROOM.lamp;
  // The base rests on the same cabinet plane as the car's wheel bottoms.
  rect(ctx, x - 11, baseY - 4, 23, 4, '#b18a62');
  rect(ctx, x - 8, baseY - 5, 17, 2, '#d7b48b');
  rect(ctx, x - 2, baseY - 27, 4, 22, '#c2a079');
  polygon(ctx, [[x-10,baseY-49],[x+10,baseY-49],[x+17,baseY-30],[x-17,baseY-30]], '#d9b48a');
  polygon(ctx, [[x-9,baseY-48],[x-3,baseY-48],[x-8,baseY-32],[x-14,baseY-32]], '#f0d8ac');
  rect(ctx, x - 17, baseY - 30, 35, 3, '#f7dfae');
  rect(ctx, x - 6, baseY - 27, 12, 2, '#fff0c5');
  rect(ctx, x - 2, baseY - 52, 4, 3, '#bea07b');
}

function hangingMobile(ctx, time) {
  const shift = Math.sin(time * .32) * 1.3;
  line(ctx, 557, 65, 557, 86, '#bea480');
  line(ctx, 520, 89, 596, 89, '#c7ad87');
  line(ctx, 557, 86, 520, 89, '#c7ad87');
  line(ctx, 529, 90, 529 + shift, 115, '#c1ab88');
  line(ctx, 558, 90, 558 - shift, 105, '#c1ab88');
  line(ctx, 588, 90, 588 + shift, 121, '#c1ab88');
  polygon(ctx, [[529+shift,114],[532+shift,120],[539+shift,123],[533+shift,127],[534+shift,134],[529+shift,130],[524+shift,134],[525+shift,127],[519+shift,123],[526+shift,120]], '#d5b486');
  polygon(ctx, [[558-shift,106],[565-shift,113],[558-shift,120],[551-shift,113]], '#cfb69c');
  disc(ctx, 588 + shift, 130, 9, '#dfc694');
  disc(ctx, 593 + shift, 126, 8, '#ead9bc');
}

function bed(ctx, time, settled) {
  const { left, right, foot } = ROOM.bed;
  // A close bedside view: the cot now owns nearly half the frame, with a clear
  // head end beside the cabinet and a shared ground baseline at y=404.
  rect(ctx, left + 27, 154, right - left - 52, 12, '#c5a378');
  rect(ctx, left + 27, 151, 8, 168, '#caa97d');
  rect(ctx, right - 26, 151, 8, 180, '#bfa074');
  rect(ctx, left + 28, 153, right - left - 53, 2, '#e6c99c');
  for (let x = left + 49; x < right - 26; x += 25) rect(ctx, x, 166, 4, 97, '#d1b287');
  rect(ctx, left + 31, 166, right - left - 61, 3, '#ddc198');
  polygon(ctx, [[left+3,239],[left+31,212],[right-23,212],[right-3,240],[right-3,338],[left+3,338]], '#e8d9b9');
  polygon(ctx, [[left+11,239],[left+34,219],[right-28,219],[right-10,242],[right-10,330],[left+11,330]], '#f5ebd3');
  // A soft pillow and a lightly folded cotton blanket. Their scale belongs
  // to a newborn rather than to the small wooden object on the side table.
  polygon(ctx, [[427,236],[456,218],[508,222],[526,247],[507,267],[439,261]], '#fff4dc');
  line(ctx, 437, 254, 506, 258, '#dfd1b2');
  polygon(ctx, [[501,242],[548,231],[685,239],[723,264],[728,324],[498,322],[488,275]], '#e8d9bb');
  polygon(ctx, [[512,248],[553,238],[680,246],[714,267],[719,315],[507,314],[498,277]], '#f4e9d1');
  line(ctx, 510, 309, 716, 314, '#c89e83', 4);
  line(ctx, 710, 265, 719, 310, '#dbb69c', 3);
  for (const [x,y] of [[544,264],[582,254],[630,270],[690,261],[564,292],[655,296]]) {
    rect(ctx, x, y, 7, 7, '#d9b99b');
    rect(ctx, x + 1, y + 1, 5, 5, '#e6cdb0');
  }
  line(ctx, 526, 288, 697, 299, '#e1d1b1');
  line(ctx, 562, 243, 577, 307, '#eadbc0');
  line(ctx, 647, 247, 660, 311, '#eadbc0');
  // A tucked cotton collar joins the little round face to the blanket. The
  // sleeping face turns slightly toward us, with no dark adult hair silhouette.
  polygon(ctx, [[489,247],[501,246],[512,254],[507,268],[489,262],[484,255]], '#eee1c6');
  line(ctx, 493, 254, 506, 261, '#fff0d7');
  disc(ctx, 463, 240, 3, '#e7c4a5');
  disc(ctx, 495, 243, 3, '#e7c4a5');
  disc(ctx, 479, 239, 17, '#ebc9a8');
  disc(ctx, 477, 237, 15, '#f2d6b7');
  disc(ctx, 469, 244, 6, '#f0d1b1');
  disc(ctx, 488, 245, 6, '#efd0af');
  // A few pale curled pixels of newborn hair leave the forehead soft and open.
  rect(ctx, 474, 224, 4, 1, '#d6b995');
  rect(ctx, 478, 225, 3, 1, '#d6b995');
  rect(ctx, 480, 226, 1, 2, '#d6b995');
  rect(ctx, 478, 227, 2, 1, '#d6b995');
  rect(ctx, 486, 227, 2, 1, '#dfc4a0');
  // Two tiny closed-eye arcs, a barely suggested nose, and relaxed mouth.
  rect(ctx, 469, 238, 2, 1, '#c2a080');
  rect(ctx, 471, 239, 3, 1, '#bd9a7b');
  rect(ctx, 474, 238, 2, 1, '#c2a080');
  rect(ctx, 482, 240, 2, 1, '#c2a080');
  rect(ctx, 484, 241, 3, 1, '#bd9a7b');
  rect(ctx, 487, 240, 2, 1, '#c2a080');
  rect(ctx, 479, 243, 2, 2, '#e6bea0');
  rect(ctx, 468, 244, 4, 2, '#e9bca9');
  rect(ctx, 487, 246, 4, 2, '#e8baa6');
  rect(ctx, 478, 249, 3, 1, '#cba38a');
  rect(ctx, 479, 250, 2, 1, '#e2b79d');
  const { x: hx, y: hy } = ROOM_LAYOUT.hand;
  const retract = Math.round(clamp(settled, 0, 1) * 12);
  const reach = Math.round(Math.sin(time * .55) * 2 * (1 - settled));
  const handX = hx + retract + reach;
  const open = Math.round((Math.sin(time * .6) + 1) * .5 * (1 - settled));
  polygon(ctx, [[498,259],[485,262],[handX+7,hy],[handX,hy+3],[handX+7,hy+6],[484,269],[500,267]], '#edccaa');
  disc(ctx, handX, hy + 1, 5, '#f1d4b3');
  rect(ctx, handX - 6, hy - 1, 3, 2, '#f2d6b5');
  rect(ctx, handX - 3, hy - 4 - open, 2, 4 + open, '#f2d6b5');
  rect(ctx, handX + 1, hy - 4, 2, 3, '#f2d6b5');
  rect(ctx, handX + 3, hy + 2, 2, 2, '#e7bf9f');
  // Near-side bars overlap the mattress edge, so this reads as a cot rather
  // than a raised platform. They do not cross the child's reaching hand.
  rect(ctx, left, 283, 8, 89, '#c6a276');
  rect(ctx, right - 8, 280, 8, 92, '#bb986d');
  rect(ctx, left, 286, right - left, 11, '#d1b183');
  rect(ctx, left, 285, right - left, 2, '#ebcfa3');
  rect(ctx, left, 297, right - left, 2, '#b79165');
  for (let x = left + 24; x < right - 8; x += 26) rect(ctx, x, 299, 5, 62, '#c9a87a');
  rect(ctx, left, 360, right - left, 12, '#bd976a');
  rect(ctx, left + 3, 360, right - left - 6, 2, '#d7b68a');
  rect(ctx, left + 6, 372, 10, foot - 372, '#b18a60');
  rect(ctx, right - 17, 372, 10, foot - 372, '#b18a60');
  rect(ctx, left + 6, foot - 2, 11, 3, '#a8835b');
  rect(ctx, right - 17, foot - 2, 11, 3, '#a8835b');
}

function bedsideCabinet(ctx, settled) {
  const { x, right, top, foot } = ROOM.cabinet;
  const w = right - x;
  rect(ctx, x + 3, foot - 1, w - 5, 4, 'rgba(104,78,51,.13)');
  // The rear edge is only eight pixels behind the front; both objects are
  // placed on this one top, not pasted in front of the bed at different scales.
  polygon(ctx, [[x,top],[x+6,top-8],[right-6,top-8],[right,top]], '#e1c29a');
  rect(ctx, x, top, w, 6, '#d2ae80');
  rect(ctx, x + 4, top + 6, w - 8, foot - top - 16, '#c5a075');
  rect(ctx, x + 9, top + 12, w - 18, 39, '#d0ae83');
  rect(ctx, x + 10, top + 50, w - 20, 2, '#b99368');
  rect(ctx, x + 42, top + 23, 16, 4, '#b18a60');
  rect(ctx, x + 43, top + 23, 14, 1, '#e4c79f');
  rect(ctx, x + 9, top + 58, w - 18, 42, '#cba77b');
  line(ctx, x + 15, top + 67, right - 17, top + 67, '#d7b88f');
  rect(ctx, x + 5, foot - 10, 8, 10, '#af875e');
  rect(ctx, right - 13, foot - 10, 8, 10, '#af875e');
  bedsideLamp(ctx);
  const toy = ROOM_LAYOUT.toy;
  rect(ctx, toy.x - 6, top, 12, 1, '#b59a76');
  rect(ctx, toy.x - 70 * toy.scale - 5, top, 10, 1, '#b59a76');
  drawWoodenCar(ctx, toy.x, toy.y, toy.scale, settled);
}

function foldedClothes(ctx) {
  // A small basket below the window keeps the left side domestic and close,
  // without introducing another large table into the bedside composition.
  polygon(ctx, [[91,344],[174,344],[168,391],[97,391]], '#bfa98d');
  rect(ctx, 89, 342, 87, 6, '#dbcaab');
  for (let x = 103; x < 167; x += 10) line(ctx, x, 351, x - 1, 386, '#d1bea1');
  for (let y = 356; y < 388; y += 9) line(ctx, 98, y, 169, y, '#b29a7c');
  rect(ctx, 103, 331, 59, 11, '#e9dfc7');
  rect(ctx, 104, 330, 58, 3, '#f5ead3');
  line(ctx, 109, 338, 157, 338, '#d0c1a4');
  rect(ctx, 114, 322, 38, 8, '#c9ada3');
  rect(ctx, 115, 321, 37, 3, '#dec4b5');
}

export function drawRoom(ctx, { width = 768, height = 432, time = 0, settled = 0 } = {}) {
  settled = clamp(settled, 0, 1);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.scale(width / 768, height / 432);
  // Close framing and a high skirting line leave very little unoccupied
  // floor. The light, the cot and its one side cabinet are the whole room.
  rect(ctx, 0, 0, 768, 432, '#ead8b8');
  rect(ctx, 0, 0, 768, 27, '#e1cbaa');
  rect(ctx, 0, 27, 768, 190, '#ecdcbd');
  rect(ctx, 0, 217, 768, 121, '#e5cfaf');
  rect(ctx, 0, 338, 768, 7, '#c6a67f');
  rect(ctx, 0, 345, 768, 87, '#bc9b75');
  rect(ctx, 0, 345, 768, 2, '#d4b58e');
  for (let x = -100; x < 890; x += 102) line(ctx, 384 + (x - 384) * .82, 347, x, 432, '#ae8d68');
  for (const y of [373,412]) line(ctx, 0, y, 768, y, '#c9aa83');
  polygon(ctx, [[238,383],[729,383],[765,429],[208,429]], '#d2b198');
  polygon(ctx, [[244,388],[723,388],[749,423],[222,423]], '#e0c4a9');
  for (let y = 393; y < 422; y += 7) line(ctx, 236 - (y - 393) * .4, y, 735 + (y - 393) * .3, y, '#d8bda2');
  windowFrame(ctx, time, settled);
  // A single small clock fits between window and bed; the former dining
  // table, doorway and broad empty floor have deliberately left the frame.
  disc(ctx, 287, 84, 17, '#bea07b');
  disc(ctx, 287, 83, 14, '#f6ecd3');
  for (const [x,y] of [[287,72],[298,83],[287,94],[276,83]]) rect(ctx, x, y, 1, 2, '#bda37f');
  line(ctx, 287, 83, 280, 81, '#a38663');
  line(ctx, 287, 83, 290, 75, '#a38663');
  rect(ctx, 286, 82, 2, 2, '#ac8d68');
  // The evening beam follows the nearby window to the bedside, not across
  // a cavernous hall. All light patches retain square, pixel-level edges.
  ctx.globalAlpha = .095 * (1 - settled * .4);
  polygon(ctx, [[110,135],[181,132],[423,308],[302,322]], '#fff1cc');
  ctx.globalAlpha = .045 * (1 - settled * .35);
  polygon(ctx, [[78,175],[132,166],[331,313],[222,338]], '#fff4dd');
  // A compact warm pool belongs to the actual lamp on the cabinet.
  const lx = ROOM.lamp.x, ly = ROOM.lamp.baseY - 29;
  ctx.globalAlpha = .045;
  polygon(ctx, [[lx-108,ly-42],[lx-66,ly-105],[lx+28,ly-115],[lx+119,ly-49],[lx+140,ly+54],[lx+80,ly+113],[lx-24,ly+118],[lx-108,ly+54]], '#ffc978');
  ctx.globalAlpha = .07;
  polygon(ctx, [[lx-67,ly-28],[lx-42,ly-70],[lx+23,ly-78],[lx+80,ly-29],[lx+92,ly+39],[lx+48,ly+76],[lx-21,ly+79],[lx-67,ly+36]], '#ffd58f');
  ctx.globalAlpha = .09;
  polygon(ctx, [[lx-37,ly-17],[lx-20,ly-41],[lx+15,ly-43],[lx+47,ly-14],[lx+48,ly+24],[lx+24,ly+46],[lx-14,ly+45],[lx-37,ly+21]], '#ffdfa7');
  ctx.globalAlpha = 1;
  hangingMobile(ctx, time);
  bed(ctx, time, settled);
  foldedClothes(ctx);
  bedsideCabinet(ctx, settled);
  if (settled > 0) {
    ctx.globalAlpha = settled * .02;
    rect(ctx, 0, 0, 768, 432, '#bd8b55');
  }
  ctx.globalAlpha = .19;
  for (let i = 0; i < 14; i++) {
    const x = 128 + hash(i + 29) * 320;
    const y = 156 + ((hash(i + 31) * 138 + time * (1 + hash(i))) % 138);
    rect(ctx, x + Math.sin(time * .21 + i) * 2, y, 1, 1, '#fff2d6');
  }
  ctx.restore();
}
