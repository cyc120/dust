// The camera leaves the grain on its support. Each wider view contains the
// previous view at the same anchor, so the scale can open without a cut.
export const ENDING_DURATION = 75;

export const ENDING_SEGMENTS = Object.freeze([
  { id: 'dust', duration: 7 },
  { id: 'room', duration: 8 },
  { id: 'building', duration: 8 },
  { id: 'city', duration: 7 },
  { id: 'earth', duration: 10 },
  { id: 'solar', duration: 10 },
  { id: 'galaxy', duration: 12 },
  { id: 'universe', duration: 13 },
]);

const WIDTH = 768;
const HEIGHT = 432;
const CENTER = { x: WIDTH / 2, y: HEIGHT / 2 };
const TAU = Math.PI * 2;
const clamp = (value, low = 0, high = 1) => Math.max(low, Math.min(high, value));
const smooth = value => {
  const amount = clamp(value);
  return amount * amount * (3 - 2 * amount);
};
const mix = (from, to, amount) => from + (to - from) * amount;
const exponential = (from, to, amount) => from * Math.pow(to / from, clamp(amount));
const hash = seed => {
  const result = Math.sin(seed * 127.13 + 71.77) * 43758.5453;
  return result - Math.floor(result);
};

export function endingSegment(elapsed = 0) {
  const time = clamp(Number.isFinite(elapsed) ? elapsed : 0, 0, ENDING_DURATION);
  let start = 0;
  for (let index = 0; index < ENDING_SEGMENTS.length; index++) {
    const segment = ENDING_SEGMENTS[index];
    if (time < start + segment.duration || index === ENDING_SEGMENTS.length - 1) {
      return { ...segment, index, start, elapsed: time - start, progress: clamp((time - start) / segment.duration) };
    }
    start += segment.duration;
  }
}

function rect(ctx, x, y, width, height, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(width), Math.round(height));
}

function pixelLine(ctx, x1, y1, x2, y2, color, thickness = 1) {
  const distance = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1));
  const count = Math.min(1600, Math.ceil(distance));
  ctx.fillStyle = color;
  for (let step = 0; step <= count; step++) {
    const amount = count ? step / count : 0;
    ctx.fillRect(Math.round(mix(x1, x2, amount)), Math.round(mix(y1, y2, amount)), thickness, thickness);
  }
}

function ellipse(ctx, x, y, radiusX, radiusY, color) {
  if (radiusX <= 0 || radiusY <= 0) return;
  ctx.fillStyle = color;
  for (let row = -Math.ceil(radiusY); row <= radiusY; row++) {
    const half = Math.floor(radiusX * Math.sqrt(Math.max(0, 1 - row * row / (radiusY * radiusY))));
    ctx.fillRect(Math.round(x - half), Math.round(y + row), half * 2 + 1, 1);
  }
}

function alpha(ctx, opacity, draw) {
  if (opacity <= 0) return;
  ctx.save();
  ctx.globalAlpha *= clamp(opacity);
  draw();
  ctx.restore();
}

function inFrame(ctx, frame, draw) {
  ctx.save();
  ctx.translate(frame.x, frame.y);
  ctx.scale(frame.w / WIDTH, frame.h / HEIGHT);
  draw(ctx);
  ctx.restore();
}

// Put an embedded previous view exactly over the canvas, then pull back to the
// containing view. Both sides use the same aspect ratio and pixel origin.
function pullBack(ctx, anchor, zoom, pan, draw) {
  const targetX = mix(CENTER.x - anchor.x * zoom, CENTER.x * (1 - zoom), pan);
  const targetY = mix(CENTER.y - anchor.y * zoom, CENTER.y * (1 - zoom), pan);
  ctx.save();
  ctx.translate(targetX, targetY);
  ctx.scale(zoom, zoom);
  draw(ctx);
  ctx.restore();
}

function drawGrain(ctx, dust) {
  const x = Number.isFinite(dust?.x) ? dust.x : CENTER.x;
  const y = Number.isFinite(dust?.y) ? dust.y : CENTER.y;
  rect(ctx, x - 1, y - 1, 2, 2, '#f7edcc');
  rect(ctx, x, y, 1, 1, '#d6bd87');
}

function drawActualRoom(ctx, state, drawRoom, room = state.room) {
  drawRoom(ctx, room);
  if (room === state.room) drawGrain(ctx, state.dust);
}

