// Exercise positions that become occupied when doors close or furniture moves.
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { ROOMS, getGeometry, constrainPoint, pathInside, findRoute } from '../dist/chapter-four-geometry.js';
import { STAGES } from '../dist/chapter-four-story.js';

const output = process.env.QA_OUTPUT_DIR || fileURLToPath(new URL('./artifacts/ch4-multiround-20261115/routes-stress/', import.meta.url));
await fs.mkdir(output, { recursive: true });
const failures = [];
const totals = { stages: STAGES.length, changedRoomTransitions: 0, legalPreviousPositions: 0, projectedPositions: 0, settlementRoutes: 0, exitRoutes: 0, executedRoutes: 0, supportPositions: 0, removedSupportPositions: 0, continuousMotionPositions: 0, travelRooms: 0 };
const transitionResults = [];
const geometryStates = new Map();
const stageFinals = new Map();
const transitions = [];
const offsets = [0, .125, .5, .875, 1];
let seed = 0x61115;
const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const contains = (point, box) => point.x > box.x - 2 && point.x < box.x + box.w + 2 && point.y > box.y - 2 && point.y < box.y + box.h + 2;
const legal = (point, geometry) => Number.isFinite(point.x) && Number.isFinite(point.y) && point.x >= 12 && point.x <= 756 && point.y >= 19 && point.y <= 418 && !geometry.colliders.some(box => contains(point, box));
const cloneState = state => ({ ...state, flags: { ...state.flags }, motion: state.motion ? { ...state.motion } : null });
const roomsFor = state => Object.keys(ROOMS).filter(room => ROOMS[room].region === state.region);
const geometryKey = geometry => JSON.stringify(geometry);
function failure(kind, detail) {
  if (failures.length < 40) failures.push({ kind, ...detail });
}

function remember(state) {
  for (const room of roomsFor(state)) {
    const key = room + geometryKey(getGeometry(room, state));
    if (!geometryStates.has(key)) geometryStates.set(key, { room, state: cloneState(state) });
  }
}

function change(before, after, label) {
  remember(after);
  for (const room of roomsFor(after)) {
    if (geometryKey(getGeometry(room, before)) === geometryKey(getGeometry(room, after))) continue;
    transitions.push({ room, before: cloneState(before), after: cloneState(after), label });
  }
}

let previous = null;
for (const stage of STAGES) {
  let current = { stageId: stage.id, region: stage.region, act: stage.act, flags: { ...stage.initial }, motion: null };
  remember(current);
  if (previous?.region === stage.region) change(previous, current, `period/${previous.stageId}->${stage.id}`);
  for (const event of stage.events) {
    for (let index = 0; index < event.lines.length; index++) {
      const line = event.lines[index];
      const effects = { ...line.effects, ...(index === event.lines.length - 1 ? event.effects : {}) };
      const before = cloneState(current);
      Object.assign(current.flags, effects);
      const motionId = effects.tableMoved === true ? 'table' : effects.bookMoved === true ? 'book' : null;
      current.motion = motionId ? { id: motionId, progress: 0 } : null;
      const label = `${stage.id}/${event.id}/${index + 1}`;
      change(before, current, label);
      if (motionId) {
        for (let step = 1; step <= 24; step++) {
          const from = cloneState(current);
          current.motion.progress = step / 24;
          change(from, current, label + `/motion-${step}`);
        }
        const from = cloneState(current);
        current.motion = null;
        change(from, current, label + '/motion-end');
      }
    }
  }
  stageFinals.set(stage.id, cloneState(current));
  previous = cloneState(current);
}

