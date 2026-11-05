import { drawLandscape } from './landscape.js';

const clamp = (n, a = 0, b = 1) => Math.min(b, Math.max(a, n));
const smooth = n => n * n * (3 - 2 * n);
const hash = n => {
  const x = Math.sin(n * 127.13 + 71.77) * 43758.5453;
  return x - Math.floor(x);
};
const rect = (ctx, x, y, w, h, color) => {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
};

function line(ctx, ax, ay, bx, by, color, width = 1) {
  let x = Math.round(ax), y = Math.round(ay);
  const endX = Math.round(bx), endY = Math.round(by);
  const dx = Math.abs(endX - x), sx = x < endX ? 1 : -1;
  const dy = -Math.abs(endY - y), sy = y < endY ? 1 : -1;
  let error = dx + dy;
  ctx.fillStyle = color;
  for (let guard = 0; guard < 4000; guard++) {
    ctx.fillRect(x, y, width, width);
    if (x === endX && y === endY) break;
    const e2 = error * 2;
    if (e2 >= dy) { error += dy; x += sx; }
    if (e2 <= dx) { error += dx; y += sy; }
  }
}

function circle(ctx, cx, cy, radius, color, thickness = 1) {
  const count = Math.max(20, Math.round(radius * 6));
  let previous = [cx + radius, cy];
  for (let i = 1; i <= count; i++) {
    const angle = i / count * Math.PI * 2;
    const current = [cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius];
    line(ctx, ...previous, ...current, color, thickness);
    previous = current;
  }
}

function wire(ctx, ax, ay, bx, by, sag, color = '#6f6458') {
  const steps = Math.ceil(Math.abs(bx - ax) / 6);
  for (let i = 0; i < steps; i++) {
    const t = i / steps, t2 = (i + 1) / steps;
    line(ctx, ax + (bx - ax) * t, ay + (by - ay) * t + Math.sin(t * Math.PI) * sag,
      ax + (bx - ax) * t2, ay + (by - ay) * t2 + Math.sin(t2 * Math.PI) * sag, color);
  }
}

function pole(ctx, x, footY, height, faded = false) {
  const top = footY - height;
  rect(ctx, x - 2, top, 5, height, faded ? '#a18d78' : '#766352');
  rect(ctx, x - 1, top + 5, 1, height - 5, faded ? '#b7a18b' : '#9a8163');
  rect(ctx, x - 15, top + 13, 33, 4, faded ? '#a18d78' : '#766352');
  for (const dx of [-12, 12]) {
    rect(ctx, x + dx - 1, top + 8, 3, 6, '#a9a38a');
    rect(ctx, x + dx - 2, top + 7, 5, 2, '#c3b9a0');
  }
}

// The little loose corner at this coordinate is deliberately brighter than the
// coat around it, making a reachable target without adding a UI marker.
export function roadsideTarget(time = 0, boardTime = 0) {
  if (boardTime > 0) {
    const pose = boardingPose(boardTime);
    if (boardTime > 4.95) return { x: pose.busX + 325, y: 298 };
    return { x: pose.manX - 16, y: pose.footY - 64 };
  }
  return { x: 904 + Math.sin(time * 1.6) * 1.4, y: 286 + Math.sin(time * 1.15) * 1.2 };
}

// The bus comes from the left, travelling towards the town, and settles with its
// front door beside the man. Times are seconds since boarding began.
const BUS = { left: 620, length: 440, start: -60, door: 325 };
const easeOutCubic = t => 1 - Math.pow(1 - clamp(t), 3);

function boardingPose(t) {
  const travel = BUS.left - BUS.start;
  let busX = BUS.start + travel * easeOutCubic(clamp(t / 2.8));
  if (t > 5.6) busX += (t - 5.6) * 320;
  const open = clamp((t - 2.75) / .6) * (1 - clamp((t - 4.95) / .55));
  const doorX = BUS.left + BUS.door;
  let manX = 920, footY = 350, walking = false, alpha = 1, entering = 0, scale = 1;
  if (t > 4.2) {
    // He lifts onto the step first and only dissolves once he is past the jamb,
    // so the move reads as walking in rather than a ghost fading at the door.
    const p = smooth(clamp((t - 4.2) / .62));
    manX = doorX + 2 + p * 9;
    footY = 350 - 19 * p;
    scale = 1 - .06 * p;
    entering = p;
    alpha = 1 - smooth(clamp((t - 4.78) / .3));
  } else if (t > 3.4) {
    const p = smooth(clamp((t - 3.4) / .8));
    manX = 920 + (doorX - 920) * p;
    walking = p < 1;
  }
  return { busX, open, manX, footY, walking, alpha, entering, doorX, scale };
}