const ROOM_WINDOW = Object.freeze({
  NR: { x: 303, y: 238, w: 116, h: 65.25 },
  NP: { x: 438, y: 238, w: 116, h: 65.25 },
  NK: { x: 172, y: 238, w: 116, h: 65.25 },
  NH: { x: 562, y: 238, w: 88, h: 49.5 },
  NE: { x: 562, y: 238, w: 88, h: 49.5 },
});

function framedRoom(ctx, state, drawRoom, amount) {
  const room = state.room || 'NR';
  // A windowless bathroom first opens through the connected hall. The small
  // inset is the actual NT view, held on its original side of the open door.
  if (room === 'NT' && amount > 0) {
    const outer = smooth(amount / .55);
    const hallFrame = { x: 539, y: 101, w: 184, h: 103.5 };
    alpha(ctx, outer, () => drawActualRoom(ctx, state, drawRoom, 'NH'));
    alpha(ctx, 1 - outer, () => drawActualRoom(ctx, state, drawRoom));
    if (outer > .001) {
      const insetScale = mix(1, hallFrame.w / WIDTH, outer);
      const inset = {
        x: mix(0, hallFrame.x, outer), y: mix(0, hallFrame.y, outer),
        w: WIDTH * insetScale, h: HEIGHT * insetScale,
      };
      inFrame(ctx, inset, inner => drawActualRoom(inner, state, drawRoom));
      pixelLine(ctx, inset.x - 3, inset.y - 3, inset.x + inset.w + 3, inset.y - 3, '#c4baa3', 3);
      pixelLine(ctx, inset.x - 3, inset.y - 3, inset.x - 3, inset.y + inset.h + 3, '#b2a58e', 3);
    }
    if (amount > .48) {
      const living = smooth((amount - .48) / .52);
      alpha(ctx, living, () => drawActualRoom(ctx, state, drawRoom, 'NR'));
      // The hall stays visible in the real north opening while the view opens
      // into the living room. The grain remains inside its NT support.
      if (living < .99) {
        const hallInset = { x: 612, y: 84, w: 133, h: 74.8125 };
        alpha(ctx, 1 - living, () => inFrame(ctx, hallInset, inner => drawActualRoom(inner, state, drawRoom, 'NH')));
      }
    }
    return;
  }
  drawActualRoom(ctx, state, drawRoom);
}

function sky(ctx) {
  rect(ctx, 0, 0, WIDTH, HEIGHT, '#bfcece');
  rect(ctx, 0, 0, WIDTH, 90, '#b6c9ce');
  rect(ctx, 0, 90, WIDTH, 76, '#c4d1cd');
  rect(ctx, 0, 166, WIDTH, 88, '#d0d6c9');
}

function tree(ctx, x, y, size = 1) {
  rect(ctx, x - 2 * size, y - 39 * size, 4 * size, 44 * size, '#8a8a71');
  for (let index = 0; index < 9; index++) {
    ellipse(ctx, x + Math.sin(index * 2.1) * 18 * size, y - (36 + hash(index + x) * 25) * size,
      (14 + hash(index + y) * 8) * size, (9 + hash(index + 70) * 9) * size,
      ['#879b78', '#99aa84', '#aab58c'][index % 3]);
  }
}

function bicycle(ctx, x, y, scale = 1) {
  for (const offset of [-10, 10]) {
    ellipse(ctx, x + offset * scale, y, 7 * scale, 7 * scale, '#718778');
    ellipse(ctx, x + offset * scale, y, 5 * scale, 5 * scale, '#c3c7ae');
  }
  pixelLine(ctx, x - 10 * scale, y, x, y - 12 * scale, '#6e8173');
  pixelLine(ctx, x, y - 12 * scale, x + 10 * scale, y, '#6e8173');
  pixelLine(ctx, x - 10 * scale, y, x + 10 * scale, y, '#6e8173');
  pixelLine(ctx, x, y - 12 * scale, x + 5 * scale, y - 15 * scale, '#6e8173');
}

