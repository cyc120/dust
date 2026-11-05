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
  rect(ctx, -94, 13, 136, 4, 'rgba(52,39,27,.23)');
  polygon(ctx, [[-94,-29],[-69,-40],[18,-39],[37,-25],[37,-9],[-94,-9]], '#b98b55');
  polygon(ctx, [[-94,-29],[-69,-40],[18,-39],[36,-25],[9,-24],[-15,-29]], '#e0bc80');
  rect(ctx, -92, -26, 129, 16, '#c89b60');
  polygon(ctx, [[-69,-40],[-61,-56],[-25,-56],[-12,-38]], '#c79c62');
  polygon(ctx, [[-61,-56],[-55,-59],[-22,-59],[-25,-56]], '#ebc88b');
  rect(ctx, -54, -52, 19, 11, '#715943');
  rect(ctx, -52, -50, 15, 2, '#987a52');
  line(ctx, -68, -38, -14, -38, '#9c7247');
  line(ctx, -13, -39, -13, -13, '#aa7d4c');
  woodGrain(ctx, -88, -23, 119, 11, 19);
  rect(ctx, 26, -22, 8, 3, '#e8c889');
  // Two wooden offcuts became wheels; the rear one is deliberately a pixel
  // smaller. The small, dark axle hole is a safe place for the grain to rest.
  disc(ctx, -70, 0, 12, '#725438');
  disc(ctx, -70, -1, 9, '#ba8d57');
  disc(ctx, -71, -2, 6, '#cfa26c');
  line(ctx, -75, -5, -65, 4, '#a97d4d');
  disc(ctx, -70, 0, 2, '#715135');
  disc(ctx, 0, 0, 13, '#705236');
  disc(ctx, 0, -1, 10, '#bb8e58');
  disc(ctx, -1, -2, 7, '#d3a66c');
  line(ctx, -6, -5, 7, 4, '#aa7d4c');
  rect(ctx, -2, -1, 4, 3, '#684b32');
  rect(ctx, -91, -15, 6, 3, '#a67448');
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
  rect(ctx, 0, 0, 768, 432, '#495652');
  // The pocket's opening is a strip of the outside world far overhead.
  polygon(ctx, [[0,0],[768,0],[650,31],[426,71],[174,119],[0,148]], '#baa17d');
  polygon(ctx, [[0,0],[768,0],[715,14],[501,45],[180,103],[0,130]], '#d7bb8f');
  polygon(ctx, [[0,126],[211,90],[426,48],[710,11],[748,40],[450,92],[232,139],[0,178]], '#6e7770');
  line(ctx, 0, 137, 740, 13, '#899180', 2);
  line(ctx, 0, 153, 746, 29, '#3d4946', 3);
  // Fabric is quiet and regular, with only a few lighter worn threads.
  for (let y = 154; y < 432; y += 7) {
    line(ctx, 0, y, 768, y - 111, y % 14 ? '#4b5853' : '#4d5b55');
  }
  for (let x = -90; x < 820; x += 13) {
    line(ctx, x, 136, x + 70, 432, '#46524f');
  }
  polygon(ctx, [[0,154],[84,139],[121,432],[0,432]], '#3c4947');
  polygon(ctx, [[768,35],[700,51],[670,432],[768,432]], '#3d4946');
  line(ctx, 75, 143, 111, 432, '#637068', 3);
  line(ctx, 692, 55, 660, 432, '#6b766b', 3);
  for (let i = 0; i < 21; i++) {
    const y = 148 + i * 14;
    const x = 75 + (y - 143) * .125;
    line(ctx, x - 5, y, x + 5, y - 2, '#a8ab8d', 2);
    const rx = 692 - (y - 55) * .085;
    line(ctx, rx - 5, y - 43, rx + 4, y - 45, '#a7a98c', 2);
  }
  polygon(ctx, [[107,384],[405,353],[666,368],[664,432],[112,432]], '#3d4944');
  line(ctx, 112, 389, 665, 372, '#747a66', 2);
  for (let x = 125; x < 660; x += 18) line(ctx, x, 385 - (x - 125) * .03, x + 7, 384 - (x - 125) * .03, '#b0aa83', 2);
  // A large, worn button close to the viewer gives the grain its scale.
  disc(ctx, 166, 185, 31, '#303e3d');
  disc(ctx, 165, 182, 29, '#6c7568');
  disc(ctx, 165, 182, 24, '#626e63');
  disc(ctx, 165, 182, 21, '#747b69');
  for (const [x,y] of [[157,175],[172,175],[157,189],[172,189]]) disc(ctx, x, y, 3, '#354541');
  line(ctx, 158, 175, 172, 189, '#b5b08b', 2);
  line(ctx, 172, 175, 158, 189, '#a8a586', 2);
  line(ctx, 146, 165, 156, 158, '#8d947c', 2);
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
  ctx.globalAlpha = .11;
  polygon(ctx, [[333+sweep,60],[457+sweep,39],[703,432],[531,432]], '#f5d393');
  ctx.globalAlpha = .055;
  polygon(ctx, [[432+sweep,42],[520+sweep,27],[768,432],[691,432]], '#ffe1a1');
  ctx.globalAlpha = 1;
  drawWoodenCar(ctx, 563, 310, 1.55, focus);
  // Tiny threads escaping the seams; these are peripheral, not collectible.
  line(ctx, 107, 324, 122, 312, '#969a7e');
  line(ctx, 122, 312, 128, 318, '#969a7e');
  line(ctx, 669, 308, 656, 299, '#919780');
  for (let i = 0; i < 14; i++) {
    const x = 180 + hash(i + 930) * 445 + Math.sin(time * .19 + i) * 6;
    const y = 115 + ((hash(i + 219) * 240 + time * (2 + hash(i) * 3)) % 240);
    ctx.globalAlpha = .2 + hash(i + 72) * .2;
    rect(ctx, x, y, 1, 1, '#d6c29a');
  }
  ctx.restore();
}

