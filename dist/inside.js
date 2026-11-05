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

function windowFrame(ctx, time, settled) {
  rect(ctx, 73, 74, 182, 203, '#b59469');
  rect(ctx, 79, 80, 170, 190, '#d8bb8c');
  rect(ctx, 85, 86, 158, 178, '#a4ada9');
  rect(ctx, 85, 86, 158, 65, settled > .5 ? '#8f9b9e' : '#a8b3b1');
  rect(ctx, 85, 151, 158, 52, settled > .5 ? '#abb1a6' : '#c1b9a4');
  rect(ctx, 85, 203, 158, 61, '#d4bda0');
  // A few newer buildings rise beyond the town's low tiled roofs. Their
  // evening windows are tiny warm squares in the cool air outside.
  rect(ctx, 96, 157, 29, 83, '#8e9b9a');
  rect(ctx, 99, 153, 23, 5, '#96a4a0');
  rect(ctx, 166, 128, 30, 117, '#95a2a1');
  rect(ctx, 170, 124, 22, 5, '#9da9a6');
  rect(ctx, 208, 178, 24, 68, '#9aaba6');
  for (let y = 169; y < 232; y += 14) {
    line(ctx, 98, y, 122, y, '#a8b1a8');
    if (y < 215) rect(ctx, 101, y + 4, 4, 6, '#c9c6ab');
    if (y > 187) rect(ctx, 115, y + 4, 4, 6, '#e5c98e');
  }
  for (let y = 139; y < 231; y += 15) {
    line(ctx, 168, y, 194, y, '#adb7ac');
    rect(ctx, 172, y + 4, 4, 6, (y % 2) ? '#d9c397' : '#bfc5b2');
    rect(ctx, 184, y + 4, 4, 6, y > 185 ? '#e0c58f' : '#b7c1b3');
  }
  polygon(ctx, [[85,236],[108,223],[142,229],[168,215],[200,224],[219,215],[243,227],[243,264],[85,264]], '#929487');
  polygon(ctx, [[95,239],[119,226],[147,239]], '#7c8981');
  rect(ctx, 102, 239, 39, 25, '#a8a793');
  rect(ctx, 111, 245, 9, 12, '#e4c58d');
  line(ctx, 85, 201, 243, 209, '#98a497');
  rect(ctx, 161, 84, 6, 181, '#bb9e75');
  rect(ctx, 163, 85, 2, 178, '#e0c399');
  rect(ctx, 83, 174, 161, 5, '#c3a77c');
  rect(ctx, 84, 174, 160, 1, '#e9cfaa');
  rect(ctx, 79, 264, 170, 9, '#e5cc9e');
  rect(ctx, 74, 273, 184, 7, '#c8a477');
  rect(ctx, 72, 280, 188, 4, '#b39166');
  // Clean muslin curtains, lightly gathered. Their small terracotta hems
  // share a colour with the baby's quilt, without looking like a matched set.
  const sway = Math.round(Math.sin(time * .55) * 2 * (1 - settled));
  polygon(ctx, [[62,70],[106,70],[102,181],[110+sway,259],[97+sway,271],[62,266]], '#e9ddbe');
  rect(ctx, 70, 77, 7, 180, '#f4e9cd');
  polygon(ctx, [[86,74],[94,74],[92,207],[100+sway,266],[90+sway,269]], '#d6c9a9');
  line(ctx, 64, 259, 104+sway, 264, '#c49d80', 3);
  polygon(ctx, [[224,71],[259,71],[259,264],[243,269],[236-sway,258],[241,180]], '#e5d7b7');
  polygon(ctx, [[244,76],[250,76],[251,257],[245,261],[242,185]], '#f2e6c9');
  line(ctx, 240-sway, 260, 257, 257, '#bd967b', 3);
  line(ctx, 57, 67, 264, 67, '#b08d62', 3);
  rect(ctx, 54, 65, 8, 7, '#bc986a');
  rect(ctx, 263, 65, 7, 7, '#bc986a');
}