function building(ctx, state, drawRoom, opening = 0, surroundings = 1) {
  alpha(ctx, surroundings, () => {
    sky(ctx);
    rect(ctx, 0, 316, WIDTH, 116, '#b8bba6');
    rect(ctx, 0, 364, WIDTH, 38, '#cdd0b9');
    pixelLine(ctx, 0, 365, WIDTH, 365, '#daddc8', 2);
    for (let column = 0; column < 13; column++) pixelLine(ctx, column * 69 - 32, 402, column * 69 + 15, 364, '#b6baa4');
  });
  rect(ctx, 115, 51, 549, 293, '#c8c5b1');
  rect(ctx, 115, 51, 549, 10, '#b3b5a2');
  rect(ctx, 648, 62, 16, 282, '#acaf9b');
  rect(ctx, 127, 64, 9, 280, '#d7d3bf');
  for (let floor = 0; floor < 3; floor++) {
    const y = 81 + floor * 80;
    for (let column = 0; column < 4; column++) {
      const x = 164 + column * 133;
      rect(ctx, x - 4, y - 4, 106, 65, '#b6b6a0');
      rect(ctx, x, y, 98, 55, floor === 2 ? '#c9d1bc' : '#8faaa2');
      rect(ctx, x + 4, y + 3, 42, 49, floor === 2 ? '#d6d7bc' : '#adbbb0');
      rect(ctx, x + 48, y, 3, 55, '#c8c6ab');
      rect(ctx, x - 5, y + 56, 108, 5, '#d8d3ba');
      if ((column + floor) % 3 === 0) rect(ctx, x + 76, y, 15, 54, '#c4c8b1');
    }
    pixelLine(ctx, 139, y + 68, 645, y + 68, '#b5b6a1');
  }
  rect(ctx, 566, 301, 63, 43, '#9ca895');
  rect(ctx, 570, 306, 52, 38, '#a7b39f');
  rect(ctx, 593, 306, 3, 38, '#d3d2b7');
  // The same room becomes one lit opening on the second occupied level.
  const sourceRoom = state.room === 'NT' ? 'NR' : state.room;
  const window = ROOM_WINDOW[sourceRoom] || ROOM_WINDOW.NR;
  rect(ctx, window.x - 4, window.y - 4, window.w + 8, window.h + 8, '#d6d0b7');
  inFrame(ctx, window, inner => {
    if (state.room === 'NT') drawActualRoom(inner, state, drawRoom, 'NR');
    else drawActualRoom(inner, state, drawRoom);
  });
  alpha(ctx, opening * .48, () => rect(ctx, window.x, window.y, window.w, window.h, '#c7cfb8'));
  rect(ctx, window.x - 5, window.y + window.h, window.w + 10, 4, '#e0d9bf');
  alpha(ctx, surroundings, () => {
    tree(ctx, 64, 348, 1.1);
    tree(ctx, 704, 356, 1.3);
    bicycle(ctx, 236, 355, .7);
    bicycle(ctx, 517, 351, .65);
    rect(ctx, 417, 340, 10, 19, '#879789');
    rect(ctx, 419, 333, 6, 7, '#ddcdb0');
    rect(ctx, 432, 345, 7, 13, '#b7aa83');
    rect(ctx, 433, 339, 5, 6, '#e3d1af');
    for (let index = 0; index < 5; index++) rect(ctx, 146 + index * 96, 374, 38, 2, '#d8dbc2');
  });
}

const CITY_BUILDING = Object.freeze({ x: 330, y: 190, w: 108, h: 60.75 });
const CITY_ANCHOR = { x: CITY_BUILDING.x + CITY_BUILDING.w / 2, y: CITY_BUILDING.y + CITY_BUILDING.h / 2 };

function roofBlock(ctx, x, y, width, depth, height, tone) {
  const roof = ['#bbc0b0', '#c8c9b7', '#a8b7ae', '#b5b9aa'][tone % 4];
  rect(ctx, x, y - height, width, depth, roof);
  rect(ctx, x, y + depth - height, width, height, '#9fa99a');
  rect(ctx, x + width - 3, y - height + 3, 3, depth + height - 3, '#939f92');
  rect(ctx, x + 3, y - height + 3, Math.max(1, width - 7), 2, '#d2d3be');
  if (width > 14) rect(ctx, x + 4, y + depth - height + 3, width - 9, 2, '#bac3ae');
}

