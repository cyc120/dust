import { STAGES } from './chapter-five-story.js?v=longday-20261118';

export const SAVE_KEY = 'dust.chapter.five.v1';
export const ENDING_DURATION = 75;
export const ENDING_SEGMENTS = Object.freeze([7, 8, 8, 7, 10, 10, 12, 13]);
export const STAGE_BY_ID = new Map(STAGES.map(stage => [stage.id, stage]));
export const ROOM_REGIONS = Object.freeze({
  room: 'rental', hall: 'rental', kitchen: 'rental', bath: 'rental', landing: 'rental',
  'old-bedroom': 'old', 'old-hall': 'old', 'old-living': 'old', 'old-kitchen': 'old',
  'old-balcony': 'old', 'old-parents': 'old', 'old-bath': 'old',
  'elder-entry': 'elders', 'elder-room': 'elders',
  NR: 'home', NP: 'home', NK: 'home', NH: 'home', NT: 'home', NE: 'home', neighbor: 'home',
  office: 'office', officehall: 'office',
});
const clone = value => JSON.parse(JSON.stringify(value));
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const finite = (value, fallback = 0) => Number.isFinite(value) ? value : fallback;
const DEFAULT_STAGE = '5-01';
const FINAL_STAGE = '5-24';
const KNOWN_FLAG_KEYS = new Set(STAGES.flatMap(stage => [
  ...Object.keys(stage.initial || {}),
  ...stage.events.flatMap(event => [
    ...Object.keys(event.effects || {}), ...event.lines.flatMap(line => Object.keys(line.effects || {})),
  ]),
  ...(stage.next?.segments || []).flatMap(segment => Object.keys(segment.effects || {})),
]));
const flagValue = value => typeof value === 'boolean' || value === null || typeof value === 'string' && value.length <= 80 || Number.isFinite(value);
const ACTOR_FLAGS = new Set(['ownerRoom', 'familyARoom', 'familyBRoom', 'neighborRoom', 'childRoom', 'relativeRoom']);
const FLAG_VALUES = new Map();
for (const stage of STAGES) {
  const records = [stage.initial, ...stage.events.flatMap(event => [event.effects, ...event.lines.map(line => line.effects)]), ...(stage.next?.segments || []).map(segment => segment.effects)];
  for (const record of records) {
    for (const [key, value] of Object.entries(record || {})) {
      if (!FLAG_VALUES.has(key)) FLAG_VALUES.set(key, new Set());
      FLAG_VALUES.get(key).add(value);
    }
  }
}

function validFlag(key, value) {
  if (ACTOR_FLAGS.has(key)) return value === null || Object.hasOwn(ROOM_REGIONS, value);
  const allowed = FLAG_VALUES.get(key);
  return allowed?.has(value) || typeof value === 'boolean' && allowed?.has(!value);
}

export const stageOf = state => STAGE_BY_ID.get(state.stageId) || STAGE_BY_ID.get(DEFAULT_STAGE);
export const eventOf = state => stageOf(state).events[state.eventIndex] || null;
export const lineOf = state => eventOf(state)?.lines[state.lineIndex] || null;
export const storyReady = state => !eventOf(state) && !state.travel && !state.transition && !state.entry && !state.cinematic;

export function createState(stageId = DEFAULT_STAGE) {
  const stage = STAGE_BY_ID.get(stageId) || STAGE_BY_ID.get(DEFAULT_STAGE);
  return {
    version: 1, stageId: stage.id, act: stage.act, room: stage.room,
    flags: { ...stage.initial }, time: 0, eventIndex: 0, lineIndex: 0, lineElapsed: 0,
    occurred: [], unlocked: STAGES.indexOf(stage), completed: false, muted: false,
    dust: { x: 340, y: 210, support: null, offset: 0 },
    travel: null, transition: null, entry: null, motion: null,
    cinematic: null, endingCheckpoint: null,
  };
}

export function lineDuration(line) {
  return Math.max(2.8, finite(line?.minimum), (line?.text?.length || 0) * .145 + 1.6);
}