function candidatePositions(before, after) {
  const points = new Map();
  function add(x, y) { points.set(`${x}/${y}`, { x, y }); }
  for (const geometry of [before, after]) {
    add(geometry.spawn.x, geometry.spawn.y);
    for (const point of [...geometry.targets, ...geometry.exits]) add(point.x, point.y);
    for (const surface of geometry.surfaces) {
      for (const offset of offsets) add(surface.x1 + (surface.x2 - surface.x1) * offset, surface.y - 2);
    }
    for (const box of geometry.colliders) {
      const xs = [box.x - 2.00001, box.x - 2, box.x - 1.99999, box.x + box.w / 2, box.x + box.w + 1.99999, box.x + box.w + 2, box.x + box.w + 2.00001];
      const ys = [box.y - 2.00001, box.y - 2, box.y - 1.99999, box.y + box.h / 2, box.y + box.h + 1.99999, box.y + box.h + 2, box.y + box.h + 2.00001];
      for (const x of xs) for (const y of ys) add(x, y);
      if (before.colliders.some(old => JSON.stringify(old) === JSON.stringify(box))) continue;
      // Fill newly occupied areas with subpixel positions, including near the frame edge.
      for (let x = Math.max(12, box.x - 1.75); x <= Math.min(756, box.x + box.w + 2); x += 7.25) {
        for (let y = Math.max(19, box.y - 1.75); y <= Math.min(418, box.y + box.h + 2); y += 9.25) add(x, y);
      }
    }
  }
  for (const x of [12, 12.000001, 755.999999, 756]) {
    for (const y of [19, 19.000001, 270, 417.999999, 418]) add(x, y);
  }
  for (let index = 0; index < 64; index++) add(12 + random() * 744, 19 + random() * 399);
  return [...points.values()].filter(point => legal(point, before));
}

function reachableSurface(room, point, state) {
  const geometry = getGeometry(room, state);
  const candidates = geometry.surfaces.map(surface => ({ x: Math.max(surface.x1, Math.min(surface.x2, point.x)), y: surface.y - 2 }));
  candidates.sort((a, b) => distance(point, a) - distance(point, b));
  return candidates.find(target => pathInside(room, point, target, state));
}

function execute(room, from, target, state) {
  const route = pathInside(room, from, target, state);
  if (!route) return false;
  let point = { ...from };
  for (const waypoint of route) {
    for (let frame = 0; frame < 2500 && distance(point, waypoint) >= .001; frame++) {
      const from = { ...point };
      const remaining = distance(point, waypoint);
      const amount = Math.min(1, 1.75 / remaining);
      const desired = { x: point.x + (waypoint.x - point.x) * amount, y: point.y + (waypoint.y - point.y) * amount };
      point = constrainPoint(room, point, desired, state);
      if (!legal(point, getGeometry(room, state)) || distance(point, from) < 1e-10) return false;
    }
    if (distance(point, waypoint) >= .001) return false;
  }
  totals.executedRoutes++;
  return distance(point, target) < .01;
}

for (const transition of transitions) {
  const { room, before, after, label } = transition;
  const beforeGeometry = getGeometry(room, before);
  const afterGeometry = getGeometry(room, after);
  const positions = candidatePositions(beforeGeometry, afterGeometry);
  const result = { room, label, positions: positions.length, moved: 0, invalid: 0, unreachable: 0 };
  totals.changedRoomTransitions++;
  for (let index = 0; index < positions.length; index++) {
    const from = positions[index];
    totals.legalPreviousPositions++;
    const point = constrainPoint(room, from, from, after);
    if (distance(point, from) > 1e-5) { totals.projectedPositions++; result.moved++; }
    if (!legal(point, afterGeometry)) {
      result.invalid++;
      failure('projection remains inside collider', { room, label, from, point });
      continue;
    }
    const target = reachableSurface(room, point, after);
    totals.settlementRoutes++;
    const opening = afterGeometry.exits.find(exit => exit.open);
    if (opening) totals.exitRoutes++;
    if (!target || (opening && !pathInside(room, point, opening, after))) {
      result.unreachable++;
      failure('legal projection loses surface or open exit', { room, label, from, point, target, opening });
    }
    if (index % 97 === 0 && target && !execute(room, point, target, after)) failure('settlement route cannot be followed', { room, label, point, target });
  }
  for (const surface of beforeGeometry.surfaces) {
    const updated = afterGeometry.surfaces.find(item => item.id === surface.id);
    for (const offset of offsets) {
      const from = { x: surface.x1 + (surface.x2 - surface.x1) * offset, y: surface.y - 2 };
      if (!legal(from, beforeGeometry)) continue;
      if (!updated) {
        totals.removedSupportPositions++;
        const point = constrainPoint(room, from, from, after);
        if (!legal(point, afterGeometry) || !reachableSurface(room, point, after)) failure('removed support has no legal recovery', { room, label, surface: surface.id, offset, point });
        continue;
      }
      totals.supportPositions++;
      const point = { x: updated.x1 + (updated.x2 - updated.x1) * offset, y: updated.y - 2 };
      if (!legal(point, afterGeometry)) failure('preserved support enters collider', { room, label, surface: surface.id, offset, point });
    }
  }
  transitionResults.push(result);
}

