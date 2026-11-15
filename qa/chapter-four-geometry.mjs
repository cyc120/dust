import { ROOMS, getGeometry, findRoute, pathInside, rentalLayout, constrainPoint } from '../dist/chapter-four-geometry.js';
import { drawFourScene, drawFourTravel, travelDustPosition } from '../dist/chapter-four-scenes.js';
import { STAGES } from '../dist/chapter-four-story.js';
import { characterPose } from '../dist/chapter-three-figures.js';
const failures = [];
let checks = 0;
function verify(name, passed, details) {
  checks++;
  if (!passed) failures.push({ name, details });
}
for (const flags of [{}, { doorOpen: false }, { tableMoved: true, bookMoved: true, shelfAdded: true, foldChair: true, stoolBorrowed: true }]) {
  for (const room of Object.keys(ROOMS)) {
    const state = { flags, stageId: 'lunch' };
    const geometry = getGeometry(room, state);
    for (const target of geometry.targets) {
      verify(`${room}/${target.id} surface`, !target.surfaceId || geometry.surfaces.some(surface => surface.id === target.surfaceId), target);
      verify(`${room}/${target.id} coords`, target.x >= 12 && target.x <= 756 && target.y >= 19 && target.y <= 418, target);
      verify(`${room}/${target.id} reachable`, !!pathInside(room, geometry.spawn, target, state), { spawn: geometry.spawn, target });
    }
    for (const opening of geometry.exits) {
      verify(`${room}/${opening.id} reciprocal`, getGeometry(opening.to, state).exits.some(exit => exit.to === room && exit.open === opening.open), opening);
    }
  }
}
verify('closed front door blocks room to landing', findRoute('room', 'landing', { flags: { doorOpen: false } }) === null);
verify('open rental graph crosses kitchen-hall-room', JSON.stringify(findRoute('kitchen', 'room', { flags: { doorOpen: true } })) === JSON.stringify(['hall', 'room']));
for (const id of ['book', 'table']) {
  const flags = { tableMoved: id === 'table', bookMoved: id === 'book', shelfAdded: true };
  const before = rentalLayout({ flags, motion: { id, progress: 0 } });
  const after = rentalLayout({ flags, motion: { id, progress: 1 } });
  verify(`${id} motion changes shared layout`, before[id].x !== after[id].x, { before: before[id], after: after[id] });
}
const people = [
  { x: 170, floorY: 207, height: 160, pose: 'kneel', seatY: 190, deskY: 201, nearHand: { x: 203, y: 185 }, farHand: { x: 185, y: 185 } },
  { x: 274, height: 202, floorY: 414, nearHand: { x: 237, y: 281 }, farHand: { x: 215, y: 280 }, style: 'roomie' },
  { x: 482, height: 202, floorY: 414, pose: 'sit', seatY: 364, deskY: 307, nearHand: { x: 435, y: 300 }, farHand: { x: 418, y: 299 } },
  { x: 313, height: 200, floorY: 414, pose: 'kneel', nearHand: { x: 287, y: 376 }, farHand: { x: 267, y: 375 } },
];
people.forEach((person, index) => {
  const pose = characterPose(person);
  verify('contact ' + index, !pose.constrained.near && !pose.constrained.far, pose.constrained);
});
const noop = () => {};
const context = new Proxy({}, { get: () => noop, set: () => true });
for (const room of Object.keys(ROOMS)) drawFourScene(context, room, { stageId: 'lunch', act: 5, flags: { guestsArrived: true, tableMoved: true, foldChair: true, guestsSeated: true, stoolBorrowed: true }, time: 8, event: { room, target: 'table' } });
for (const kind of ['graduate', 'work', 'home']) drawFourTravel(context, { kind, index: 2, segment: '车辆', pose: 'peek' }, {});
for (const pose of ['hold', 'peek', 'fold']) {
  const point = travelDustPosition({ pose, elapsed: 0, foldX: 0 });
  verify('cloth position ' + pose, point.x === 385 && point.y >= 350 && point.y <= 410, point);
}
verify('closed school door prevents crossing', findRoute('schoolhall', 'dorm', { flags: { doorOpen: false } }) === null);
for (const stage of STAGES) {
  const flags = { ...stage.initial };
  for (const event of stage.events) {
    const state = { stageId: stage.id, act: stage.act, flags };
    const geometry = getGeometry(event.room, state);
    verify(`${stage.id}/${event.id} story target`, geometry.targets.some(target => target.id === event.target), { room: event.room, target: event.target });
    for (const line of event.lines) Object.assign(flags, line.effects || {});
    Object.assign(flags, event.effects || {});
  }
  if (stage.next?.target) {
    const geometry = getGeometry(stage.next.target.room, { stageId: stage.id, act: stage.act, flags });
    verify(`${stage.id} departure target`, geometry.targets.some(target => target.id === stage.next.target.id), stage.next.target);
  }
}

