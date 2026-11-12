import { rect, poly, line, disc, pixelHead, PEOPLE } from './home-pixels.js?v=doors-1';

const SKIN = PEOPLE.skin, SKIN_L = PEOPLE.skinLight, SKIN_D = PEOPLE.skinShade, SKIN_SH = '#c5af90';
const mix = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');

function segment(c, a, b, wa, wb, color) {
  const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1;
  const nx = -dy / l, ny = dx / l;
  poly(c, [[a.x + nx * wa / 2, a.y + ny * wa / 2], [b.x + nx * wb / 2, b.y + ny * wb / 2],
    [b.x - nx * wb / 2, b.y - ny * wb / 2], [a.x - nx * wa / 2, a.y - ny * wa / 2]], color);
}
function limb(c, a, b, wa, wb, color) {
  segment(c, a, b, wa, wb, color);
  disc(c, a.x, a.y, wa / 2, color);
  disc(c, b.x, b.y, wb / 2, color);
}

/** Two-bone IK. The elbow is chosen on the outside of the shoulder so arms
 * never fold through the torso; a raised hand drops the elbow instead. */
function armSolution(a, target, l1, l2, outward) {
  const dx = target.x - a.x, dy = target.y - a.y;
  const raw = Math.max(.1, Math.hypot(dx, dy));
  const reach = Math.max(Math.abs(l1 - l2) + .01, Math.min(raw, l1 + l2 - .01));
  const ux = dx / raw, uy = dy / raw;
  const wrist = { x: a.x + ux * reach, y: a.y + uy * reach };
  const along = (l1 * l1 - l2 * l2 + reach * reach) / (2 * reach);
  // Preserve both bone lengths when the hand comes close to the chest.
  const side = Math.sqrt(Math.max(0,l1*l1-along*along));
  const e1 = { x: a.x + ux * along - uy * side, y: a.y + uy * along + ux * side };
  const e2 = { x: a.x + ux * along + uy * side, y: a.y + uy * along - ux * side };
  let elbow;
  // Prefer the lower elbow (arms hang and forearms rise to the desk); when the
  // two are level, take the outward one so the arm never folds through the torso.
  if (Math.abs(e1.y - e2.y) > 3) elbow = e1.y > e2.y ? e1 : e2;
  else elbow = (e1.x - a.x) * outward >= (e2.x - a.x) * outward ? e1 : e2;
  return { elbow, wrist, target, constrained: Math.abs(reach - raw) > .02 };
}

function hand(c, p, s, inner, flat, phone) {
  const w = (flat ? 8.2 : 8.4) * s, h = (flat ? 5.6 : 9) * s;
  poly(c, [[p.x - w / 2, p.y - h / 2 + 1 * s], [p.x + w / 2 - 1 * s, p.y - h / 2],
    [p.x + w / 2, p.y + h / 3], [p.x + w / 2 - 2 * s, p.y + h / 2],
    [p.x - w / 2 + 1 * s, p.y + h / 2 - 1 * s], [p.x - w / 2 - 1 * s, p.y + 1 * s]], SKIN);
  rect(c, p.x + inner * (w / 2 - 1 * s), p.y - 1 * s, 2 * s, 3 * s, SKIN_L);
  line(c, p.x - w / 2 + 1 * s, p.y + h / 2 - 3 * s, p.x + w / 2 - 2 * s, p.y + h / 2 - 3 * s, SKIN_D, Math.max(1, Math.round(s * .8)));
  line(c, p.x - w / 2 + 2 * s, p.y + h / 2 - 1 * s, p.x + w / 2 - 3 * s, p.y + h / 2 - 1 * s, SKIN_SH, Math.max(1, Math.round(s * .7)));
  if (phone) {
    rect(c, p.x - 3 * s, p.y - 14 * s, 7 * s, 15 * s, '#596963');
    rect(c, p.x - 2 * s, p.y - 12 * s, 5 * s, 9 * s, '#b6c9bc');
    rect(c, p.x - 1 * s, p.y - 10 * s, 2 * s, 1 * s, '#dfe8d6');
    rect(c, p.x - 3 * s, p.y + 1 * s, 6 * s, 3 * s, SKIN);
  }
}