export function lineMinimum(line) {
  return Math.max(.8, finite(line?.minimum));
}

function applyEffects(state, effects = {}) {
  Object.assign(state.flags, effects);
  if (effects.keepDustOldHome && state.room.startsWith('old-') && state.dust.support === 'coat') {
    state.dust.support = null;
  }
}

export function commitLine(state) {
  if (state.cinematic || state.travel) return null;
  const event = eventOf(state);
  const line = lineOf(state);
  if (!event || !line) return null;
  const key = `${state.stageId}:${event.id}:${state.lineIndex}`;
  const fresh = !state.occurred.includes(key);
  if (fresh) {
    state.occurred.push(key);
    applyEffects(state, line.effects);
  }
  const completedEvent = state.lineIndex === event.lines.length - 1;
  if (completedEvent) {
    if (fresh) applyEffects(state, event.effects);
    state.eventIndex++;
    state.lineIndex = 0;
  } else {
    state.lineIndex++;
  }
  state.lineElapsed = 0;
  return fresh ? { key, event, line, completedEvent } : null;
}

export function tickStory(state, seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0 || state.travel || state.transition || state.cinematic) return [];
  state.time += seconds;
  state.lineElapsed += seconds;
  const committed = [];
  let line = lineOf(state);
  while (line && state.lineElapsed >= lineDuration(line)) {
    const remainder = state.lineElapsed - lineDuration(line);
    const node = commitLine(state);
    if (node) committed.push(node);
    state.lineElapsed = remainder;
    line = lineOf(state);
  }
  return committed;
}

export function enterStage(state, id, { preserve = true } = {}) {
  const stage = STAGE_BY_ID.get(id);
  if (!stage) return false;
  const previous = {
    room: state.room, dust: { ...state.dust }, flags: { ...state.flags },
    completed: state.completed, muted: state.muted, unlocked: state.unlocked,
    occurred: [...state.occurred], endingCheckpoint: state.endingCheckpoint,
  };
  Object.assign(state, createState(id));
  state.flags = { ...previous.flags, ...stage.initial };
  state.completed = previous.completed;
  state.muted = previous.muted;
  state.unlocked = Math.max(previous.unlocked, STAGES.indexOf(stage));
  state.occurred = previous.occurred;
  state.endingCheckpoint = previous.endingCheckpoint;
  if (preserve && ROOM_REGIONS[previous.room] === stage.region) {
    state.room = previous.room;
    state.dust = previous.dust;
  }
  return true;
}

function transitionAllowed(stage, to) {
  return stage.next?.id === to && (stage.next.kind === 'rest' || stage.next.stay === true);
}

export function beginTransition(state, to) {
  if (!storyReady(state) || !STAGE_BY_ID.has(to) || !transitionAllowed(stageOf(state), to)) return false;
  state.transition = { from: state.stageId, to, phase: 'source', elapsed: 0 };
  return true;
}

export function tickTransition(state, seconds) {
  const transition = state.transition;
  if (!transition || !Number.isFinite(seconds) || seconds < 0) return false;
  transition.elapsed += seconds;
  let entered = false;
  if (transition.phase === 'source' && transition.elapsed >= .55) {
    enterStage(state, transition.to);
    transition.phase = 'target';
    state.transition = transition;
    entered = true;
  }
  if (transition.elapsed >= 1.1) state.transition = null;
  return entered;
}

export function beginTravel(state, carrier = null) {
  const next = stageOf(state).next;
  if (!storyReady(state) || next?.kind !== 'travel' || !next.segments?.length) return false;
  const allowed = next.targets || [next.target];
  const selected = allowed.find(target => target && target.room === carrier?.room && target.id === carrier?.id) || next.target;
  state.travel = {
    from: state.stageId, to: next.id, index: 0, elapsed: 0,
    pose: 'fold', foldX: 0, kind: state.stageId,
    carrier: selected ? { room: selected.room, id: selected.id } : null,
  };
  return true;
}