function man(ctx, x, footY, { scale = 1, time = 0, walking = false, alpha = 1 } = {}) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(Math.round(x), Math.round(footY));
  ctx.scale(scale, scale);
  const step = walking ? Math.sin(time * 7.2) * 5 : 0;
  const bob = walking ? Math.abs(Math.sin(time * 7.2)) * 1.5 : Math.sin(time * 1.1) * 0.5;
  rect(ctx, -20, -2, 43, 4, 'rgba(76, 55, 43, .17)');
  // Patched trouser legs, with worn but carefully mended shoes.
  rect(ctx, -12, -51, 11, 45 - Math.max(0, step), '#505953');
  rect(ctx, 3, -51, 10, 45 + Math.min(0, step), '#45524e');
  rect(ctx, -10, -32, 5, 13, '#59645a');
  rect(ctx, 6, -37, 3, 16, '#5a6258');
  rect(ctx, -15 - step * .25, -8 - Math.max(0, step), 15, 7, '#51483b');
  rect(ctx, 2 + step * .25, -8 + Math.min(0, step), 19, 7, '#4d4439');
  rect(ctx, -15 - step * .25, -3 - Math.max(0, step), 15, 2, '#ab8963');
  rect(ctx, 3 + step * .25, -3 + Math.min(0, step), 17, 2, '#a48560');
  rect(ctx, 11 + step * .25, -7 + Math.min(0, step), 5, 3, '#9e8060');
  rect(ctx, 12 + step * .25, -7 + Math.min(0, step), 1, 3, '#c2a177');
  // Neck, head, hair and cap are unembellished: a person, without an identity card.
  rect(ctx, -4, -125 + bob, 10, 15, '#af825d');
  rect(ctx, -9, -151 + bob, 22, 29, '#bd9470');
  rect(ctx, 10, -143 + bob, 5, 14, '#bd9470');
  rect(ctx, -9, -151 + bob, 7, 20, '#5b5141');
  rect(ctx, -9, -157 + bob, 23, 10, '#626c5a');
  rect(ctx, -13, -151 + bob, 31, 5, '#505c50');
  rect(ctx, -7, -157 + bob, 18, 2, '#8b8c6a');
  rect(ctx, 9, -137 + bob, 2, 2, '#64523f');
  rect(ctx, 7, -126 + bob, 6, 2, '#9c7456');
  // A broad blue-green work coat with an asymmetrical, wind-lifted hem.
  rect(ctx, -15, -116 + bob, 31, 64, '#697367');
  rect(ctx, -18, -106 + bob, 36, 47, '#697367');
  rect(ctx, -18, -64 + bob, 14, 10, '#7d806b');
  rect(ctx, -4, -67 + bob, 23, 11, '#626e62');
  rect(ctx, -16, -112 + bob, 5, 39, '#848775');
  rect(ctx, 6, -111 + bob, 4, 54, '#536258');
  rect(ctx, -4, -116 + bob, 6, 13, '#a49572');
  line(ctx, -5, -115 + bob, 3, -105 + bob, '#9b9a7b', 2);
  line(ctx, 5, -115 + bob, 3, -105 + bob, '#424f48', 2);
  for (let b = 0; b < 4; b++) rect(ctx, 4, -100 + b * 11 + bob, 2, 2, '#b4a484');
  rect(ctx, -12, -88 + bob, 10, 2, '#4c5d52');
  rect(ctx, -11, -85 + bob, 8, 9, '#717b6b');
  // Relaxed arms and a brown canvas bag, its flask hung at the side.
  rect(ctx, -22, -108 + bob, 7, 41, '#657163');
  rect(ctx, -20, -69 + bob, 6, 9, '#b48b65');
  rect(ctx, 17, -109 + bob, 8, 35, '#5c6a5e');
  rect(ctx, 18, -78 + bob, 6, 10, '#b48b65');
  line(ctx, -9, -112 + bob, 22, -69 + bob, '#9b805d', 3);
  rect(ctx, 17, -76 + bob, 19, 25, '#8e7856');
  rect(ctx, 17, -76 + bob, 19, 6, '#a38a63');
  rect(ctx, 22, -66 + bob, 5, 8, '#b39b73');
  rect(ctx, 32, -66 + bob, 9, 18, '#65766b');
  rect(ctx, 34, -70 + bob, 5, 5, '#96856a');
  rect(ctx, 33, -62 + bob, 2, 10, '#a3a68a');
  ctx.restore();
}

function disc(ctx, cx, cy, radius, color) {
  ctx.fillStyle = color;
  for (let py = -Math.round(radius); py <= Math.round(radius); py++) {
    const half = Math.floor(Math.sqrt(Math.max(0, radius * radius - py * py)));
    ctx.fillRect(Math.round(cx - half), Math.round(cy + py), half * 2 + 1, 1);
  }
}

