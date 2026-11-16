import { drawLandscape, drawMeteoriteOrigin, groundAt } from './landscape.js?v=cleanup-20261116';

export const METEOR_ARRIVAL_DURATION = 9.2;

const TAU = Math.PI * 2;
// The first shot watches Earth from orbit, the meteor enters frame. Then the
// camera falls inside it, crosses the atmosphere in layers, and pulls back.
const EARTH_SHOT = 2.4;
const IMPACT_TIME = 4.64;
const FOLLOW_END = 3.58;
const POV_END = 1.98;
const SWING_END = 3.06;
const clamp = n => Math.max(0, Math.min(1, n));
const ease = n => { const p = clamp(n); return p * p * (3 - 2 * p); };
const colorMix = (a, b, p) => {
  const from = parseInt(a.slice(1), 16), to = parseInt(b.slice(1), 16);
  const rgb = [16, 8, 0].map(shift => Math.round(((from >> shift) & 255) * (1 - p) + ((to >> shift) & 255) * p));
  return `rgb(${rgb.join(',')})`;
};
const hash = n => {
  const value = Math.sin(n * 127.13 + 71.77) * 43758.5453;
  return value - Math.floor(value);
};
// Positions and material variation are fixed once. Animation depends only on
// simulation time; pausing cannot advance debris, grain, or star trajectories.
const STARS = Array.from({ length: 68 }, (_, i) => ({
  angle: hash(i + 19) * TAU, depth: hash(i + 701), speed: .48 + hash(i + 84),
  length: hash(i + 37), alpha: .35 + hash(i + 98) * .5, near: i % 3 === 0,
}));
const FRAGMENTS = Array.from({ length: 17 }, (_, i) => ({
  offset: hash(i + 120), distance: hash(i + 314), side: hash(i + 738) * 2 - 1,
  speed: .7 + hash(i + 410), size: i % 6 === 0 ? 2 : 1,
}));
const CLOUDS = Array.from({ length: 54 }, (_, i) => ({
  x: hash(i + 220), y: hash(i + 354), w: 11 + hash(i + 789) * 43,
  h: 2 + hash(i + 156) * 7, land: i % 4 === 0,
}));
const EARTH_CLOUDS = Array.from({ length: 62 }, (_, i) => ({
  angle: hash(i + 2050) * TAU,
  distance: Math.sqrt(hash(i + 2150)) * .93,
  size: 2 + hash(i + 2250) * 7,
  stretch: 1 + hash(i + 2350) * 3.4,
  alpha: .12 + hash(i + 2450) * .27,
  tone: hash(i + 2550),
}));
let backdropCache = null;
const frameBuffers = new Map();

function rect(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
}

function line(ctx, ax, ay, bx, by, color, thickness = 1) {
  let x = Math.round(ax), y = Math.round(ay);
  const endX = Math.round(bx), endY = Math.round(by);
  const dx = Math.abs(endX - x), sx = x < endX ? 1 : -1;
  const dy = -Math.abs(endY - y), sy = y < endY ? 1 : -1;
  let error = dx + dy;
  ctx.fillStyle = color;
  for (let guard = 0; guard < 6000; guard++) {
    ctx.fillRect(x, y, thickness, thickness);
    if (x === endX && y === endY) break;
    const e2 = error * 2;
    if (e2 >= dy) { error += dy; x += sx; }
    if (e2 <= dx) { error += dx; y += sy; }
  }
}

