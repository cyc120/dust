// Spatial regression checks use the shipped drawing data and controller.
// Run from any directory: node /path/to/first-act/qa/chapter-two-geometry.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';

const controllerURL = new URL('../dist/chapter-two.js', import.meta.url);
const bedroom = await import(new URL('../dist/home-bedroom.js', import.meta.url));
const common = await import(new URL('../dist/home-common.js', import.meta.url));
const story = await import(new URL('../dist/home-story.js', import.meta.url));
const geometry = await import(new URL('../dist/home-geometry.js', import.meta.url));
const { DUST_BOUNDS, surfacesFor, surfaceY, supportAt, settlePoint, resolveLanding, transferPoint } = geometry;
const anchors = room => room === 'bedroom' ? bedroom.BEDROOM_ANCHORS : common.COMMON_ANCHORS[room];
const rooms = Object.keys(story.ROOM_NAMES);
const checks = [], failures = [];
function check(name, action) {
  try { action(); checks.push(name); }
  catch (error) { failures.push({ name, message: error.message }); }
}
const near = (actual, expected, label, tolerance = .01) => assert.ok(
  Math.abs(actual - expected) <= tolerance,
  `${label}: expected ${expected}, got ${actual}`,
);

// Every rest marker must denote a real, identical support in every age.
for (let act = 0; act < 6; act++) {
  for (const room of rooms) {
    check(`幕${act + 1}/${room}: finite physical surfaces`, () => {
      const surfaces = surfacesFor(room, act);
      assert.ok(surfaces.length, 'no surfaces');
      for (const surface of surfaces) {
        assert.ok(surface.id, 'surface is missing an id');
        for (const key of ['x1', 'x2', 'y1', 'y2']) assert.ok(Number.isFinite(surface[key]), `invalid ${key}`);
        assert.ok(surface.x2 > surface.x1, `reversed surface ${surface.id}`);
        assert.ok(Math.min(surface.y1, surface.y2) - 2 >= DUST_BOUNDS.top, `unreachable high surface ${surface.id}`);
        assert.ok(Math.max(surface.y1, surface.y2) - 2 <= DUST_BOUNDS.bottom, `unreachable low surface ${surface.id}`);
      }
    });
    for (const surface of surfacesFor(room, act)) {
      check(`幕${act + 1}/${room}/${surface.id}: falling dust contacts a drawn surface`, () => {
        const x = (surface.x1 + surface.x2) / 2, y = surfaceY(surface, x) - 2;
        const landing = resolveLanding(room, act, { x, y: y - 12 }, { x, y: y + 12 });
        assert.ok(landing && Number.isFinite(landing.y), 'no landing result');
        assert.ok(landing.y <= y + .01, `dust passed through ${surface.id}`);
        assert.ok(supportAt(room, act, landing), `landing (${landing.x},${landing.y}) has no support`);
      });
    }
    if (['bedroom', 'hall', 'living'].includes(room)) {
      check(`幕${act + 1}/${room}: rest marker is on a support`, () => {
        assert.ok(supportAt(room, act, anchors(room).rest), `floating rest marker ${JSON.stringify(anchors(room).rest)}`);
      });
    }
  }
}

for (const room of rooms) {
  for (const port of anchors(room).ports) {
    check(`${room} → ${port.to}: reciprocal doorway and preserved height`, () => {
      const incoming = anchors(port.to).ports.find(other => other.to === room);
      assert.ok(incoming, 'one-way room graph');
      assert.ok(Number.isFinite(port.floorY), 'outgoing door has no floor');
      assert.ok(Number.isFinite(incoming.floorY), 'incoming door has no floor');
      const altitude = 70;
      const mapped = transferPoint(port, incoming, { x: port.x, y: port.floorY - altitude });
      near(incoming.floorY - mapped.y, altitude, 'height above sill');
    });
  }
}