function city(ctx, state, drawRoom, progress = 0) {
  rect(ctx, 0, 0, WIDTH, HEIGHT, '#a9baad');
  for (let index = 0; index < 16; index++) {
    const y = index * 35 - 45;
    rect(ctx, 0, y, WIDTH, 9, '#c7c8b9');
    pixelLine(ctx, 0, y + 5, WIDTH, y + 5, '#b9bfaf');
  }
  for (let index = 0; index < 12; index++) {
    const x = index * 77 - 20;
    rect(ctx, x, 0, 13, HEIGHT, '#c4c8b7');
    pixelLine(ctx, x + 6, 0, x + 6, HEIGHT, '#b8bfac');
  }
  for (let row = 0; row < 13; row++) {
    for (let column = 0; column < 11; column++) {
      const seed = row * 61 + column * 17;
      const x = 7 + column * 77 + hash(seed + 13) * 9;
      const y = 9 + row * 35;
      const width = 19 + hash(seed + 97) * 24;
      const depth = 9 + hash(seed + 23) * 9;
      const height = 3 + hash(seed + 57) * 8;
      if (Math.abs(x - CENTER.x) < 65 && Math.abs(y - 224) < 50) continue;
      roofBlock(ctx, x, y, width, depth, height, row + column);
      if ((row + column) % 3 === 0) ellipse(ctx, x + width + 7, y + depth, 5, 3, '#8ea984');
    }
  }
  // Water and a narrow green strip enter as the city's larger shape emerges.
  for (let y = 0; y < HEIGHT; y++) {
    const x = 90 + Math.sin(y / 103) * 42;
    rect(ctx, x - 11, y, 28, 1, '#92aeb1');
    rect(ctx, x - 17, y, 5, 1, '#90aa8a');
    rect(ctx, x + 18, y, 7, 1, '#98af90');
  }
  roofBlock(ctx, 335, 215, 87, 30, 12, 0);
  const facadeOpacity = 1 - smooth((progress - .32) / .68);
  const backdropOpacity = 1 - smooth(progress / .58);
  alpha(ctx, facadeOpacity, () => inFrame(ctx, CITY_BUILDING, inner => building(inner, state, drawRoom, progress, backdropOpacity)));
  const clouds = smooth((progress - .26) / .74);
  for (let index = 0; index < 12; index++) {
    const x = hash(index + 201) * WIDTH + clouds * 19;
    const y = hash(index + 213) * HEIGHT;
    alpha(ctx, clouds * (.16 + hash(index + 90) * .15), () => {
      ellipse(ctx, x + 12, y + 12, 58 + index * 2, 10 + index % 4 * 2, '#6d8b8a');
      ellipse(ctx, x, y, 65 + index * 2, 12 + index % 4 * 2, '#eef0e3');
      ellipse(ctx, x + 43, y - 3, 28, 8, '#faf6e6');
    });
  }
}

const stars = Array.from({ length: 390 }, (_, index) => ({
  x: hash(index + 2101) * WIDTH,
  y: hash(index + 2301) * HEIGHT,
  brightness: .12 + hash(index + 2701) * .58,
  warm: index % 9 === 0,
  large: index % 67 === 0,
}));

function space(ctx, opacity = 1) {
  rect(ctx, 0, 0, WIDTH, HEIGHT, '#090f1c');
  alpha(ctx, opacity, () => {
    for (let band = 0; band < 5; band++) {
      alpha(ctx, .025, () => {
        ctx.beginPath();
        for (let x = -20; x < WIDTH + 20; x += 16) {
          const y = 40 + x * .24 + Math.sin(x / 140) * 18;
          if (x === -20) ctx.moveTo(x, y - 59 + band * 11);
          else ctx.lineTo(x, y - 59 + band * 11);
        }
        for (let x = WIDTH + 28; x >= -20; x -= 16) {
          const y = 40 + x * .24 + Math.sin(x / 140) * 18;
          ctx.lineTo(x, y + 51 - band * 7);
        }
        ctx.closePath();
        ctx.fillStyle = band % 2 ? '#6b5074' : '#40576f';
        ctx.fill();
      });
    }
    for (const star of stars) {
      alpha(ctx, star.brightness, () => rect(ctx, star.x, star.y, 1, 1, star.warm ? '#cfbda5' : '#b5c8d7'));
      if (star.large) alpha(ctx, star.brightness * .35, () => {
        rect(ctx, star.x - 1, star.y, 3, 1, '#a7bdcf');
        rect(ctx, star.x, star.y - 1, 1, 3, '#a7bdcf');
      });
    }
  });
}

function colorMix(from, to, amount) {
  const a = [1, 3, 5].map(index => parseInt(from.slice(index, index + 2), 16));
  const b = [1, 3, 5].map(index => parseInt(to.slice(index, index + 2), 16));
  return '#' + a.map((value, index) => Math.round(mix(value, b[index], clamp(amount))).toString(16).padStart(2, '0')).join('');
}

const earthColors = Array.from({ length: 48 }, (_, index) => ({
  ocean: colorMix('#0a1a2b', '#4c91a5', index / 47),
  land: colorMix('#18251f', '#8f9b70', index / 47),
  dry: colorMix('#24261f', '#b3aa83', index / 47),
  ice: colorMix('#3b5461', '#e1e8dc', index / 47),
  cloud: colorMix('#263d4c', '#e7ecdc', index / 47),
}));
const surfaceCache = new Map();