function head(c,hx,cy,s,facing,down,older,time){
  c.save();
  c.translate(Math.round(hx),Math.round(cy));
  c.scale(s*1.12,s*1.12);
  // The same face and low fringe follow the child from the previous chapter.
  pixelHead(c,0,0,{age:older?42:18,role:older?'father':'child',facing,time,look:down?'down':0});
  if(older){
    line(c,-12,-5,-12,-2,'#9b9b8d');
    line(c,12,-5,12,-2,'#9b9b8d');
  }
  c.restore();
}

/** All joints live in scene coordinates. A seated hip is anchored to the
 * actual chair seat; foreground forearms may be drawn after the desk. */
export function characterPose(o = {}) {
  const s = (o.height || 212) / 212, x = o.x || 0, floor = o.floorY ?? 418;
  const kneeling = o.pose === 'kneel';
  const seated = kneeling || o.pose === 'sit' || o.pose === 'write' || o.pose === 'call';
  const seat = o.seatY ?? floor - (kneeling ? 27 : 53) * s;
  const hip = { x, y: seated ? seat - 2 * s : floor - 96 * s };
  const lean = o.pose === 'write' ? 2 * s : 0;
  const shoulderY = hip.y - (seated ? 78 : 73) * s;
  // An older standing figure carries the shoulders a touch forward.
  const stoop = o.older && !seated ? (o.facing ?? 1) * 2.5 * s : 0;
  const shoulderX = x + (seated ? 3 : 0) * s + stoop;
  const neckY = shoulderY - (o.older && !seated ? 6.6 : 8) * s;
  const left = { x: shoulderX - 18.5 * s, y: shoulderY + 7 * s + lean };
  const right = { x: shoulderX + 18.5 * s, y: shoulderY + 7 * s + lean };
  const deskY = o.deskY ?? 318;
  const swing = o.pose === 'walk' ? Math.sin((o.time || 0) * 4) * 6 * s : 0;
  const requestedNear = o.nearHand || (seated ? { x: x + 58 * s, y: deskY - 6 * s } : { x: x + 22 * s + swing, y: hip.y + 24 * s });
  const requestedFar = o.farHand || (seated ? { x: x + 30 * s, y: deskY - 8 * s } : { x: x - 20.5 * s - swing, y: hip.y + 24 * s });
  const upper = (seated ? 43 : 45.7) * s, fore = (seated ? 38 : 44.9) * s;
  const farArm = armSolution(left, requestedFar, upper, fore, -1);
  const nearArm = armSolution(right, requestedNear, upper, fore, 1);
  const nearHand = nearArm.wrist, farHand = farArm.wrist;
  return {
    s, x, floor, seated, kneeling, hip, shoulderY, shoulderX, neckY, left, right, nearHand, farHand,
    leftElbow: farArm.elbow, rightElbow: nearArm.elbow,
    armLengths: { upper, fore }, requestedHands: { near: requestedNear, far: requestedFar },
    constrained: { near: nearArm.constrained, far: farArm.constrained },
  };
}

function upperArm(c, a, b, s, shirt, far) {
  const shade = far ? mix(shirt, '#78816f', .26) : mix(shirt, '#7d8a7c', .09);
  limb(c, a, b, 9.9 * s, 7.7 * s, shade);
  line(c, a.x - 2.4 * s, a.y + 4 * s, b.x - 1.6 * s, b.y - 3 * s, mix(shade, '#f1ead1', far ? .07 : .2), Math.max(1, Math.round(s)));
}
function forearm(c, a, b, s, shirt, far, inner, flat, phone) {
  const shade = far ? mix(shirt, '#78816f', .24) : mix(shirt, '#7d8a7c', .06);
  // A forearm lying flat on a desk reads lighter than the hanging sleeve.
  limb(c, a, b, (flat ? 6.8 : 7.6) * s, (flat ? 5 : 5.7) * s, shade);
  const cdx = b.x - a.x, cdy = b.y - a.y, cl = Math.hypot(cdx, cdy) || 1;
  const cx = b.x - cdx / cl * 3.4 * s, cy = b.y - cdy / cl * 3.4 * s;
  line(c, cx - cdy / cl * (flat ? 3.2 : 3.9) * s, cy + cdx / cl * (flat ? 3.2 : 3.9) * s, cx + cdy / cl * (flat ? 3.2 : 3.9) * s, cy - cdx / cl * (flat ? 3.2 : 3.9) * s,
    mix(shirt, '#66785f', flat ? .12 : .2), Math.max(1, Math.round((flat ? 1 : 1.6) * s)));
  hand(c, b, s, inner, flat, phone);
}
function arm(c, a, b, p, s, shirt, far, inner, flat, phone) {
  upperArm(c, a, b, s, shirt, far);
  forearm(c, b, p, s, shirt, far, inner, flat, phone);
}