// Run the real controller in a minimal DOM. The test-only closure hook stays
// in this VM; the published app keeps its read-only diagnostics.
const originalSource = await fs.readFile(controllerURL, 'utf8');
const bindings = {};
const source = originalSource.replace(/import\s*\{([\s\S]*?)\}\s*from\s*(['"])(.*?)\2;?/g, (_all, names, _quote, specifier) => {
  bindings[specifier] = names.split(',').map(name => name.trim()).filter(Boolean);
  return '';
});
const imports = {};
for (const [specifier, names] of Object.entries(bindings)) {
  const module = await import(new URL(specifier, controllerURL));
  for (const name of names) {
    const [original, local = original] = name.split(/\s+as\s+/);
    imports[local] = module[original];
  }
}
function makeHarness(savedState = null) {
  const nodes = new Map();
  const noop = () => {};
  const classes = { toggle: noop, add: noop, remove: noop, contains: () => false };
  function node(id) {
    if (!nodes.has(id)) nodes.set(id, {
      id, hidden: id !== 'home-intro', children: [], style: {}, dataset: {}, classList: classes,
      getContext: () => new Proxy({}, { get: () => noop, set: () => true }),
      addEventListener: noop, setAttribute: noop, focus: noop, append: noop,
      setPointerCapture: noop, getBoundingClientRect: () => ({ left: 0, top: 0, width: 768, height: 432 }),
      replaceChildren(...children) { this.children = children; },
    });
    return nodes.get(id);
  }
  const document = {
    hidden: false, getElementById: node, querySelector: node, querySelectorAll: () => [],
    createElement: () => node(Symbol()), addEventListener: noop,
  };
  const memory = new Proxy({}, { get: () => noop });
  const sandbox = {
    ...imports, document, console, URLSearchParams, Set, Map, Math, JSON, Number,
    location: { search: '' }, performance: { now: () => 0 },
    localStorage: { getItem: key => key === 'dust.chapter.two.v1' && savedState ? JSON.stringify(savedState) : null, setItem: noop },
    matchMedia: () => ({ matches: false }), requestAnimationFrame: noop,
    HTMLButtonElement: class {},
    HomeSound: class { setMuted() {} setPaused() {} resume() {} cue() {} },
    initMemories: () => memory,
  };
  sandbox.window = sandbox;
  sandbox.addEventListener = noop;
  vm.runInNewContext(source + '\n globalThis.__audit = {s,dust,keys,move,update,changeAct,currentTargets,useTarget,canPass,pathTo};', sandbox, { filename: controllerURL.pathname });
  const api = sandbox.__audit;
  api.s.started = true;
  api.s.birth = 0;
  return api;
}
for (let act = 0; act < 5; act++) {
  for (const room of ['bedroom', 'hall', 'living']) {
    check(`幕${act + 1}/${room}: resting survives age transition without drifting`, () => {
      const a = makeHarness();
      a.changeAct(act);
      Object.assign(a.s, { room, birth: 0, segment: story.ACTS[act].segments.length });
      const target = a.currentTargets().find(target => target.kind === 'rest');
      assert.ok(target, 'no rest target');
      const expected = settlePoint(room, act, target);
      Object.assign(a.dust, { x: target.x, y: target.y, vx: 0, vy: 0 });
      a.useTarget(target);
      for (let i = 0; i < 400; i++) a.update(.04);
      assert.equal(a.s.act, act + 1, 'age did not advance');
      assert.equal(a.s.room, room, 'rest moved the dust to another room');
      near(a.dust.x, expected.x, 'sleeping x');
      near(a.dust.y, expected.y, 'sleeping y');
      assert.ok(a.dust.support, 'resting dust is not attached to support');
    });
  }
}
for (let act = 1; act < 6; act++) {
  check(`幕${act + 1}: revisiting begins on an existing support`, () => {
    const a = makeHarness();
    a.changeAct(act);
    assert.ok(supportAt(a.s.room, act, a.dust), `unsupported revisit spawn ${JSON.stringify(a.dust)}`);
  });
}
for (const act of [1, 4]) {
  for (const room of ['bedroom', 'hall', 'living']) {
    check(`幕${act + 1}/${room}: waiting for night preserves the contacted surface`, () => {
      const a = makeHarness();
      a.changeAct(act);
      Object.assign(a.s, { room, birth: 0, awaitingNight: true, segment: act === 1 ? 2 : 1 });
      const target = a.currentTargets().find(target => target.kind === 'rest');
      const expected = settlePoint(room, act, target);
      Object.assign(a.dust, { x: target.x, y: target.y, vx: 0, vy: 0 });
      a.useTarget(target);
      for (let i = 0; i < 200; i++) a.update(.04);
      assert.equal(a.s.act, act, 'night wait unexpectedly advanced age');
      assert.equal(a.s.night, true, 'night did not begin');
      assert.equal(a.s.room, room, 'night wait changed rooms');
      near(a.dust.x, expected.x, 'night contact x');
      near(a.dust.y, expected.y, 'night contact y');
      assert.ok(a.dust.support, 'night wait lost its support');
    });
  }
}
for (const room of ['bedroom', 'hall', 'living']) {
  check(`${room}: intentional movement releases a resting surface`, () => {
    const a = makeHarness();
    a.changeAct(1);
    Object.assign(a.s, { room, birth: 0, segment: story.ACTS[1].segments.length });
    const target = a.currentTargets().find(target => target.kind === 'rest');
    Object.assign(a.dust, { x: target.x, y: target.y, vx: 0, vy: 0 });
    a.useTarget(target);
    for (let i = 0; i < 100; i++) a.update(.04);
    a.keys.add('ArrowUp');
    for (let i = 0; i < 12; i++) a.update(.04);
    assert.ok(a.dust.y < target.y - 3, 'upward control could not leave the resting surface');
    a.keys.clear();
    Object.assign(a.s, { segment: story.ACTS[a.s.act].segments.length });
    const again = a.currentTargets().find(target => target.kind === 'rest');
    a.useTarget(again);
    for (let i = 0; i < 500; i++) a.update(.04);
    assert.ok(a.dust.support, 'dust could not land again after taking off');
    assert.ok(supportAt(room, a.s.act, a.dust), 'second landing did not contact a surface');
  });
  check(`${room}: rest waits for physical contact before transitioning`, () => {
    const a = makeHarness();
    a.changeAct(1);
    Object.assign(a.s, { room, birth: 0, segment: story.ACTS[1].segments.length });
    const target = a.currentTargets().find(target => target.kind === 'rest');
    Object.assign(a.dust, { x: target.x + 20, y: target.y + 8, vx: 0, vy: 0, support: null });
    a.useTarget(target);
    assert.equal(a.s.transition, null, 'rest triggered while still floating beside the ledge');
    for (let i = 0; i < 500 && !a.s.transition; i++) a.update(.04);
    assert.ok(a.s.transition, 'could not approach the rest point');
    assert.ok(supportAt(room, 1, a.dust), 'transition began before physical contact');
  });
}
for (const [room, oldPoint] of Object.entries({ bedroom: { x: 35, y: 98 }, hall: { x: 293, y: 114 }, living: { x: 70, y: 116 } })) {
  check(`${room}: legacy resting save migrates to a real support`, () => {
    const saved = { act: 2, room, segment: story.ACTS[2].segments.length, unlocked: 2, dust: oldPoint };
    const a = makeHarness(saved);
    a.changeAct(2, { resume: true });
    assert.ok(supportAt(room, 2, a.dust), `legacy save remains floating at ${JSON.stringify(a.dust)}`);
    const before = { x: a.dust.x, y: a.dust.y };
    for (let i = 0; i < 100; i++) a.update(.04);
    near(a.dust.x, before.x, 'resumed resting x');
    near(a.dust.y, before.y, 'resumed resting y');
  });
}
check('closed bedroom door blocks routes from both sides', () => {
  const a = makeHarness();
  a.s.doorOpen = false;
  assert.equal(a.canPass('bedroom', 'hall'), false);
  assert.equal(a.canPass('hall', 'bedroom'), false);
  a.s.room = 'bedroom';
  assert.equal(a.pathTo('kitchen'), null);
  a.s.room = 'hall';
  assert.equal(a.pathTo('bedroom'), null);
  assert.ok(a.pathTo('kitchen'), 'public route was incorrectly blocked');
});
check('fifth act begins with its bedroom door closed', () => {
  const a = makeHarness();
  a.changeAct(4);
  assert.equal(a.s.doorOpen, false);
});

console.log(JSON.stringify({ passed: checks.length, failed: failures.length, failures }, null, 2));
if (failures.length) process.exitCode = 1;
