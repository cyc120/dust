import assert from 'node:assert/strict';
import { STAGES, MEMORY_BRANCHES } from '../dist/chapter-five-story.js';
import {
  createState, stageOf, eventOf, lineOf, storyReady, commitLine, tickStory,
  serializeState, restoreState, beginTransition, tickTransition, beginTravel,
  tickTravel, travelSegments, importChapterFour, beginEnding, tickEnding,
  returnToFinalScene, replayEnding, ENDING_DURATION, ENDING_SEGMENTS,
} from '../dist/chapter-five-state.js';

const ready = state => {
  while (lineOf(state)) commitLine(state);
  assert.equal(storyReady(state), true);
};
const roundTrip = state => {
  const restored = restoreState(serializeState(state));
  assert.ok(restored);
  assert.deepEqual(serializeState(restored), serializeState(state));
};
const counts = { stages: STAGES.length, lines: 0, journeys: 0, snapshots: 0 };
const stageIds = new Set(STAGES.map(stage => stage.id));
assert.equal(stageIds.size, STAGES.length);
assert.equal(ENDING_SEGMENTS.reduce((sum, seconds) => sum + seconds, 0), ENDING_DURATION);
assert.equal(MEMORY_BRANCHES['ch5.long-day'][0], 'closing');
assert.equal(createState().stageId, '5-01');

for (const stage of STAGES) {
  if (stage.next.id) assert.ok(stageIds.has(stage.next.id), stage.id);
  const state = createState(stage.id);
  roundTrip(state);
  while (lineOf(state)) {
    const old = state.eventIndex + '/' + state.lineIndex;
    const line = lineOf(state);
    assert.ok(line.text.length, stage.id);
    if (line.memory) assert.ok(MEMORY_BRANCHES[line.memory.id]?.includes(line.memory.branch));
    const result = commitLine(state);
    assert.ok(result);
    assert.notEqual(state.eventIndex + '/' + state.lineIndex, old);
    roundTrip(state);
    counts.lines++;
    counts.snapshots++;
  }
  assert.equal(storyReady(state), true);
  if (stage.next.kind === 'travel') {
    const dustBefore = { ...state.dust };
    assert.equal(beginTravel(state, stage.next.targets?.at(-1)), true);
    assert.deepEqual(state.dust, dustBefore);
    assert.equal(storyReady(state), false);
    assert.equal(commitLine(state), null);
    const carrier = structuredClone(state.travel.carrier);
    let arrival = null;
    while (state.travel) {
      roundTrip(state);
      const expected = travelSegments(state).length;
      assert.ok(expected);
      arrival = tickTravel(state, 100);
    }
    assert.deepEqual(arrival.carrier, carrier);
    assert.equal(state.stageId, stage.next.id);
    assert.equal(state.dust.support, null);
    counts.journeys++;
    if (stage.next.stay) {
      const stayed = createState(stage.id);
      ready(stayed);
      stayed.dust = { x: 170, y: 124, support: 'lintel', offset: .3 };
      assert.equal(beginTransition(stayed, stage.next.id), true);
      roundTrip(stayed);
      tickTransition(stayed, .6);
      roundTrip(stayed);
      tickTransition(stayed, .6);
      assert.equal(stayed.stageId, stage.next.id);
      assert.deepEqual(stayed.dust, { x: 170, y: 124, support: 'lintel', offset: .3 });
    }
  } else if (stage.next.kind === 'rest') {
    state.dust = { x: 140, y: 90, support: 'lintel', offset: .2 };
    assert.equal(beginTransition(state, stage.next.id), true);
    roundTrip(state);
    tickTransition(state, .6);
    roundTrip(state);
    tickTransition(state, .6);
    assert.equal(state.stageId, stage.next.id);
    if (stage.region === stageOf(state).region) assert.equal(state.dust.support, 'lintel');
  }
}

const auto = createState('5-19');
const committed = tickStory(auto, 10000);
assert.ok(committed.length > 10);
assert.equal(storyReady(auto), true);
assert.equal(auto.flags.clothingAdjusted, true);
assert.equal(auto.flags.carLocation, 'child');

