import { STAGES } from './chapter-four-story.js?v=ch4-audit-20261115';

export const SAVE_KEY = 'dust.chapter.four.v1';
export const STAGE_BY_ID = new Map(STAGES.map(stage => [stage.id, stage]));
const ROOM_REGIONS = {
  schoolhall: 'school', dorm: 'school', room: 'rental', hall: 'rental',
  kitchen: 'rental', bath: 'rental', landing: 'rental', office: 'office', officehall: 'office',
};
const clone = value => JSON.parse(JSON.stringify(value));
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
const number = (value, fallback = 0) => Number.isFinite(value) ? value : fallback;

export const stageOf = state => STAGE_BY_ID.get(state.stageId) || STAGES[0];
export const eventOf = state => stageOf(state).events[state.eventIndex] || null;
export const lineOf = state => eventOf(state)?.lines[state.lineIndex] || null;
export const storyReady = state => !eventOf(state) && !state.travel && !state.entry;

export function createState(stageId = STAGES[0].id) {
  const stage = STAGE_BY_ID.get(stageId) || STAGES[0];
  return {
    version: 1, stageId: stage.id, act: stage.act, room: stage.room,
    flags: { ...stage.initial }, time: 0, eventIndex: 0, lineIndex: 0, lineElapsed: 0,
    occurred: [], unlocked: STAGES.indexOf(stage), completed: false, muted: false,
    dust: { x: 340, y: 210, support: null, offset: 0 },
    travel: null, transition: null, entry: null, motion: null,
  };
}

export function lineDuration(line) {
  return Math.max(2.5, line?.minimum || 0, (line?.text?.length || 0) * .14 + 1.4);
}

export function lineMinimum(line) {
  return Math.max(.8, line?.minimum || 0);
}

export function commitLine(state) {
  const event = eventOf(state), line = lineOf(state);
  if (!event || !line) return null;
  const key = `${state.stageId}:${event.id}:${state.lineIndex}`;
  const fresh = !state.occurred.includes(key);
  if (fresh) {
    state.occurred.push(key);
    Object.assign(state.flags, line.effects || {});
  }
  const completedEvent = state.lineIndex === event.lines.length - 1;
  if (completedEvent) {
    if (fresh) Object.assign(state.flags, event.effects || {});
    state.eventIndex++;
    state.lineIndex = 0;
  } else state.lineIndex++;
  state.lineElapsed = 0;
  return fresh ? { key, event, line, completedEvent } : null;
}

export function tickStory(state, seconds) {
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
  const old = { ...state, dust: { ...state.dust } };
  Object.assign(state, createState(id));
  state.completed = old.completed;
  state.muted = old.muted;
  state.unlocked = Math.max(old.unlocked, STAGES.indexOf(stage));
  if (preserve && ROOM_REGIONS[old.room] === stage.region) {
    state.room = old.room;
    state.dust = old.dust;
  }
  return true;
}

export function beginTransition(state, to) {
  if (!STAGE_BY_ID.has(to) || state.transition) return false;
  state.transition = { from: state.stageId, to, phase: 'source', elapsed: 0 };
  return true;
}

export function tickTransition(state, seconds) {
  const transition = state.transition;
  if (!transition) return false;
  transition.elapsed += seconds;
  if (transition.phase === 'source' && transition.elapsed >= .55) {
    enterStage(state, transition.to);
    transition.phase = 'target';
    state.transition = transition;
    return true;
  }
  if (transition.phase === 'target' && transition.elapsed >= 1.1) state.transition = null;
  return false;
}

export function beginTravel(state) {
  const next = stageOf(state).next;
  if (!storyReady(state) || next?.kind !== 'travel') return false;
  state.travel = {
    from: state.stageId, to: next.id, index: 0, elapsed: 0,
    pose: 'fold', foldX: 0,
    kind: state.stageId === 'graduation' ? 'graduate' : state.stageId === 'commute' ? 'work' : 'home',
  };
  return true;
}

export function travelSegments(state) {
  const next = STAGE_BY_ID.get(state.travel?.from)?.next;
  if (next?.segments?.length) return next.segments;
  return (next?.route || []).map((label, index) => ({ id: String(index), label, text: label }));
}