function polygon(ctx, points, color) {
  const vertices = points.map(([x, y]) => [Math.round(x), Math.round(y)]);
  const minY = Math.max(-200, Math.min(...vertices.map(point => point[1])));
  const maxY = Math.min(900, Math.max(...vertices.map(point => point[1])));
  ctx.fillStyle = color;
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

function paintSpaceBackdrop(ctx, width, height) {
  const colors = ['#0a1023', '#0e1730', '#14203b', '#1a2a43', '#24394b'];
  for (let i = 0; i < colors.length; i++) rect(ctx, 0, i * height / 5, width, height / 5 + 1, colors[i]);
  // Thin, broken blue-violet nebulae: broad shapes, pixel-stepped edges and
  // no blurred textures. Cached once, they add depth without per-frame noise.
  ctx.save();
  for (let band = 0; band < 7; band++) {
    ctx.globalAlpha = .04 + band * .006;
    for (let x = -24, col = 0; x < width + 24; x += 12, col++) {
      const center = height * .09 + x * .195 + Math.sin(x / 109) * 16;
      const thickness = 90 - band * 11 + Math.sin(x / 81 + band) * 7;
      const shift = (hash(col * 7 + band * 31) - .5) * 8;
      rect(ctx, x + shift, center - thickness / 2, 12, thickness, band % 2 ? '#554477' : '#334c7c');
    }
  }
  for (let i = 0; i < 46; i++) {
    const x = hash(i + 1100) * width;
    const y = hash(i + 1200) * height * .8;
    ctx.globalAlpha = .25 + hash(i + 1300) * .4;
    rect(ctx, x, y, 1, 1, i % 5 ? '#8e9cb2' : '#d9d6c6');
  }
  ctx.restore();
}

function spaceBackdrop(ctx, width, height) {
  if (!backdropCache || backdropCache.width !== width || backdropCache.height !== height) {
    let canvas = null;
    if (typeof OffscreenCanvas !== 'undefined') canvas = new OffscreenCanvas(width, height);
    else if (typeof document !== 'undefined') {
      canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height;
    }
    if (canvas) {
      paintSpaceBackdrop(canvas.getContext('2d'), width, height);
      backdropCache = { width, height, canvas };
    }
  }
  if (backdropCache?.canvas) ctx.drawImage(backdropCache.canvas, 0, 0);
  else paintSpaceBackdrop(ctx, width, height);
}

function earthRamp(light, low, mid, high) {
  return light < .46 ? colorMix(low, mid, light / .46)
    : colorMix(mid, high, (light - .46) / .54);
}

// Earth is painted once per radius: ocean, continents, ice, night lights and
// three thin air rings. Clouds and the incoming meteor move over the still globe.
function earthBase(radius) {
  const pad = 18, size = radius * 2 + pad * 2, center = radius + pad;
  return renderLayer(`earth-${radius}`, size, size, layer => {
    for (let y = 0; y < size; y += 2) {
      for (let x = 0; x < size; x += 2) {
        const nx = (x + 1 - center) / radius, ny = (y + 1 - center) / radius;
        if (nx * nx + ny * ny > 1) continue;
        let light = clamp(.98 - nx * .6 - ny * .34);
        light = light * light * (3 - 2 * light);
        const field = Math.sin(nx * 3.1 + 1.5) + Math.sin(ny * 4.3 - .7) * .85
          + Math.sin((nx + ny) * 2.5 + 2.2) * .55 + Math.sin(nx * 7.3 - ny * 5.1) * .35
          + Math.sin(ny * 9.7 + 1.1) * .22;
        const polar = Math.abs(ny) > .83 - Math.sin(nx * 6.3) * .05;
        const land = field > .58;
        const desert = Math.sin(nx * 5.2 + ny * 3.1) > .42;
        let color;
        if (polar) color = earthRamp(light, '#4d626b', '#9fb2b1', '#e6ece6');
        else if (land) color = desert
          ? earthRamp(light, '#2a2119', '#6b583c', '#bda06c')
          : earthRamp(light, '#1d2b24', '#4d6041', '#8e9c65');
        else color = earthRamp(light, '#081a29', '#1d4964', '#3b83a5');
        if (land && light < .3 && hash(Math.floor(x / 2) * 131 + Math.floor(y / 2) * 17) > .986) color = '#efc079';
        rect(layer, x, y, 2, 2, color);
      }
    }
    // Thin inner atmosphere rings foreshadow the layers the meteor will cross.
    for (let ring = 0; ring < 3; ring++) {
      const r = radius - 2 - ring * 3;
      layer.globalAlpha = .28 - ring * .07;
      for (let y = center - r; y <= center + r; y += 1) {
        const dy = (y - center) / r;
        if (Math.abs(dy) > 1) continue;
        const half = r * Math.sqrt(1 - dy * dy);
        rect(layer, center - half, y, 2, 1, '#8fd4e2');
        rect(layer, center + half - 2, y, 2, 1, '#5fa7c4');
      }
    }
    // Stepped airglow outside the limb.
    for (let ring = 0; ring < 4; ring++) {
      const r = radius + 2 + ring * 4;
      layer.globalAlpha = [.6, .34, .17, .08][ring];
      for (let y = center - r; y <= center + r; y += 1) {
        const dy = (y - center) / r;
        if (Math.abs(dy) > 1) continue;
        const half = r * Math.sqrt(1 - dy * dy);
        rect(layer, center - half - 1, y, 2, 1, '#93d9e8');
        rect(layer, center + half - 1, y, 2, 1, '#63a8c2');
      }
    }
    layer.globalAlpha = 1;
  });
}

function earthFromSpace(ctx, width, height, time, reducedMotion) {
  spaceBackdrop(ctx, width, height);
  const radius = Math.round(height * .3);
  const cx = width * .5, cy = height * .6 + Math.sin(time * .7) * 1.2;
  const base = earthBase(radius);
  if (base) ctx.drawImage(base, Math.round(cx - radius - 18), Math.round(cy - radius - 18));

  // Clouds turn slowly with the globe; only puffs inside the limb are kept.
  ctx.save();
  for (const cloud of EARTH_CLOUDS) {
    const angle = cloud.angle + time * .045;
    const px = cx + Math.cos(angle) * cloud.distance * radius;
    const py = cy + Math.sin(angle) * cloud.distance * radius * .92;
    const dx = (px - cx) / radius, dy = (py - cy) / radius;
    if (dx * dx + dy * dy > .93) continue;
    const sun = clamp(.9 - dx * .65);
    ctx.globalAlpha = cloud.alpha * (.45 + sun * .55);
    const w = cloud.size * cloud.stretch;
    rect(ctx, px, py, w, 2, cloud.tone > .55 ? '#e6efea' : '#c8dde1');
    if (cloud.tone > .75) rect(ctx, px + w * .22, py - 1, w * .46, 1, '#f4f7f0');
  }
  ctx.restore();

  // Long weather bands keep the surface from reading as flat noise.
  ctx.save();
  for (let i = 0; i < 7; i++) {
    const angle = hash(i + 2860) * TAU + time * .03;
    const distance = .28 + hash(i + 2960) * .58;
    const bx = cx + Math.cos(angle) * distance * radius;
    const by = cy + Math.sin(angle) * distance * radius * .9;
    ctx.globalAlpha = .12 + hash(i + 3060) * .12;
    rect(ctx, bx, by, 16 + hash(i + 3160) * 44, 2, '#e7efe9');
    rect(ctx, bx + 6, by - 2, 20 + hash(i + 3260) * 26, 1, '#f3f6ef');
  }
  ctx.restore();

  // Deep-space meteor: cold and small at first, then heated as it nears the air.
  const travel = ease((time - .28) / (EARTH_SHOT - .72));
  if (travel > 0) {
    const endX = cx + radius * .52, endY = cy - radius * .7;
    const headX = width * .91 + (endX - width * .91) * travel + Math.sin(travel * 3.4) * 8;
    const headY = -18 + (endY + 18) * travel - Math.sin(travel * Math.PI) * 18;
    const ux = (endX - width * .91), uy = (endY + 18);
    const span = Math.hypot(ux, uy) || 1;
    const dirX = ux / span, dirY = uy / span;
    const size = 2 + travel * 8;
    const tail = 12 + travel * 92;
    ctx.save();
    for (let i = 0; i < 5; i++) {
      const k = i / 5;
      ctx.globalAlpha = (1 - k) * .5;
      line(ctx, headX - dirX * tail * k, headY - dirY * tail * k,
        headX - dirX * tail * (k + .2), headY - dirY * tail * (k + .2),
        i < 2 ? '#ffe9bf' : '#f0b070');
    }
    ctx.globalAlpha = .18;
    rect(ctx, headX - size * 1.4, headY - size * 1.4, size * 2.8, size * 2.8, '#ffce8b');
    ctx.globalAlpha = 1;
    rect(ctx, headX - size / 2, headY - size / 2, size, size, '#f5cf94');
    rect(ctx, headX, headY, Math.max(1, size * .5), Math.max(1, size * .5), '#fff7e2');
    ctx.restore();
  }

  // Contact flash where the rock meets the air, then a warm cut into the dive.
  const contact = clamp((time - (EARTH_SHOT - .62)) / .42);
  if (contact > 0) {
    ctx.save();
    ctx.globalAlpha = contact * .55;
    const rr = 3 + contact * 24;
    for (let a = 0; a < TAU; a += .09) {
      rect(ctx, cx + radius * .52 + Math.cos(a) * rr,
        cy - radius * .7 + Math.sin(a) * rr, 1, 1, '#ffe6b8');
    }
    ctx.restore();
  }
  const flash = clamp((time - (EARTH_SHOT - .34)) / .34);
  if (flash > 0) {
    ctx.save();
    ctx.globalAlpha = flash * (reducedMotion ? .22 : .5);
    rect(ctx, 0, 0, width, height, '#fff2d6');
    ctx.restore();
  }
}

function frameBuffer(name, width, height) {
  let buffer = frameBuffers.get(name);
  if (!buffer || buffer.width !== width || buffer.height !== height) {
    if (typeof OffscreenCanvas !== 'undefined') buffer = new OffscreenCanvas(width, height);
    else if (typeof document !== 'undefined') {
      buffer = document.createElement('canvas');
      buffer.width = width; buffer.height = height;
    } else return null;
    buffer.width = width; buffer.height = height;
    frameBuffers.set(name, buffer);
  }
  return buffer;
}

function renderLayer(name, width, height, paint) {
  const buffer = frameBuffer(name, width, height);
  if (!buffer) return null;
  const layer = buffer.getContext('2d');
  layer.imageSmoothingEnabled = false;
  layer.clearRect(0, 0, width, height);
  paint(layer);
  return buffer;
}

function space(ctx, width, height, time, reducedMotion) {
  spaceBackdrop(ctx, width, height);
  const horizonApproach = ease((time - 1.6) / 1.45);
  const vanishX = width * .43;
  const vanishY = height * .32;
  const travel = Math.pow(time + .3, 2.35) * (reducedMotion ? 17 : 68);
  for (let i = 0; i < STARS.length; i++) {
    const star = STARS[i], angle = star.angle;
    const distance = 19 + ((star.depth * 610 + travel * star.speed * (star.near ? 1.5 : .65)) % 690);
    const sx = vanishX + Math.cos(angle) * distance * 1.3;
    const sy = vanishY + Math.sin(angle) * distance;
    const streak = (1 + Math.pow(time / 2.7, 2) * (star.near ? 26 + star.length * 71 : 9 + star.length * 20)) * (reducedMotion ? .1 : 1);
    const tailX = sx - Math.cos(angle) * streak * 1.3;
    const tailY = sy - Math.sin(angle) * streak;
    ctx.globalAlpha = star.alpha * (star.near ? 1 : .65);
    line(ctx, tailX, tailY, sx, sy, i % 7 === 0 ? '#eee4d5' : '#9db8d0');
    if (star.near) rect(ctx, sx, sy, 2, 1, '#dbe9e4');
  }
  ctx.globalAlpha = 1;
  // The curved limb expands rapidly toward the camera as the atmosphere nears.
  const radius = height * (1.03 + horizonApproach * 1.55);
  const top = height * (.72 - horizonApproach * .55);
  const centerX = width * .43;
  const centerY = top + radius;
  const surfaceY = x => centerY - Math.sqrt(Math.max(0, radius * radius - (x - centerX) * (x - centerX)));
  const atmosphere = colorMix('#5ab8d0', '#c0c9bd', horizonApproach);
  const body = colorMix('#354e64', '#b3b6a1', horizonApproach);
  const innerLimb = colorMix('#acd7dc', '#d0d0b7', horizonApproach);
  for (let x = -2; x <= width; x += 2) {
    const y = Math.floor(surfaceY(x));
    if (y > height + 8) continue;
    rect(ctx, x, y - 12 - horizonApproach * 4, 2, 7, '#294663');
    rect(ctx, x, y - 6 - horizonApproach * 4, 2, 7 + horizonApproach * 4, atmosphere);
    rect(ctx, x, y + 2, 2, height - y + 1, body);
    rect(ctx, x, y + 1, 2, 2, innerLimb);
  }
  // Broad broken patches read as land/cloud bands, not a photographic planet.
  for (const cloud of CLOUDS) {
    const x = cloud.x * width;
    const y = surfaceY(x) + 19 + cloud.y * height * .6;
    if (y > height) continue;
    const w = cloud.w * (1 + horizonApproach);
    ctx.globalAlpha = cloud.land ? .32 : .23;
    rect(ctx, x, y, w, cloud.h, cloud.land ? '#618078' : colorMix('#b4c9cb', '#dfd0ac', horizonApproach));
    if (!cloud.land) rect(ctx, x + w * .2, y - 2, w * .6, 2, '#c4d5cf');
  }
  ctx.globalAlpha = 1;
}

function desert(ctx, width, height, meteorite = false) {
  // A time-zero base makes the final frame exactly the following desert frame.
  drawLandscape(ctx, { width, height, time: 0, cameraX: 0, wind: 1 });
  if (meteorite) drawMeteoriteOrigin(ctx, { width, height, time: 0, cameraX: 0, birthProgress: 0 });
}

function plasmaTail(ctx, point, radius, tailLength, strength = 1) {
  ctx.save();
  // Violet and cyan are the thin outer shock sheath, not a circular magic aura.
  ctx.globalAlpha = strength * .25;
  polygon(ctx, [point(-radius * 1.2, 0), point(0, -radius * 1.58),
    point(tailLength * .48, -radius * .95), point(tailLength * 1.15, 0),
    point(tailLength * .57, radius * .8), point(0, radius * 1.58)], '#aaa0e7');
  ctx.globalAlpha = strength * .46;
  polygon(ctx, [point(-radius, 0), point(0, -radius * 1.25),
    point(tailLength * .41, -radius * .76), point(tailLength, 0),
    point(tailLength * .4, radius * .64), point(0, radius * 1.25)], '#78cce0');
  ctx.globalAlpha = strength;
  polygon(ctx, [point(-radius, 0), point(0, -radius * .92), point(tailLength * .36, -radius * .67),
    point(tailLength * .95, -radius * .06), point(tailLength * .58, radius * .26),
    point(tailLength * .75, radius * .1), point(tailLength * .3, radius * .62), point(0, radius)], '#edaa58');
  polygon(ctx, [point(-radius * .95, 0), point(-radius * .1, -radius * .66),
    point(tailLength * .4, -radius * .3), point(tailLength * .79, 0),
    point(tailLength * .34, radius * .4), point(-radius * .1, radius * .65)], '#f8d48a');
  polygon(ctx, [point(-radius * 1.05, 0), point(-radius * .35, -radius * .4),
    point(tailLength * .29, -radius * .12), point(tailLength * .53, 0),
    point(tailLength * .25, radius * .18), point(-radius * .35, radius * .44)], '#fff6d7');
  ctx.restore();
}

function bowShock(ctx, point, radius, strength) {
  ctx.save();
  let previous = null;
  for (let i = 0; i <= 20; i++) {
    const across = i / 10 - 1;
    const current = point(-radius * (1.7 - across * across * .7), across * radius * 1.55);
    if (previous) {
      ctx.globalAlpha = strength * .25;
      line(ctx, ...previous, ...current, '#8da5e2', 3);
      ctx.globalAlpha = strength * (.5 + (1 - Math.abs(across)) * .32);
      line(ctx, ...previous, ...current, '#b3e2ea');
    }
    previous = current;
  }
  ctx.restore();
}

function meteorFrame(width, height, headX, headY) {
  const dx = width - 17 - 218, dy = 11 - groundAt(240, height);
  const distance = Math.hypot(dx, dy);
  const ux = dx / distance, uy = dy / distance;
  return (back, across) => [headX + ux * back - uy * across, headY + uy * back + ux * across];
}

function trackedMeteor(ctx, width, height, time, reducedMotion) {
  const pull = ease((time - 2.78) / (FOLLOW_END - 2.78));
  const heat = ease((time - 1.76) / .94);
  const followX = width * .56 - time * 2 + Math.sin(time * .9) * 3;
  const followY = height * .39 + Math.sin(time * .8) * 4;
  const headX = followX * (1 - pull) + (width - 17) * pull;
  const headY = followY * (1 - pull) + 11 * pull;
  const radius = (30 + Math.min(time, 2.7) * 1.7) * (1 - pull) + 8 * pull;
  const tailLength = (100 + heat * 155) * (1 - pull) + 130 * pull;
  const point = meteorFrame(width, height, headX, headY);
  ctx.save();
  if (heat > 0) plasmaTail(ctx, point, radius, tailLength, heat);
  // The same angular grey-blue core is followed from cold space into ram heat.
  const angle = .23 + time * .36;
  const rotate = ([x, y]) => [headX + (x * Math.cos(angle) - y * Math.sin(angle)) * radius,
    headY + (x * Math.sin(angle) + y * Math.cos(angle)) * radius];
  polygon(ctx, [[-.86, -.25], [-.67, -.72], [-.15, -.94], [.39, -.75], [.83, -.3],
    [.79, .32], [.35, .79], [-.24, .83], [-.73, .4]].map(rotate), '#536b7b');
  polygon(ctx, [[-.86, -.25], [-.67, -.72], [-.15, -.94], [.39, -.75], [.06, -.24],
    [-.25, -.08], [-.37, .4], [-.73, .4]].map(rotate), '#8d9e9d');
  polygon(ctx, [[.39, -.75], [.83, -.3], [.79, .32], [.35, .79], [.17, .26], [.06, -.24]].map(rotate), '#354c61');
  polygon(ctx, [[-.35, -.35], [-.06, -.48], [.1, -.3], [.03, -.07], [-.23, -.12]].map(rotate), '#5b7581');
  line(ctx, ...rotate([-.57, -.55]), ...rotate([-.25, -.7]), '#b5bdb0');
  line(ctx, ...rotate([-.13, .3]), ...rotate([.03, .46]), '#829693');
  line(ctx, ...rotate([.27, -.3]), ...rotate([.16, -.02]), '#243f54');
  // The nose heats first. A white sliver and a detached, open bow shock carry
  // the impact pressure while the dark trailing core remains recognisable.
  if (heat > 0) {
    ctx.globalAlpha = heat;
    polygon(ctx, [point(-radius * 1.01, 0), point(-radius * .53, -radius * .7),
      point(-radius * .36, -radius * .65), point(-radius * .79, 0),
      point(-radius * .31, radius * .7), point(-radius * .55, radius * .73)], '#ffd38b');
    let previous = null;
    for (let i = 0; i <= 10; i++) {
      const a = i / 5 - 1;
      const current = point(-radius * (1.02 - a * a * .3), a * radius * .67);
      if (previous) line(ctx, ...previous, ...current, '#fff7dc', 2);
      previous = current;
    }
    bowShock(ctx, point, radius, heat);
  }
  const count = reducedMotion ? 8 : FRAGMENTS.length;
  for (let i = 0; i < count; i++) {
    const fragment = FRAGMENTS[i];
    const loop = (fragment.offset + time * fragment.speed * .45) % 1;
    const back = radius * 1.2 + loop * (130 + heat * 100);
    const across = fragment.side * (radius * .8 + loop * 18);
    const at = point(back, across);
    ctx.globalAlpha = (.75 - loop * .5) * (1 - pull * .2);
    const color = heat > .5 && i % 4 ? '#f4ce8c' : '#c3d1cc';
    rect(ctx, at[0], at[1], fragment.size, fragment.size, color);
    if (!reducedMotion) line(ctx, ...at, ...point(back + 4 + heat * 12, across), color);
  }
  if (heat > .2) for (let i = 0; i < (reducedMotion ? 3 : 10); i++) {
    const fragment = FRAGMENTS[i];
    const across = (i % 2 ? 1 : -1) * (radius * 2 + fragment.distance * 87);
    const back = ((time * (reducedMotion ? 40 : 190) + fragment.offset * 190) % 280) - 100;
    ctx.globalAlpha = heat * .32;
    line(ctx, ...point(back, across), ...point(back + 22 + fragment.distance * 55, across), i % 2 ? '#d0e5e2' : '#dec0df');
  }
  ctx.restore();
}

const AIR_LAYERS = [
  { start: .16, duration: .54, tint: '#a6d9e6', lit: '#e7f7f8', shade: '#6f97ab', rgb: '166,217,230', seed: 3300, count: 30, thickness: .1 },
  { start: .74, duration: .5, tint: '#dbe9e5', lit: '#f4faf4', shade: '#8aa7a4', rgb: '219,233,229', seed: 3400, count: 34, thickness: .13 },
  { start: 1.14, duration: .5, tint: '#d8c9a4', lit: '#f3e6c6', shade: '#a98a67', rgb: '216,201,164', seed: 3500, count: 32, thickness: .15 },
  { start: 1.5, duration: .42, tint: '#d8b489', lit: '#f7dfb6', shade: '#a87d55', rgb: '216,180,137', seed: 3600, count: 30, thickness: .18 },
];

// Three cloud/haze decks sweep upward past the camera, one after another, so
// the descent reads as crossing the atmosphere rather than a single flash.
function atmosphereLayers(ctx, width, height, time) {
  for (const layer of AIR_LAYERS) {
    const p = (time - layer.start) / layer.duration;
    if (p <= 0 || p >= 1) continue;
    const fade = Math.sin(p * Math.PI);
    const y = height * (1.18 - p * 1.4);
    const thickness = height * layer.thickness * (.75 + fade * .5);
    ctx.save();
    // Soft gradient body gives the deck volume before the puffs are added.
    const body = ctx.createLinearGradient(0, y - thickness * .6, 0, y + thickness * .6);
    body.addColorStop(0, `rgba(${layer.rgb},0)`);
    body.addColorStop(.42, `rgba(${layer.rgb},${.3 * fade})`);
    body.addColorStop(.58, `rgba(${layer.rgb},${.3 * fade})`);
    body.addColorStop(1, `rgba(${layer.rgb},0)`);
    ctx.fillStyle = body;
    ctx.fillRect(0, y - thickness * .6, width, thickness * 1.2);
    // Banks sit at seven depths, stacked into small cumulus piles with a lit top
    // and shaded base, so each deck reads as weather rather than dashed streaks.
    for (let b = 0; b < 7; b++) {
      const bx = hash(b + layer.seed + 400) * width;
      const by = y + (hash(b + layer.seed + 500) - .5) * thickness * 1.3;
      const bw = 42 + hash(b + layer.seed + 600) * 130;
      const bh = 2 + hash(b + layer.seed + 700) * 2.4;
      const rows = 2 + (b % 3 === 0 ? 1 : 0);
      const tone = .18 + hash(b + layer.seed + 900) * .16;
      for (let r = 0; r < rows; r++) {
        const rw = bw * (1 - r * .3);
        const rx = bx + (bw - rw) * .5 + (r ? (hash(b + r + 800) - .5) * 10 : 0);
        const ry = by - r * (bh + 1);
        ctx.globalAlpha = fade * tone * (r ? .7 : 1);
        rect(ctx, rx, ry, rw, Math.max(1, bh - r * .5), r ? layer.lit : layer.tint);
      }
      ctx.globalAlpha = fade * .16;
      rect(ctx, bx + bw * .08, by + bh, bw * .8, 1, layer.shade);
    }
    // Thin wisps fill the gaps between banks.
    for (let i = 0; i < 14; i++) {
      const x = hash(i + layer.seed + 1000) * width;
      const yy = y + (hash(i + layer.seed + 1100) - .5) * thickness * 1.6;
      ctx.globalAlpha = fade * (.1 + hash(i + layer.seed + 1200) * .14);
      rect(ctx, x, yy, 14 + hash(i + layer.seed + 1300) * 58, 1, layer.lit);
    }
    // A soft crest marks the top of each deck as it rushes overhead.
    const crest = ctx.createLinearGradient(0, 0, width, 0);
    crest.addColorStop(0, `rgba(${layer.rgb},0)`);
    crest.addColorStop(.22, `rgba(${layer.rgb},${.3 * fade})`);
    crest.addColorStop(.78, `rgba(${layer.rgb},${.3 * fade})`);
    crest.addColorStop(1, `rgba(${layer.rgb},0)`);
    ctx.fillStyle = crest;
    ctx.fillRect(0, y - 1, width, 1.5);
    ctx.restore();
  }
}

// First-person descent: the camera sits inside the rock, looking down the
// fall line. Stars stream outward, the planet rises, and the meteor's own rim
// frames the view until the camera pulls back.
function povDive(ctx, width, height, time, reducedMotion) {
  const vx = width * .56, vy = height * .39;
  const colors = ['#05070f', '#070c17', '#0a111f', '#0d1727', '#111d2f'];
  for (let i = 0; i < colors.length; i++) rect(ctx, 0, i * height / 5, width, height / 5 + 1, colors[i]);
  ctx.save();
  for (let band = 0; band < 5; band++) {
    ctx.globalAlpha = .03 + band * .008;
    for (let x = -20; x < width + 20; x += 14) {
      const center = height * .16 + x * .17 + Math.sin(x / 96 + band) * 14;
      rect(ctx, x, center - 24 - band * 8, 15, 48 + band * 16, band % 2 ? '#3a4563' : '#2a3a52');
    }
  }
  ctx.restore();
  // The fixed star field streams outward from the fall line.
  const travel = Math.pow(time + .35, 2.1) * (reducedMotion ? 24 : 84);
  const spread = 1.52;
  for (let i = 0; i < STARS.length; i++) {
    const star = STARS[i];
    const distance = 10 + ((star.depth * 430 + travel * star.speed) % 540);
    const x = vx + Math.cos(star.angle) * distance * spread;
    const y = vy + Math.sin(star.angle) * distance;
    const near = clamp((distance - 120) / 420);
    const streak = (2 + near * (11 + time * 22)) * (reducedMotion ? .3 : 1);
    const tailX = x - Math.cos(star.angle) * streak * spread;
    const tailY = y - Math.sin(star.angle) * streak;
    ctx.globalAlpha = star.alpha * (.35 + near * .65);
    line(ctx, tailX, tailY, x, y, i % 7 === 0 ? '#ffeed3' : (i % 3 ? '#8fa9c6' : '#dfc9a9'));
    if (star.near && near > .4) rect(ctx, x, y, 2, 1, '#f4ead6');
  }
  ctx.globalAlpha = 1;
  // The planet rises to fill the view during the fall.
  const approach = ease((time - .08) / 1.5);
  const radius = height * (3.2 - approach * 1.2);
  const top = height * (1.46 - approach * .78);
  const surfaceY = x => top + radius - Math.sqrt(Math.max(0, radius * radius - (x - vx) * (x - vx)));
  const atmosphere = colorMix('#4a8fb7', '#dfb483', approach);
  const body = colorMix('#22384f', '#7a5a3f', approach);
  const innerLimb = colorMix('#9fcbd7', '#f0d2a2', approach);
  for (let x = -2; x <= width; x += 2) {
    const y = Math.floor(surfaceY(x));
    if (y > height + 10) continue;
    rect(ctx, x, y - 13 - approach * 4, 2, 5, '#1b3350');
    rect(ctx, x, y - 8 - approach * 4, 2, 9 + approach * 3, atmosphere);
    rect(ctx, x, y + 2, 2, height - y + 1, body);
    rect(ctx, x, y + 1, 2, 2, innerLimb);
    if (approach > .25) {
      ctx.globalAlpha = approach * .16;
      rect(ctx, x, y - 25, 2, 12, '#f4d6a8');
      ctx.globalAlpha = 1;
    }
  }
  ctx.globalAlpha = 1;
  // Ground bands scroll toward the viewer as the fall speeds up.
  for (let i = 0; i < 26; i++) {
    const bandY = surfaceY(hash(i + 441) * width) + 30 + ((hash(i + 52) * 190 + time * (34 + i * 2.1)) % (height * .5));
    if (bandY > height) continue;
    ctx.globalAlpha = clamp(1 - (bandY - top) / height) * .32;
    rect(ctx, hash(i + 73) * width, bandY, 20 + hash(i + 118) * 90, 2 + hash(i + 15) * 3,
      i % 4 ? '#6f5543' : colorMix('#8aa0a0', '#d2b088', approach));
  }
  ctx.globalAlpha = 1;
  atmosphereLayers(ctx, width, height, time);
  // Friction light builds around the frame as the air thickens. A radial wash
  // keeps the view open; hard edge bands would read as a rectangular window.
  const heat = ease((time - .82) / 1.16);
  if (heat > 0) {
    const glow = ctx.createRadialGradient(vx, vy, height * .1, vx, vy, height * .98);
    glow.addColorStop(0, 'rgba(255,157,85,0)');
    glow.addColorStop(.55, `rgba(255,157,85,${heat * .05})`);
    glow.addColorStop(1, `rgba(255,157,85,${heat * .3})`);
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);
    ctx.globalAlpha = heat * .5;
    for (let i = 0; i < 10; i++) {
      const a = hash(i + 811) * TAU;
      const r = 90 + hash(i + 905) * 210;
      const x = vx + Math.cos(a) * r * 1.5, y = vy + Math.sin(a) * r;
      line(ctx, x, y, x + Math.cos(a) * 22, y + Math.sin(a) * 22, i % 2 ? '#ffd79a' : '#ffeccb');
    }
  }
  ctx.globalAlpha = 1;
  // Embers break away and race past the frame.
  const count = reducedMotion ? 6 : 18;
  for (let i = 0; i < count; i++) {
    const fragment = FRAGMENTS[i % FRAGMENTS.length];
    const cycle = (fragment.offset + time * fragment.speed * .7) % 1;
    const r = 24 + cycle * 300;
    const a = fragment.offset * TAU * 3 + time * .9;
    const x = vx + Math.cos(a) * r * spread;
    const y = vy + Math.sin(a) * r;
    ctx.globalAlpha = (1 - cycle) * (heat * .7 + .25);
    line(ctx, x - Math.cos(a) * (8 + cycle * 34), y - Math.sin(a) * (8 + cycle * 34), x, y, i % 3 ? '#f5c582' : '#ffe7b8');
  }
  ctx.globalAlpha = 1;
  // The meteor's own jagged rim frames the first-person view. Kept compact so
  // the fall still feels open rather than boxed in.
  const sway = reducedMotion ? 0 : Math.round(Math.sin(time * 31));
  const rim = (cornerX, cornerY, draw) => {
    ctx.save();
    ctx.translate(cornerX, cornerY);
    ctx.scale(.72, .8);
    ctx.translate(-cornerX, -cornerY);
    draw();
    ctx.restore();
  };
  ctx.save();
  ctx.translate(sway, -sway);
  rim(0, 0, () => {
    polygon(ctx, [[0, 0], [width * .33, 0], [width * .29, height * .045], [width * .2, height * .12],
      [width * .145, height * .225], [width * .055, height * .27], [0, height * .3]], '#0a0d12');
    polygon(ctx, [[0, 0], [width * .16, 0], [width * .13, height * .055], [width * .06, height * .1], [0, height * .13]], '#171e25');
    line(ctx, width * .33, 0, width * .29, height * .045, '#3f505b');
    line(ctx, width * .29, height * .045, width * .2, height * .12, '#2c3b45');
    line(ctx, width * .2, height * .12, width * .145, height * .225, '#22303a');
    if (heat > .08) {
      ctx.globalAlpha = heat * .9;
      line(ctx, width * .2, height * .12, width * .235, height * .085, '#ffb469');
      line(ctx, width * .235, height * .085, width * .29, height * .045, '#ffd79c');
      line(ctx, width * .145, height * .225, width * .175, height * .19, '#ffb469');
    }
  });
  rim(width, 0, () => {
    polygon(ctx, [[width, 0], [width * .7, 0], [width * .74, height * .035], [width * .83, height * .1],
      [width * .885, height * .2], [width * .965, height * .25], [width, height * .28]], '#080b0f');
    polygon(ctx, [[width, 0], [width * .87, 0], [width * .9, height * .04], [width * .955, height * .075], [width, height * .1]], '#141b22');
    line(ctx, width * .7, 0, width * .74, height * .035, '#3a4a55');
    line(ctx, width * .74, height * .035, width * .83, height * .1, '#293842');
    line(ctx, width * .83, height * .1, width * .885, height * .2, '#202d36');
    if (heat > .08) {
      ctx.globalAlpha = heat * .9;
      line(ctx, width * .83, height * .1, width * .795, height * .06, '#ff9e52');
      line(ctx, width * .795, height * .06, width * .74, height * .035, '#ffd79c');
      line(ctx, width * .885, height * .2, width * .855, height * .17, '#ff9e52');
    }
  });
  rim(0, height, () => {
    polygon(ctx, [[0, height], [width * .14, height], [width * .11, height * .86], [width * .045, height * .8], [0, height * .78]], '#090c10');
  });
  rim(width, height, () => {
    polygon(ctx, [[width, height], [width * .86, height], [width * .9, height * .88], [width * .955, height * .83], [width, height * .8]], '#0b0e13');
  });
  ctx.restore();
  ctx.globalAlpha = 1;
  // The orbital flash carries into the first frames inside the rock.
  const entryFlash = 1 - clamp(time / .28);
  if (entryFlash > 0) {
    ctx.globalAlpha = entryFlash * (reducedMotion ? .18 : .42);
    rect(ctx, 0, 0, width, height, '#ffe9c9');
    ctx.globalAlpha = 1;
  }
}