function windowFrame(ctx, time, settled) {
  rect(ctx, 73, 74, 182, 203, '#876d51');
  rect(ctx, 79, 80, 170, 190, '#d3b17e');
  rect(ctx, 85, 86, 158, 178, '#d8b284');
  const sky = settled > .5 ? '#a68a76' : '#cfa47e';
  rect(ctx, 85, 86, 158, 178, sky);
  polygon(ctx, [[85,206],[122,196],[149,203],[182,190],[208,197],[243,185],[243,264],[85,264]], '#ab8870');
  polygon(ctx, [[85,235],[114,224],[160,230],[192,215],[243,223],[243,264],[85,264]], '#9d7d67');
  // A distant roof and power line keep the same small town beyond the glass.
  rect(ctx, 104, 218, 59, 46, '#92745e');
  polygon(ctx, [[98,219],[131,205],[168,219]], '#7f6857');
  rect(ctx, 116, 235, 12, 15, '#d7b983');
  line(ctx, 85, 165, 243, 176, '#9c826c');
  line(ctx, 210, 152, 210, 264, '#8a735e', 2);
  rect(ctx, 161, 84, 6, 181, '#8b7152');
  rect(ctx, 83, 174, 161, 5, '#967b58');
  rect(ctx, 79, 264, 170, 9, '#d4b583');
  rect(ctx, 74, 273, 184, 7, '#a27d55');
  rect(ctx, 72, 280, 188, 4, '#826646');
  // The left curtain is a few uneven vertical folds, not a flat rectangle.
  const sway = Math.round(Math.sin(time * .55) * 2 * (1 - settled));
  polygon(ctx, [[62,70],[102,70],[100,187],[106+sway,259],[93+sway,271],[62,266]], '#c9bd9e');
  rect(ctx, 70, 77, 6, 181, '#d9cdb0');
  polygon(ctx, [[83,74],[91,74],[88,207],[94+sway,266],[85+sway,269]], '#b5aa8f');
  line(ctx, 57, 67, 260, 67, '#7f664c', 3);
  rect(ctx, 54, 65, 8, 7, '#806449');
  rect(ctx, 259, 65, 7, 7, '#806449');
}

