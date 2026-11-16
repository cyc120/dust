import { rect, poly, line, disc, PEOPLE } from './home-pixels.js?v=cleanup-20261116';

const SKIN = PEOPLE.skin, SKIN_L = PEOPLE.skinLight, SKIN_D = PEOPLE.skinShade, SKIN_SH = '#c5af90';
const mix = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');

// Three silhouettes carry the chapter: the lean young student, the older
// relative in a long open coat, and the taller roommate in a striped sweater
// and round glasses. They share the same calm palette, not the same build.
const HEAD = 1.02;
const LOOKS = {
  youth: { head: [1, 1], shoulder: 21.5, torso: 1, arm: 1, armLen: [42.2, 41.2], neck: 7.8, hand: [23, 21], handY: 22.3, hair: PEOPLE.hair },
  elder: { head: [1.04, 1.02], shoulder: 22.4, torso: 1.02, arm: 1.05, armLen: [41.6, 40.7], neck: 7.2, hand: [23.4, 21.6], handY: 21.4, hair: '#858375' },
  roomie: { head: [.96, 1.03], shoulder: 20.5, torso: .965, arm: .95, armLen: [42.6, 41.5], neck: 8.8, hand: [21, 19.4], handY: 22.8, hair: '#514f46' },
};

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
  const w = (flat ? 8.8 : 9.4) * s, h = (flat ? 6.8 : 11.6) * s;
  poly(c, [[p.x - w / 2, p.y - h / 2 + 1 * s], [p.x + w / 2 - 1 * s, p.y - h / 2],
    [p.x + w / 2, p.y + h / 3], [p.x + w / 2 - 2 * s, p.y + h / 2],
    [p.x - w / 2 + 1 * s, p.y + h / 2 - 1 * s], [p.x - w / 2 - 1 * s, p.y + 1 * s]], SKIN);
  // The thumb is a small lobe on the body side; a single shade keeps it from
  // reading as a second finger.
  poly(c, [[p.x + inner * (w / 2 - 2 * s), p.y - h / 2 + 1.8 * s],
    [p.x + inner * (w / 2 + 1.2 * s), p.y - h / 2 + 3.4 * s],
    [p.x + inner * (w / 2 + .6 * s), p.y - h / 2 + 6.8 * s],
    [p.x + inner * (w / 2 - 2.2 * s), p.y - h / 2 + 5.4 * s]], SKIN_L);
  line(c, p.x + inner * (w / 2 - 2.6 * s), p.y - h / 2 + 2 * s, p.x + inner * (w / 2 - 2.6 * s), p.y - h / 2 + 5 * s, SKIN_D, Math.max(1, Math.round(s * .8)));
  line(c, p.x - w / 2 + 1 * s, p.y + h / 2 - 3 * s, p.x + w / 2 - 2 * s, p.y + h / 2 - 3 * s, SKIN_D, Math.max(1, Math.round(s * .8)));
  line(c, p.x - w / 2 + 2 * s, p.y + h / 2 - 1 * s, p.x + w / 2 - 3 * s, p.y + h / 2 - 1 * s, SKIN_SH, Math.max(1, Math.round(s * .7)));
  if (phone) {
    rect(c, p.x - 3 * s, p.y - 14 * s, 7 * s, 15 * s, '#596963');
    rect(c, p.x - 2 * s, p.y - 12 * s, 5 * s, 9 * s, '#b6c9bc');
    rect(c, p.x - 1 * s, p.y - 10 * s, 2 * s, 1 * s, '#dfe8d6');
    rect(c, p.x - 3 * s, p.y + 1 * s, 6 * s, 3 * s, SKIN);
  }
}

const SKULL = [[-10, -6], [-6, -11], [-3, -13], [3, -13], [6, -11], [10, -6], [13, -2], [13, 4],
  [9, 10], [4, 12], [0, 13], [-4, 12], [-9, 10], [-13, 4], [-13, -2]];