// Pull the camera out of the rock and swing behind it. The interior view fades
// while the wide shot pushes in, so the turn reads as one continuous camera move.
function swingFrame(ctx, width, height, time, reducedMotion) {
  const k = ease((time - POV_END) / (SWING_END - POV_END));
  const vx = width * .56, vy = height * .39;
  rect(ctx, 0, 0, width, height, '#05070f');
  const inset = renderLayer('arrival-pov', width, height, layer => povDive(layer, width, height, time, reducedMotion));
  if (inset) {
    ctx.save();
    ctx.globalAlpha = 1 - k * k;
    ctx.drawImage(inset, 0, 0);
    ctx.restore();
  }
  const wide = renderLayer('arrival-space', width, height, layer => space(layer, width, height, time, reducedMotion));
  if (wide) {
    const scale = 1 + (1 - k) * .16;
    ctx.save();
    ctx.globalAlpha = k;
    ctx.translate(vx, vy);
    ctx.scale(scale, scale);
    ctx.translate(-vx, -vy);
    ctx.drawImage(wide, 0, 0);
    ctx.restore();
  }
  // A warm veil masks the camera turn without becoming a full flash.
  const veil = Math.sin(k * Math.PI);
  if (veil > .01) {
    ctx.save();
    ctx.globalAlpha = veil * .12;
    ctx.fillStyle = '#ffe3b4';
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }
}

