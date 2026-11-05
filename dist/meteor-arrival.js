import { drawLandscape, drawMeteoriteOrigin, groundAt } from './landscape.js?v=stellar-origin';

export const METEOR_ARRIVAL_DURATION = 6.8;

const TAU = Math.PI * 2;
const IMPACT_TIME = 4.64;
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

function space(ctx, width, height, time, reducedMotion) {
  const colors = ['#0d1427', '#101a2e', '#132034', '#19293b', '#223443'];
  for (let i = 0; i < colors.length; i++) rect(ctx, 0, i * height / 5, width, height / 5 + 1, colors[i]);
  const horizonApproach = ease((time - 1.6) / 1.45);
  const vanishX = width * .43;
  const vanishY = height * .32;
  const travel = time * time * (reducedMotion ? 19 : 67);
  for (let i = 0; i < 67; i++) {
    const angle = hash(i + 19) * TAU;
    const distance = 19 + ((hash(i + 701) * 610 + travel * (.48 + hash(i + 84))) % 690);
    const sx = vanishX + Math.cos(angle) * distance * 1.3;
    const sy = vanishY + Math.sin(angle) * distance;
    const streak = (1 + Math.pow(time / 2.9, 2) * (11 + hash(i + 37) * 26)) * (reducedMotion ? .18 : 1);
    const tailX = sx - Math.cos(angle) * streak * 1.3;
    const tailY = sy - Math.sin(angle) * streak;
    ctx.globalAlpha = .35 + hash(i + 98) * .5;
    line(ctx, tailX, tailY, sx, sy, i % 7 === 0 ? '#eee4cc' : '#9aaebd');
    if (i % 11 === 0) rect(ctx, sx, sy, 2, 1, '#e5e4da');
  }
  ctx.globalAlpha = 1;
  // The curved limb expands rapidly toward the camera as the atmosphere nears.
  const radius = height * (1.03 + horizonApproach * 1.7);
  const top = height * (.735 - horizonApproach * .59);
  const centerX = width * .43;
  const centerY = top + radius;
  const surfaceY = x => centerY - Math.sqrt(Math.max(0, radius * radius - (x - centerX) * (x - centerX)));
  const atmosphere = colorMix('#548ba0', '#c0c9bd', horizonApproach);
  const body = colorMix('#405d68', '#b3b6a1', horizonApproach);
  for (let x = -2; x <= width; x += 2) {
    const y = Math.floor(surfaceY(x));
    if (y > height + 8) continue;
    rect(ctx, x, y - 7 - horizonApproach * 4, 2, 5, '#36536a');
    rect(ctx, x, y - 3 - horizonApproach * 4, 2, 5 + horizonApproach * 4, atmosphere);
    rect(ctx, x, y + 2, 2, height - y + 1, body);
    rect(ctx, x, y + 2, 2, 4, colorMix('#77989b', '#d0d0b7', horizonApproach));
  }
  // Broad broken patches read as land/cloud bands, not a photographic planet.
  for (let i = 0; i < 63; i++) {
    const x = hash(i + 220) * width;
    const y = surfaceY(x) + 19 + hash(i + 354) * height * .6;
    if (y > height) continue;
    const w = (11 + hash(i + 789) * 43) * (1 + horizonApproach);
    const h = 2 + hash(i + 156) * 7;
    ctx.globalAlpha = .17;
    rect(ctx, x, y, w, h, i % 4 ? colorMix('#91a69f', '#d3c6a2', horizonApproach) : '#263e54');
  }
  ctx.globalAlpha = 1;
}

function desert(ctx, width, height, meteorite = false) {
  // A time-zero base makes the final frame exactly the following desert frame.
  drawLandscape(ctx, { width, height, time: 0, cameraX: 0, wind: 1 });
  if (meteorite) drawMeteoriteOrigin(ctx, { width, height, time: 0, cameraX: 0, birthProgress: 0 });
}