function hairFor(c, look, hair) {
  const shade = mix(hair, '#4c4a42', .32);
  if (look === 'elder') {
    // A fuller combed top with a high hairline and grey sideburns.
    poly(c, [[-13, 0], [-13, -7], [-10, -12], [-4, -14], [4, -14], [10, -12], [13, -7], [13, 0],
      [11, 0], [10, -4], [7, -6], [3, -7], [-2, -7], [-7, -6], [-10, -4], [-11, 0]], hair);
    line(c, 2, -14, 4, -7, mix(hair, '#6f6d60', .5), 1);
    rect(c, -13, -1, 2, 5, hair); rect(c, 11, -1, 2, 5, hair);
    rect(c, -13, 3, 2, 2, mix(hair, '#c2c0b1', .35)); rect(c, 11, 3, 2, 2, mix(hair, '#c2c0b1', .35));
    rect(c, -3, -14, 6, 1, PEOPLE.hairLight);
    return;
  }
  if (look === 'roomie') {
    // Rounded curls sit proud of the skull and frame the glasses.
    poly(c, [[-13, 0], [-14, -6], [-12, -10], [-8, -13], [-3, -15], [3, -15], [8, -13], [12, -10],
      [14, -5], [13, 0], [10, 0], [10, -3], [8, -4], [7, -6], [4, -4], [2, -6], [-1, -4], [-3, -6],
      [-6, -4], [-8, -5], [-10, -2], [-11, 0]], hair);
    for (const [cx, cy, r] of [[-10, -8, 3], [-5, -12, 3.2], [1, -13, 3.4], [7, -11, 3.2], [12, -6, 2.6], [-13, -4, 2.2]])
      disc(c, cx, cy, r, hair);
    rect(c, -3, -15, 5, 1, PEOPLE.hairLight);
    rect(c, 6, -12, 2, 1, PEOPLE.hairLight);
    return;
  }
  // Youth: a short crop lifted off the forehead, with one forward tuft.
  poly(c, [[-13, 0], [-13, -8], [-10, -12], [-5, -14], [2, -14], [8, -12], [12, -9], [13, -2],
    [13, 0], [10, 0], [9, -5], [6, -7], [3, -7], [1, -5], [-2, -7], [-5, -7], [-8, -5], [-10, -1], [-11, 0]], hair);
  poly(c, [[0, -14], [2, -16.5], [4, -14]], hair);
  rect(c, -2, -15, 3, 1, PEOPLE.hairLight);
  rect(c, 6, -11, 2, 1, shade);
}

function head(c, hx, cy, s, facing, down, look, time) {
  const def = LOOKS[look] || LOOKS.youth;
  const hair = def.hair;
  c.save();
  c.translate(Math.round(hx), Math.round(cy));
  c.scale(facing < 0 ? -1 : 1, 1);
  c.scale(s * HEAD * def.head[0], s * HEAD * def.head[1]);
  poly(c, SKULL, SKIN);
  rect(c, -15, 1, 2, 4, SKIN); rect(c, 13, 1, 2, 4, SKIN);
  rect(c, -15, 4, 2, 1, SKIN_D); rect(c, 13, 4, 2, 1, SKIN_D);
  hairFor(c, look, hair);
  const eyeY = down ? 2 : 0;
  const brow = mix(hair, '#3f3e38', .3);
  const browY = look === 'youth' ? -4 : -3;
  line(c, -8, browY, -4, browY + (look === 'roomie' ? -1 : 0), brow, 1);
  line(c, 3, browY + (look === 'roomie' ? -1 : 0), 7, browY, brow, 1);
  const blinkAt = (time + (look === 'elder' ? .31 : look === 'roomie' ? .17 : .07)) % 7.3;
  const eyeH = blinkAt > 7.15 ? 1 : 2;
  rect(c, -5, eyeY, 2, eyeH, PEOPLE.eye); rect(c, 4, eyeY, 2, eyeH, PEOPLE.eye);
  if (look === 'roomie') {
    const frame = '#6b6558';
    line(c, -9, -2, -3, -2, frame, 1); line(c, -9, 2, -3, 2, frame, 1);
    line(c, -9, -2, -9, 1, frame, 1); line(c, -3, -2, -3, 1, frame, 1);
    line(c, 3, -2, 9, -2, frame, 1); line(c, 3, 2, 9, 2, frame, 1);
    line(c, 3, -2, 3, 1, frame, 1); line(c, 9, -2, 9, 1, frame, 1);
    line(c, -1, 0, 1, 0, frame, 1);
    line(c, -9, -1, -12, -1, frame, 1); line(c, 9, -1, 12, -1, frame, 1);
  }
  rect(c, 0, eyeY + 3, 1, 1, SKIN_D);
  const mouthY = (down ? 7 : 6);
  if (look === 'elder') {
    rect(c, -2, mouthY, 4, 1, PEOPLE.mouth);
  } else if (look === 'roomie') {
    rect(c, -1, mouthY, 3, 1, PEOPLE.mouth);
  } else {
    rect(c, -2, mouthY, 4, 1, PEOPLE.mouth);
    rect(c, -3, mouthY - 1, 1, 1, PEOPLE.mouth); rect(c, 2, mouthY - 1, 1, 1, PEOPLE.mouth);
  }
  c.restore();
}

