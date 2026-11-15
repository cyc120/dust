// Real story, persistence and geometry checks for the fourth chapter.
// No DOM, browser profile or existing player save is touched.
import assert from 'node:assert/strict';
import {
  ACTS, STAGES, MEMORY_BRANCHES, inspectObject,
} from '../dist/chapter-four-story.js';
import {
  createState, stageOf, eventOf, lineOf, storyReady, lineDuration, lineMinimum,
  commitLine, tickStory, enterStage, beginTransition, tickTransition,
  beginTravel, travelSegments, tickTravel, serializeState, restoreState,
} from '../dist/chapter-four-state.js';
import {
  ROOMS, getGeometry, rentalLayout, findRoute, constrainPoint,
} from '../dist/chapter-four-geometry.js';

const checks = [];
const failures = [];
function check(name, run) {
  try {
    const details = run();
    checks.push({ name, passed: true, ...(details ? { details } : {}) });
  } catch (error) {
    checks.push({ name, passed: false });
    failures.push({ name, error: error.stack });
  }
}

function drain(state) {
  const nodes = [];
  for (let guard = 0; eventOf(state) && guard < 400; guard++) {
    nodes.push(...tickStory(state, lineDuration(lineOf(state)) - state.lineElapsed + .00001));
  }
  assert.equal(eventOf(state), null, `${state.stageId} events finish`);
  return nodes;
}

function checkpoint(state) {
  return {
    stageId: state.stageId, act: state.act, flags: state.flags,
    eventIndex: state.eventIndex, lineIndex: state.lineIndex,
    lineElapsed: state.lineElapsed, occurred: state.occurred,
    room: state.room, dust: state.dust, completed: state.completed,
    unlocked: state.unlocked, muted: state.muted, travel: state.travel,
    transition: state.transition, entry: state.entry,
  };
}

function restored(state) {
  const value = restoreState(serializeState(state));
  assert.ok(value, 'a normal chapter checkpoint restores');
  return value;
}

function supported(state, room, id, offset = .37) {
  state.room = room;
  const geometry = getGeometry(room, state);
  const surface = geometry.surfaces.find(item => item.id === id) || geometry.surfaces[0];
  assert.ok(surface, `${room} has a stable surface`);
  state.dust = {
    x: surface.x1 + (surface.x2 - surface.x1) * offset,
    y: surface.y - 2, support: surface.id, offset,
  };
}

check('six acts have nineteen ordered periods and a continuous normal route', () => {
  assert.equal(ACTS.length, 6);
  assert.equal(STAGES.length, 19);
  assert.equal(new Set(STAGES.map(stage => stage.id)).size, 19);
  const state = createState();
  const visited = [];
  const travelKinds = [];
  for (let index = 0; index < STAGES.length; index++) {
    const stage = stageOf(state);
    visited.push(stage.id);
    assert.equal(stage.id, STAGES[index].id);
    drain(state);
    assert.equal(storyReady(state), true);
    if (stage.id === 'graduation') {
      assert.equal(state.flags.sheetFolded, true);
      assert.equal(state.flags.emptyDesks, true);
      assert.equal(state.flags.coatReady, true);
    }
    if (stage.id === 'movein') {
      assert.equal(state.flags.windowOpen, true);
      assert.equal(state.flags.cartonsFlat, true);
      assert.equal(state.flags.bedMade, true);
    }
    if (stage.id === 'leak') {
      assert.equal(state.flags.waterOff, true);
      assert.equal(state.flags.kitchenWater, false);
      assert.equal(state.flags.bathWater, true);
    }
    if (stage.id === 'repair') {
      assert.equal(state.flags.washerChanged, true);
      assert.equal(state.flags.waterTested, true);
      assert.equal(state.flags.basinClean, true);
      assert.equal(state.flags.waterOff, false);
    }
    if (stage.id === 'home-night') {
      assert.equal(state.flags.stoolReturned, true);
      assert.equal(state.flags.stoolBorrowed, false);
      assert.equal(state.flags.cupsClean, true);
      assert.equal(state.flags.alarmSet, true);
    }
    const next = stage.next;
    if (!next) break;
    if (next.kind === 'travel') {
      assert.equal(beginTravel(state), true);
      travelKinds.push(state.travel.kind);
      for (let guard = 0; state.travel && guard < 20; guard++) tickTravel(state, 10);
      assert.equal(state.travel, null);
    } else {
      if (next.kind === 'finish') state.completed = true;
      assert.equal(beginTransition(state, next.id), true);
      tickTransition(state, .6);
      tickTransition(state, .6);
      assert.equal(state.transition, null);
    }
    assert.equal(state.stageId, next.id);
  }
  assert.deepEqual(visited, STAGES.map(stage => stage.id));
  assert.deepEqual(travelKinds, ['graduate', 'work', 'home']);
  assert.equal(state.completed, true);
  assert.equal(state.stageId, 'morning-after');
  assert.equal(state.flags.doorOpen, true);
  return { periods: visited.length, trips: travelKinds.length };
});