const kitchenState = { stageId: 'movein', flags: { doorOpen: true } };
for (const destination of [{ x: 208, y: 303 }, { x: 744, y: 287 }]) {
  const start = { x: 208, y: 340 };
  const route = pathInside('kitchen', start, destination, kitchenState);
  verify('kitchen under-sink route exists', !!route, { start, destination });
  if (!route) continue;
  verify('kitchen under-sink route uses legal bottom clearance', route.some(point => point.y === 418), route);
  let point = start;
  let clear = true;
  for (const waypoint of route) {
    const from = point;
    const steps = Math.max(1, Math.ceil(Math.hypot(waypoint.x - from.x, waypoint.y - from.y) / 2));
    for (let step = 1; step <= steps; step++) {
      const desired = { x: from.x + (waypoint.x - from.x) * step / steps, y: from.y + (waypoint.y - from.y) * step / steps };
      point = constrainPoint('kitchen', point, desired, kitchenState);
      if (Math.hypot(point.x - desired.x, point.y - desired.y) > 1e-5) clear = false;
    }
  }
  verify('kitchen boundary route does not cross a solid', clear && Math.hypot(point.x - destination.x, point.y - destination.y) < .01, { point, destination });
}
const boundary = constrainPoint('kitchen', { x: 18.9, y: 417.999999999999 }, { x: 18.9, y: 417.999999999999 }, kitchenState);
verify('roundoff reaches the exact floor boundary', boundary.y === 418, boundary);

for (const [name, from, to] of [
  ['floor beside cabinets', { x: 191, y: 418 }, { x: 496, y: 418 }],
  ['cabinet left edge', { x: 47, y: 350 }, { x: 47, y: 418 }],
  ['counter top edge', { x: 300, y: 309 }, { x: 450, y: 309 }],
  ['counter corner tangent', { x: 40, y: 316 }, { x: 54, y: 302 }],
]) {
  const route = pathInside('kitchen', from, to, kitchenState);
  verify('exact boundary remains directly walkable: ' + name, route?.length === 1 && route[0].x === to.x && route[0].y === to.y, route);
}
for (const [room, from, to] of [
  ['kitchen', { x: 40, y: 316.2 }, { x: 54, y: 302.2 }],
  ['dorm', { x: 112, y: 292 }, { x: 340, y: 154 }],
  ['dorm', { x: 192, y: 244 }, { x: 340, y: 154 }],
]) {
  const route = pathInside(room, from, to, kitchenState);
  const reverse = pathInside(room, to, from, kitchenState);
  verify('subpixel corner crossing takes a detour in both directions', route?.length > 1 && reverse?.length > 1, { room, from, to, route, reverse });
}

const states = new Map();
function rememberState(stage, flags, motion = null) {
  const state = { stageId: stage.id, act: stage.act, flags: { ...flags }, motion };
  states.set(JSON.stringify(state), state);
}
for (const stage of STAGES) {
  const flags = { ...stage.initial };
  rememberState(stage, flags);
  for (const event of stage.events) {
    for (const line of event.lines) {
      Object.assign(flags, line.effects || {});
      rememberState(stage, flags);
      for (const id of ['table', 'book']) {
        if (line.effects?.[id + 'Moved'] !== true) continue;
        for (const progress of [0, .25, .5, .75, 1]) rememberState(stage, flags, { id, progress });
      }
    }
    Object.assign(flags, event.effects || {});
    rememberState(stage, flags);
  }
}
let sampledPositions = 0;
let sampledOpenExits = 0;
const unreachable = [];
for (const state of states.values()) {
  const region = STAGES.find(stage => stage.id === state.stageId).region;
  for (const room of Object.keys(ROOMS).filter(id => ROOMS[id].region === region)) {
    const geometry = getGeometry(room, state);
    for (const opening of geometry.exits.filter(exit => exit.open)) {
      sampledOpenExits++;
      if (!pathInside(room, geometry.spawn, opening, state) && unreachable.length < 20) {
        unreachable.push({ stage: state.stageId, room, opening, from: geometry.spawn, motion: state.motion });
      }
    }
    for (let x = 16; x <= 752; x += 32) {
      for (let y = 20; y <= 416; y += 32) {
        const from = { x, y };
        const legal = constrainPoint(room, from, from, state);
        if (Math.hypot(legal.x - x, legal.y - y) > .01) continue;
        sampledPositions++;
        const nearest = geometry.surfaces.map(surface => {
          const x = Math.max(surface.x1, Math.min(surface.x2, from.x));
          const point = { x, y: surface.y - 2 };
          return { ...point, distance: Math.hypot(point.x - from.x, point.y - from.y) };
        }).sort((a, b) => a.distance - b.distance)[0];
        if (!nearest || !pathInside(room, from, nearest, state) || !pathInside(room, from, geometry.spawn, state)) {
          if (unreachable.length < 20) unreachable.push({ stage: state.stageId, room, from, nearest, motion: state.motion });
        }
      }
    }
  }
}
verify('all authored states and moving surfaces retain settlement and room access', unreachable.length === 0, unreachable);
console.log(JSON.stringify({ checks, sampledStates: states.size, sampledPositions, sampledOpenExits, failures }, null, 2));
if (failures.length) process.exitCode = 1;