function bus(ctx, x, time, doorOpen) {
  // x is the rear bumper. The bus faces right, towards the town, and its front
  // door sits beside the waiting man. Wheels meet the curb line at y = 352.
  x = Math.round(x);
  const L = 440, top = 140, bottom = 340, ground = 352;
  const open = clamp(doorOpen);

  // A soft contact shadow keeps the wheels on the road rather than floating.
  rect(ctx, x + 8, ground + 1, L - 16, 6, 'rgba(70, 56, 42, .17)');
  rect(ctx, x + 34, ground + 5, L - 72, 2, 'rgba(70, 56, 42, .10)');

  // Rear face, roof edge, bumpers and lights.
  rect(ctx, x + 2, top + 12, 7, bottom - top - 22, '#96a088');
  rect(ctx, x, top + 20, 5, bottom - top - 36, '#77856f');
  rect(ctx, x + 3, 300, 3, 12, '#a06b52');
  rect(ctx, x + 5, 318, 8, 18, '#8b9880');
  rect(ctx, x + 6, top - 2, L - 12, 5, '#b7bd9d');
  rect(ctx, x + 12, top - 2, L - 24, 2, '#e4dbb3');

  // Warm cream body over a muted green skirt.
  rect(ctx, x + 6, top + 3, L - 14, bottom - top - 9, '#cbc8a2');
  rect(ctx, x + 10, top + 3, L - 24, 3, '#e6ddb6');
  rect(ctx, x + 6, 288, L - 14, 9, '#dfd4a3');
  rect(ctx, x + 6, 297, L - 14, bottom - 302, '#80927e');
  rect(ctx, x + 6, bottom - 5, L - 14, 5, '#5d6c59');
  // Front cap: windscreen pillar, headlight and indicator.
  rect(ctx, x + L - 10, top + 8, 8, bottom - top - 17, '#aeb28f');
  rect(ctx, x + L - 8, 320, 6, 16, '#909d84');
  rect(ctx, x + L - 12, 302, 10, 11, '#e9dcae');
  rect(ctx, x + L - 12, 288, 10, 5, '#c89a62');

  // Passenger windows with dim interiors and a few seat backs.
  for (let i = 0; i < 3; i++) {
    const wx = x + 96 + i * 68;
    rect(ctx, wx - 3, 155, 60, 88, '#6b7d6d');
    rect(ctx, wx, 158, 54, 82, '#8a9a89');
    rect(ctx, wx + 2, 160, 50, 25, '#a5ae94');
    rect(ctx, wx + 4, 196, 20, 23, '#6f806f');
    rect(ctx, wx + 30, 192, 18, 27, '#697a68');
    rect(ctx, wx + 2, 229, 50, 6, '#c7bd98');
    rect(ctx, wx + 26, 158, 3, 77, '#a9b199');
  }
  // The windscreen wraps further forward than the other panes.
  rect(ctx, x + 372, 152, 58, 94, '#5f7264');
  rect(ctx, x + 375, 156, 52, 86, '#93a290');
  rect(ctx, x + 377, 158, 48, 24, '#aeb79c');
  rect(ctx, x + 379, 202, 17, 34, '#6c7e6e');
  rect(ctx, x + 400, 196, 22, 40, '#687a69');
  line(ctx, x + 396, 156, x + 388, 240, '#b7bfa5', 2);
  rect(ctx, x + 370, 248, 62, 8, '#c3ba94');
  // A dark route board above the windscreen, without lettering to read.
  rect(ctx, x + 382, 120, 48, 17, '#5d6c5b');
  rect(ctx, x + 384, 122, 44, 13, '#77856f');
  rect(ctx, x + 388, 126, 24, 2, '#d9cf9f');
  rect(ctx, x + 388, 131, 14, 2, '#cabf91');
  rect(ctx, x + 386, 134, 40, 3, '#8a9680');

  // The front door opens onto a warm step, just wide enough for one person.
  const dx = x + 292, dw = 66;
  rect(ctx, dx - 2, 148, dw + 4, 192, '#4d5c50');
  if (open > .01) {
    rect(ctx, dx, 151, dw, 186, '#7c6644');
    rect(ctx, dx + 2, 153, dw - 4, 182, '#a98a5c');
    rect(ctx, dx + 4, 157, dw - 8, 170, '#c3a978');
    rect(ctx, dx + 4, 157, dw - 8, 20, '#8d7149');
    rect(ctx, dx + 4, 174, 3, 126, '#8f7349');
    rect(ctx, dx + 42, 236, 18, 64, '#8a6c45');
    rect(ctx, dx + 42, 236, 18, 5, '#b9986a');
    rect(ctx, dx + 52, 158, 2, 166, '#e2cb98');
    rect(ctx, dx + 4, 300, dw - 8, 30, '#9c7f55');
    rect(ctx, dx + 4, 300, dw - 8, 3, '#65543a');
    rect(ctx, dx + 2, 331, dw - 4, 8, '#ecdba9');
    rect(ctx, dx - 4, 339, dw + 8, 6, '#d7c294');
    rect(ctx, dx - 6, 345, dw + 12, 3, 'rgba(120, 92, 58, .28)');
  }
  const panel = Math.round(33 - 25 * open);
  const leftX = dx + 1, rightX = dx + dw - 1 - panel;
  for (const px of [leftX, rightX]) {
    rect(ctx, px, 151, panel, 186, '#a4ab8b');
    rect(ctx, px + 1, 153, panel - 2, 84, '#718577');
    rect(ctx, px + 1, 240, panel - 2, 91, '#9aa184');
    rect(ctx, px + 1, 236, panel - 2, 4, '#c4bb95');
  }
  if (open > .02) {
    rect(ctx, leftX + panel, 153, 2, 184, '#f0dfae');
    rect(ctx, rightX - 2, 153, 2, 184, '#f0dfae');
  }

  // Wheels sit in dark wells cut into the body, their hubs proud of the tyre.
  for (const wx of [x + 102, x + 386]) {
    for (let py = -22; py <= 8; py++) {
      const half = Math.floor(Math.sqrt(22 * 22 - py * py));
      rect(ctx, wx - half, 336 + py, half * 2, 1, '#4d5a4d');
    }
    disc(ctx, wx, 335, 17, '#3f4339');
    disc(ctx, wx, 335, 12, '#7b8672');
    disc(ctx, wx, 335, 6, '#aeb394');
    rect(ctx, wx - 1, 329, 3, 12, '#6f7a67');
    rect(ctx, wx + 2, 325, 1, 1, '#c9cfae');
  }
  // A roof vent and a couple of seams keep the long flank from reading flat.
  rect(ctx, x + 130, 136, 26, 4, '#9aa58b');
  rect(ctx, x + 236, 136, 26, 4, '#9aa58b');
  for (const dx2 of [150, 218, 380]) rect(ctx, x + dx2, 276, 6, 1, '#b3b78f');
}