check('a refresh during every authored line restores the same node and committed world', () => {
  let tested = 0;
  for (const stage of STAGES) {
    const state = createState(stage.id);
    state.muted = true;
    while (lineOf(state)) {
      const event = eventOf(state);
      const target = getGeometry(event.room, state).targets.find(item => item.id === event.target);
      supported(state, event.room, target?.surfaceId);
      const duration = lineDuration(lineOf(state));
      tickStory(state, duration * .37);
      const copy = restored(state);
      assert.deepEqual(checkpoint(copy), checkpoint(state), `${stage.id}/${event.id}/${state.lineIndex}`);
      const remainder = duration - state.lineElapsed + .00001;
      const expected = tickStory(state, remainder);
      const actual = tickStory(copy, remainder);
      assert.deepEqual(actual.map(node => node.key), expected.map(node => node.key));
      assert.deepEqual(copy.flags, state.flags);
      assert.deepEqual(copy.occurred, state.occurred);
      tested++;
    }
  }
  return { lineCheckpoints: tested };
});

check('repeated restores and duplicate node IDs commit each authored result once', () => {
  for (const stage of STAGES) {
    const state = createState(stage.id);
    const committed = drain(state);
    const count = state.occurred.length;
    assert.equal(new Set(state.occurred).size, count);
    assert.equal(count, committed.length);
    const raw = serializeState(state);
    raw.occurred.push(...raw.occurred, 'unknown:effect:0');
    raw.flags = { doorOpen: 'forged', waterTested: 'forged' };
    const copy = restoreState(raw);
    assert.equal(copy.occurred.length, count);
    assert.deepEqual(copy.flags, state.flags);
    assert.equal(commitLine(copy), null);
    assert.deepEqual(restored(restored(copy)).flags, state.flags);
  }
});

check('a later fabricated node cannot skip missing earlier actions', () => {
  const state = createState('repair');
  const raw = serializeState(state);
  const lastEvent = stageOf(state).events.at(-1);
  raw.occurred = [`repair:${lastEvent.id}:${lastEvent.lines.length - 1}`, 'bad'];
  raw.eventIndex = 900;
  raw.lineIndex = 900;
  raw.flags = { waterTested: true, waterOff: false };
  const copy = restoreState(raw);
  assert.equal(copy.eventIndex, 0);
  assert.equal(copy.lineIndex, 0);
  assert.equal(copy.flags.waterTested, false);
  assert.equal(copy.flags.waterOff, true);
});

check('automatic text timing preserves the action minimum and carries spare time forward', () => {
  const state = createState('graduation');
  const firstLine = lineOf(state);
  assert.ok(lineDuration(firstLine) >= 2.5);
  tickStory(state, lineDuration(firstLine) - .01);
  assert.equal(state.lineIndex, 0);
  const committed = tickStory(state, .03);
  assert.equal(committed.length, 1);
  assert.ok(Math.abs(state.lineElapsed - .02) < .0001);
  for (const stage of STAGES) for (const event of stage.events) for (const line of event.lines) {
    assert.ok(lineDuration(line) >= lineMinimum(line));
    assert.ok(lineMinimum(line) >= .8);
    if (line.minimum) assert.ok(lineMinimum(line) >= line.minimum);
  }
});