export function travelSegments(state) {
  return STAGE_BY_ID.get(state.travel?.from)?.next?.segments || [];
}

export function tickTravel(state, seconds, advance = false) {
  const travel = state.travel;
  if (!travel || !Number.isFinite(seconds) || seconds < 0) return null;
  travel.elapsed += seconds;
  const segments = travelSegments(state);
  const segment = segments[travel.index];
  if (!segment) return null;
  const duration = Math.max(4.5, segment.text.length * .135);
  if (travel.elapsed < (advance ? 1.2 : duration)) return null;
  applyEffects(state, segment.effects);
  travel.index++;
  travel.elapsed = 0;
  if (travel.index < segments.length) return { segment: true };
  const carrier = travel.carrier ? clone(travel.carrier) : null;
  enterStage(state, travel.to, { preserve: false });
  return { arrived: true, carrier };
}

export function serializeState(state) {
  return clone(state);
}

function restoreDust(raw = {}) {
  return {
    x: clamp(finite(raw.x, 340), 12, 756),
    y: clamp(finite(raw.y, 210), 19, 418),
    support: typeof raw.support === 'string' && raw.support.length < 100 ? raw.support : null,
    offset: clamp(finite(raw.offset), 0, 1),
  };
}

function restoreFlags(state, raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return;
  for (const [key, value] of Object.entries(raw)) {
    if (KNOWN_FLAG_KEYS.has(key) && validFlag(key, value)) state.flags[key] = value;
  }
}

function restoreBase(raw) {
  if (!raw || raw.version !== 1 || !STAGE_BY_ID.has(raw.stageId)) return null;
  const state = createState(raw.stageId);
  const stage = stageOf(state);
  state.unlocked = clamp(Math.floor(finite(raw.unlocked, STAGES.indexOf(stage))), STAGES.indexOf(stage), STAGES.length - 1);
  state.muted = raw.muted === true;
  state.time = clamp(finite(raw.time), 0, 31536000);
  restoreFlags(state, raw.flags);
  const occurred = new Set(Array.isArray(raw.occurred) ? raw.occurred.filter(key => typeof key === 'string' && key.length < 200) : []);
  // Rebuild the cursor from consecutive committed lines. An isolated later key
  // cannot skip an unfinished action after a damaged or older save.
  while (eventOf(state)) {
    const event = eventOf(state);
    if (!occurred.has(`${stage.id}:${event.id}:${state.lineIndex}`)) break;
    commitLine(state);
  }
  state.occurred = [...new Set([...occurred, ...state.occurred])];
  // Current flags contain later physical changes as well as line effects.
  restoreFlags(state, raw.flags);
  state.lineElapsed = clamp(finite(raw.lineElapsed), 0, lineDuration(lineOf(state)));
  if (ROOM_REGIONS[raw.room] === stage.region) state.room = raw.room;
  state.dust = restoreDust(raw.dust);
  state.completed = raw.completed === true && state.stageId === FINAL_STAGE && !eventOf(state);
  if (raw.motion?.id === 'chair' && state.flags.chairNearWindow === true) {
    state.motion = { id: 'chair', progress: clamp(finite(raw.motion.progress), 0, 1) };
  }
  const travel = raw.travel;
  if (travel && stage.next?.kind === 'travel' && !eventOf(state) && travel.from === stage.id && travel.to === stage.next.id) {
    beginTravel(state, travel.carrier);
    const segments = travelSegments(state);
    state.travel.index = clamp(Math.floor(finite(travel.index)), 0, segments.length - 1);
    state.travel.elapsed = clamp(finite(travel.elapsed), 0, 60);
    state.travel.pose = ['hold', 'peek', 'fold'].includes(travel.pose) ? travel.pose : 'fold';
    state.travel.foldX = clamp(finite(travel.foldX), -1, 1);
    for (const segment of segments.slice(0, state.travel.index)) applyEffects(state, segment.effects);
  }
  const transition = raw.transition;
  const source = STAGE_BY_ID.get(transition?.from);
  if (transition && source && transitionAllowed(source, transition.to) &&
      (transition.phase === 'source' && transition.from === stage.id && !eventOf(state) ||
       transition.phase === 'target' && transition.to === stage.id)) {
    state.transition = {
      from: transition.from, to: transition.to, phase: transition.phase,
      elapsed: clamp(finite(transition.elapsed), 0, 1.1),
    };
  }
  return state;
}