export function drawRoadside(ctx, { width = 768, height = 432, time = 0, cameraX = 0, boarding = false, boardingTime = 0 } = {}) {
  drawLandscape(ctx, { width, height, time, cameraX: cameraX * .65 + 610, wind: .7 });
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(-Math.round(cameraX), 0);
  // The desert slowly becomes a place people pass through.
  rect(ctx, cameraX, 347, width, 7, '#b18a61');
  rect(ctx, cameraX, 354, width, 60, '#9d8b6b');
  rect(ctx, cameraX, 359, width, 2, '#b4a07b');
  rect(ctx, cameraX, 414, width, 18, '#a97852');
  for (let x = Math.floor(cameraX / 140) * 140; x < cameraX + width; x += 140) rect(ctx, x + 18, 385, 61, 3, '#c6b48c');
  for (let i = 0; i < 75; i++) {
    const x = i * 19 + hash(i) * 13;
    if (x < cameraX - 10 || x > cameraX + width + 10) continue;
    rect(ctx, x, 365 + hash(i + 71) * 40, 2 + hash(i + 53) * 3, 1, i % 2 ? '#ab9875' : '#8c7e62');
  }
  pole(ctx, 540, 347, 169, true);
  pole(ctx, 1167, 347, 187, true);
  wire(ctx, 552, 189, 1179, 171, 27, '#9a8b72');
  // A faded enamel bus sign and a repaired bench.
  rect(ctx, 1008, 206, 4, 143, '#7d7c62');
  rect(ctx, 992, 185, 37, 54, '#727f69');
  rect(ctx, 995, 188, 31, 48, '#c8c49b');
  rect(ctx, 998, 191, 25, 3, '#e0d3a9');
  rect(ctx, 1002, 199, 17, 11, '#84937a');
  rect(ctx, 1005, 201, 11, 5, '#d6d1a9');
  rect(ctx, 1003, 210, 3, 3, '#647560');
  rect(ctx, 1014, 210, 3, 3, '#647560');
  rect(ctx, 1000, 219, 21, 2, '#9f9f7f');
  rect(ctx, 1004, 224, 13, 2, '#a5a384');
  rect(ctx, 1041, 304, 94, 8, '#8d6e4a');
  rect(ctx, 1041, 316, 94, 6, '#9c7c52');
  rect(ctx, 1047, 322, 5, 28, '#6a6550');
  rect(ctx, 1122, 322, 5, 28, '#6a6550');
  rect(ctx, 1047, 294, 5, 27, '#6a6550');
  rect(ctx, 1122, 294, 5, 27, '#6a6550');
  rect(ctx, 1057, 305, 30, 2, '#bd9664');
  rect(ctx, 1105, 316, 14, 6, '#bd9b70');
  rect(ctx, 1110, 317, 1, 4, '#6f654e');
  const pose = boarding ? boardingPose(boardingTime) : null;
  if (pose) bus(ctx, pose.busX, time, pose.open);
  if (!pose) {
    man(ctx, 920, 350, { time });
  } else if (pose.alpha > .01) {
    if (pose.entering > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(pose.busX + 294, 151, 60, 186);
      ctx.clip();
    }
    man(ctx, pose.manX, pose.footY, { time, walking: pose.walking, alpha: pose.alpha, scale: pose.scale });
    if (pose.entering > 0) ctx.restore();
  }
  // The loose corner of the coat stays on the coat while he walks to the door.
  const cloth = pose
    ? { x: pose.manX - 16, y: pose.footY - 64, alpha: pose.alpha }
    : { ...roadsideTarget(time), alpha: 1 };
  if (cloth.alpha > .01) {
    ctx.save();
    ctx.globalAlpha *= cloth.alpha;
    rect(ctx, cloth.x - 2, cloth.y - 4, 6, 10, '#a2a183');
    line(ctx, cloth.x - 2, cloth.y + 5, cloth.x + 4, cloth.y + 3, '#c1b08a');
    ctx.restore();
  }
  ctx.restore();
}

function windowPane(ctx, x, y, w, h, warm = true, curtain = 0) {
  rect(ctx, x - 3, y - 3, w + 6, h + 6, '#746b56');
  rect(ctx, x - 1, y - 1, w + 2, h + 2, '#b19c76');
  rect(ctx, x, y, w, h, warm ? '#d8b879' : '#8d9990');
  rect(ctx, x + 2, y + 2, w - 4, h - 4, warm ? '#ecd39a' : '#a3ada0');
  if (curtain) {
    rect(ctx, x + 2, y + 2, Math.max(3, w * .22), h - 4, warm ? '#c49770' : '#9b9e8b');
    rect(ctx, x + w - Math.max(3, w * .22) - 2, y + 2, Math.max(3, w * .22), h - 4, warm ? '#b78d69' : '#92988b');
  }
  rect(ctx, x + Math.floor(w / 2) - 1, y, 2, h, '#8f7c5f');
  rect(ctx, x, y + Math.floor(h * .56), w, 2, '#8f7c5f');
  rect(ctx, x - 5, y + h + 3, w + 10, 4, '#c7ad83');
}