function surface(key, width, height, paint) {
  if (surfaceCache.has(key)) return surfaceCache.get(key);
  let canvas;
  if (typeof OffscreenCanvas !== 'undefined') canvas = new OffscreenCanvas(width, height);
  else if (typeof document !== 'undefined') {
    canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
  }
  if (!canvas) return null;
  const context = canvas.getContext('2d');
  if (!context) return null;
  context.imageSmoothingEnabled = false;
  paint(context);
  surfaceCache.set(key, canvas);
  return canvas;
}

function earthTexture(ctx) {
  const radius = 190;
  const center = 206;
  for (let y = -radius; y <= radius; y += 2) {
    for (let x = -radius; x <= radius; x += 2) {
      const nx = x / radius;
      const ny = y / radius;
      const squared = nx * nx + ny * ny;
      if (squared > 1) continue;
      const depth = Math.sqrt(1 - squared);
      const longitude = Math.atan2(nx, depth) + .45;
      const latitude = Math.asin(ny);
      const continent = Math.sin(longitude * 3.4 + 1.8) + Math.cos(latitude * 4.8 - .2) * .76
        + Math.sin(longitude * 7.1 - latitude * 3.1) * .32 + Math.cos(longitude * 13 + latitude * 11) * .16;
      const land = continent > .88;
      const light = clamp(nx * -.67 + ny * -.25 + depth * .55 + .15);
      const tone = Math.round(light * 47);
      const colors = earthColors[tone];
      const polar = Math.abs(latitude) > 1.12 + Math.sin(longitude * 4) * .07;
      const dry = latitude > -.43 && latitude < .16 && Math.sin(longitude * 3.7 + 2) > .28;
      let color = polar ? colors.ice : land ? dry ? colors.dry : colors.land : colors.ocean;
      const cloudBand = Math.sin(latitude * 11 + Math.sin(longitude * 4) * 2.4)
        + Math.cos(longitude * 14 + latitude * 4) * .55 + Math.sin(longitude * 23 - latitude * 17) * .35;
      if (cloudBand > 1.07 && Math.abs(latitude) < 1.32) color = colors.cloud;
      if (land && light < .22 && hash(x * 71 + y * 43) > .981) color = '#c3a16a';
      rect(ctx, center + x, center + y, 2, 2, color);
    }
  }
  for (let angle = 0; angle < TAU; angle += .005) {
    const x = center + Math.cos(angle) * (radius + 1);
    const y = center + Math.sin(angle) * (radius + 1);
    alpha(ctx, .18 + .32 * clamp(.6 - Math.cos(angle)), () => rect(ctx, x, y, 2, 2, '#9ac8d0'));
  }
}

function earth(ctx, x, y, radius) {
  if (radius < 3) {
    ellipse(ctx, x, y, Math.max(.6, radius), Math.max(.6, radius), '#87aeb1');
    return;
  }
  const image = surface('earth', 412, 412, earthTexture);
  if (image) ctx.drawImage(image, x - radius * 206 / 190, y - radius * 206 / 190, radius * 412 / 190, radius * 412 / 190);
  else {
    ctx.save();
    ctx.translate(x - radius * 206 / 190, y - radius * 206 / 190);
    ctx.scale(radius / 190, radius / 190);
    earthTexture(ctx);
    ctx.restore();
  }
}

function orbit(ctx, x, y, radiusX, radiusY, color) {
  const count = Math.max(70, Math.ceil(radiusX * 2));
  for (let index = 0; index < count; index++) {
    const angle = index / count * TAU;
    const behind = Math.sin(angle) < 0;
    alpha(ctx, behind ? .28 : .48, () => rect(ctx, x + Math.cos(angle) * radiusX, y + Math.sin(angle) * radiusY, 1, 1, color));
  }
}

const SOLAR = Object.freeze({
  sun: { x: 314, y: 216 },
  earth: { x: 413, y: 198 },
});
const PLANETS = [
  { radius: 37, angle: 2.6, size: 1, color: '#9f9a8d' },
  { radius: 66, angle: 4.5, size: 2, color: '#d0c09a' },
  { radius: 106, angle: -.35, size: 2, color: '#8cb8be' },
  { radius: 140, angle: 2.02, size: 1.5, color: '#b68573' },
  { radius: 202, angle: 5.55, size: 5, color: '#c5ae8b' },
  { radius: 259, angle: 2.83, size: 4, color: '#c2b59a', ring: true },
  { radius: 316, angle: 4.3, size: 2.5, color: '#8faeb2' },
  { radius: 365, angle: .43, size: 2.5, color: '#758eae' },
];