check('every travel segment can resume with the same cloth position and committed key result', () => {
  let tested = 0;
  for (const id of ['graduation', 'commute', 'office-afternoon']) {
    const state = createState(id);
    drain(state);
    assert.equal(beginTravel(state), true);
    const segments = travelSegments(state);
    for (let index = 0; index < segments.length; index++) {
      state.travel.elapsed = .73;
      state.travel.pose = 'peek';
      state.travel.foldX = .42;
      const copy = restored(state);
      assert.deepEqual(copy.travel, state.travel);
      assert.deepEqual(copy.flags, state.flags);
      if (id === 'graduation') {
        const returned = segments.slice(0, index).some(segment => segment.effects?.dormKeyReturned);
        assert.equal(copy.flags.dormKeyReturned === true, returned);
      }
      tickTravel(state, 10);
      tickTravel(copy, 10);
      assert.equal(copy.stageId, state.stageId);
      assert.deepEqual(copy.flags, state.flags);
      tested++;
    }
    assert.equal(state.stageId, stageOf(createState(id)).next.id);
    assert.equal(state.travel, null);
    if (id === 'graduation') assert.equal(state.flags.dormKeyReturned, true);
  }
  return { travelCheckpoints: tested };
});

check('travel cannot start before the period ends and cannot begin twice', () => {
  const state = createState('graduation');
  assert.equal(beginTravel(state), false);
  drain(state);
  assert.equal(beginTravel(state), true);
  const before = serializeState(state.travel);
  assert.equal(beginTravel(state), false);
  assert.deepEqual(state.travel, before);
  const other = createState('window');
  drain(other);
  assert.equal(beginTravel(other), false);
});

check('a rest restores both its source checkpoint and its committed target without a second jump', () => {
  let tested = 0;
  for (const stage of STAGES.filter(item => item.next?.kind === 'rest')) {
    const state = createState(stage.id);
    drain(state);
    supported(state, stage.room, getGeometry(stage.room, state).surfaces[0].id);
    const before = { room: state.room, dust: { ...state.dust } };
    assert.equal(beginTransition(state, stage.next.id), true);
    tickTransition(state, .27);
    const source = restored(state);
    assert.equal(source.stageId, stage.id);
    assert.equal(source.transition.phase, 'source');
    assert.deepEqual(source.dust, before.dust);
    assert.equal(tickTransition(source, .3), true);
    assert.equal(source.stageId, stage.next.id);
    assert.equal(source.transition.phase, 'target');
    const target = restored(source);
    assert.equal(target.stageId, stage.next.id);
    assert.equal(target.transition.phase, 'target');
    const progressed = target.occurred.length;
    tickTransition(target, .6);
    assert.equal(target.transition, null);
    assert.equal(target.occurred.length, progressed);
    if (stage.region === stageOf(target).region) {
      assert.equal(target.room, before.room);
      assert.deepEqual(target.dust, before.dust);
    }
    tested++;
  }
  return { restTransitions: tested };
});

check('an unknown transition is rejected and an active transition remains stable', () => {
  const state = createState();
  assert.equal(beginTransition(state, 'nonexistent'), false);
  assert.equal(state.transition, null);
  drain(state);
  assert.equal(beginTransition(state, 'spring'), true);
  const before = { ...state.transition };
  assert.equal(beginTransition(state, 'graduation'), false);
  assert.deepEqual(state.transition, before);
  const raw = serializeState(state);
  raw.transition.to = 'invitation';
  assert.equal(restoreState(raw).transition, null);
});

check('closed-door waits preserve the outside room and support across rest and refresh', () => {
  for (const id of ['first-night', 'leak', 'afternoon']) {
    const state = createState(id);
    drain(state);
    supported(state, 'landing', 'window', .61);
    assert.equal(findRoute('landing', 'hall', state), null);
    const before = serializeState(state.dust);
    const copy = restored(state);
    assert.equal(copy.room, 'landing');
    assert.deepEqual(copy.dust, before);
    assert.equal(findRoute(copy.room, 'hall', copy), null);
    const next = stageOf(copy).next;
    assert.equal(beginTransition(copy, next.id), true);
    tickTransition(copy, .6);
    assert.equal(copy.room, 'landing');
    assert.deepEqual(copy.dust, before);
    while (copy.flags.doorOpen === false && lineOf(copy)) commitLine(copy);
    assert.ok(findRoute('landing', 'hall', copy), `${next.id} opens a real path from outside`);
    assert.equal(copy.room, 'landing', 'the opening event leaves outside dust outside');
    assert.deepEqual(copy.dust, before);
  }
});