function house(ctx, x, roofY, w, { wall = '#bb9c78', side = '#9e8567', variant = 0, warm = true } = {}) {
  const floorY = 370;
  rect(ctx, x + w, roofY + 7, 17, floorY - roofY - 7, side);
  rect(ctx, x, roofY, w, floorY - roofY, wall);
  rect(ctx, x - 5, roofY - 3, w + 10, 9, '#8d7860');
  rect(ctx, x - 3, roofY - 3, w + 8, 3, '#d1b894');
  rect(ctx, x + 3, roofY + 7, w - 6, 3, '#d0b28a');
  rect(ctx, x, floorY - 16, w, 16, '#aa8b6b');
  rect(ctx, x, floorY - 3, w + 17, 3, '#8c755b');
  for (let i = 0; i < 18; i++) {
    const px = x + 8 + hash(i + variant * 17) * (w - 16);
    const py = roofY + 20 + hash(i + variant * 19 + 74) * (floorY - roofY - 35);
    rect(ctx, px, py, 3 + hash(i + 40) * 8, 1, '#b29370');
  }
  // A simple painted drainpipe gives each facade a visible edge.
  rect(ctx, x + w - 7, roofY + 8, 3, floorY - roofY - 12, '#9a8a70');
  rect(ctx, x + w - 6, roofY + 9, 1, floorY - roofY - 14, '#c6b18e');
  if (variant !== 5) {
    const doorX = x + w * .65;
    rect(ctx, doorX - 18, floorY - 104, 39, 104, '#756d59');
    rect(ctx, doorX - 15, floorY - 101, 32, 100, '#8e8266');
    rect(ctx, doorX - 11, floorY - 93, 24, 36, '#a89d7b');
    rect(ctx, doorX + 9, floorY - 47, 2, 3, '#d8bf8b');
    rect(ctx, doorX - 22, floorY - 2, 47, 4, '#c4ad88');
    windowPane(ctx, x + 25, roofY + 52, 43, 45, warm, variant % 2);
    if (w > 225) windowPane(ctx, x + 94, roofY + 52, 32, 45, !warm, 1);
  }
}

function bicycle(ctx, x, y) {
  const c = '#686957';
  circle(ctx, x, y - 17, 16, c);
  circle(ctx, x + 53, y - 17, 16, c);
  for (const wheel of [x, x + 53]) {
    line(ctx, wheel - 12, y - 26, wheel + 12, y - 8, '#a09677');
    line(ctx, wheel - 12, y - 8, wheel + 12, y - 26, '#a09677');
  }
  line(ctx, x, y - 17, x + 22, y - 41, '#677467', 2);
  line(ctx, x + 22, y - 41, x + 29, y - 17, '#677467', 2);
  line(ctx, x + 29, y - 17, x, y - 17, '#677467', 2);
  line(ctx, x + 29, y - 17, x + 44, y - 40, '#677467', 2);
  line(ctx, x + 44, y - 40, x + 22, y - 41, '#677467', 2);
  line(ctx, x + 42, y - 45, x + 53, y - 17, c, 2);
  line(ctx, x + 42, y - 45, x + 47, y - 51, c, 2);
  rect(ctx, x + 44, y - 53, 12, 3, '#5d6253');
  rect(ctx, x + 15, y - 47, 16, 3, '#716450');
  line(ctx, x + 22, y - 44, x + 21, y - 37, c, 2);
  rect(ctx, x - 11, y - 39, 22, 3, '#8d876c');
}

function stool(ctx, x, footY, color = '#997653') {
  rect(ctx, x - 12, footY - 22, 26, 5, color);
  line(ctx, x - 9, footY - 17, x - 12, footY, '#826749', 3);
  line(ctx, x + 10, footY - 17, x + 13, footY, '#826749', 3);
  rect(ctx, x - 9, footY - 9, 21, 2, '#a5885c');
  rect(ctx, x - 10, footY - 23, 22, 1, '#c0a073');
}

function clothesline(ctx, time) {
  wire(ctx, 621, 232, 799, 229, 8, '#8e8064');
  const items = [
    { x: 648, y: 235, w: 25, h: 29, c: '#c2b49a' },
    { x: 689, y: 237, w: 29, h: 35, c: '#919b8a' },
    { x: 737, y: 235, w: 20, h: 34, c: '#ac8b77' },
  ];
  items.forEach((item, i) => {
    const shift = Math.round(Math.sin(time * .8 + i) * 2);
    rect(ctx, item.x, item.y, item.w, 10, item.c);
    rect(ctx, item.x + 3 + shift, item.y + 10, item.w - 6, item.h - 10, item.c);
    rect(ctx, item.x + 5 + shift, item.y + item.h - 3, item.w - 10, 2, '#b9ad91');
    rect(ctx, item.x + 3, item.y - 2, 2, 5, '#8e7856');
    rect(ctx, item.x + item.w - 5, item.y - 2, 2, 5, '#8e7856');
  });
}