function fallingMeteor(ctx, width, height, time, reducedMotion) {
  const p = clamp((time - 3.39) / (IMPACT_TIME - 3.39));
  if (p <= 0 || p >= 1) return;
  // Cubic acceleration keeps the visible crossing under a second. The meteor's
  // hot leading head travels down-left; every tail vertex stays up-right of it.
  const run = Math.pow(p, 2.65);
  const impactX = 218, impactY = groundAt(240, height);
  const startX = width + 180, startY = -148;
  const dx = startX - impactX, dy = startY - impactY;
  const distance = Math.hypot(dx, dy);
  const ux = dx / distance, uy = dy / distance;
  const nx = -uy, ny = ux;
  const headX = startX - dx * run, headY = startY - dy * run;
  const tailLength = 94 + run * (reducedMotion ? 103 : 175);
  const flameWidth = 3 + run * 8;
  const point = (back, across) => [headX + ux * back + nx * across, headY + uy * back + ny * across];
  ctx.save();
  ctx.globalAlpha = .35;
  polygon(ctx, [point(-3, 0), point(17, -flameWidth * 1.65), point(tailLength * .67, -flameWidth),
    point(tailLength, 0), point(tailLength * .72, flameWidth * .8), point(14, flameWidth * 1.65)], '#e0a058');
  ctx.globalAlpha = 1;
  polygon(ctx, [point(-4, 0), point(11, -flameWidth), point(tailLength * .49, -flameWidth * .65),
    point(tailLength, 0), point(tailLength * .62, flameWidth * .43), point(9, flameWidth)], '#e9af55');
  polygon(ctx, [point(-5, 0), point(5, -flameWidth * .65), point(tailLength * .44, -flameWidth * .35),
    point(tailLength * .79, 0), point(tailLength * .36, flameWidth * .4), point(4, flameWidth * .7)], '#f5cf7d');
  polygon(ctx, [point(-7, -1), point(-3, -flameWidth * .47), point(11, -flameWidth * .4),
    point(tailLength * .36, 0), point(9, flameWidth * .45), point(-4, flameWidth * .4)], '#fff0c7');
  // Parallel, broken air streaks make the direction and speed unmistakable.
  const tick = Math.floor(time * 24);
  const streakCount = reducedMotion ? 4 : 10;
  for (let i = 0; i < streakCount; i++) {
    const side = i % 2 ? 1 : -1;
    const across = side * (16 + hash(i + 91) * 32);
    const back = 8 + hash(i + tick * 7) * tailLength * .8;
    const length = 19 + hash(i + 316) * (reducedMotion ? 24 : 79);
    const from = point(back, across), to = point(back + length, across);
    ctx.globalAlpha = .24 + hash(i + 52) * .34;
    line(ctx, ...from, ...to, i % 3 ? '#f4d59b' : '#ebbb77');
  }
  // A few tiny fragments trail the head, never leading it.
  for (let i = 0; i < 7; i++) {
    const position = point(26 + hash(i + tick * 3) * tailLength * .72, (hash(i + 84) - .5) * flameWidth * 3);
    ctx.globalAlpha = .45;
    rect(ctx, position[0], position[1], 1 + (i % 3 === 0 ? 1 : 0), 1, '#eac280');
  }
  ctx.restore();
}

function impactDust(ctx, width, height, time, reducedMotion) {
  const since = time - IMPACT_TIME;
  if (since < 0) return;
  const impactX = 218, impactY = groundAt(240, height);
  const life = clamp(since / (METEOR_ARRIVAL_DURATION - IMPACT_TIME));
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
  if (now < 3.4) {
    space(ctx, width, height, now, reducedMotion);
    const approach = ease((now - 2.12) / 1.25);
    if (approach > 0) {
      ctx.save(); ctx.globalAlpha = approach;
      desert(ctx, width, height, false);
      ctx.restore();
    }
    // The final atmospheric streaks share the upcoming down-left trajectory.
    if (now > 2.38 && !reducedMotion) {
      const intensity = Math.sin(clamp((now - 2.38) / 1.02) * Math.PI);
      ctx.save(); ctx.globalAlpha = intensity * .14;
      for (let i = 0; i < 8; i++) {
        const x = (hash(i + 174) * (width + 180) - now * 480) % (width + 180);
        const wrappedX = (x + width + 180) % (width + 180) - 45;
        const y = hash(i + 313) * height;
        line(ctx, wrappedX, y, wrappedX + 57, y - 40, '#e4d8b9');
      }
      ctx.restore();
    }
  } else {
    const since = now - IMPACT_TIME;
    const shake = !reducedMotion && since >= 0 && since < .29
      ? Math.round(Math.sin(since * 98) * 2 * (1 - since / .29)) : 0;
    // The landscape is redrawn before the shaken inset so the two-pixel edge
    // never exposes transparent canvas or stale frames.
    desert(ctx, width, height, now >= IMPACT_TIME);
    ctx.save();
    if (shake) ctx.translate(shake, -Math.abs(shake));
    if (shake) desert(ctx, width, height, true);
    fallingMeteor(ctx, width, height, now, reducedMotion);
    impactDust(ctx, width, height, now, reducedMotion);
    ctx.restore();
  }
  ctx.restore();
}