function table(ctx) {
  rect(ctx, 276, 259, 115, 9, '#99714d');
  rect(ctx, 280, 268, 107, 5, '#715439');
  rect(ctx, 286, 272, 6, 70, '#7f6042');
  rect(ctx, 376, 272, 6, 70, '#7f6042');
  rect(ctx, 286, 305, 96, 4, '#94704a');
  rect(ctx, 301, 234, 14, 24, '#dad0b4');
  rect(ctx, 303, 236, 10, 6, '#b7b69e');
  rect(ctx, 314, 239, 5, 13, '#d5c9ac');
  rect(ctx, 315, 242, 2, 7, '#a48660');
  rect(ctx, 300, 233, 16, 2, '#e5d7b5');
  // A chipped enamel bowl, the evening meal already cleared away.
  polygon(ctx, [[338,245],[369,245],[365,257],[344,257]], '#c8c4aa');
  rect(ctx, 337, 243, 33, 4, '#e0d7ba');
  rect(ctx, 339, 243, 29, 1, '#7a8a82');
  rect(ctx, 340, 245, 3, 2, '#838d7d');
  line(ctx, 346, 239, 366, 230, '#866145');
}

function bed(ctx, time, settled) {
  // Rear rail, headboard and a small quilt with old, lightly faded checks.
  rect(ctx, 589, 193, 121, 11, '#92704c');
  rect(ctx, 594, 203, 7, 84, '#a17a51');
  rect(ctx, 701, 202, 8, 102, '#8b6747');
  for (let x = 613; x < 701; x += 20) rect(ctx, x, 204, 4, 66, '#a27e56');
  rect(ctx, 601, 206, 99, 4, '#b38e61');
  polygon(ctx, [[579,253],[665,227],[726,252],[726,309],[570,309]], '#ded1ac');
  polygon(ctx, [[592,247],[626,234],[651,237],[637,255],[594,264]], '#ede2c2');
  polygon(ctx, [[636,253],[668,241],[719,255],[724,302],[612,301],[611,272]], '#a9b6a1');
  polygon(ctx, [[646,257],[669,249],[710,260],[712,298],[622,298],[622,275]], '#b6bca3');
  for (let x = 636; x < 711; x += 17) line(ctx, x, 259, x + 5, 298, '#9ea78e');
  for (let y = 269; y < 300; y += 12) line(ctx, 628, y, 713, y + 1, '#c5c9ae');
  // Only a little cheek and a hand emerge from the blanket. No portrait, name,
  // or imposed identity: the player meets an ordinary small human being.
  disc(ctx, 634, 249, 10, '#d8b28a');
  polygon(ctx, [[627,241],[632,238],[639,240],[643,244],[644,250],[638,247],[635,244]], '#b79273');
  rect(ctx, 627, 246, 2, 1, '#94755d');
  const retract = Math.round(clamp(settled, 0, 1) * 9);
  const reach = Math.round(Math.sin(time * .55) * 2 * (1 - settled));
  polygon(ctx, [[627,260],[619,258],[615+retract,255],[610+retract+reach,254],[607+retract+reach,257],[611+retract,261],[619,265],[628,265]], '#d7b28c');
  line(ctx, 608+retract+reach, 257, 604+retract+reach, 252, '#deb992');
  line(ctx, 610+retract+reach, 255, 609+retract+reach, 250, '#e1bd95');
  line(ctx, 613+retract+reach, 255, 614+retract+reach, 251, '#ddb78f');
  rect(ctx, 565, 303, 164, 10, '#9a754e');
  rect(ctx, 572, 313, 8, 56, '#886444');
  rect(ctx, 717, 313, 8, 56, '#886444');
  rect(ctx, 568, 316, 156, 5, '#b18a5b');
  // The near rail leaves enough space to see the gesture through it.
  rect(ctx, 562, 281, 7, 40, '#9a754f');
  rect(ctx, 725, 276, 7, 45, '#8a6746');
  rect(ctx, 562, 285, 169, 7, '#ba9466');
  rect(ctx, 562, 292, 169, 2, '#866143');
  for (let x = 579; x < 723; x += 20) rect(ctx, x, 294, 4, 11, '#aa8257');
}

