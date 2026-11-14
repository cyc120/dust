import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('../dist/game.js', import.meta.url), 'utf8').replace(/^import .*;\n/gm, '');
const key = 'dust.chapter.one.v2';
function fixture(record = null) {
  const nodes = new Map();
  class Element {
    constructor() {
      this.hidden = true;
      this.width = 768; this.height = 432;
      this.style = {}; this.dataset = {}; this.children = []; this.listeners = {};
      this.classList = { toggle() {}, add() {}, remove() {} };
    }
    addEventListener(type, callback) { this.listeners[type] = callback; }
    setAttribute() {} focus() {} remove() {}
    replaceChildren(...items) { this.children = items; }
    getContext() { return {}; }
  }
  const element = id => { if (!nodes.has(id)) nodes.set(id, new Element()); return nodes.get(id); };
  const storage = new Map(record ? [[key, JSON.stringify(record)]] : []);
  const context = vm.createContext({
    console, Math, Number, Date, JSON, Set, Map, URLSearchParams,
    document: { getElementById: element, querySelector: element, querySelectorAll: () => [], createElement: () => new Element(), addEventListener() {}, hidden: false },
    window: { matchMedia: () => ({ matches: false }), addEventListener() {} },
    matchMedia: () => ({ matches: false }), location: { search: '' },
    localStorage: { getItem: name => storage.get(name) ?? null, setItem: (name, value) => storage.set(name, value) },
    performance: { now: () => 0 }, requestAnimationFrame() {},
    ROOM_LAYOUT: { start: { x: 126, y: 176 }, toy: { x: 563, y: 310 }, cruiseY: 245, floorY: 397 },
    METEOR_ARRIVAL_DURATION: 12, dustBirthPoint: () => ({ x: 302, y: 278 }),
    Soundscape: class { resume() {} setPaused() {} setMuted() {} },
    initMemories: () => ({ unlock() {}, noteRevisit() {}, noteChapterComplete() {} }),
    initFloatingStick: () => ({ reset() {} }),
  });
  vm.runInContext(source, context);
  const run = code => vm.runInContext(code, context);
  return { run, saved: () => JSON.parse(storage.get(key)), element };
}
let passed = 0;
const check = (name, run) => { run(); passed++; console.log(name); };
check('completed checkpoint returns to the ending and retains completion', () => {
  const f = fixture({ scene: 4, unlocked: 4, completed: true });
  f.run('start(true)');
  assert.equal(f.run('state.phase'), 'finished');
  assert.equal(f.element('ending').hidden, false);
  assert.equal(f.saved().completed, true);
});
check('replaying multiple scenes preserves main progress and returns to the same position', () => {
  const f = fixture({ scene: 3, unlocked: 3 });
  f.run('start(true); dust.x=876; dust.y=211; state.sceneTime=21; setPause(true); beginReplay(1); update(1.3); update(1.2)');
  assert.equal(f.run('state.scene'), 1);
  assert.equal(f.saved().scene, 3);
  f.run('setPause(true); beginReplay(0); update(1.3); update(1.2); state.muted=true; saveJourney()');
  assert.equal(f.saved().scene, 3);
  f.run('leaveReplay()');
  assert.equal(f.run('state.scene'), 3);
  assert.equal(f.run('dust.x'), 876);
  assert.equal(f.run('dust.y'), 211);
  assert.equal(f.run('state.sceneTime'), 21);
  assert.equal(f.run('state.muted'), true);
  assert.equal(f.element('return-main').hidden, true);
});
check('replay of a completed chapter retains the saved ending after reload', () => {
  const f = fixture({ scene: 4, unlocked: 4, completed: true });
  f.run('start(true); state.phase="playing"; setPause(true); beginReplay(1); update(1.3); update(1.2); saveJourney()');
  const g = fixture(f.saved()); g.run('start(true)');
  assert.equal(g.run('state.completed'), true);
  assert.equal(g.element('ending').hidden, false);
});
check('invalid saved fields are normalized while a desert checkpoint can continue', () => {
  const f = fixture({ scene: 0, unlocked: 'broken', completed: true, muted: 'false' });
  assert.equal(f.element('continue').hidden, false);
  f.run('start(true)');
  assert.equal(f.run('state.unlocked'), 0);
  assert.equal(f.run('state.completed'), false);
  assert.equal(f.run('state.muted'), false);
});
check('restart ends replay and creates a fresh main checkpoint', () => {
  const f = fixture({ scene: 3, unlocked: 3 });
  f.run('start(true); setPause(true); beginReplay(1); update(1.3); update(1.2); restart()');
  assert.equal(f.saved().scene, 0);
  assert.equal(f.run('replayMain'), null);
  assert.equal(f.run('state.phase'), 'waiting');
});
console.log(JSON.stringify({ passed, failed: 0 }));