// County-town apartment blocks: repeated, countable storeys, painted concrete,
// little balconies and practical additions rather than a metropolitan skyline.
function apartmentBlock(ctx, x, baseY, w, floors, seed, tint = 0) {
  const storey = 22;
  const roof = baseY - floors * storey;
  const facade = ['#d1d2c3', '#d6cdbb', '#c3ccc5', '#d4d3c7'][tint % 4];
  const shade = ['#adbab3', '#b4b2a2', '#a5b6b0', '#afb9b1'][tint % 4];
  rect(ctx, x + w, roof + 5, 15, floors * storey - 5, shade);
  rect(ctx, x, roof, w, floors * storey, facade);
  rect(ctx, x, roof, 5, floors * storey, '#bbc2b5');
  rect(ctx, x + w - 5, roof, 5, floors * storey, '#b6bdb0');
  rect(ctx, x - 3, roof - 4, w + 7, 5, '#a6b2aa');
  rect(ctx, x - 1, roof - 4, w + 3, 2, '#e0dccb');
  rect(ctx, x + 5, roof - 9, w - 10, 5, '#bcc5b9');
  const columns = w > 130 ? 4 : 3;
  const margin = 13;
  const colSpace = (w - margin * 2) / columns;
  for (let floor = 0; floor < floors; floor++) {
    const y = roof + floor * storey;
    rect(ctx, x + 5, y + storey - 2, w - 10, 1, '#bac1b3');
    rect(ctx, x + w, y + storey - 2, 15, 1, '#a2b0a7');
    for (let col = 0; col < columns; col++) {
      const wx = Math.round(x + margin + col * colSpace);
      const lit = hash(seed * 151 + floor * 13 + col * 31) > .84;
      rect(ctx, wx, y + 5, 14, 12, '#9aaea6');
      rect(ctx, wx + 1, y + 6, 12, 10, lit ? '#e8cc8e' : '#8daba7');
      rect(ctx, wx + 7, y + 6, 1, 10, lit ? '#b3a88b' : '#bcc4b6');
      rect(ctx, wx, y + 17, 15, 1, '#e0d9c2');
      if (lit) rect(ctx, wx + 2, y + 7, 4, 9, '#c8b58c');
      // Small projecting balconies only appear on a few bays.
      if ((floor + col + seed) % 5 === 1) {
        rect(ctx, wx - 3, y + 15, 20, 4, '#b8c2b5');
        rect(ctx, wx - 4, y + 19, 22, 2, '#9cafa5');
        rect(ctx, wx - 3, y + 14, 20, 1, '#e0ddca');
        for (let bar = 0; bar < 4; bar++) rect(ctx, wx - 2 + bar * 6, y + 15, 1, 4, '#a0b2a8');
        if ((floor + seed) % 3 === 0) rect(ctx, wx + 10, y + 12, 5, 3, '#8b9b7e');
      }
      if ((floor * 3 + col + seed) % 7 === 0) {
        rect(ctx, wx + 15, y + 9, 8, 5, '#d8d7c6');
        rect(ctx, wx + 17, y + 10, 3, 3, '#afb8aa');
        rect(ctx, wx + 15, y + 14, 8, 1, '#98aaa1');
      }
    }
  }
  // Solar heaters and a modest roof tank give the blocks a local, lived-in scale.
  const solarX = x + 15 + hash(seed + 7) * 17;
  rect(ctx, solarX + 1, roof - 14, 27, 4, '#889f9b');
  rect(ctx, solarX + 4, roof - 17, 24, 3, '#9fb5af');
  for (let i = 0; i < 5; i++) line(ctx, solarX + 5 + i * 5, roof - 17, solarX + 1 + i * 5, roof - 10, '#c5d0bf');
  rect(ctx, solarX + 3, roof - 20, 27, 4, '#d4d8c8');
  rect(ctx, solarX + 6, roof - 9, 2, 5, '#8c9f95');
  rect(ctx, solarX + 24, roof - 9, 2, 5, '#8c9f95');
  if (seed % 2 === 0) {
    rect(ctx, x + w - 28, roof - 22, 17, 13, '#adbcb4');
    rect(ctx, x + w - 29, roof - 23, 19, 3, '#d3d7c7');
    rect(ctx, x + w - 26, roof - 9, 2, 5, '#91a59a');
    rect(ctx, x + w - 14, roof - 9, 2, 5, '#91a59a');
  } else {
    line(ctx, x + w - 18, roof - 29, x + w - 18, roof - 5, '#9aaba0');
    line(ctx, x + w - 26, roof - 23, x + w - 10, roof - 23, '#a7b8ad');
  }
}

function streetBlock(ctx, x, w, floors, { wall = '#c9c1a7', shade = '#b0ad97', seed = 0 } = {}) {
  const floorY = 370;
  const shopTop = 236;
  const storey = 58;
  const roof = shopTop - (floors - 1) * storey;
  rect(ctx, x + w, roof + 8, 14, floorY - roof - 8, shade);
  rect(ctx, x, roof, w, floorY - roof, wall);
  rect(ctx, x - 4, roof - 4, w + 9, 7, '#999b88');
  rect(ctx, x - 3, roof - 4, w + 7, 2, '#ded4b9');
  rect(ctx, x + 5, roof - 11, w - 10, 7, '#b9bca5');
  rect(ctx, x + 7, roof - 10, w - 14, 2, '#d6d0b6');
  for (let f = 0; f < floors - 1; f++) {
    const y = roof + f * storey;
    rect(ctx, x, y + 54, w, 3, '#a7ab94');
    const cols = w > 225 ? 3 : 2;
    for (let c = 0; c < cols; c++) {
      const wx = x + 23 + c * (w - 42) / cols;
      windowPane(ctx, wx, y + 17, 29, 31, (f * 3 + c + seed) % 6 === 2, (c + seed) % 2);
      if ((f + c + seed) % 3 === 0) {
        rect(ctx, wx + 34, y + 35, 16, 10, '#d5d3bc');
        rect(ctx, wx + 37, y + 37, 6, 6, '#b2bbab');
        rect(ctx, wx + 34, y + 45, 17, 2, '#939f8f');
      }
    }
  }
  rect(ctx, x + w - 7, roof + 6, 3, floorY - roof - 10, '#98a18d');
  rect(ctx, x + w - 6, roof + 7, 1, floorY - roof - 12, '#d1ccb1');
  rect(ctx, x, 355, w, 15, '#a49f87');
  // Individual entrances retain a domestic scale beneath the apartments.
  rect(ctx, x + w - 63, 272, 45, 98, '#757e6a');
  rect(ctx, x + w - 59, 277, 37, 90, '#939b7e');
  rect(ctx, x + w - 56, 280, 31, 45, '#aab59a');
  rect(ctx, x + w - 30, 332, 2, 4, '#d6c798');
  rect(ctx, x + w - 67, 368, 53, 3, '#c8b99a');
}