export function tickTravel(state, seconds, advance = false) {
  const travel = state.travel;
  if (!travel) return null;
  travel.elapsed += seconds;
  const segments = travelSegments(state);
  const segment = segments[travel.index];
  const duration = Math.max(4.2, (segment?.text?.length || 0) * .12);
  if (travel.elapsed < (advance ? 1.2 : duration)) return null;
  Object.assign(state.flags, segment?.effects || {});
  travel.index++;
  travel.elapsed = 0;
  if (travel.index < segments.length) return { segment: true };
  enterStage(state, travel.to, { preserve: false });
  return { arrived: true };
}

export function serializeState(state) {
  return clone(state);
}

export function restoreState(raw) {
  if (!raw || raw.version !== 1 || !STAGE_BY_ID.has(raw.stageId)) return null;
  const state = createState(raw.stageId);
  const stage = stageOf(state);
  state.unlocked = clamp(Math.floor(number(raw.unlocked)), STAGES.indexOf(stage), STAGES.length - 1);
  state.muted = raw.muted === true;
  state.time = clamp(number(raw.time), 0, 86400);
  const occurred = new Set(Array.isArray(raw.occurred) ? raw.occurred.filter(key => typeof key === 'string') : []);
  while (eventOf(state)) {
    const event = eventOf(state);
    if (!occurred.has(`${stage.id}:${event.id}:${state.lineIndex}`)) break;
    commitLine(state);
  }
  state.lineElapsed = clamp(number(raw.lineElapsed), 0, lineDuration(lineOf(state)));
  if (ROOM_REGIONS[raw.room] === stage.region) state.room = raw.room;
  const dust = raw.dust || {};
  state.dust = {
    x: clamp(number(dust.x, 340), 16, 752), y: clamp(number(dust.y, 210), 16, 418),
    support: typeof dust.support === 'string' ? dust.support : null,
    offset: clamp(number(dust.offset), 0, 1),
  };
  state.completed = raw.completed === true &&
    (stage.id === 'morning-after' || stage.id === 'home-night' && !eventOf(state));
  if (raw.motion && ['table', 'book'].includes(raw.motion.id) &&
      state.flags[raw.motion.id === 'table' ? 'tableMoved' : 'bookMoved']) {
    state.motion = { id: raw.motion.id, progress: clamp(number(raw.motion.progress), 0, 1) };
  }
  const travel = raw.travel;
  if (travel && stage.next?.kind === 'travel' && !eventOf(state) && travel.from === stage.id && travel.to === stage.next.id) {
    beginTravel(state);
    const segments = travelSegments(state);
    state.travel.index = clamp(Math.floor(number(travel.index)), 0, Math.max(0, segments.length - 1));
    state.travel.elapsed = clamp(number(travel.elapsed), 0, 30);
    state.travel.pose = ['hold', 'peek', 'fold'].includes(travel.pose) ? travel.pose : 'fold';
    state.travel.foldX = clamp(number(travel.foldX), -1, 1);
    for (const segment of segments.slice(0, state.travel.index)) Object.assign(state.flags, segment.effects || {});
  }
  const transition = raw.transition;
  if (transition && STAGE_BY_ID.has(transition.from) && STAGE_BY_ID.has(transition.to) &&
      STAGE_BY_ID.get(transition.from).next?.id === transition.to &&
      (transition.phase === 'source' && transition.from === stage.id || transition.phase === 'target' && transition.to === stage.id)) {
    state.transition = {
      from: transition.from, to: transition.to, phase: transition.phase,
      elapsed: clamp(number(transition.elapsed), 0, 1.1),
    };
  }
  const entry = raw.entry;
  if (stage.id === STAGES[0].id && entry && ['old-view', 'corridor'].includes(entry.phase)) {
    state.entry = { phase: entry.phase, x: clamp(number(entry.x, 235), 24, 744), y: clamp(number(entry.y, 231), 24, 406) };
    if (entry.phase === 'corridor') state.flags.doorOpen = true;
  }
  return state;
}