function solarSystem(ctx, progress) {
  space(ctx, .56);
  const sun = SOLAR.sun;
  alpha(ctx, .12, () => ellipse(ctx, sun.x, sun.y, 26, 26, '#ddbd82'));
  alpha(ctx, .13, () => ellipse(ctx, sun.x, sun.y, 22, 22, '#edcc8a'));
  ellipse(ctx, sun.x, sun.y, 17, 17, '#e6c88b');
  ellipse(ctx, sun.x - 3, sun.y - 4, 13, 12, '#f2dca4');
  ellipse(ctx, sun.x - 5, sun.y - 5, 8, 8, '#f5e5b5');
  for (let index = 0; index < PLANETS.length; index++) {
    const planet = PLANETS[index];
    alpha(ctx, smooth(progress / .28) * .28, () => orbit(ctx, sun.x, sun.y, planet.radius, planet.radius * .49, '#71818d'));
    const angle = planet.angle + progress * .018 / Math.sqrt(index + 1);
    const x = index === 2 ? SOLAR.earth.x : sun.x + Math.cos(angle) * planet.radius;
    const y = index === 2 ? SOLAR.earth.y : sun.y + Math.sin(angle) * planet.radius * .49;
    if (index === 2) earth(ctx, x, y, mix(10, 2, smooth(progress)));
    else {
      ellipse(ctx, x, y, planet.size, planet.size, planet.color);
      if (planet.ring) alpha(ctx, .6, () => orbit(ctx, x, y, 9, 2.8, '#b7b4a3'));
      if (planet.size > 3) rect(ctx, x - planet.size + 1, y, planet.size * 2 - 1, 1, '#a0907c');
    }
  }
  alpha(ctx, smooth(progress / .7) * .5, () => {
    for (let index = 0; index < 190; index++) {
      const angle = hash(index + 711) * TAU;
      const radius = 161 + hash(index + 981) * 18;
      rect(ctx, sun.x + Math.cos(angle) * radius, sun.y + Math.sin(angle) * radius * .49, 1, 1, '#6a7580');
    }
  });
  const earthViewOpacity = 1 - smooth(progress / .18);
  alpha(ctx, earthViewOpacity, () => {
    const width = WIDTH / 15.4;
    const height = HEIGHT / 15.4;
    inFrame(ctx, { x: SOLAR.earth.x - width / 2, y: SOLAR.earth.y - height / 2, w: width, h: height }, inner => {
      space(inner);
      earth(inner, CENTER.x, CENTER.y, 154);
    });
  });
}

const GALAXY = Object.freeze({ radius: 244, tilt: .53, angle: -.21, solarRadius: 244 * 8 / 15 });

function galaxyPoint(radius, angle) {
  const flatX = Math.cos(angle) * radius;
  const flatY = Math.sin(angle) * radius * GALAXY.tilt;
  return {
    x: flatX * Math.cos(GALAXY.angle) - flatY * Math.sin(GALAXY.angle),
    y: flatX * Math.sin(GALAXY.angle) + flatY * Math.cos(GALAXY.angle),
  };
}

const solarOffset = galaxyPoint(GALAXY.solarRadius, .68);
const GALACTIC_SUN = { x: CENTER.x + solarOffset.x, y: CENTER.y + solarOffset.y };
const SOLAR_PATCH = { x: GALACTIC_SUN.x - 18, y: GALACTIC_SUN.y - 10.125, w: 36, h: 20.25 };