/** All joints live in scene coordinates. A seated hip is anchored to the
 * actual chair seat; foreground forearms may be drawn after the desk. */
export function characterPose(o = {}) {
  const s = (o.height || 212) / 212, x = o.x || 0, floor = o.floorY ?? 418;
  const look = o.style || (o.older ? 'elder' : 'youth');
  const def = LOOKS[look] || LOOKS.youth;
  const kneeling = o.pose === 'kneel';
  const seated = kneeling || o.pose === 'sit' || o.pose === 'write' || o.pose === 'call';
  const seat = o.seatY ?? floor - (kneeling ? 27 : 53) * s;
  const hip = { x, y: seated ? seat - 2 * s : floor - 101 * s };
  const lean = o.pose === 'write' ? 2 * s : 0;
  const shoulderY = hip.y - (seated ? 74 : 68) * s;
  // An older standing figure carries the shoulders a touch forward.
  const stoop = look === 'elder' && !seated ? (o.facing ?? 1) * 2.5 * s : 0;
  const shoulderX = x + (seated ? 3 : 0) * s + stoop;
  const neckY = shoulderY - (seated ? 8 : def.neck) * s;
  const offset = def.shoulder * s;
  const left = { x: shoulderX - offset, y: shoulderY + 7 * s + lean };
  const right = { x: shoulderX + offset, y: shoulderY + 7 * s + lean };
  const deskY = o.deskY ?? 318;
  const swing = o.pose === 'walk' ? Math.sin((o.time || 0) * 4) * 6 * s : 0;
  const nearX = def.hand[0], farX = def.hand[1];
  const requestedNear = o.nearHand || (seated ? { x: x + 58 * s, y: deskY - 6 * s } : { x: x + nearX * s + swing, y: hip.y + def.handY * s });
  const requestedFar = o.farHand || (seated ? { x: x + 30 * s, y: deskY - 8 * s } : { x: x - farX * s - swing, y: hip.y + def.handY * s });
  const upper = (seated ? 43 : def.armLen[0]) * s, fore = (seated ? 38 : def.armLen[1]) * s;
  const farArm = armSolution(left, requestedFar, upper, fore, -1);
  const nearArm = armSolution(right, requestedNear, upper, fore, 1);
  const nearHand = nearArm.wrist, farHand = farArm.wrist;
  return {
    s, x, floor, seated, kneeling, hip, shoulderY, shoulderX, neckY, left, right, nearHand, farHand,
    leftElbow: farArm.elbow, rightElbow: nearArm.elbow, look, def,
    armLengths: { upper, fore }, requestedHands: { near: requestedNear, far: requestedFar },
    constrained: { near: nearArm.constrained, far: farArm.constrained },
  };
}

