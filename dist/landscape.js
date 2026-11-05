// Hand-drawn, deterministic pixel scenery. World coordinates use the canvas's
// logical pixels (the game renders at 768 × 432 and scales with nearest-neighbor).
const TAU = Math.PI * 2;
const mix = (a, b, t) => a + (b - a) * t;
const hash = (n) => {
  const x = Math.sin(n * 127.13 + 71.77) * 43758.5453;
  return x - Math.floor(x);
};

function line(ctx, ax, ay, bx, by, color, thickness = 1) {
  let x = Math.round(ax), y = Math.round(ay);
  const endX = Math.round(bx), endY = Math.round(by);
  const dx = Math.abs(endX - x), sx = x < endX ? 1 : -1;
  const dy = -Math.abs(endY - y), sy = y < endY ? 1 : -1;
  let error = dx + dy;
  ctx.fillStyle = color;
  for (let guard = 0; guard < 4000; guard++) {
    ctx.fillRect(x, y, thickness, thickness);
    if (x === endX && y === endY) break;
    const e2 = error * 2;
    if (e2 >= dy) { error += dy; x += sx; }
    if (e2 <= dx) { error += dx; y += sy; }
  }
}

function steppedArea(ctx, width, height, profile, color, step = 3) {
  ctx.fillStyle = color;
  for (let x = -step; x < width + step; x += step) {
    const y = Math.floor(profile(x));
    ctx.fillRect(x, y, step, height - y + 1);
  }
}

export function groundAt(worldX, height = 432) {
  return Math.floor(height * (0.794 + Math.sin(worldX / 241 + 0.7) * 0.012 + Math.sin(worldX / 91) * 0.004));
}

function rock(ctx, x, y, size, seed) {
  x = Math.round(x); y = Math.round(y); size = Math.max(3, Math.round(size));
  const s = size;
  ctx.fillStyle = '#885637';
  ctx.fillRect(x - s * 0.9, y + 1, s * 2.1, Math.max(2, s * 0.2));
  ctx.fillStyle = '#8a6145';
  ctx.beginPath();
  ctx.moveTo(x - s, y);
  ctx.lineTo(x - s * 0.8, y - s * 0.6);
  ctx.lineTo(x - s * 0.2, y - s * (0.9 + hash(seed) * 0.2));
  ctx.lineTo(x + s * 0.5, y - s * 0.75);
  ctx.lineTo(x + s * 0.9, y - s * 0.25);
  ctx.lineTo(x + s, y);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#b18558';
  ctx.beginPath();
  ctx.moveTo(x - s, y - 1); ctx.lineTo(x - s * 0.8, y - s * 0.6);
  ctx.lineTo(x - s * 0.2, y - s * (0.9 + hash(seed) * 0.2));
  ctx.lineTo(x + s * 0.12, y - s * 0.55); ctx.lineTo(x - s * 0.25, y - 1);
  ctx.closePath(); ctx.fill();
  line(ctx, x - s * 0.62, y - s * 0.57, x - s * 0.22, y - s * 0.83, '#c9a575');
  if (s > 9) line(ctx, x + s * 0.12, y - s * 0.1, x + s * 0.33, y - s * 0.48, '#745039');
}

function dryGrass(ctx, x, y, seed, size = 1) {
  const tips = [
    [-12, -9], [-7, -17], [-2, -20], [3, -16], [10, -11], [13, -5],
  ];
  for (let i = 0; i < tips.length; i++) {
    const [tx, ty] = tips[i];
    const tipX = x + (tx + hash(seed + i) * 3) * size;
    const tipY = y + (ty + hash(seed + i * 7) * 4) * size;
    line(ctx, x, y, mix(x, tipX, 0.7), mix(y, tipY, 0.5), '#835b3e');
    line(ctx, mix(x, tipX, 0.7), mix(y, tipY, 0.5), tipX, tipY, '#a47b4c');
    if (i % 2 === 0) line(ctx, mix(x, tipX, 0.6), mix(y, tipY, 0.6), tipX + 3 * size, tipY + 1, '#b39460');
  }
  ctx.fillStyle = '#966440'; ctx.fillRect(Math.round(x - 3), Math.round(y), 7, 2);
}