function table(ctx) {
  rect(ctx, 276, 268, 113, 8, '#c6a071');
  rect(ctx, 280, 276, 105, 4, '#ac8359');
  rect(ctx, 286, 280, 6, 64, '#b48b61');
  rect(ctx, 376, 280, 6, 64, '#b48b61');
  rect(ctx, 286, 315, 96, 3, '#bf9568');
  rect(ctx, 301, 244, 14, 24, '#f2e8cf');
  rect(ctx, 303, 247, 10, 5, '#d0cdb6');
  rect(ctx, 314, 249, 5, 12, '#e9dcc0');
  rect(ctx, 315, 252, 2, 6, '#bfaa85');
  rect(ctx, 300, 243, 16, 2, '#fff0d7');
  polygon(ctx, [[338,255],[369,255],[365,267],[344,267]], '#d5d9c7');
  rect(ctx, 337, 253, 33, 4, '#f3edda');
  rect(ctx, 339, 253, 29, 1, '#97aaa1');
  line(ctx, 346, 249, 366, 240, '#a77c55');
  // A folded washcloth sits ready beside the water.
  rect(ctx, 322, 263, 11, 5, '#d8b29a');
  rect(ctx, 322, 262, 12, 2, '#efd5ba');
}

function bedsideLamp(ctx) {
  // One modest wall shelf, one lamp: its pooled light is the room's warm
  // counterpoint to the blue evening outside the window.
  rect(ctx, 510, 235, 60, 5, '#bd9668');
  rect(ctx, 516, 240, 5, 11, '#c6a478');
  rect(ctx, 558, 240, 4, 11, '#c6a478');
  line(ctx, 520, 249, 529, 241, '#b99469', 2);
  rect(ctx, 536, 230, 16, 4, '#b28a60');
  rect(ctx, 542, 215, 4, 15, '#bf9768');
  polygon(ctx, [[532,194],[555,194],[565,217],[522,217]], '#d8ac78');
  polygon(ctx, [[534,195],[541,195],[536,215],[526,215]], '#eed09a');
  rect(ctx, 522, 216, 43, 3, '#f7dca1');
  rect(ctx, 538, 218, 12, 2, '#ffe9b7');
  rect(ctx, 542, 191, 4, 3, '#b79064');
  line(ctx, 551, 228, 558, 231, '#c8ae84');
}

function hangingMobile(ctx, time) {
  const shift = Math.sin(time * .32) * 1.4;
  line(ctx, 648, 139, 648, 158, '#bb9a72');
  line(ctx, 616, 160, 681, 160, '#c8aa7d');
  line(ctx, 648, 158, 616, 160, '#c8aa7d');
  line(ctx, 624, 161, 624 + shift, 181, '#bda47e');
  line(ctx, 650, 161, 650 - shift, 174, '#bda47e');
  line(ctx, 674, 161, 674 + shift, 184, '#bda47e');
  polygon(ctx, [[624+shift,180],[627+shift,186],[633+shift,188],[628+shift,191],[629+shift,198],[624+shift,194],[619+shift,198],[620+shift,191],[615+shift,188],[621+shift,186]], '#d3aa75');
  polygon(ctx, [[650-shift,174],[657-shift,181],[650-shift,188],[643-shift,181]], '#c9ab8e');
  disc(ctx, 674 + shift, 192, 8, '#debf87');
  disc(ctx, 678 + shift, 188, 7, '#ead7b7');
}