function drawLeg(c, hipX, hipY, kneeX, kneeY, ankleX, floor, s, pants, far, facing) {
  const shade = far ? mix(pants, '#5a665c', .34) : pants;
  limb(c, { x: hipX, y: hipY }, { x: kneeX, y: kneeY }, 15.2 * s, 10.8 * s, shade);
  limb(c, { x: kneeX, y: kneeY }, { x: ankleX, y: floor - 8 * s }, 10.8 * s, 8.3 * s, shade);
  if (!far) {
    line(c, hipX + 3 * s, hipY + 8 * s, kneeX + 2 * s, kneeY - 5 * s, mix(pants, '#d6d4b8', .22), Math.max(1, Math.round(s)));
    line(c, kneeX + 2 * s, kneeY + 5 * s, ankleX + 1 * s, floor - 16 * s, mix(pants, '#c9cbb0', .16), Math.max(1, Math.round(s)));
  }
  // A short crease at the knee keeps the straight leg from reading as a tube.
  if (!far) line(c, kneeX - 3 * s, kneeY + 1 * s, kneeX + 2 * s, kneeY + 1 * s, mix(shade, '#5a675d', .18), Math.max(1, Math.round(s)));
  rect(c, ankleX - 4 * s, floor - 10 * s, 8 * s, 3 * s, mix(pants, '#5e6c61', .3));
  const toe = ankleX + facing * 2.4 * s;
  const shoe = far ? '#c8c5ad' : '#ddd9c0';
  poly(c, [[ankleX - 6 * s, floor - 8 * s], [ankleX + 4 * s, floor - 8 * s], [toe + 5 * s, floor - 5 * s],
    [toe + 5 * s, floor - 2 * s], [ankleX - 7 * s, floor - 2 * s], [ankleX - 8 * s, floor - 5 * s]], shoe);
  rect(c, ankleX - 7 * s, floor - 2 * s, 13 * s, 2 * s, far ? '#e0dcc5' : '#f0ebd7');
  line(c, ankleX - 3 * s, floor - 6 * s, ankleX + 3 * s, floor - 5 * s, '#a9afa0', Math.max(1, Math.round(s)));
  line(c, ankleX - 4 * s, floor - 4 * s, ankleX + 2 * s, floor - 3 * s, mix(shoe, '#8f9484', .5), Math.max(1, Math.round(s)));
}