function galaxyTexture(ctx) {
  const x = 300;
  const y = 190;
  for (let index = 0; index < 17000; index++) {
    const fraction = Math.sqrt(hash(index + 9001));
    const radius = fraction * GALAXY.radius;
    const point = galaxyPoint(radius, hash(index + 9101) * TAU);
    const glow = Math.pow(1 - fraction, 1.55);
    alpha(ctx, .04 + glow * .13, () => rect(ctx, x + point.x, y + point.y, 1, 1, '#9ba1ac'));
  }
  // Unequal arms, broad old-star light and broken dark lanes retain a granular
  // galaxy texture when the camera reaches the whole disk.
  for (let index = 0; index < 11500; index++) {
    const arm = index % 4;
    const fraction = Math.pow(hash(index + 4201), .64);
    const radius = fraction * GALAXY.radius;
    const scatter = (hash(index + 4301) - .5) * (24 + fraction * 74);
    const angle = arm * TAU / 4 + Math.log(.13 + fraction) * 2.18 + scatter / Math.max(22, radius);
    const point = galaxyPoint(radius + scatter * .22, angle);
    const lane = Math.sin(angle * 4 - Math.log(.13 + fraction) * 8.72 + .4);
    const tone = hash(index + 4401);
    const color = fraction < .22 ? '#ccbca3' : tone > .94 ? '#c6d2d6' : tone > .65 ? '#7898ae' : '#76839a';
    const taper = 1 - smooth((fraction - .79) / .21);
    const opacity = (1 - fraction * .65) * (lane > .55 ? .18 : .42) * (.25 + taper * .75);
    alpha(ctx, opacity, () => rect(ctx, x + point.x, y + point.y, tone > .985 ? 2 : 1, 1, color));
  }
  for (let index = 0; index < 2800; index++) {
    const radius = Math.pow(hash(index + 5101), 1.8) * 62;
    const point = galaxyPoint(radius, hash(index + 5201) * TAU);
    alpha(ctx, .16 + .25 * (1 - radius / 62), () => rect(ctx, x + point.x * 1.16, y + point.y * 1.8, 1, 1, '#d7c6a9'));
  }
  // A short central bar leaves the center elongated in the tilted disk.
  for (let index = 0; index < 700; index++) {
    const barX = (hash(index + 5601) - .5) * 59;
    const barY = (hash(index + 5701) - .5) * (12 - Math.abs(barX) * .18);
    const point = galaxyPoint(barX, -.12);
    alpha(ctx, .18, () => rect(ctx, x + point.x, y + point.y + barY, 1, 1, '#e1ccaa'));
  }
}

function galaxy(ctx, x, y, radius = GALAXY.radius, opacity = 1) {
  const image = surface('galaxy', 600, 380, galaxyTexture);
  const scale = radius / GALAXY.radius;
  alpha(ctx, opacity, () => {
    if (image) ctx.drawImage(image, x - 300 * scale, y - 190 * scale, 600 * scale, 380 * scale);
    else {
      ctx.save();
      ctx.translate(x - 300 * scale, y - 190 * scale);
      ctx.scale(scale, scale);
      galaxyTexture(ctx);
      ctx.restore();
    }
  });
}

function milkyWay(ctx, progress) {
  space(ctx, 1 - smooth(progress) * .7);
  galaxy(ctx, CENTER.x, CENTER.y);
  const patchOpacity = 1 - smooth(progress / .62);
  alpha(ctx, patchOpacity, () => inFrame(ctx, SOLAR_PATCH, inner => solarSystem(inner, 1)));
  // Sun at roughly 8 kpc in a disk of roughly 15 kpc. It has no label or
  // traveling particle; after the scale opens, only its local star remains.
  alpha(ctx, .6, () => rect(ctx, GALACTIC_SUN.x, GALACTIC_SUN.y, 1, 1, '#dbc9a8'));
}

const universeGalaxies = Array.from({ length: 270 }, (_, index) => {
  const branch = index % 7;
  const along = hash(index + 6101);
  const offset = (hash(index + 6201) - .5) * 75;
  const angle = branch / 7 * TAU + Math.sin(along * 5 + branch) * .3;
  const distance = 62 + along * 465;
  return {
    x: CENTER.x + Math.cos(angle) * distance + Math.sin(angle) * offset,
    y: CENTER.y + Math.sin(angle) * distance * .63 - Math.cos(angle) * offset,
    size: .7 + Math.pow(hash(index + 6301), 4) * 6,
    angle: hash(index + 6401) * Math.PI,
    tone: index % 5,
  };
});

function smallGalaxy(ctx, object) {
  ctx.save();
  ctx.translate(Math.round(object.x), Math.round(object.y));
  ctx.rotate(object.angle);
  alpha(ctx, .11, () => ellipse(ctx, 0, 0, object.size * 1.8, Math.max(.6, object.size * .55), '#8593a8'));
  alpha(ctx, .42, () => ellipse(ctx, 0, 0, object.size, Math.max(.6, object.size * .36), object.tone === 0 ? '#b8c1ca' : '#939fae'));
  alpha(ctx, .48, () => rect(ctx, 0, 0, 1, 1, '#d4c7b0'));
  ctx.restore();
}