export function drawTown(ctx, { width = 768, height = 432, time = 0, cameraX = 0, walkerX = 120, entered = 0 } = {}) {
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  // Cool evening air keeps the pale buildings distinct from the warm windows.
  const sky = ['#aab7c0', '#b5bbc4', '#c2bdc6', '#d1c3c5', '#dfccc5', '#e5d0be'];
  for (let i = 0; i < sky.length; i++) rect(ctx, 0, i * 45, width, 46, sky[i]);
  rect(ctx, 0, 269, width, height - 269, '#c6c0ae');
  const sunX = width * .84 - cameraX * .025;
  for (let y = -17; y <= 17; y += 2) {
    const half = Math.floor(Math.sqrt(Math.max(0, 17 * 17 - y * y)));
    rect(ctx, sunX - half, 169 + y, half * 2, 2, '#f4dab1');
  }
  // Low cool hills sit behind a recognisable, gently varied residential skyline.
  for (let x = -4; x < width + 4; x += 4) {
    const y = 258 + Math.sin((x + cameraX * .12) / 142) * 11 + Math.sin((x + cameraX * .12) / 64) * 4;
    rect(ctx, x, y, 4, height - y, '#a4b1ad');
  }
  ctx.save();
  ctx.translate(-Math.round(cameraX * .48), 0);
  // Tall profiles are distributed across the whole pan; their upper five or
  // more storeys stay visible above the lower street, not just a few roof tips.
  apartmentBlock(ctx, -118, 256, 113, 6, 0, 2);
  apartmentBlock(ctx, 39, 254, 126, 7, 1, 0);
  apartmentBlock(ctx, 252, 251, 122, 9, 2, 1);
  apartmentBlock(ctx, 470, 256, 116, 6, 3, 2);
  apartmentBlock(ctx, 675, 253, 143, 8, 4, 3);
  apartmentBlock(ctx, 928, 257, 128, 7, 5, 0);
  apartmentBlock(ctx, 1150, 252, 146, 9, 6, 1);
  apartmentBlock(ctx, 1391, 256, 121, 6, 7, 2);
  ctx.restore();
  ctx.translate(-Math.round(cameraX), 0);
  rect(ctx, cameraX, 347, width, 85, '#a9a18c');
  rect(ctx, cameraX, 371, width, 4, '#c7bba1');
  rect(ctx, cameraX, 375, width, 57, '#918f80');
  for (let i = 0; i < 160; i++) {
    const x = i * 13 + hash(i + 19) * 9;
    if (x < cameraX - 10 || x > cameraX + width + 10) continue;
    rect(ctx, x, 381 + hash(i + 800) * 45, 2 + hash(i + 98) * 5, 1, '#aaa28d');
  }

  house(ctx, -57, 243, 244, { wall: '#c5c3ad', side: '#a7af9e', variant: 0, warm: false });
  streetBlock(ctx, 224, 232, 2, { wall: '#d2c7ae', shade: '#b5b59e', seed: 1 });
  house(ctx, 491, 244, 169, { wall: '#c6bea5', side: '#a6ad99', variant: 2, warm: false });
  streetBlock(ctx, 800, 251, 3, { wall: '#c7c7b1', shade: '#a9b3a0', seed: 3 });
  streetBlock(ctx, 1092, 240, 2, { wall: '#d4c6ad', shade: '#b4b39b', seed: 4 });
  // A shallow alley between buildings, with a small back window and paving.
  rect(ctx, 674, 292, 110, 77, '#8d9a8d');
  rect(ctx, 693, 269, 72, 100, '#b7b69e');
  windowPane(ctx, 718, 287, 23, 29, true);
  for (let i = 0; i < 4; i++) line(ctx, 675 + i * 5, 366 - i * 14, 782 - i * 5, 366 - i * 14, '#b4a085');
  clothesline(ctx, time);

  // The grocery shop is small and familiar: faded awning, crates, two stools.
  rect(ctx, 241, 241, 139, 27, '#688b7d');
  rect(ctx, 244, 244, 133, 21, '#799a87');
  ctx.fillStyle = '#ded2a8'; ctx.font = '15px "Songti SC", serif'; ctx.textAlign = 'center';
  ctx.fillText('杂 货', 310, 260);
  rect(ctx, 236, 273, 151, 7, '#aaab8e');
  for (let i = 0; i < 10; i++) rect(ctx, 236 + i * 15, 280, 15, 9, i % 2 ? '#d2c6a3' : '#829d87');
  rect(ctx, 251, 281, 71, 79, '#7f8069');
  rect(ctx, 257, 286, 59, 69, '#a9ac8d');
  rect(ctx, 287, 286, 3, 70, '#7b8068');
  rect(ctx, 257, 321, 59, 3, '#7b8068');
  for (let i = 0; i < 3; i++) {
    rect(ctx, 394 + i * 17, 347 - i * 12, 31, 19, '#9d7950');
    rect(ctx, 397 + i * 17, 350 - i * 12, 25, 2, '#c09b6a');
    rect(ctx, 397 + i * 17, 360 - i * 12, 25, 2, '#bd9662');
    for (let f = 0; f < 4; f++) rect(ctx, 399 + i * 17 + f * 6, 342 - i * 12, 5, 7, i % 2 ? '#af8658' : '#9e8060');
  }
  // A quiet noodle shop and a small balcony fill the next block, not a mall.
  rect(ctx, 820, 270, 140, 25, '#9a795e');
  rect(ctx, 823, 273, 134, 19, '#ab8968');
  ctx.fillStyle = '#eee0b4'; ctx.font = '14px "Songti SC", serif'; ctx.textAlign = 'center';
  ctx.fillText('家 常 面', 890, 287);
  rect(ctx, 824, 302, 119, 64, '#707e6d');
  rect(ctx, 828, 306, 111, 57, '#c3b98f');
  rect(ctx, 834, 309, 100, 39, '#dfc895');
  rect(ctx, 866, 305, 3, 58, '#828972');
  rect(ctx, 903, 305, 3, 58, '#828972');
  rect(ctx, 831, 342, 102, 3, '#909a7e');
  rect(ctx, 841, 349, 80, 4, '#ad9b74');
  // A modest ground-floor doorway and a screened window, beside the bicycle.
  windowPane(ctx, 1120, 283, 50, 48, true, 1);
  rect(ctx, 1191, 271, 42, 98, '#6e7d6d');
  rect(ctx, 1195, 275, 34, 91, '#8b9b80');
  rect(ctx, 1200, 280, 24, 44, '#b1bea0');
  rect(ctx, 1222, 333, 2, 4, '#e0cea0');
  stool(ctx, 205, 370);
  stool(ctx, 1080, 370, '#9d7b59');
  bicycle(ctx, 1251, 370);
  // A few plants in repurposed tins: the town is lived in, never abandoned.
  for (const [x, c] of [[472, '#888b6a'], [1060, '#8b9979'], [1425, '#a78962']]) {
    rect(ctx, x, 354, 13, 16, c);
    rect(ctx, x - 1, 352, 15, 3, '#b3a17a');
    line(ctx, x + 6, 353, x + 5, 331, '#7f8a65', 2);
    line(ctx, x + 5, 343, x - 4, 337, '#83916c', 2);
    line(ctx, x + 6, 338, x + 14, 332, '#8e9b73', 2);
  }

  // The destination sits beyond one last low wall. It has no name or number.
  house(ctx, 1450, 176, 310, { wall: '#d3bd9b', side: '#b8a58a', variant: 5 });
  windowPane(ctx, 1492, 240, 62, 58, true, 1);
  windowPane(ctx, 1682, 241, 36, 51, true, 1);
  rect(ctx, 1610, 232, 63, 138, '#8d7457');
  rect(ctx, 1614, 236, 55, 133, '#e7c98d');
  rect(ctx, 1618, 240, 47, 127, '#c7a86d');
  rect(ctx, 1623, 243, 42, 123, '#e3c087');
  // A partly opened leaf makes a bright vertical seam at the handle side.
  rect(ctx, 1615, 237, 19, 130, '#917855');
  rect(ctx, 1618, 241, 11, 119, '#a48b62');
  rect(ctx, 1629, 297, 2, 4, '#dfc58d');
  rect(ctx, 1608, 367, 67, 4, '#d6b489');
  rect(ctx, 1603, 372, 77, 3, '#b69a75');
  // The light reaches a little way into the lane, using stepped pixels.
  for (let row = 0; row < 14; row++) {
    rect(ctx, 1634 - row * 2, 375 + row, 30 + row * 5, 1, row < 7 ? '#b59c74' : '#ad9573');
  }
  rect(ctx, 1592, 228, 4, 141, '#a68b6c');
  rect(ctx, 1586, 246, 16, 6, '#847b61');
  rect(ctx, 1590, 252, 10, 13, '#dfc78b');
  rect(ctx, 1588, 265, 14, 3, '#8f7c5d');
  stool(ctx, 1570, 369, '#9f7b54');
  // An unobtrusive little toy left beside the stool echoes the next room.
  rect(ctx, 1550, 362, 19, 5, '#b99261');
  rect(ctx, 1555, 357, 10, 6, '#c5a376');
  rect(ctx, 1551, 367, 4, 3, '#756548');
  rect(ctx, 1564, 367, 4, 3, '#756548');
  rect(ctx, 1790, 311, 130, 59, '#b29b7c');
  rect(ctx, 1788, 307, 134, 6, '#d0b18b');
  for (let i = 0; i < 5; i++) rect(ctx, 1800 + i * 26, 337, 17, 2, '#a78e70');

  // Overhead lines tie the sequence of otherwise separate homes together.
  for (const x of [120, 765, 1350, 1848]) pole(ctx, x, 371, 225);
  wire(ctx, 132, 159, 777, 159, 31);
  wire(ctx, 777, 159, 1362, 159, 26);
  wire(ctx, 1362, 159, 1860, 159, 25);
  wire(ctx, 108, 166, 753, 166, 35, '#9b8b73');
  wire(ctx, 753, 166, 1338, 166, 28, '#9b8b73');
  wire(ctx, 1338, 166, 1836, 166, 28, '#9b8b73');

  const intoHouse = clamp(entered);
  const humanX = intoHouse > 0 ? walkerX + (1645 - walkerX) * intoHouse : walkerX;
  man(ctx, humanX, 371 - intoHouse * 3, { scale: .78, time, walking: intoHouse < 1, alpha: 1 - intoHouse });
  // Sparse specks stay visible around the illuminated entrance.
  for (let i = 0; i < 12; i++) {
    const x = 1603 + hash(i + 100) * 85 + Math.sin(time * .5 + i) * 4;
    const y = 257 + hash(i + 200) * 105 + Math.sin(time * .7 + i * 3) * 3;
    rect(ctx, x, y, 1, 1, '#e6c78b');
  }
  ctx.restore();
}