function fallingMeteor(ctx, width, height, time, reducedMotion) {
  const p = clamp((time - FOLLOW_END) / (IMPACT_TIME - FOLLOW_END));
  if (time < FOLLOW_END || p >= 1) return;
  // The pull-back ends at this same entry point, then the visible crossing
  // accelerates for 1.06 seconds. There is no disappearance or second meteor.
  const run = Math.pow(p, 1.65);
  const headX = (width - 17) + (218 - (width - 17)) * run;
  const headY = 11 + (groundAt(240, height) - 11) * run;
  const radius = 8 + run * 5;
  const tailLength = 130 + run * (reducedMotion ? 110 : 195);
  const point = meteorFrame(width, height, headX, headY);
  plasmaTail(ctx, point, radius, tailLength, 1);
  bowShock(ctx, point, radius * .76, .55);
  ctx.save();
  for (let i = 0; i < (reducedMotion ? 5 : 14); i++) {
    const fragment = FRAGMENTS[i];
    const across = (i % 2 ? 1 : -1) * (20 + fragment.distance * 44);
    const back = ((time * (reducedMotion ? 55 : 310) + fragment.offset * 245) % 230) - 30;
    ctx.globalAlpha = .22 + fragment.distance * .36;
    line(ctx, ...point(back, across), ...point(back + 25 + fragment.distance * 79, across), i % 3 ? '#f5dca8' : '#a4ccdb');
    const trailing = radius * 2 + ((time * fragment.speed * 47 + fragment.offset * 190) % (tailLength * .83));
    const at = point(trailing, fragment.side * (radius + fragment.distance * 14));
    ctx.globalAlpha = .67;
    rect(ctx, at[0], at[1], fragment.size, 1, i % 5 ? '#f7d38e' : '#d0ddd3');
  }
  ctx.restore();
}