check('completion is restored only at a finished closing scene or the following morning', () => {
  const unfinished = createState('home-night');
  unfinished.completed = true;
  assert.equal(restored(unfinished).completed, false);
  const earlier = createState('movein');
  drain(earlier);
  earlier.completed = true;
  assert.equal(restored(earlier).completed, false);
  const closing = createState('home-night');
  drain(closing);
  closing.completed = true;
  supported(closing, 'landing', 'window');
  const copy = restored(closing);
  assert.equal(copy.completed, true);
  assert.equal(copy.room, 'landing');
  assert.equal(copy.flags.cupsClean, true);
  assert.equal(copy.flags.stoolReturned, true);
  assert.equal(beginTransition(copy, 'morning-after'), true);
  tickTransition(copy, .6);
  const morning = restored(copy);
  assert.equal(morning.completed, true);
  assert.equal(morning.room, 'landing');
  assert.equal(morning.flags.doorOpen, true);
  assert.ok(findRoute('landing', 'room', morning));
});

check('bad saves cannot introduce unknown periods, rooms, effects or completion', () => {
  for (const raw of [null, false, [], {}, { version: 99, stageId: 'window' }, { version: 1, stageId: 'missing' }]) {
    assert.equal(restoreState(raw), null);
  }
  const raw = serializeState(createState('leak'));
  Object.assign(raw, {
    room: 'office', act: 99, unlocked: Infinity, lineElapsed: -100, time: NaN,
    occurred: [null, 3, 'unknown'], completed: true, muted: 'false',
    flags: { waterTested: true, guestsAway: true },
    dust: { x: Infinity, y: -900, support: null, offset: NaN },
    travel: { from: 'leak', to: 'missing', index: 99 },
    transition: { from: 'leak', to: 'missing', phase: 'target' },
  });
  const state = restoreState(raw);
  assert.equal(state.room, 'room');
  assert.equal(state.act, 4);
  assert.equal(state.completed, false);
  assert.equal(state.flags.waterTested, false);
  assert.equal(state.muted, false);
  assert.equal(state.travel, null);
  assert.equal(state.transition, null);
  assert.equal(state.lineElapsed, 0);
  assert.ok(Number.isFinite(state.dust.x) && Number.isFinite(state.dust.y));
  assert.ok(state.dust.x >= 16 && state.dust.x <= 752);
  assert.ok(state.dust.y >= 16 && state.dust.y <= 418);
});

check('an entry checkpoint restores the correct side of the chapter-three handoff', () => {
  for (const phase of ['old-view', 'corridor']) {
    const state = createState();
    state.entry = { phase, x: 688, y: 271 };
    const copy = restored(state);
    assert.deepEqual(copy.entry, state.entry);
    assert.equal(copy.flags.doorOpen, phase === 'corridor', 'the handoff corridor keeps its real connecting door open');
    assert.equal(getGeometry('schoolhall', copy).exits.find(exit => exit.to === 'dorm').open, phase === 'corridor');
    assert.equal(getGeometry('dorm', copy).exits.find(exit => exit.to === 'schoolhall').open, phase === 'corridor');
    if (phase === 'corridor') {
      assert.deepEqual(findRoute('schoolhall', 'dorm', copy), ['dorm']);
      copy.entry = null;
      const awake = restored(copy);
      assert.equal(awake.flags.doorOpen, false, 'after reaching the window, the opening period restores its own door state');
      assert.equal(findRoute('schoolhall', 'dorm', awake), null);
    }
  }
  const raw = serializeState(createState('movein'));
  raw.entry = { phase: 'old-view', x: 200, y: 220 };
  assert.equal(restoreState(raw).entry, null);
});