function universe(ctx, progress) {
  rect(ctx, 0, 0, WIDTH, HEIGHT, '#080d17');
  for (const object of universeGalaxies) smallGalaxy(ctx, object);
  // The Milky Way stays at the anchor while nearby groups become visible.
  galaxy(ctx, CENTER.x, CENTER.y, 6.5, .75);
  if (progress < .65) alpha(ctx, (1 - smooth(progress / .65)) * .24, () => {
    for (let index = 0; index < stars.length; index += 3) {
      const star = stars[index];
      rect(ctx, star.x, star.y, 1, 1, '#7c8b9f');
    }
  });
  const previousView = 1 - smooth(progress / .46);
  alpha(ctx, previousView, () => {
    const scale = 6.5 / GALAXY.radius;
    inFrame(ctx, { x: CENTER.x - WIDTH * scale / 2, y: CENTER.y - HEIGHT * scale / 2, w: WIDTH * scale, h: HEIGHT * scale }, inner => milkyWay(inner, 1));
  });
}

function drawNear(ctx, state, drawRoom, segment) {
  const dust = {
    x: Number.isFinite(state.dust?.x) ? state.dust.x : CENTER.x,
    y: Number.isFinite(state.dust?.y) ? state.dust.y : CENTER.y,
  };
  if (segment.id === 'dust') {
    const progress = smooth((segment.elapsed - 3) / 4);
    const zoom = exponential(5.6, 1.7, progress);
    pullBack(ctx, dust, zoom, 0, inner => drawActualRoom(inner, state, drawRoom));
    return;
  }
  const progress = smooth(segment.progress);
  const zoom = exponential(1.7, 1, progress);
  pullBack(ctx, dust, zoom, progress, inner => framedRoom(inner, state, drawRoom, progress));
}

/** Draw the ending on a 768 × 432 logical canvas.
 * drawRoom(ctx, room) paints the final checkpoint, with its original doors,
 * actors and objects, and may be asked for the connected NH/NR views for NT.
 * The callback leaves the grain to this renderer. Time comes only from elapsed.
 */
export function drawEnding(ctx, state = {}, drawRoom = () => {}) {
  const elapsed = Number.isFinite(state.elapsed) ? state.elapsed : state.cinematic?.elapsed || 0;
  const segment = endingSegment(elapsed);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  rect(ctx, 0, 0, WIDTH, HEIGHT, '#090f1c');
  if (segment.index < 2) drawNear(ctx, state, drawRoom, segment);
  else if (segment.id === 'building') {
    const room = state.room === 'NT' ? 'NR' : state.room;
    const frame = ROOM_WINDOW[room] || ROOM_WINDOW.NR;
    const anchor = { x: frame.x + frame.w / 2, y: frame.y + frame.h / 2 };
    const progress = smooth(segment.progress);
    const zoom = exponential(WIDTH / frame.w, 1, progress);
    pullBack(ctx, anchor, zoom, progress, inner => building(inner, state, drawRoom, progress));
  } else if (segment.id === 'city') {
    const progress = smooth(segment.progress);
    const zoom = exponential(WIDTH / CITY_BUILDING.w, 1, progress);
    pullBack(ctx, CITY_ANCHOR, zoom, progress, inner => city(inner, state, drawRoom, progress));
  } else if (segment.id === 'earth') {
    const progress = smooth(segment.progress);
    const radius = exponential(2000, 154, progress);
    const focus = 1 - progress;
    const center = { x: CENTER.x - .43 * radius * focus, y: CENTER.y + .18 * radius * focus };
    space(ctx, smooth(segment.progress / .38));
    earth(ctx, center.x, center.y, radius);
    const patch = {
      x: center.x + .43 * radius - radius * .192,
      y: center.y - .18 * radius - radius * .108,
      w: radius * .384,
      h: radius * .216,
    };
    alpha(ctx, 1 - smooth(segment.progress / .36), () => inFrame(ctx, patch, inner => city(inner, state, drawRoom, 1)));
  } else if (segment.id === 'solar') {
    const progress = smooth(segment.progress);
    const zoom = exponential(15.4, 1, progress);
    pullBack(ctx, SOLAR.earth, zoom, progress, inner => solarSystem(inner, progress));
  } else if (segment.id === 'galaxy') {
    const progress = smooth(segment.progress);
    const zoom = exponential(WIDTH / SOLAR_PATCH.w, 1, progress);
    // The embedded solar frame and its final camera have the same center.
    const patchCenter = { x: SOLAR_PATCH.x + SOLAR_PATCH.w / 2, y: SOLAR_PATCH.y + SOLAR_PATCH.h / 2 };
    pullBack(ctx, patchCenter, zoom, progress, inner => milkyWay(inner, progress));
  } else {
    // The last seconds remain almost still after the final scale has opened.
    const progress = smooth(segment.elapsed / 9);
    const zoom = exponential(GALAXY.radius / 6.5, 1, progress);
    pullBack(ctx, CENTER, zoom, 1, inner => universe(inner, progress));
  }
  ctx.restore();
  return segment;
}