function upperArm(c, a, b, s, shirt, far, look) {
  const shade = far ? mix(shirt, '#78816f', .26) : mix(shirt, '#7d8a7c', .09);
  const bw = look === 'elder' ? 1.08 : look === 'roomie' ? .93 : 1;
  limb(c, a, b, 10.5 * bw * s, 8.1 * bw * s, shade);
  line(c, a.x - 2.4 * s, a.y + 4 * s, b.x - 1.6 * s, b.y - 3 * s, mix(shade, '#f1ead1', far ? .07 : .2), Math.max(1, Math.round(s)));
  if (!far && look === 'elder') line(c, a.x - 4.8 * s, a.y + 2 * s, b.x - 4.2 * s, b.y - 3 * s, mix(shade, '#556257', .24), Math.max(1, Math.round(s)));
}
function forearm(c, a, b, s, shirt, far, inner, flat, phone, look) {
  const shade = far ? mix(shirt, '#78816f', .24) : mix(shirt, '#7d8a7c', .06);
  const bw = look === 'elder' ? 1.05 : look === 'roomie' ? .94 : 1;
  // A forearm lying flat on a desk reads lighter than the hanging sleeve.
  limb(c, a, b, (flat ? 7.2 : 8) * bw * s, (flat ? 5.3 : 6) * bw * s, shade);
  const cdx = b.x - a.x, cdy = b.y - a.y, cl = Math.hypot(cdx, cdy) || 1;
  const cx = b.x - cdx / cl * 3.4 * s, cy = b.y - cdy / cl * 3.4 * s;
  line(c, cx - cdy / cl * (flat ? 3.2 : 3.9) * bw * s, cy + cdx / cl * (flat ? 3.2 : 3.9) * bw * s,
    cx + cdy / cl * (flat ? 3.2 : 3.9) * bw * s, cy - cdx / cl * (flat ? 3.2 : 3.9) * bw * s,
    mix(shirt, '#66785f', flat ? .12 : .2), Math.max(1, Math.round((flat ? 1 : 1.6) * s)));
  hand(c, b, s, inner, flat, phone);
}
function arm(c, a, b, p, s, shirt, far, inner, flat, phone, look) {
  upperArm(c, a, b, s, shirt, far, look);
  forearm(c, b, p, s, shirt, far, inner, flat, phone, look);
}

const SHOES = {
  youth: ['#ddd9c0', '#f0ebd7', '#c8c5ad'],
  elder: ['#bbae93', '#d3c8ae', '#a99d84'],
  roomie: ['#d6d8c6', '#e9ebd9', '#bcc0ad'],
};

function drawLeg(c, hipX, hipY, kneeX, kneeY, ankleX, floor, s, pants, far, facing, look) {
  const shade = far ? mix(pants, '#5a665c', .34) : pants;
  limb(c, { x: hipX, y: hipY }, { x: kneeX, y: kneeY }, 16.8 * s, 11.8 * s, shade);
  limb(c, { x: kneeX, y: kneeY }, { x: ankleX, y: floor - 8 * s }, 11.8 * s, 9 * s, shade);
  if (!far) {
    line(c, hipX + 3 * s, hipY + 8 * s, kneeX + 2 * s, kneeY - 5 * s, mix(pants, '#d6d4b8', .22), Math.max(1, Math.round(s)));
    line(c, kneeX + 2 * s, kneeY + 5 * s, ankleX + 1 * s, floor - 16 * s, mix(pants, '#c9cbb0', .16), Math.max(1, Math.round(s)));
  }
  // A short crease at the knee keeps the straight leg from reading as a tube.
  if (!far) line(c, kneeX - 3 * s, kneeY + 1 * s, kneeX + 2 * s, kneeY + 1 * s, mix(shade, '#5a675d', .18), Math.max(1, Math.round(s)));
  rect(c, ankleX - 4.2 * s, floor - 10 * s, 8.4 * s, 3 * s, mix(pants, '#5e6c61', .3));
  const front = ankleX + facing * 11 * s, heel = ankleX - facing * 7 * s;
  const shoes = SHOES[look] || SHOES.youth;
  const shoe = far ? shoes[2] : shoes[0];
  poly(c, [[ankleX - facing * 2 * s, floor - 8 * s], [front - facing * 4 * s, floor - 8 * s],
    [front, floor - 5 * s], [front, floor - 2 * s], [heel, floor - 2 * s], [heel, floor - 5 * s]], shoe);
  rect(c, Math.min(front, heel), floor - 2 * s, 18 * s, 2 * s, far ? mix(shoes[1], '#8f9484', .3) : shoes[1]);
  line(c, ankleX + facing * 1 * s, floor - 6 * s, ankleX + facing * 6 * s, floor - 5 * s, '#a9afa0', Math.max(1, Math.round(s)));
  line(c, front - facing * 4 * s, floor - 4 * s, front - facing * 1 * s, floor - 3 * s, mix(shoe, '#8f9484', .5), Math.max(1, Math.round(s)));
}