check('every authored event can be located and every visible inspection has a legal description', () => {
  let eventTargets = 0, inspections = 0;
  for (const stage of STAGES) {
    const state = createState(stage.id);
    for (const event of stage.events) {
      assert.ok(getGeometry(event.room, state).targets.some(target => target.id === event.target), `${stage.id}/${event.id} has a painted anchor`);
      for (const line of event.lines) {
        if (line.memory) assert.ok(MEMORY_BRANCHES[line.memory.id]?.includes(line.memory.branch));
        commitLine(state);
      }
      eventTargets++;
    }
    for (const room of Object.values(ROOMS).filter(item => item.region === stage.region)) {
      for (const target of getGeometry(room.id, state).targets) {
        const inspected = inspectObject(stage.id, room.id, target.id, state.flags);
        assert.ok(inspected?.text, `${stage.id}/${room.id}/${target.id} can be inspected`);
        if (inspected.memory) assert.ok(MEMORY_BRANCHES[inspected.memory.id]?.includes(inspected.memory.branch));
        inspections++;
      }
    }
  }
  return { eventTargets, inspections };
});

check('result evidence needs a currently visible object and the right viewpoint', () => {
  assert.equal(Object.keys(MEMORY_BRANCHES).length, 16);
  assert.equal(inspectObject('window', 'schoolhall', 'window', {}).memory, undefined);
  assert.equal(inspectObject('spring', 'schoolhall', 'window', { yearsPassed: true }).memory.id, 'ch4.window-years');
  assert.equal(inspectObject('office-morning', 'office', 'paper', { paperHoles: true }).memory, undefined);
  assert.equal(inspectObject('office-morning', 'office', 'paper-view', {}).memory, undefined);
  assert.equal(inspectObject('office-morning', 'office', 'paper-view', { paperHoles: true }).memory.branch, 'aftermath');
  assert.equal(inspectObject('office-afternoon', 'office', 'paper-view', { paperHoles: true, papersDelivered: true }).memory, undefined);
  assert.equal(inspectObject('supper', 'kitchen', 'fridge', {}).memory, undefined);
  assert.equal(inspectObject('supper', 'kitchen', 'fridge', { mealBox: true }).memory.id, 'ch4.tomorrow-meal');
  assert.equal(inspectObject('invitation', 'kitchen', 'counter', {}).memory, undefined);
  assert.equal(inspectObject('invitation', 'kitchen', 'counter', { thirdBowl: true }).memory.id, 'ch4.third-bowl');
});

check('moving table and book geometry follows a saved intermediate progress', () => {
  for (const [stageId, id, effect] of [['visit', 'table', 'tableMoved'], ['familiar', 'book', 'bookMoved']]) {
    const state = createState(stageId);
    while (lineOf(state) && state.flags[effect] !== true) commitLine(state);
    assert.equal(state.flags[effect], true);
    const prior = serializeState(state);
    prior.flags[effect] = false;
    prior.motion = null;
    const start = rentalLayout(prior)[id];
    const finish = rentalLayout(state)[id];
    assert.notEqual(start.x, finish.x);
    let previous = start;
    for (let step = 0; step <= 100; step++) {
      state.motion = { id, progress: step / 100 };
      const position = rentalLayout(state)[id];
      const moved = Math.hypot(position.x - previous.x, (position.y ?? position.top) - (previous.y ?? previous.top));
      assert.ok(moved <= 2.1, `${id} follows a continuous two-dimensional path at ${step}%`);
      if (step === 0) assert.deepEqual(position, start, `${id} motion begins at the original position`);
      if (step === 100) assert.deepEqual(position, finish, `${id} motion ends at its settled position`);
      previous = position;
    }
    for (const progress of [.37, .5, .73]) {
      state.motion = { id, progress };
      const middle = rentalLayout(state)[id];
      if (id === 'book' && progress < .5) {
        assert.equal(middle.x, start.x, 'book stays beside the table while being lifted');
        assert.ok(middle.y < start.y && middle.y > finish.y, 'book rises before crossing the shelf');
      } else if (id === 'book') {
        assert.equal(middle.y, finish.y, 'book slides only after reaching shelf height');
        if (progress === .5) assert.equal(middle.x, start.x, 'book reaches shelf height at the path bend');
        else assert.ok(middle.x > Math.min(start.x, finish.x) && middle.x < Math.max(start.x, finish.x), 'book slides toward its final shelf position');
      } else {
        assert.ok(middle.x > Math.min(start.x, finish.x) && middle.x < Math.max(start.x, finish.x), 'table moves toward its settled position');
        assert.equal(middle.top, start.top, 'table keeps its surface height');
      }
      const surface = getGeometry('room', state).surfaces.find(item => item.id === id);
      assert.ok(surface);
      supported(state, 'room', id, .63);
      const copy = restored(state);
      assert.deepEqual(copy.motion, state.motion, `${id} motion restores at ${progress}`);
      assert.deepEqual(rentalLayout(copy)[id], middle, `${id} transform resumes at the saved position`);
      assert.deepEqual(copy.dust, state.dust, `${id} relative support restores`);
    }
  }
});

