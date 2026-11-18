import assert from 'node:assert/strict';
import { createChapterFourMemories, readChapterFourDetail } from '../dist/chapter-four-memories.js';
import { MEMORY_BRANCHES } from '../dist/chapter-four-story.js';
import { GROUPS, ICONS } from '../dist/memories-data.js';

const listeners = new Map();
globalThis.window = {
  addEventListener(type, handler) {
    const handlers = listeners.get(type) || new Set();
    handlers.add(handler);
    listeners.set(type, handlers);
  },
  removeEventListener(type, handler) { listeners.get(type)?.delete(handler); },
};
globalThis.document = { hidden: false, addEventListener() {}, removeEventListener() {} };
const instances = [];
let passed = 0;
const check = (name, fn) => { fn(); passed++; console.log('PASS ' + name); };
const keyFor = (id, branch) => 'dust.memory.evidence.v1.' + encodeURIComponent(JSON.stringify([id, branch]));

function store() {
  const records = new Map();
  return {
    records,
    get length() { return records.size; },
    key(index) { return [...records.keys()][index] ?? null; },
    getItem(key) { return records.get(key) ?? null; },
    setItem(key, value) { records.set(key, String(value)); },
  };
}

function memory(storage, extra = {}) {
  const unlocked = new Set();
  const api = { unlock(id) { unlocked.add(id); }, refresh() {} };
  const instance = createChapterFourMemories({ api, branches: MEMORY_BRANCHES, storage, ...extra });
  instances.push(instance);
  return { ...instance, unlocked };
}

try {
  check('registered memories retain unique IDs and complete 16px icons', () => {
    const items = GROUPS.flatMap(group => group.items);
    assert.equal(items.length, 80);
    assert.equal(new Set(items.map(item => item.id)).size, 80);
    for (const id of Object.keys(MEMORY_BRANCHES)) {
      assert.ok(items.some(item => item.id === id));
      assert.equal(ICONS[id].length, 16);
      assert.ok(ICONS[id].every(row => row.length === 16));
    }
  });

  check('only registered chapter IDs and evidence branches can unlock', () => {
    const page = memory(store());
    assert.equal(page.record('origin', 'seen'), false);
    assert.equal(page.record('ch4.paper-holes', 'invented'), false);
    assert.equal(page.record('__proto__', 'seen'), false);
    assert.equal(page.unlocked.size, 0);
  });

  check('result-only details describe the paper holes the player inspected', () => {
    const storage = store();
    const page = memory(storage);
    assert.equal(page.record('ch4.paper-holes', 'aftermath'), true);
    assert.ok(page.detail('ch4.paper-holes').description.includes('针孔'));
    assert.ok(!page.detail('ch4.paper-holes').description.includes('重新核对'));
    assert.equal(page.record('ch4.paper-holes', 'aftermath'), false);
    assert.equal(storage.length, 1);
  });

  check('later witnessing adds the action without removing the result branch', () => {
    const page = memory(store());
    page.record('ch4.paper-holes', 'aftermath');
    const previous = page.detail('ch4.paper-holes').signature;
    page.record('ch4.paper-holes', 'seen');
    assert.deepEqual(page.evidence()['ch4.paper-holes'], ['aftermath', 'seen']);
    assert.notEqual(page.detail('ch4.paper-holes').signature, previous);
    assert.ok(page.detail('ch4.paper-holes').description.includes('重新核对'));
    assert.ok(page.detail('ch4.paper-holes').encounter.includes('针孔'));
  });

  check('two pages merge independent branches and the shared book reads them', () => {
    const storage = store();
    const first = memory(storage), second = memory(storage);
    first.record('ch4.tomorrow-meal', 'aftermath');
    second.record('ch4.tomorrow-meal', 'seen');
    first.sync();
    assert.deepEqual(first.evidence()['ch4.tomorrow-meal'], ['aftermath', 'seen']);
    assert.equal(readChapterFourDetail('ch4.tomorrow-meal', storage).signature, 'aftermath|seen');
  });

  check('evidence committed before an interrupted shared unlock recovers on reopen', () => {
    const storage = store();
    const page = memory(storage, { api: { unlock() { throw Error('interrupted after evidence'); } } });
    assert.throws(() => page.record('ch4.third-bowl', 'aftermath'), /interrupted/);
    assert.ok(Number(storage.getItem(keyFor('ch4.third-bowl', 'aftermath'))) > 0);
    const restored = memory(storage);
    assert.ok(restored.unlocked.has('ch4.third-bowl'));
    assert.deepEqual(restored.evidence()['ch4.third-bowl'], ['aftermath']);
  });

  check('malformed and unregistered facts cannot fabricate a witnessed branch', () => {
    const storage = store();
    storage.setItem('dust.memory.evidence.v1.%broken', '1');
    storage.setItem(keyFor('ch4.third-bowl', 'invented'), '1');
    storage.setItem(keyFor('ch4.third-bowl', 'heard'), '-1');
    storage.setItem(keyFor('ch4.third-bowl', 'aftermath'), '1');
    const page = memory(storage);
    assert.deepEqual(page.evidence(), { 'ch4.third-bowl': ['aftermath'] });
    assert.ok(!page.detail('ch4.third-bowl').description.includes('电话'));
  });

  check('chapter snapshots restore legal branches and discard unknown values', () => {
    const storage = store();
    const page = memory(storage);
    page.sync({ 'ch4.paper-holes': ['aftermath', 'invented'], 'origin': ['seen'] });
    assert.deepEqual(page.evidence(), { 'ch4.paper-holes': ['aftermath'] });
    assert.equal(storage.length, 1);
  });

  check('unavailable storage retains current-page evidence and descriptions', () => {
    const storage = { get length() { throw Error('blocked'); }, getItem() { throw Error('blocked'); }, setItem() { throw Error('blocked'); } };
    const page = memory(storage);
    assert.equal(page.record('ch4.window-years', 'aftermath'), true);
    assert.ok(page.detail('ch4.window-years').description.includes('旧漆'));
    assert.ok(page.unlocked.has('ch4.window-years'));
  });

  check('preview evidence stays in its supplied in-memory context', () => {
    const production = store();
    globalThis.localStorage = production;
    const page = memory(null);
    page.record('ch4.tomorrow-guests', 'closing');
    assert.deepEqual(page.evidence(), { 'ch4.tomorrow-guests': ['closing'] });
    assert.equal(production.length, 0);
    assert.equal(readChapterFourDetail('ch4.tomorrow-guests'), null);
  });

  check('every story evidence branch has a corresponding safe detail', () => {
    const page = memory(null);
    for (const [id, branches] of Object.entries(MEMORY_BRANCHES)) {
      for (const branch of branches) assert.equal(page.record(id, branch), true, id + '/' + branch);
      assert.ok(page.detail(id)?.description, id);
    }
    assert.equal(page.unlocked.size, 16);
  });
} finally {
  for (const instance of instances) instance.dispose();
}
console.log(JSON.stringify({ passed, failed: 0 }));
