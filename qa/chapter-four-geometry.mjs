import { ROOMS, getGeometry, findRoute, pathInside, rentalLayout } from '../dist/chapter-four-geometry.js';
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
console.log(JSON.stringify({ checks, failures }, null, 2));
if (failures.length) process.exitCode = 1;