check('prepared water cups remain through the visit and later guest periods', () => {
  const state = createState('visit');
  assert.notEqual(state.flags.twoCupsReady, true);
  drain(state);
  assert.equal(state.flags.twoCupsReady, true, 'water cups have been prepared before the guests eat');
  for (const id of ['lunch', 'afternoon', 'home-night']) {
    assert.equal(enterStage(state, id), true);
    assert.equal(state.flags.twoCupsReady, true, `${id} keeps the prepared cups`);
  }
  drain(state);
  assert.equal(state.flags.cupsClean, true, 'evening cleaning replaces the water cups with three clean inverted cups');
});

check('closed entrance collision retains a legal side and regions remain disconnected', () => {
  const state = createState('leak');
  const before = { x: 450, y: 300 };
  const stopped = constrainPoint('landing', before, { x: 525, y: 300 }, state);
  assert.ok(stopped.x <= 463, 'outside dust cannot pass through a closed door');
  assert.equal(findRoute('landing', 'room', state), null);
  state.flags.doorOpen = true;
  assert.deepEqual(findRoute('landing', 'room', state), ['hall', 'room']);
  assert.equal(findRoute('schoolhall', 'room', state), null);
  assert.equal(findRoute('office', 'kitchen', state), null);
});

check('every authored checkpoint can resume on each room support and reach its defined next period', () => {
  let checkpoints = 0;
  let departures = 0;
  for (const stage of STAGES) {
    const state = createState(stage.id);
    const rooms = Object.values(ROOMS).filter(room => room.region === stage.region);
    for (let line = 0; line < 400; line++) {
      for (const room of rooms) {
        for (const surface of getGeometry(room.id, state).surfaces) {
          const raw = serializeState(state);
          raw.room = room.id;
          raw.dust = {
            x: surface.x1 + (surface.x2 - surface.x1) * .37,
            y: surface.y - 2, support: surface.id, offset: .37,
          };
          const copy = restoreState(raw);
          assert.equal(copy.room, room.id, `${stage.id} preserves the room at refresh`);
          assert.deepEqual(copy.dust, raw.dust);
          assert.deepEqual(copy.flags, state.flags);
          drain(copy);
          assert.equal(storyReady(copy), true, `${stage.id}/${room.id} finishes while observed elsewhere`);
          const next = stage.next;
          if (next?.kind === 'travel') {
            assert.ok(findRoute(copy.room, next.target.room, copy), `${stage.id}/${room.id} can return to clothing`);
            assert.equal(beginTravel(copy), true);
            for (let segment = 0; copy.travel && segment < 20; segment++) tickTravel(copy, 30);
            assert.equal(copy.travel, null);
            assert.equal(copy.stageId, next.id);
            departures++;
          } else if (next) {
            if (next.kind === 'finish') copy.completed = true;
            assert.equal(beginTransition(copy, next.id), true);
            tickTransition(copy, .6);
            tickTransition(copy, .6);
            assert.equal(copy.stageId, next.id);
            assert.equal(copy.room, room.id, 'a rest keeps the actual side of a door');
            assert.deepEqual(copy.dust, raw.dust);
            departures++;
          }
          checkpoints++;
        }
      }
      if (!eventOf(state)) break;
      commitLine(state);
    }
  }
  return { checkpoints, departures };
});

console.log(JSON.stringify({ passed: checks.filter(item => item.passed).length,
  failed: failures.length, checks, failures }, null, 2));
if (failures.length) process.exitCode = 1;