export function drawChapterFigure(c, options = {}, layer = 'all') {
  const p = characterPose(options), { s, x, floor, seated, kneeling, hip, shoulderY, shoulderX, neckY } = p;
  const shirt = options.shirt || '#a8b5a0', pants = options.pants || '#7e8c7d';
  const facing = options.facing ?? 1;
  const shirtDark = mix(shirt, '#66785f', .14);
  const deskY = options.deskY ?? 318;
  const flatNear = p.nearHand.y > deskY - 9 * s && p.nearHand.y < deskY + 5 * s;
  const flatFar = p.farHand.y > deskY - 9 * s && p.farHand.y < deskY + 5 * s;
  if (layer === 'hands') {
    forearm(c, p.leftElbow, p.farHand, s, shirt, true, 1, flatFar, !!options.phoneInFarHand);
    forearm(c, p.rightElbow, p.nearHand, s, shirt, false, -1, flatNear, !!options.phoneInHand);
    return p;
  }
  // Hands alone: lets a carried prop sit between the forearms and the grip.
  if (layer === 'palms') {
    hand(c, p.farHand, s, 1, flatFar, !!options.phoneInFarHand);
    hand(c, p.nearHand, s, -1, flatNear, !!options.phoneInHand);
    return p;
  }
  c.save(); c.globalAlpha = .1;
  poly(c, [[x - 26 * s, floor], [x + 28 * s, floor], [x + 36 * s, floor + 4 * s], [x - 20 * s, floor + 5 * s]], '#665e4b');
  c.restore();
  // Far leg first, then the near leg with its knee and shoe highlights.
  if (kneeling) {
    drawLeg(c,x-7*s,hip.y,x-30*s,floor-12*s,x+12*s,floor,s,pants,true,facing);
    drawLeg(c,x+7*s,hip.y,x+32*s,floor-10*s,x+5*s,floor,s,pants,false,facing);
  } else if (seated) {
    drawLeg(c, x - facing * 7 * s, hip.y + 1 * s, x + facing * 24 * s, hip.y + 8 * s, x + facing * 22 * s, floor, s, pants, true, facing);
    drawLeg(c, x + facing * 6 * s, hip.y + 1 * s, x + facing * 46 * s, hip.y + 9 * s, x + facing * 44 * s, floor, s, pants, false, facing);
  } else {
    const stride = options.pose === 'walk' ? Math.sin((options.time || 0) * 4) * 8 * s : 0;
    drawLeg(c, x - 7 * s, hip.y, x - 8.5 * s - stride * .3, floor - 49 * s, x - 9.8 * s - stride, floor, s, pants, true, facing);
    drawLeg(c, x + 7 * s, hip.y, x + 8.5 * s + stride * .3, floor - 49 * s, x + 9.8 * s + stride, floor, s, pants, false, facing);
    line(c, x, hip.y + 3 * s, x, hip.y + 13 * s, mix(pants, '#4f5b52', .35), Math.max(1, Math.round(s)));
  }
  // The pack hangs behind the shoulders, mirrored when the figure faces left.
  if (options.backpack) {
    const bx = x - facing * 27 * s;
    poly(c, [[bx - 10 * s, shoulderY + 6 * s], [bx + 8 * s, shoulderY + 3 * s], [bx + 11 * s, hip.y - 20 * s],
      [bx + 6 * s, hip.y - 12 * s], [bx - 9 * s, hip.y - 11 * s], [bx - 12 * s, hip.y - 19 * s]], '#6f8377');
    poly(c, [[bx - 10 * s, shoulderY + 6 * s], [bx + 8 * s, shoulderY + 3 * s], [bx + 9 * s, shoulderY + 14 * s],
      [bx - 11 * s, shoulderY + 17 * s]], '#5d7268');
    rect(c, bx - 3 * s, shoulderY + 15 * s, 6 * s, 3 * s, '#c7bd9c');
    rect(c, bx - 8 * s, hip.y - 27 * s, 8 * s, 10 * s, '#657a6d');
    line(c, bx + 9 * s, hip.y - 16 * s, bx + 11 * s, hip.y - 10 * s, '#8fa08c', Math.max(1, Math.round(s)));
  }
  // Far arm is behind the torso; only its forearm shows when it rests on a desk.
  if (layer === 'all') arm(c, p.left, p.leftElbow, p.farHand, s, shirt, true, 1, flatFar, !!options.phoneInFarHand);
  else upperArm(c, p.left, p.leftElbow, s, shirt, true);
  // Neck and torso share one silhouette so the collar never floats.
  rect(c, shoulderX - 4.75 * s, neckY - 1 * s, 9.5 * s, 8 * s, '#dcc0a3');
  line(c, shoulderX - 4 * s, neckY + 4.5 * s, shoulderX + 4 * s, neckY + 4.5 * s, SKIN_SH, Math.max(1, Math.round(s)));
  poly(c, [[shoulderX - 7 * s, neckY + 3 * s], [shoulderX + 7 * s, neckY + 3 * s],
    [shoulderX + 17 * s, shoulderY + 1 * s], [shoulderX + 24.5 * s, shoulderY + 6 * s],
    [shoulderX + 26.5 * s, shoulderY + 12 * s],
    [x + 20.6 * s, hip.y - 24 * s], [x + 18.2 * s, hip.y - 7 * s], [x + 19.6 * s, hip.y + 3 * s],
    [x - 19.6 * s, hip.y + 3 * s], [x - 18.2 * s, hip.y - 7 * s], [x - 20.6 * s, hip.y - 24 * s],
    [shoulderX - 26.5 * s, shoulderY + 12 * s], [shoulderX - 24.5 * s, shoulderY + 6 * s],
    [shoulderX - 17 * s, shoulderY + 1 * s]], shirt);
  // A soft shade down the far side and a quieter one at the hem give the
  // smock a waist instead of a flat slab.
  poly(c, [[shoulderX - 26.5 * s, shoulderY + 12 * s], [x - 20.6 * s, hip.y - 24 * s],
    [x - 18.2 * s, hip.y - 7 * s], [x - 19.6 * s, hip.y + 3 * s], [x - 13.2 * s, hip.y + 3 * s],
    [x - 12.6 * s, hip.y - 8 * s], [x - 14.2 * s, hip.y - 22 * s], [shoulderX - 16 * s, shoulderY + 11 * s]],
    mix(shirt, '#66785f', .09));
  poly(c, [[x - 19.4 * s, hip.y - 4 * s], [x + 19.4 * s, hip.y - 4 * s],
    [x + 19.6 * s, hip.y + 3 * s], [x - 19.6 * s, hip.y + 3 * s]], mix(shirt, '#5f715d', .07));
  // Collar, placket, chest pocket and hem.
  poly(c, [[shoulderX - 7 * s, neckY + 3 * s], [shoulderX - 1 * s, neckY + 4 * s], [shoulderX - 2 * s, neckY + 12 * s],
    [shoulderX - 8 * s, neckY + 8 * s]], mix(shirt, '#f5edda', .4));
  poly(c, [[shoulderX + 7 * s, neckY + 3 * s], [shoulderX + 1 * s, neckY + 4 * s], [shoulderX + 2 * s, neckY + 12 * s],
    [shoulderX + 8 * s, neckY + 8 * s]], mix(shirt, '#f5edda', .4));
  line(c, shoulderX, neckY + 12 * s, shoulderX, hip.y + 1 * s, shirtDark, Math.max(1, Math.round(s)));
  // The chest pocket sits on the facing side of the placket.
  const pxs = facing >= 0 ? 1 : -1;
  line(c, shoulderX + pxs * 7 * s, shoulderY + 15 * s, shoulderX + pxs * 14 * s, shoulderY + 15 * s, shirtDark, Math.max(1, Math.round(s)));
  line(c, shoulderX + pxs * 7 * s, shoulderY + 22 * s, shoulderX + pxs * 14 * s, shoulderY + 22 * s, shirtDark, Math.max(1, Math.round(s)));
  line(c, shoulderX + pxs * 7 * s, shoulderY + 15 * s, shoulderX + pxs * 7 * s, shoulderY + 22 * s, shirtDark, Math.max(1, Math.round(s)));
  line(c, x - 17 * s, hip.y + 1 * s, x + 17 * s, hip.y + 1 * s, mix(shirt, '#5f715d', .18), Math.max(1, Math.round(s)));
  head(c, shoulderX, neckY - 14.5 * s, s, facing, options.pose === 'write' || options.look === 'down', !!options.older, options.time || 0);
  if (options.backpack) {
    line(c, shoulderX - 11 * s, shoulderY + 2 * s, x - 8 * s, hip.y - 13 * s, '#5c6e63', Math.max(2, 3 * s));
    line(c, shoulderX + 10 * s, shoulderY + 2 * s, x + 9 * s, hip.y - 15 * s, '#5c6e63', Math.max(2, 3 * s));
    rect(c, x - 11 * s, hip.y - 42 * s, 5 * s, 4 * s, '#c9bd9c');
    rect(c, x + 6 * s, hip.y - 42 * s, 5 * s, 4 * s, '#c9bd9c');
    line(c, shoulderX - 11 * s, shoulderY + 2 * s, x - 7 * s, hip.y - 13 * s, '#72857a', Math.max(1, Math.round(s * .8)));
  }
  // Near arm is in front of the torso; with a desk the room redraws only the
  // forearm and hand after the tabletop, so the upper arm stays occluded.
  if (layer === 'all') arm(c, p.right, p.rightElbow, p.nearHand, s, shirt, false, -1, flatNear, !!options.phoneInHand);
  else upperArm(c, p.right, p.rightElbow, s, shirt, false);
  return p;
}