export function drawLandscape(ctx, { width = 768, height = 432, time = 0, cameraX = 0, wind = 1 } = {}) {
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  const sy = height / 432;
  // Broad, almost imperceptible sky bands make a quiet canvas for the narration.
  const sky = ['#ead5ad', '#ecd7ae', '#eed9b0', '#f0dbb2', '#f1dcb2', '#f2ddb3', '#f2dbad', '#efd4a3'];
  for (let i = 0; i < sky.length; i++) {
    ctx.fillStyle = sky[i];
    ctx.fillRect(0, Math.floor(i * height / 10), width, Math.ceil(height / 10) + 1);
  }
  ctx.fillStyle = '#efd4a3'; ctx.fillRect(0, height * 0.7, width, height * 0.3);

  // A pale, stepped sun, partly washed away in bands of desert haze.
  const sunX = Math.round(width * 0.769 - cameraX * 0.018);
  const sunY = Math.round(height * 0.283), sunR = Math.round(27 * sy);
  ctx.fillStyle = '#f9e9c3';
  for (let y = -sunR; y <= sunR; y += 2) {
    const half = Math.floor(Math.sqrt(Math.max(0, sunR * sunR - y * y)) / 2) * 2;
    ctx.fillRect(sunX - half, sunY + y, half * 2, 2);
  }
  ctx.fillStyle = '#efd9ad';
  ctx.fillRect(sunX - sunR - 2, sunY + sunR * 0.3, sunR * 2 + 4, 2);
  ctx.fillStyle = '#f0d7a8';
  ctx.fillRect(sunX - sunR - 2, sunY + sunR * 0.62, sunR * 2 + 4, 3);

  // Far mesas. Their deliberately long horizontals stay almost still as we move.
  const farOffset = cameraX * 0.07;
  const far = x => height * (0.512 + Math.sin((x + farOffset) / 173) * 0.021 + Math.sin((x + farOffset) / 67) * 0.008);
  steppedArea(ctx, width, height, far, '#d9b28a', 4);
  const horizon = x => height * (0.555 + Math.sin((x + cameraX * 0.13 + 83) / 201) * 0.029 + Math.sin((x + cameraX * 0.13) / 90) * 0.009);
  steppedArea(ctx, width, height, horizon, '#d3a174', 3);

  // A sweeping dune crest and its cool shaded face.
  const dune = x => {
    const p = x + cameraX * 0.25;
    return height * (0.644 + Math.sin((p - 197) / 232) * 0.073 + Math.sin(p / 107) * 0.012);
  };
  steppedArea(ctx, width, height, dune, '#c99566', 2);
  const duneShade = x => {
    const p = x + cameraX * 0.25;
    return dune(x) + (14 + (Math.sin((p - 50) / 240) + 1) * 17) * sy;
  };
  steppedArea(ctx, width, height, duneShade, '#bf8458', 2);
  // Thin light on the windward edge, broken rather than outlined end-to-end.
  ctx.fillStyle = '#e1b17b';
  for (let x = 0; x < width; x += 3) {
    const p = x + cameraX * 0.25;
    if (Math.sin(p / 123) > -0.6) ctx.fillRect(x, Math.floor(dune(x)), 3, 1);
  }

  const near = x => height * (0.745 + Math.sin((x + cameraX * 0.5 + 400) / 277) * 0.036 + Math.sin((x + cameraX * 0.5) / 133) * 0.012);
  steppedArea(ctx, width, height, near, '#d09a65', 2);
  ctx.fillStyle = '#ddb07b';
  for (let x = 0; x < width; x += 4) {
    if (hash(Math.floor((x + cameraX * 0.5) / 4)) > 0.5) ctx.fillRect(x, Math.floor(near(x)) + 1, 3, 1);
  }

  // Ground shares its exact silhouette with the game's dust physics.
  steppedArea(ctx, width, height, x => groundAt(x + cameraX, height), '#ac744c', 2);
  ctx.fillStyle = '#cb925f';
  for (let x = 0; x < width; x += 2) ctx.fillRect(x, groundAt(x + cameraX, height), 2, 2);
  const lower = x => groundAt(x + cameraX, height) + 35 * sy + Math.sin((x + cameraX) / 155) * 8 * sy;
  steppedArea(ctx, width, height, lower, '#a36c48', 3);

  // Sparse scuffs and pebbles are anchored to the world, not random per frame.
  const first = Math.floor(cameraX / 13) - 2;
  const last = Math.ceil((cameraX + width) / 13) + 2;
  for (let i = first; i <= last; i++) {
    const worldX = i * 13 + hash(i + 14) * 11;
    const x = Math.floor(worldX - cameraX);
    const groundY = groundAt(worldX, height);
    const y = Math.floor(groundY + 7 + hash(i * 8 + 90) * (height - groundY - 9));
    ctx.fillStyle = hash(i + 75) > 0.4 ? '#bd8757' : '#915c40';
    ctx.fillRect(x, y, 2 + Math.floor(hash(i + 31) * 4), 1);
    if (i % 3 === 0) {
      ctx.fillStyle = '#c38b59';
      ctx.fillRect(x + 4, y + 3, 1, 1);
    }
  }
  // A few remembered landmarks give an otherwise empty place a sense of scale.
  const landmarks = [
    { x: 67, depth: 45, size: 12, kind: 'rock' },
    { x: 97, depth: 42, size: 5, kind: 'rock' },
    { x: 262, depth: 6, size: 0.72, kind: 'grass' },
    { x: 630, depth: 47, size: 19, kind: 'rock' },
    { x: 665, depth: 52, size: 7, kind: 'rock' },
    { x: 880, depth: 9, size: 0.85, kind: 'grass' },
    { x: 1160, depth: 35, size: 10, kind: 'rock' },
    { x: 1355, depth: 9, size: 0.7, kind: 'grass' },
    { x: 1560, depth: 30, size: 15, kind: 'rock' },
    { x: 1840, depth: 5, size: 0.65, kind: 'grass' },
    { x: 2130, depth: 44, size: 16, kind: 'rock' },
  ];
  for (let i = 0; i < landmarks.length; i++) {
    const item = landmarks[i], x = item.x - cameraX;
    if (x < -45 || x > width + 45) continue;
    const y = groundAt(item.x, height) + item.depth * sy;
    if (item.kind === 'rock') rock(ctx, x, y, item.size * sy, i + 8);
    else dryGrass(ctx, x, y, i + 5, item.size * sy);
  }

  // Fine airborne grains travel in long, low arcs. Motion stays peripheral.
  const windSpeed = 13 + Math.max(-8, wind * 5);
  for (let i = 0; i < 35; i++) {
    const range = width + 100;
    const x = ((hash(i + 190) * range + time * windSpeed * (0.6 + hash(i)) - cameraX * 0.36) % range + range) % range - 50;
    const y = height * (0.62 + hash(i + 600) * 0.31) + Math.sin(time * 0.6 + i) * 3;
    ctx.fillStyle = i % 4 ? '#e1b889' : '#eac79b';
    ctx.globalAlpha = 0.28 + hash(i + 12) * 0.24;
    ctx.fillRect(Math.floor(x), Math.floor(y), i % 6 === 0 ? 4 : 1, 1);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

// This is an open woven ball of dry stems, with asymmetric forked branches.
// Its silhouette and central voids remain legible even at a 17-pixel radius.
export function drawTumbleweed(ctx, x, y, r, angle, time = 0) {
  ctx.save();
  ctx.fillStyle = 'rgba(98, 64, 39, 0.17)';
  ctx.fillRect(Math.round(x - r * 0.7), Math.round(y + r - 1), Math.round(r * 1.45), 2);
  const transform = (px, py) => [
    x + (px * Math.cos(angle) - py * Math.sin(angle)) * r,
    y + (px * Math.sin(angle) + py * Math.cos(angle)) * r,
  ];
  const stem = (ax, ay, bx, by, color) => {
    const a = transform(ax, ay), b = transform(bx, by);
    line(ctx, a[0], a[1], b[0], b[1], color);
  };
  const dark = '#775637', mid = '#967044', light = '#c2a267';
  // Main bowed stems, each built from angular little segments.
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * TAU + 0.17;
    const spread = 0.63 + hash(i + 40) * 0.2;
    const side = i % 2 ? 1 : -1;
    const p1 = [Math.cos(a) * 0.94, Math.sin(a) * (0.8 + hash(i) * 0.16)];
    const p2 = [Math.cos(a + spread * side) * 0.63, Math.sin(a + spread * side) * 0.63];
    const p3 = [Math.cos(a + 1.4 * side) * 0.34, Math.sin(a + 1.4 * side) * 0.34];
    const p4 = [Math.cos(a + 2.4 * side) * 0.82, Math.sin(a + 2.4 * side) * 0.82];
    stem(...p1, ...p2, i % 3 ? mid : light);
    stem(...p2, ...p3, dark);
    stem(...p3, ...p4, mid);
    // A small outward fork, not a repeated radial spoke.
    stem(...p2, p2[0] + Math.cos(a - 0.7) * 0.28, p2[1] + Math.sin(a - 0.7) * 0.28, light);
  }
  // A discontinuous outer tangle gives the ball an irregular wispy silhouette.
  for (let i = 0; i < 15; i++) {
    if (i === 4 || i === 9 || i === 13) continue;
    const a = i / 15 * TAU;
    const b = (i + 0.86) / 15 * TAU;
    const rad1 = 0.86 + hash(i + 2) * 0.12;
    const rad2 = 0.83 + hash(i + 3) * 0.14;
    stem(Math.cos(a) * rad1, Math.sin(a) * rad1, Math.cos(b) * rad2, Math.sin(b) * rad2, i % 3 ? mid : light);
  }
  stem(-0.8, 0.31, -1.05, 0.44, light);
  stem(0.65, -0.5, 0.95, -0.7, light);
  stem(0.22, 0.71, 0.05, 1.02, mid);
  ctx.restore();
}

// The grain and the loose surface flake share this exact world-space point.
// Kept separate from drawLandscape so the roadside never inherits the origin.
export function dustBirthPoint(height = 432) {
  return { x: 240, y: groundAt(240, height) - 18 * (height / 432) };
}

function meteoritePixelPolygon(ctx, points, color) {
  const vertices = points.map(([x, y]) => [Math.round(x), Math.round(y)]);
  const minY = Math.min(...vertices.map(point => point[1]));
  const maxY = Math.max(...vertices.map(point => point[1]));
  ctx.fillStyle = color;
  // Scanline filling leaves hard pixel steps on every diagonal and round edge.
  for (let y = minY; y <= maxY; y++) {
    const crossings = [];
    const scanY = y + .5;
    for (let i = 0; i < vertices.length; i++) {
      const a = vertices[i], b = vertices[(i + 1) % vertices.length];
      if ((a[1] <= scanY && b[1] > scanY) || (b[1] <= scanY && a[1] > scanY)) {
        crossings.push(a[0] + (scanY - a[1]) * (b[0] - a[0]) / (b[1] - a[1]));
      }
    }
    crossings.sort((a, b) => a - b);
    for (let i = 0; i + 1 < crossings.length; i += 2) {
      const start = Math.ceil(crossings[i]);
      const end = Math.floor(crossings[i + 1]);
      if (end >= start) ctx.fillRect(start, y, end - start + 1, 1);
    }
  }
}

export function drawMeteoriteOrigin(ctx, {
  width = 768, height = 432, time = 0, cameraX = 0, birthProgress = 0,
} = {}) {
  // A cold, long-weathered object: no impact spectacle, only an unusual stone
  // resting where the wind has already moved a little sand around it.
  if (cameraX > 290 || cameraX + width < 155) return;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(-Math.round(cameraX), 0);
  const baseY = groundAt(240, height);
  const sy = height / 432;
  const x = 218;
  const shape = (points, color) => meteoritePixelPolygon(ctx,
    points.map(([px, py]) => [x + px, baseY + py * sy]), color);
  const pixel = (px, py, w, h, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x + px), Math.round(baseY + py * sy), w, Math.max(1, Math.round(h * sy)));
  };
  const stroke = (ax, ay, bx, by, color) => line(ctx,
    x + ax, baseY + ay * sy, x + bx, baseY + by * sy, color);

  // A shallow, wind-softened sand hollow rather than an impact crater.
  shape([[-60, 0], [-48, -5], [-22, -8], [20, -7], [48, -3],
    [60, 2], [49, 8], [20, 11], [-23, 10], [-49, 6]], '#a57550');
  shape([[-53, 1], [-36, -3], [-8, -5], [28, -3], [50, 1],
    [42, 6], [12, 8], [-27, 7]], '#916a4d');
  stroke(-59, 1, -48, -3, '#c38d5d');
  stroke(-48, -3, -37, -4, '#cd9866');

  // Blunt irregular fusion crust. The lower seven pixels will be buried again.
  shape([[-45, -3], [-44, -12], [-37, -25], [-24, -35], [-7, -41],
    [11, -39], [27, -31], [38, -20], [44, -6], [39, 3], [17, 6],
    [-16, 5], [-35, 2]], '#596363');
  // A subdued cool top face and the darker downwind side create volume without
  // a geometric crystal silhouette or a bright perimeter outline.
  shape([[-43, -13], [-36, -25], [-23, -34], [-7, -39], [10, -37],
    [23, -30], [7, -28], [-2, -22], [-18, -20], [-30, -9]], '#74807a');
  shape([[10, -37], [27, -30], [37, -20], [43, -6], [38, 2],
    [18, 5], [11, -6], [17, -16], [10, -23]], '#485557');
  shape([[-40, -7], [-27, -16], [-17, -16], [-8, -10], [6, -8],
    [15, 3], [-13, 4], [-34, 0]], '#626a62');

  // Old rust and weathered patches interrupt the blue-grey body, quietly
  // connecting it to the ochre palette of the surrounding earth.
  shape([[-33, -25], [-24, -31], [-20, -26], [-25, -20], [-34, -17]], '#88765b');
  shape([[-29, -24], [-24, -27], [-24, -23], [-28, -21]], '#a08660');
  shape([[4, -18], [11, -19], [16, -14], [12, -9], [7, -10]], '#7b6c55');
  shape([[27, -10], [35, -13], [38, -8], [33, -4], [28, -5]], '#786952');
  pixel(-16, -9, 5, 2, '#8e7b5c');
  pixel(-35, -12, 3, 1, '#a18a62');
  pixel(9, -33, 3, 1, '#889385');

  // Restrained thumbprint-like depressions, each with a light worn lower rim.
  shape([[-15, -31], [-9, -32], [-5, -29], [-7, -26], [-13, -26], [-17, -28]], '#566260');
  stroke(-13, -25, -8, -25, '#8b9586');
  shape([[-29, -13], [-22, -15], [-18, -12], [-20, -8], [-27, -8], [-30, -10]], '#485656');
  stroke(-26, -7, -21, -7, '#7b8779');
  shape([[-1, -20], [4, -21], [8, -18], [6, -15], [0, -15], [-2, -17]], '#465355');
  stroke(0, -14, 5, -14, '#788174');
  shape([[25, -25], [29, -24], [31, -21], [28, -19], [24, -21]], '#39494d');
  stroke(25, -18, 28, -18, '#65736d');

  // A few broken metallic facets, not a continuous fluorescent seam.
  stroke(-19, -35, -14, -37, '#a4a58b');
  pixel(-13, -37, 3, 1, '#b8b49a');
  pixel(-31, -20, 2, 1, '#a5a18a');
  pixel(-4, -7, 2, 1, '#8d9280');

  // A tiny surface chip sits at precisely (240, ground - 18). Its seam stays
  // dark after the grain leaves, instead of becoming a permanent bright jewel.
  stroke(13, -29, 18, -26, '#414f51');
  stroke(18, -26, 17, -22, '#414f51');
  stroke(17, -22, 22, -18, '#3f4e50');
  shape([[19, -22], [24, -21], [27, -18], [23, -16], [20, -18]], '#767a6b');
  pixel(21, -19, 2, 2, '#5a665e');

  // Sand overlaps the bottom edge in irregular, shallow tongues. This physical
  // contact is important: the stone belongs to the desert, not on a pedestal.
  shape([[-48, 1], [-37, -1], [-31, 1], [-21, 0], [-14, 3], [-6, 2],
    [5, 4], [15, 2], [23, 3], [32, 0], [42, -1], [49, 2], [51, 7],
    [35, 11], [5, 12], [-27, 9], [-45, 6]], '#bd885a');
  shape([[-47, 5], [-30, 6], [-15, 8], [6, 8], [29, 6], [47, 3],
    [50, 6], [36, 10], [5, 11], [-27, 8]], '#cb9562');
  pixel(-36, 0, 4, 1, '#d4a16a');
  pixel(-19, 2, 3, 1, '#d4a16a');
  pixel(15, 3, 4, 1, '#d4a16a');
  pixel(36, 0, 5, 1, '#d4a16a');
  pixel(-48, 9, 3, 1, '#c18a5b');
  pixel(44, 10, 4, 1, '#c18a5b');

  const remaining = 1 - Math.min(1, Math.max(0, birthProgress));
  if (remaining > 0) {
    const birth = dustBirthPoint(height);
    ctx.globalAlpha *= remaining * (.92 + Math.sin(time * .9) * .08);
    ctx.fillStyle = '#eee0b6';
    ctx.fillRect(Math.round(birth.x), Math.round(birth.y), 1, 1);
  }
  ctx.restore();
}