function bed(ctx, time, settled) {
  rect(ctx, 589, 193, 121, 11, '#c49d6e');
  rect(ctx, 594, 203, 7, 84, '#cba778');
  rect(ctx, 701, 202, 8, 102, '#b99064');
  for (let x = 613; x < 701; x += 20) rect(ctx, x, 204, 4, 66, '#d3b184');
  rect(ctx, 601, 206, 99, 3, '#e1c295');
  polygon(ctx, [[579,253],[665,227],[726,252],[726,309],[570,309]], '#f2e6c9');
  polygon(ctx, [[590,247],[623,232],[651,236],[639,257],[594,265]], '#fff2d9');
  line(ctx, 596, 256, 634, 245, '#e1d1b0');
  // Soft, clean cotton, with a faded apricot binding and a few stitched squares.
  polygon(ctx, [[636,253],[668,241],[719,255],[724,302],[612,301],[611,272]], '#e7d9bc');
  polygon(ctx, [[646,257],[669,249],[710,260],[712,298],[622,298],[622,275]], '#f2e7cf');
  line(ctx, 623, 295, 710, 297, '#c5977d', 3);
  line(ctx, 709, 260, 712, 294, '#d7b096', 2);
  for (const [x,y] of [[649,267],[679,272],[661,288]]) {
    rect(ctx, x, y, 5, 5, '#d9b496');
    rect(ctx, x + 1, y + 1, 3, 3, '#e5c8a8');
  }
  line(ctx, 637, 280, 697, 284, '#e0d1b3');
  line(ctx, 652, 257, 659, 293, '#eadcc1');
  // The little gesture stays centred on the game's established (610,258)
  // interaction point, and gradually relaxes back under the quilt.
  disc(ctx, 634, 249, 10, '#e2bd96');
  polygon(ctx, [[627,241],[632,238],[639,240],[643,244],[644,250],[638,247],[635,244]], '#c3a17e');
  rect(ctx, 627, 246, 2, 1, '#a58a6c');
  rect(ctx, 624, 251, 3, 2, '#e9bd9e');
  const retract = Math.round(clamp(settled, 0, 1) * 9);
  const reach = Math.round(Math.sin(time * .55) * 2 * (1 - settled));
  polygon(ctx, [[627,260],[619,258],[615+retract,255],[610+retract+reach,254],[607+retract+reach,257],[611+retract,261],[619,265],[628,265]], '#e2bc95');
  line(ctx, 608+retract+reach, 257, 604+retract+reach, 252, '#eccba6');
  line(ctx, 610+retract+reach, 255, 609+retract+reach, 250, '#edcda8');
  line(ctx, 613+retract+reach, 255, 614+retract+reach, 251, '#e8c39d');
  rect(ctx, 565, 303, 164, 10, '#bd9566');
  rect(ctx, 572, 313, 8, 56, '#b18a5e');
  rect(ctx, 717, 313, 8, 56, '#b18a5e');
  rect(ctx, 568, 316, 156, 4, '#d2ad7a');
  rect(ctx, 562, 281, 7, 40, '#c19a6b');
  rect(ctx, 725, 276, 7, 45, '#b48d60');
  rect(ctx, 562, 285, 169, 7, '#d7b687');
  rect(ctx, 562, 292, 169, 2, '#b68c5d');
  for (let x = 579; x < 723; x += 20) rect(ctx, x, 294, 4, 11, '#c59f70');
  rect(ctx, 562, 284, 169, 1, '#ecd1a4');
}

function foldedClothes(ctx) {
  // A simple cloth basket tucked beneath the table. Just two folded garments
  // make care visible without turning the room into a toy shop.
  polygon(ctx, [[295,347],[355,347],[351,381],[299,381]], '#bda78b');
  rect(ctx, 294, 345, 62, 5, '#d6c5a5');
  for (let x = 303; x < 350; x += 8) line(ctx, x, 352, x - 1, 377, '#cbb89a');
  for (let y = 357; y < 378; y += 8) line(ctx, 299, y, 352, y, '#ad967b');
  rect(ctx, 302, 335, 43, 10, '#e8ddc5');
  rect(ctx, 303, 334, 42, 3, '#f5ead3');
  line(ctx, 307, 341, 340, 341, '#d1c1a3');
  rect(ctx, 310, 326, 29, 8, '#c7aaa0');
  rect(ctx, 311, 325, 28, 3, '#dec1b1');
}