export function drawChapterFigure(c, options = {}, layer = 'all') {
  const p = characterPose(options), { s, x, floor, seated, kneeling, hip, shoulderY, shoulderX, neckY } = p;
  const shirt = options.shirt || '#a8b5a0', pants = options.pants || '#7e8c7d';
  const facing = options.facing ?? 1;
  const shirtDark = mix(shirt, '#66785f', .14);
  const deskY = options.deskY ?? 318;
  const flatNear = seated && p.nearHand.y > deskY - 9 * s && p.nearHand.y < deskY + 5 * s;
  const flatFar = seated && p.farHand.y > deskY - 9 * s && p.farHand.y < deskY + 5 * s;
  if (layer === 'hands') {
    forearm(c, p.leftElbow, p.farHand, s, shirt, true, 1, flatFar, !!options.phoneInFarHand, p.look);
    forearm(c, p.rightElbow, p.nearHand, s, shirt, false, -1, flatNear, !!options.phoneInHand, p.look);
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
    drawLeg(c,x-7*s,hip.y,x-30*s,floor-12*s,x+12*s,floor,s,pants,true,facing,p.look);
    drawLeg(c,x+7*s,hip.y,x+32*s,floor-10*s,x+5*s,floor,s,pants,false,facing,p.look);
  } else if (seated) {
    drawLeg(c, x - facing * 7 * s, hip.y + 1 * s, x + facing * 24 * s, hip.y + 8 * s, x + facing * 22 * s, floor, s, pants, true, facing, p.look);
    drawLeg(c, x + facing * 6 * s, hip.y + 1 * s, x + facing * 46 * s, hip.y + 9 * s, x + facing * 44 * s, floor, s, pants, false, facing, p.look);
  } else {
    const stride = options.pose === 'walk' ? Math.sin((options.time || 0) * 4) * 8 * s : 0;
    drawLeg(c, x - 7 * s, hip.y, x - 8.2 * s - stride * .3, floor - 56 * s, x - 8.8 * s - stride, floor, s, pants, true, facing, p.look);
    drawLeg(c, x + 7 * s, hip.y, x + 8.2 * s + stride * .3, floor - 56 * s, x + 8.8 * s + stride, floor, s, pants, false, facing, p.look);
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
  if (layer === 'all') arm(c, p.left, p.leftElbow, p.farHand, s, shirt, true, 1, flatFar, !!options.phoneInFarHand, p.look);
  else upperArm(c, p.left, p.leftElbow, s, shirt, true, p.look);
  // Neck and torso share one silhouette so the collar never floats.
  rect(c, shoulderX - 5.5 * s, neckY - 1 * s, 11 * s, 8 * s, '#dcc0a3');
  line(c, shoulderX - 4.5 * s, neckY + 4.2 * s, shoulderX + 4.5 * s, neckY + 4.2 * s, SKIN_SH, Math.max(1, Math.round(s)));
  // A bunched hood collar sits behind the shoulders on the student's hoodie.
  if (p.look === 'youth') {
    poly(c, [[shoulderX - 19.5 * s, neckY + 3 * s], [shoulderX - 10.5 * s, neckY - 1 * s], [shoulderX, neckY + 2 * s],
      [shoulderX + 10.5 * s, neckY - 1 * s], [shoulderX + 19.5 * s, neckY + 3 * s], [shoulderX + 17 * s, shoulderY + 10 * s],
      [shoulderX - 17 * s, shoulderY + 10 * s]], mix(shirt, '#66785f', .2));
  }
  const bw = p.def.torso;
  poly(c, [[shoulderX - 8.5 * s, neckY + 3 * s], [shoulderX + 8.5 * s, neckY + 3 * s],
    [shoulderX + 18.5 * bw * s, shoulderY], [shoulderX + 24.5 * bw * s, shoulderY + 4 * s],
    [shoulderX + 28 * bw * s, shoulderY + 9 * s], [shoulderX + 28.5 * bw * s, shoulderY + 12 * s],
    [x + 22 * bw * s, hip.y - 24 * s], [x + 19.4 * bw * s, hip.y - 7 * s], [x + 20.6 * bw * s, hip.y + 3 * s],
    [x - 20.6 * bw * s, hip.y + 3 * s], [x - 19.4 * bw * s, hip.y - 7 * s], [x - 22 * bw * s, hip.y - 24 * s],
    [shoulderX - 28.5 * bw * s, shoulderY + 12 * s], [shoulderX - 28 * bw * s, shoulderY + 9 * s],
    [shoulderX - 24.5 * bw * s, shoulderY + 4 * s], [shoulderX - 18.5 * bw * s, shoulderY]], shirt);
  // A soft shade down the far side and a quieter one at the hem give each
  // body a waist instead of a flat slab.
  poly(c, [[shoulderX - 28.5 * bw * s, shoulderY + 12 * s], [x - 22 * bw * s, hip.y - 24 * s],
    [x - 19.4 * bw * s, hip.y - 7 * s], [x - 20.6 * bw * s, hip.y + 3 * s], [x - 14.2 * bw * s, hip.y + 3 * s],
    [x - 13.6 * bw * s, hip.y - 8 * s], [x - 15.2 * bw * s, hip.y - 22 * s], [shoulderX - 17.5 * bw * s, shoulderY + 11 * s]],
    mix(shirt, '#66785f', .09));
  poly(c, [[x - 20.4 * bw * s, hip.y - 4 * s], [x + 20.4 * bw * s, hip.y - 4 * s],
    [x + 20.6 * bw * s, hip.y + 3 * s], [x - 20.6 * bw * s, hip.y + 3 * s]], mix(shirt, '#5f715d', .07));
  const stroke = Math.max(1, Math.round(s));  if (p.look === 'elder') {
    // A shallow shirt V at the coat opening; the coat falls to a long skirt
    // over the upper legs.
    poly(c, [[shoulderX - 5.4 * s, neckY + 3 * s], [shoulderX + 5.4 * s, neckY + 3 * s],
      [shoulderX + 3.6 * s, shoulderY + 3 * s], [shoulderX, shoulderY + 5 * s],
      [shoulderX - 3.6 * s, shoulderY + 3 * s]], '#cfc6ad');
    line(c, shoulderX - 5.4 * s, neckY + 3 * s, shoulderX - 3.6 * s, shoulderY + 3 * s, mix(shirt, '#f5edda', .2), stroke);
    line(c, shoulderX + 5.4 * s, neckY + 3 * s, shoulderX + 3.6 * s, shoulderY + 3 * s, mix(shirt, '#f5edda', .2), stroke);
    poly(c, [[x - 20.6 * bw * s, hip.y - 6 * s], [x + 20.6 * bw * s, hip.y - 6 * s],
      [x + 23.4 * bw * s, hip.y + 12 * s], [x - 23.4 * bw * s, hip.y + 12 * s]], shirt);
    poly(c, [[x - 20.6 * bw * s, hip.y - 6 * s], [x - 12.8 * bw * s, hip.y - 6 * s],
      [x - 14 * bw * s, hip.y + 12 * s], [x - 23.4 * bw * s, hip.y + 12 * s]], mix(shirt, '#66785f', .09));
    line(c, x - 23.4 * bw * s, hip.y + 12 * s, x + 23.4 * bw * s, hip.y + 12 * s, mix(shirt, '#5f715d', .22), stroke);
    line(c, shoulderX - 4.4 * s, neckY + 9 * s, x - 4.4 * s, hip.y + 9 * s, shirtDark, stroke);
    line(c, shoulderX + 4.4 * s, neckY + 9 * s, x + 4.4 * s, hip.y + 9 * s, shirtDark, stroke);
    rect(c, x + 2 * s, shoulderY + 24 * s, 1.6 * s, 1.6 * s, mix(shirt, '#5f715d', .32));
    rect(c, x + 2 * s, shoulderY + 38 * s, 1.6 * s, 1.6 * s, mix(shirt, '#5f715d', .32));
    for (const px of [-11, 10]) {
      line(c, x + px * s, hip.y - 13 * s, x + (px + 8) * s, hip.y - 13 * s, shirtDark, stroke);
      line(c, x + px * s, hip.y - 13 * s, x + px * s, hip.y - 5 * s, shirtDark, stroke);
    }
  } else if (p.look === 'roomie') {
    // A striped, ribbed sweater with a high crew collar.
    rect(c, shoulderX - 7 * s, neckY + 3 * s, 14 * s, 3 * s, mix(shirt, '#66785f', .18));
    line(c, shoulderX - 7 * s, neckY + 6 * s, shoulderX + 7 * s, neckY + 6 * s, shirtDark, stroke);
    const stripe = mix(shirt, '#8a7f6d', .14);
    for (const [dy, hw] of [[13, 26], [23, 24.5], [33, 23], [43, 21.5], [53, 20.2]])
      rect(c, x - hw * s, shoulderY + dy * s, hw * 2 * s, 2 * s, stripe);
    line(c, x - 19.4 * s, hip.y + 1 * s, x + 19.4 * s, hip.y + 1 * s, mix(shirt, '#5f715d', .24), Math.max(1, Math.round(1.4 * s)));
  } else {
    // Hoodie: hood opening with two strings and a kangaroo pocket.
    line(c, shoulderX - 7.5 * s, neckY + 4 * s, shoulderX + 7.5 * s, neckY + 4 * s, shirtDark, Math.max(1, Math.round(1.6 * s)));
    line(c, shoulderX - 3.5 * s, neckY + 5 * s, shoulderX - 3.5 * s, neckY + 15 * s, shirtDark, stroke);
    line(c, shoulderX + 3.5 * s, neckY + 5 * s, shoulderX + 3.5 * s, neckY + 15 * s, shirtDark, stroke);
    rect(c, shoulderX - 4.5 * s, neckY + 15 * s, 2 * s, 2 * s, mix(shirt, '#f1ead1', .34));
    rect(c, shoulderX + 2.5 * s, neckY + 15 * s, 2 * s, 2 * s, mix(shirt, '#f1ead1', .34));
    line(c, x - 12 * s, hip.y - 22 * s, x - 12 * s, hip.y - 13 * s, shirtDark, stroke);
    line(c, x + 12 * s, hip.y - 22 * s, x + 12 * s, hip.y - 13 * s, shirtDark, stroke);
    line(c, x - 12 * s, hip.y - 13 * s, x + 12 * s, hip.y - 13 * s, shirtDark, stroke);
    line(c, x - 19 * s, hip.y + 1 * s, x + 19 * s, hip.y + 1 * s, mix(shirt, '#5f715d', .18), stroke);
  }
  head(c, shoulderX, neckY - 14.5 * s, s, facing, options.pose === 'write' || options.look === 'down', p.look, options.time || 0);
  if (options.backpack) {
    line(c, shoulderX - 11 * s, shoulderY + 2 * s, x - 8 * s, hip.y - 13 * s, '#5c6e63', Math.max(2, 3 * s));
    line(c, shoulderX + 10 * s, shoulderY + 2 * s, x + 9 * s, hip.y - 15 * s, '#5c6e63', Math.max(2, 3 * s));
    rect(c, x - 11 * s, hip.y - 42 * s, 5 * s, 4 * s, '#c9bd9c');
    rect(c, x + 6 * s, hip.y - 42 * s, 5 * s, 4 * s, '#c9bd9c');
    line(c, shoulderX - 11 * s, shoulderY + 2 * s, x - 7 * s, hip.y - 13 * s, '#72857a', Math.max(1, Math.round(s * .8)));
  }
  // Near arm is in front of the torso; with a desk the room redraws only the
  // forearm and hand after the tabletop, so the upper arm stays occluded.
  if (layer === 'all') arm(c, p.right, p.rightElbow, p.nearHand, s, shirt, false, -1, flatNear, !!options.phoneInHand, p.look);
  else upperArm(c, p.right, p.rightElbow, s, shirt, false, p.look);
  return p;
}