// Regress the legally accessible open doorway point that becomes a solid door.
const closureState = { stageId: 'window', flags: { doorOpen: false } };
const closurePoint = constrainPoint('dorm', { x: 752, y: 270 }, { x: 752, y: 270 }, closureState);
if (closurePoint.x !== 706 || closurePoint.y !== 270) failure('door closure chooses nearest legal canvas side', { closurePoint });
if (!execute('dorm', closurePoint, { x: 340, y: 153 }, closureState)) failure('closed dorm still permits window approach', { closurePoint });

for (const id of ['table', 'book']) {
  for (let step = 0; step <= 100; step++) {
    const state = { stageId: id === 'book' ? 'familiar' : 'visit', flags: { shelfAdded: true, bookMoved: true, tableMoved: id === 'table', foldChair: true, foldChairOpen: id === 'table' }, motion: { id, progress: step / 100 } };
    const geometry = getGeometry('room', state);
    for (const surface of geometry.surfaces.filter(item => id === 'book' ? item.id === 'book' : ['table', 'chair', 'fold-chair'].includes(item.id))) {
      for (const offset of offsets) {
        totals.continuousMotionPositions++;
        const point = { x: surface.x1 + (surface.x2 - surface.x1) * offset, y: surface.y - 2 };
        if (!legal(point, geometry)) failure('fine-grained moving support enters collider', { id, step, surface: surface.id, offset, point });
      }
    }
  }
}

for (const { room, state } of geometryStates.values()) {
  const geometry = getGeometry(room, state);
  if (room === 'hall' && geometry.surfaces.some(surface => surface.id === 'fold-chair') !== !!(state.flags.foldChair && !state.flags.foldChairOpen)) failure('stored folding chair surface disagrees with flags', { stage: state.stageId, flags: state.flags });
  if (room === 'room' && geometry.surfaces.some(surface => surface.id === 'fold-chair') !== !!(state.flags.foldChair && state.flags.foldChairOpen && state.motion?.id !== 'table')) failure('open folding chair surface disagrees with flags', { stage: state.stageId, flags: state.flags });
  for (const opening of geometry.exits.filter(item => item.open)) {
    const destination = getGeometry(opening.to, state);
    const reverse = destination.exits.find(item => item.to === room && item.open);
    if (!reverse || !legal(opening.entry, destination) || !execute(opening.to, opening.entry, destination.spawn, state)) failure('directed doorway entry loses room access', { room, stage: state.stageId, opening });
  }
}

for (const stage of STAGES.filter(item => item.next?.kind === 'travel')) {
  const state = stageFinals.get(stage.id);
  const targetRoom = stage.next.target.room;
  const target = getGeometry(targetRoom, state).targets.find(item => item.id === stage.next.target.id);
  for (const room of roomsFor(state)) {
    totals.travelRooms++;
    const route = findRoute(room, targetRoom, state);
    if (!route || !target || !execute(targetRoom, getGeometry(targetRoom, state).spawn, { x: target.x, y: target.y - 2 }, state)) failure('cloth departure cannot be reached', { stage: stage.id, room, targetRoom, route });
  }
}

const report = {
  method: 'Deterministic subpixel samples around changed collider interiors, boundaries, canvas edges, preserved support offsets, reciprocal doorway arrivals and all three cloth departures. Paths are followed through constrainPoint in 1.75px increments.',
  totals,
  uniqueGeometryStates: geometryStates.size,
  doorwayRegression: { before: { x: 752, y: 270 }, after: closurePoint },
  failures,
  transitions: transitionResults,
};
await fs.writeFile(output + '/report.json', JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify({ ...report, transitions: undefined }, null, 2));
if (failures.length) process.exitCode = 1;