function impactDust(ctx, width, height, time, reducedMotion) {
  const since = time - IMPACT_TIME;
  if (since < 0) return;
  const impactX = 218, impactY = groundAt(240, height);
  const life = clamp(since / 2.16);
  const scatter = 1 - Math.pow(1 - life, 3);
  const clearing = 1 - ease((since - .49) / 1.67);
  ctx.save();
  // Dust lifts sideways in low, irregular pixel clusters and settles completely.
  const colors = ['#c89a6b', '#d8b184', '#dcbc8f', '#b78c61'];
  for (let i = 0; i < 47; i++) {
    const side = i % 2 ? 1 : -1;
    const distance = (25 + hash(i + 516) * 115) * scatter;
    const x = impactX + side * distance;
    const lift = (12 + hash(i + 26) * 47) * Math.sin(Math.min(1, life * 1.35) * Math.PI * .8);
    const y = impactY + 4 - lift + hash(i + 600) * 12;
    const size = 2 + hash(i + 34) * 8 * scatter;
    ctx.globalAlpha = clearing * (.14 + hash(i + 142) * .34);
    rect(ctx, x, y, size * 1.5, size * .62, colors[i % colors.length]);
    if (i % 3 === 0) rect(ctx, x + size * .4, y - 2, size * .7, 2, colors[(i + 1) % colors.length]);
  }
  // A very short warm ground pulse; it never becomes a long full-screen flash.
  const pulse = Math.max(0, 1 - since / .18);
  if (pulse > 0) {
    ctx.globalAlpha = pulse * (reducedMotion ? .07 : .23);
    rect(ctx, 0, 0, width, height, '#fff0c2');
    ctx.globalAlpha = pulse * (reducedMotion ? .18 : .52);
    polygon(ctx, [[impactX - 30, impactY], [impactX - 18, impactY - 19],
      [impactX, impactY - 25], [impactX + 21, impactY - 15], [impactX + 34, impactY + 3],
      [impactX + 10, impactY + 11], [impactX - 21, impactY + 7]], '#ffe3a0');
  }
  const heat = Math.max(0, 1 - since / .72);
  if (heat > 0) {
    ctx.globalAlpha = heat * .36;
    line(ctx, 200, impactY - 35, 214, impactY - 40, '#edbd74');
    line(ctx, 218, impactY - 39, 235, impactY - 31, '#e2ac67');
  }
  ctx.restore();
}