for (const stageId of ['home-night', 'morning-after']) {
  for (const room of ['room', 'hall', 'kitchen', 'bath', 'landing']) {
    const dust = { x: 521, y: 102, support: 'lintel', offset: .6 };
    const imported = importChapterFour({ version: 1, completed: true, stageId, room, dust, flags: { doorOpen: room !== 'landing', windowOpen: true, stoolReturned: true }, muted: true });
    assert.ok(imported);
    assert.equal(imported.stageId, stageId === 'home-night' ? '5-00' : '5-01');
    assert.equal(imported.room, room);
    assert.deepEqual(imported.dust, dust);
    assert.equal(imported.flags.doorOpen, room !== 'landing');
    roundTrip(imported);
  }
}
assert.equal(importChapterFour({ version: 1, completed: false, stageId: 'home-night', room: 'room' }), null);

for (const room of ['NR', 'NP', 'NK', 'NH', 'NT', 'NE', 'neighbor']) {
  const state = createState('5-24');
  ready(state);
  state.room = room;
  state.dust = { x: 311, y: 182, support: room === 'NR' ? 'car' : 'lintel', offset: .4 };
  state.flags.boxOpen = true;
  const checkpoint = serializeState(state);
  assert.equal(beginEnding(state), true);
  roundTrip(state);
  tickEnding(state, 8);
  roundTrip(state);
  assert.equal(state.flags.boxOpen, true);
  assert.equal(tickEnding(state, 1000), true);
  assert.equal(state.cinematic.elapsed, 75);
  assert.equal(state.cinematic.playing, false);
  roundTrip(state);
  assert.equal(returnToFinalScene(state), true);
  assert.equal(state.cinematic, null);
  assert.equal(state.completed, true);
  assert.deepEqual(state.flags, checkpoint.flags);
  assert.deepEqual(state.dust, checkpoint.dust);
  assert.equal(state.room, room);
  assert.equal(replayEnding(state), true);
  assert.equal(state.cinematic.elapsed, 0);
  assert.equal(state.cinematic.playing, true);
  roundTrip(state);
}

const broken = createState('5-24');
ready(broken);
broken.dust.support = 'window';
beginEnding(broken);
const damaged = serializeState(broken);
damaged.cinematic.elapsed = Infinity;
damaged.endingCheckpoint.stageId = 'unknown';
const recovered = restoreState(damaged);
assert.ok(recovered);
assert.equal(recovered.cinematic, null);
assert.equal(recovered.endingCheckpoint, null);
assert.equal(restoreState({ version: 1, stageId: 'unknown' }), null);
const early = createState('5-01');
early.completed = true;
assert.equal(restoreState(serializeState(early)).completed, false);
const movedChair = createState('5-21');
while (lineOf(movedChair) && !movedChair.flags.chairNearWindow) commitLine(movedChair);
movedChair.motion = { id: 'chair', progress: .37 };
movedChair.dust = { x: 462, y: 354, support: 'chair', offset: .5 };
roundTrip(movedChair);
const interruptedEnding = createState('5-24');
ready(interruptedEnding);
interruptedEnding.dust.support = 'window';
beginEnding(interruptedEnding);
interruptedEnding.cinematic = { elapsed: 12, playing: false };
assert.equal(restoreState(serializeState(interruptedEnding)).cinematic.playing, true);
const badActor = serializeState(createState('5-17'));
badActor.flags.ownerRoom = { room: 'NR' };
badActor.flags.neighborRoom = 'unlisted-room';
badActor.flags.carLocation = 'unlisted-car-place';
const safeActors = restoreState(badActor);
assert.equal(safeActors.flags.ownerRoom, 'NR');
assert.equal(safeActors.flags.neighborRoom, null);
assert.equal(safeActors.flags.carLocation, 'shelf-home');
console.log(JSON.stringify({ passed: true, ...counts, endingSeconds: ENDING_DURATION, memories: Object.keys(MEMORY_BRANCHES).length }, null, 2));