export function restoreState(raw) {
  const state = restoreBase(raw);
  if (!state) return null;
  const checkpoint = restoreBase(raw.endingCheckpoint);
  if (checkpoint?.stageId === FINAL_STAGE && !eventOf(checkpoint) && !checkpoint.travel && !checkpoint.transition) {
    checkpoint.cinematic = null;
    checkpoint.endingCheckpoint = null;
    state.endingCheckpoint = serializeState(checkpoint);
  }
  if (raw.cinematic && state.stageId === FINAL_STAGE && !eventOf(state) && state.endingCheckpoint) {
    const elapsed = clamp(finite(raw.cinematic.elapsed), 0, ENDING_DURATION);
    state.cinematic = { elapsed, playing: elapsed < ENDING_DURATION };
    state.completed = true;
  }
  return state;
}

export function importChapterFour(raw) {
  const valid = raw?.version === 1 && raw.completed === true &&
    ['home-night', 'morning-after'].includes(raw.stageId) && ROOM_REGIONS[raw.room] === 'rental';
  if (!valid) return null;
  const state = createState(raw.stageId === 'home-night' ? '5-00' : DEFAULT_STAGE);
  state.room = raw.room;
  state.dust = restoreDust(raw.dust);
  state.muted = raw.muted === true;
  // Preserve the actual window, furniture and open-door state at the handoff.
  // The new morning actions then make their own changes on screen.
  for (const key of [
    'doorOpen', 'windowOpen', 'tableMoved', 'shelfAdded', 'foldChair', 'foldChairOpen',
    'curtainAdded', 'cupsClean', 'stoolBorrowed', 'stoolReturned', 'lights',
    'bookMoved', 'bedMade', 'curtainFreed',
  ]) {
    if (flagValue(raw.flags?.[key]) && Object.hasOwn(raw.flags, key)) state.flags[key] = raw.flags[key];
  }
  state.flags.guestsSeated = false;
  state.flags.guestsAway = raw.stageId === 'home-night';
  state.flags.cupsInverted = true;
  return state;
}

export function beginEnding(state) {
  if (state.stageId !== FINAL_STAGE || !storyReady(state) || !state.dust.support) return false;
  const checkpoint = serializeState(state);
  checkpoint.cinematic = null;
  checkpoint.endingCheckpoint = null;
  state.endingCheckpoint = checkpoint;
  state.completed = true;
  state.cinematic = { elapsed: 0, playing: true };
  return true;
}

export function tickEnding(state, seconds) {
  if (!state.cinematic?.playing || !Number.isFinite(seconds) || seconds <= 0) return false;
  state.cinematic.elapsed = Math.min(ENDING_DURATION, state.cinematic.elapsed + seconds);
  if (state.cinematic.elapsed >= ENDING_DURATION) {
    state.cinematic.playing = false;
    return true;
  }
  return false;
}

export function returnToFinalScene(state) {
  const checkpoint = restoreBase(state.endingCheckpoint);
  if (checkpoint?.stageId !== FINAL_STAGE || eventOf(checkpoint)) return false;
  const retainedCheckpoint = serializeState(checkpoint);
  retainedCheckpoint.endingCheckpoint = null;
  retainedCheckpoint.cinematic = null;
  const muted = state.muted;
  Object.assign(state, checkpoint);
  state.completed = true;
  state.muted = muted;
  state.cinematic = null;
  state.endingCheckpoint = retainedCheckpoint;
  return true;
}

export function replayEnding(state) {
  if (!returnToFinalScene(state)) return false;
  state.cinematic = { elapsed: 0, playing: true };
  return true;
}
