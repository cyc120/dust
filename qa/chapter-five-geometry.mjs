import assert from 'node:assert/strict';
import { ROOMS, getGeometry, findRoute, pathInside, constrainPoint, homeLayout, carPosition } from '../dist/chapter-five-geometry.js';
import { STAGES } from '../dist/chapter-five-story.js';
import { drawFiveScene, drawFiveTravel, travelDustPosition } from '../dist/chapter-five-scenes.js';
const failures = [];
let checks = 0;
function check(condition, label, detail) {
  checks++;
  if (!condition) failures.push({ label, detail });
}
for (const stage of STAGES) {
  const state = { stageId: stage.id, act: stage.act, room: stage.room, flags: { ...stage.initial }, time: 7 };
  const snapshots = [structuredClone(state)];
  for (const event of stage.events) {
    const geo = getGeometry(event.room, state);
    check(geo.targets.some(item => item.id === event.target), stage.id + '/' + event.id + ' has story target', event);
    for (const line of event.lines) {
      Object.assign(state.flags, line.effects || {});
      snapshots.push(structuredClone(state));
    }
    Object.assign(state.flags, event.effects || {});
  }
  if (stage.next?.target) check(getGeometry(stage.next.target.room, state).targets.some(item => item.id === stage.next.target.id), stage.id + ' has departure target', stage.next.target);
  for (const snapshot of snapshots) {
    for (const room of Object.values(ROOMS).filter(item => item.region === stage.region)) {
      const geo = getGeometry(room.id, snapshot);
      check(geo.surfaces.length > 0, room.id + ' has stable support', snapshot.stageId);
      for (const target of geo.targets) {
        check(target.x >= 12 && target.x <= 756 && target.y >= 19 && target.y <= 418, room.id + '/' + target.id + ' in screen', target);
        check(!target.surfaceId || geo.surfaces.some(item => item.id === target.surfaceId), room.id + '/' + target.id + ' has support', target);
        const route = pathInside(room.id, geo.spawn, target, snapshot);
        check(!!route, room.id + '/' + target.id + ' reachable', { stage: stage.id, spawn: geo.spawn, target });
        if (route) {
          const end = route.at(-1);
          check(Math.hypot(end.x - target.x, end.y - target.y) < 1.1, room.id + '/' + target.id + ' endpoint reaches target', { end, target });
        }
      }
      for (const opening of geo.exits) {
        check(getGeometry(opening.to, snapshot).exits.some(item => item.to === room.id && item.open === opening.open), room.id + '/' + opening.id + ' reciprocal', opening);
        if (opening.open) check(!!pathInside(room.id, geo.spawn, opening, snapshot), room.id + '/' + opening.id + ' departure reachable', opening);
      }
    }
  }
}
const finalRoom = { stageId: '5-24', room: 'NR', flags: { doorOpen: true } };
check(findRoute('NE', 'neighbor', finalRoom) === null, 'sorting day closes neighboring home');
const finalInsideNeighbor = { ...finalRoom, room: 'neighbor' };
check(findRoute('neighbor', 'NR', finalInsideNeighbor)?.join(',') === 'NE,NH,NR', 'existing neighboring support keeps one exit');
check(findRoute('NE', 'neighbor', { ...finalInsideNeighbor, room: 'NE' }) === null, 'neighbor door closes after actual exit');
const movingBag = { stageId: '5-12', act: 3, flags: { carLocation: 'luggage', ownerRoom: 'NH' } };
check(carPosition(movingBag, 'NH')?.wrapped === true && carPosition(movingBag, 'NR') === null, 'arrival bag rests in actual entrance');
movingBag.flags.ownerRoom = 'NR';
check(carPosition(movingBag, 'NR')?.wrapped === true && carPosition(movingBag, 'NH') === null, 'unpacking moves same bag into living room');
for (const stage of STAGES) {
 const state = { stageId: stage.id, act: stage.act, flags: { ...stage.initial } };
 const countCars = () => Object.keys(ROOMS).filter(id => carPosition(state, id)).length;
 check(countCars() === 1, stage.id + ' has one physical car initially');
 for (const event of stage.events) {
  for (const line of event.lines) { Object.assign(state.flags, line.effects || {}); check(countCars() === 1, stage.id + '/' + event.id + ' keeps one car'); }
  Object.assign(state.flags, event.effects || {});
 }
}
const noOp = () => {};
const ctx = new Proxy({ globalAlpha: 1 }, { get: (obj, key) => key in obj ? obj[key] : noOp, set: (obj, key, value) => (obj[key] = value, true) });
for (const stage of STAGES) {
  const state = { stageId: stage.id, act: stage.act, room: stage.room, flags: { ...stage.initial }, time: 7 };
  for (const room of Object.values(ROOMS).filter(item => item.region === stage.region)) drawFiveScene(ctx, room.id, state);
  for (const event of stage.events) {
    state.event = { ...event, progress: .5, line: 0 };
    drawFiveScene(ctx, event.room, state);
    for (const line of event.lines) Object.assign(state.flags, line.effects || {});
    Object.assign(state.flags, event.effects || {});
    drawFiveScene(ctx, event.room, state);
  }
}
for (const pose of ['peek', 'fold', 'hold']) {
  drawFiveTravel(ctx, { kind: 'home', segment: { label: '夜里的列车' }, pose }, {});
  const point = travelDustPosition({ pose });
  check(Number.isFinite(point.x) && Number.isFinite(point.y), pose + ' has legal dust position', point);
}
check(findRoute('NR', 'NT', { flags: { doorOpen: true } })?.join(',') === 'NH,NT', 'new home dry bathroom route');
check(findRoute('NP', 'neighbor', { flags: { doorOpen: true } })?.join(',') === 'NR,NH,NE,neighbor', 'neighbor actual doorway route');
check(findRoute('old-bedroom', 'old-balcony', {})?.join(',') === 'old-hall,old-living,old-balcony', 'old home doors preserved');
check(findRoute('NR', 'NE', { flags: { doorOpen: false } }) === null, 'closed entrance blocks leaving');
const chair0 = homeLayout({ motion: { id: 'chair', progress: 0 } }).chair;
const chair1 = homeLayout({ motion: { id: 'chair', progress: 1 } }).chair;
check(chair1.seat - chair0.seat === 14, 'chair motion updates support');
if (failures.length) {
  console.error(JSON.stringify({ checks, failures }, null, 2));
  process.exitCode = 1;
} else console.log(JSON.stringify({ checks, failures: 0, rooms: Object.keys(ROOMS).length, stages: STAGES.length }));