export function drawRoom(ctx, { width = 768, height = 432, time = 0, settled = 0 } = {}) {
  settled = clamp(settled, 0, 1);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.scale(width / 768, height / 432);
  // The room is simple because it holds a few useful, cared-for things. Its
  // cream plaster and cotton fabrics carry the light, with no decay imagery.
  rect(ctx, 0, 0, 768, 432, '#e8d5b3');
  rect(ctx, 0, 0, 768, 47, '#e0cbaa');
  rect(ctx, 0, 47, 768, 161, '#ead9ba');
  rect(ctx, 0, 208, 768, 98, '#e4cdae');
  rect(ctx, 0, 306, 768, 8, '#c1a17a');
  rect(ctx, 0, 314, 768, 118, '#ba976f');
  rect(ctx, 0, 314, 768, 3, '#d3b28a');
  for (let x = -140; x < 900; x += 97) line(ctx, 384 + (x - 384) * .77, 315, x, 432, '#a88764');
  for (const y of [338,370,411]) line(ctx, 0, y, 768, y, '#c7a57a');
  for (let i = 0; i < 18; i++) {
    const x = hash(i + 319) * 768, y = 324 + hash(i + 181) * 105;
    line(ctx, x, y, x + 8 + hash(i) * 27, y, '#c5a27a');
  }
  // A woven mat softens the floor by the little bed.
  polygon(ctx, [[421,359],[711,359],[746,404],[389,404]], '#d4b49b');
  polygon(ctx, [[427,364],[706,364],[731,398],[402,398]], '#e0c4a9');
  for (let y = 369; y < 397; y += 6) line(ctx, 413 - (y - 369) * .3, y, 716 + (y - 369) * .3, y, '#dac0a6');
  line(ctx, 398, 402, 739, 402, '#c7a88f');
  // An ordinary wall clock, with no words or family identity imposed.
  disc(ctx, 374, 105, 23, '#bb9970');
  disc(ctx, 374, 104, 20, '#f3e7ca');
  disc(ctx, 374, 104, 17, '#f7edd5');
  for (const [x,y] of [[374,88],[390,104],[374,120],[358,104]]) rect(ctx, x-1, y-1, 2, 2, '#baa17d');
  line(ctx, 374, 104, 365, 101, '#a18462', 2);
  line(ctx, 374, 104, 378, 92, '#a18462');
  rect(ctx, 373, 103, 3, 3, '#ab8c66');
  // The one towel is neatly folded; a pale wooden door is left ajar.
  rect(ctx, 455, 176, 18, 53, '#e6d9bd');
  rect(ctx, 457, 180, 3, 46, '#f3e8cd');
  rect(ctx, 469, 179, 3, 47, '#d2c2a5');
  rect(ctx, 454, 226, 21, 3, '#d8b7a0');
  rect(ctx, 462, 171, 3, 4, '#b1926c');
  rect(ctx, 734, 88, 34, 228, '#c1a079');
  rect(ctx, 741, 95, 27, 221, '#9b8469');
  rect(ctx, 740, 95, 3, 220, '#ddc29a');
  rect(ctx, 745, 208, 3, 5, '#d5bc91');
  polygon(ctx, [[711,351],[728,350],[736,358],[733,363],[711,361]], '#9e9280');
  polygon(ctx, [[736,365],[753,364],[759,372],[757,377],[735,375]], '#a29883');
  rect(ctx, 714, 352, 12, 3, '#c1b49a');
  rect(ctx, 738, 366, 12, 3, '#c6b99e');
  windowFrame(ctx, time, settled);
  // Cooler dusk at the window and a warm, local lamp pool create depth.
  ctx.globalAlpha = .11 * (1 - settled * .45);
  polygon(ctx, [[115,183],[206,173],[579,337],[441,350]], '#fff0cd');
  ctx.globalAlpha = .06 * (1 - settled * .35);
  polygon(ctx, [[98,210],[176,193],[501,345],[370,365]], '#fff3dc');
  ctx.globalAlpha = .035;
  polygon(ctx, [[432,173],[469,115],[585,105],[669,159],[700,261],[662,333],[539,360],[434,312]], '#ffc66f');
  ctx.globalAlpha = .055;
  polygon(ctx, [[470,188],[492,146],[575,141],[632,179],[650,251],[618,300],[543,321],[472,286]], '#ffd28a');
  ctx.globalAlpha = .08;
  polygon(ctx, [[507,192],[525,167],[566,169],[601,190],[606,239],[581,273],[542,283],[507,254]], '#ffda99');
  ctx.globalAlpha = 1;
  table(ctx);
  hangingMobile(ctx, time);
  bedsideLamp(ctx);
  bed(ctx, time, settled);
  foldedClothes(ctx);
  // A low dresser doubles as the bedside table; the exact same wooden toy
  // waits on top, with its front axle fixed at (520,323).
  rect(ctx, 415, 336, 139, 9, '#d3af7f');
  rect(ctx, 420, 345, 129, 51, '#bc9367');
  rect(ctx, 424, 350, 121, 39, '#caa478');
  rect(ctx, 424, 388, 121, 3, '#ac835b');
  rect(ctx, 478, 353, 12, 4, '#ad865b');
  rect(ctx, 479, 353, 10, 1, '#e3c596');
  woodGrain(ctx, 429, 361, 110, 22, 67, '#bf976c', '#d7b589');
  drawWoodenCar(ctx, 520, 323, 1, settled);
  if (settled > 0) {
    ctx.globalAlpha = settled * .025;
    rect(ctx, 0, 0, 768, 432, '#bd8b55');
  }
  ctx.globalAlpha = .2;
  for (let i = 0; i < 18; i++) {
    const x = 144 + hash(i + 29) * 405;
    const y = 187 + ((hash(i + 31) * 115 + time * (1 + hash(i))) % 115);
    rect(ctx, x + Math.sin(time * .21 + i) * 2, y, 1, 1, '#fff2d6');
  }
  ctx.restore();
}