export function drawMeteorArrival(ctx, {
  width = 768, height = 432, time = 0, reducedMotion = false,
} = {}) {
  const now = Math.max(0, time);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (now >= METEOR_ARRIVAL_DURATION) {
    desert(ctx, width, height, true);
    ctx.restore();
    return;
  }
  // Opening shot: Earth from orbit while a small meteor falls toward it.
  if (now < EARTH_SHOT) {
    earthFromSpace(ctx, width, height, now, reducedMotion);
    ctx.restore();
    return;
  }
  const seq = now - EARTH_SHOT;
  if (seq < 3.4) {
    if (seq < POV_END) {
      povDive(ctx, width, height, seq, reducedMotion);
    } else {
      swingFrame(ctx, width, height, seq, reducedMotion);
    }
    // The desert arrives underneath the wide shot while the camera turns.
    const approach = ease((seq - 2.55) / .8);
    if (approach > 0) {
      const layer = renderLayer('arrival-desert', width, height, c => desert(c, width, height, false));
      if (layer) {
        ctx.save();
        ctx.globalAlpha = approach;
        ctx.drawImage(layer, 0, 0);
        ctx.restore();
      }
    }
    // The tracked meteor fades in as the camera leaves the first-person view.
    const meteorAlpha = seq < 2.1 ? 0 : ease((seq - 2.1) / .55);
    if (meteorAlpha > 0) {
      const layer = renderLayer('arrival-meteor', width, height, c => trackedMeteor(c, width, height, seq, reducedMotion));
      if (layer) {
        ctx.save();
        ctx.globalAlpha = meteorAlpha;
        ctx.drawImage(layer, 0, 0);
        ctx.restore();
      }
    }
    // The final atmospheric streaks share the upcoming down-left trajectory.
    if (seq > 2.55 && !reducedMotion) {
      const intensity = Math.sin(clamp((seq - 2.55) / .85) * Math.PI);
      ctx.save(); ctx.globalAlpha = intensity * .14;
      for (let i = 0; i < 8; i++) {
        const x = (hash(i + 174) * (width + 180) - seq * 480) % (width + 180);
        const wrappedX = (x + width + 180) % (width + 180) - 45;
        const y = hash(i + 313) * height;
        line(ctx, wrappedX, y, wrappedX + 57, y - 40, '#e4d8b9');
      }
      ctx.restore();
    }
  } else {
    const since = seq - IMPACT_TIME;
    const shake = !reducedMotion && since >= 0 && since < .29
      ? Math.round(Math.sin(since * 98) * 2 * (1 - since / .29)) : 0;
    // The landscape is redrawn before the shaken inset so the two-pixel edge
    // never exposes transparent canvas or stale frames.
    desert(ctx, width, height, seq >= IMPACT_TIME);
    ctx.save();
    if (shake) ctx.translate(shake, -Math.abs(shake));
    if (shake) desert(ctx, width, height, true);
    if (seq < FOLLOW_END) trackedMeteor(ctx, width, height, seq, reducedMotion);
    fallingMeteor(ctx, width, height, seq, reducedMotion);
    impactDust(ctx, width, height, seq, reducedMotion);
    ctx.restore();
  }
  ctx.restore();
}