export function drawRoom(ctx, { width = 768, height = 432, time = 0, settled = 0 } = {}) {
  settled = clamp(settled, 0, 1);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.scale(width / 768, height / 432);
  rect(ctx, 0, 0, 768, 432, '#b39a77');
  // Upper plaster is slightly sun-faded. Small repairs remain visible.
  rect(ctx, 0, 0, 768, 50, '#b9a181');
  rect(ctx, 0, 50, 768, 159, '#bea783');
  rect(ctx, 0, 209, 768, 97, '#b49a77');
  rect(ctx, 0, 306, 768, 8, '#8b7052');
  rect(ctx, 0, 314, 768, 118, '#95724f');
  rect(ctx, 0, 314, 768, 3, '#ba9467');
  for (let x = -140; x < 900; x += 97) line(ctx, 384 + (x - 384) * .77, 315, x, 432, '#816143');
  for (const y of [338,370,411]) line(ctx, 0, y, 768, y, '#a27c54');
  for (let i = 0; i < 28; i++) {
    const x = hash(i + 319) * 768, y = 324 + hash(i + 181) * 105;
    line(ctx, x, y, x + 8 + hash(i) * 27, y, '#a27b52');
  }
  rect(ctx, 468, 110, 39, 3, '#b39b79');
  rect(ctx, 475, 113, 22, 2, '#b7a07d');
  line(ctx, 529, 47, 542, 43, '#aa906e');
  line(ctx, 542, 43, 550, 45, '#aa906e');
  // A wall clock without legible numbers. The hands remain ordinary and small.
  disc(ctx, 374, 105, 23, '#8b6b4b');
  disc(ctx, 374, 104, 20, '#d7c5a1');
  disc(ctx, 374, 104, 17, '#dac9a6');
  for (const [x,y] of [[374,88],[390,104],[374,120],[358,104]]) rect(ctx, x-1, y-1, 2, 2, '#977f5e');
  line(ctx, 374, 104, 365, 101, '#7b654b', 2);
  line(ctx, 374, 104, 378, 92, '#7b654b');
  rect(ctx, 373, 103, 3, 3, '#80674b');
  // A towel on a single nail and a plain doorway, both used rather than staged.
  rect(ctx, 455, 176, 18, 53, '#c2b89a');
  rect(ctx, 457, 180, 3, 46, '#d1c7a7');
  rect(ctx, 469, 179, 3, 47, '#a99f84');
  rect(ctx, 454, 226, 21, 3, '#b5a989');
  rect(ctx, 462, 171, 3, 4, '#795e44');
  rect(ctx, 734, 88, 34, 228, '#84684d');
  rect(ctx, 741, 95, 27, 221, '#685440');
  rect(ctx, 740, 95, 3, 220, '#a48760');
  rect(ctx, 745, 208, 3, 5, '#b39b6e');
  polygon(ctx, [[711,351],[728,350],[736,358],[733,363],[711,361]], '#5f6153');
  polygon(ctx, [[736,365],[753,364],[759,372],[757,377],[735,375]], '#676657');
  rect(ctx, 714, 352, 12, 3, '#8e8d71');
  rect(ctx, 738, 366, 12, 3, '#969277');
  windowFrame(ctx, time, settled);
  // The evening beam is several translucent pixel polygons with square,
  // lightly broken edges. It reaches the little car, not the whole room.
  ctx.globalAlpha = .12 * (1 - settled * .45);
  polygon(ctx, [[115,183],[206,173],[579,337],[441,350]], '#ffe1a0');
  ctx.globalAlpha = .07 * (1 - settled * .35);
  polygon(ctx, [[98,210],[176,193],[501,345],[370,365]], '#ffe5a7');
  ctx.globalAlpha = 1;
  table(ctx);
  bed(ctx, time, settled);
  // A low wooden box doubles as the bedside table. Our dust has seen the toy
  // before; its front axle remains exactly (520,323).
  rect(ctx, 415, 336, 139, 9, '#b28b5c');
  rect(ctx, 420, 345, 129, 51, '#936a45');
  rect(ctx, 424, 350, 121, 39, '#a77c4e');
  rect(ctx, 424, 388, 121, 3, '#815c3d');
  rect(ctx, 478, 353, 12, 4, '#73523a');
  woodGrain(ctx, 429, 361, 110, 22, 67, '#9c7249', '#b58a58');
  drawWoodenCar(ctx, 520, 323, 1, settled);
  // Outside grows quieter while the room keeps its warm light. The final
  // state is still a living room, not a fade to black.
  if (settled > 0) {
    ctx.globalAlpha = settled * .055;
    rect(ctx, 0, 0, 768, 432, '#754f32');
  }
  ctx.globalAlpha = .19;
  for (let i = 0; i < 18; i++) {
    const x = 144 + hash(i + 29) * 405;
    const y = 187 + ((hash(i + 31) * 115 + time * (1 + hash(i))) % 115);
    rect(ctx, x + Math.sin(time * .21 + i) * 2, y, 1, 1, '#f3dab0');
  }
  ctx.restore();
}
