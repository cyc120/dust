import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { FIVE_MEMORY_ITEMS } from '../dist/chapter-five-memories.js';

// Run the shipped achievement module in independent page contexts with a
// shared, event-driven localStorage. Production profiles remain separate.
const dist = new URL('../dist/', import.meta.url);
const definitions = fs.readFileSync(new URL('memories-data.js', dist), 'utf8')
  .replace(/^import .*;\n/gm, '')
  .replace(/^export /gm, '');
const source = fs.readFileSync(new URL('memories.js', dist), 'utf8')
  .replace(/^import .*;\n/gm, '')
  .replace(/^export /gm, '');
const KEY = 'dust.memories.v1';
const FACT_PREFIX = 'dust.memory.fact.v1.';
const NOW = 1_700_000_000_000;

const factKey = (kind, value) => FACT_PREFIX + encodeURIComponent(JSON.stringify([kind, value]));

class Classes {
  values = new Set();

  add(...names) { names.forEach(name => this.values.add(name)); }
  remove(...names) { names.forEach(name => this.values.delete(name)); }
  contains(name) { return this.values.has(name); }

  toggle(name, force) {
    const enabled = force ?? !this.values.has(name);
    if (enabled) this.values.add(name);
    else this.values.delete(name);
    return enabled;
  }
}

function storageBus(seed = []) {
  const records = new Map(seed);
  const pages = new Set();
  const events = [];
  let scans = 0;
  let failRead = false;
  let failWrite = () => false;

  function write(writer, key, value) {
    if (failWrite(key, value, writer)) throw new Error('Storage write unavailable');
    const oldValue = records.get(key) ?? null;
    if (value === null) records.delete(key);
    else records.set(key, value);
    if (oldValue === value) return;
    for (const page of pages) {
      if (page !== writer && page.active) {
        events.push({ page, key, oldValue, newValue: value });
      }
    }
  }

  return {
    records,
    pages,
    scans: () => scans,
    configureReadFailure(value) { failRead = value; },
    configureWriteFailure(predicate) { failWrite = predicate; },
    legacyWrite(value) { write(null, KEY, value); },
    rawSave() { return JSON.parse(records.get(KEY) || 'null'); },
    storageFor(page) {
      return {
        get length() { scans++; return records.size; },
        key(index) { return [...records.keys()][index] ?? null; },
        getItem(key) {
          if (failRead) throw new Error('Storage read unavailable');
          return records.get(String(key)) ?? null;
        },
        setItem(key, value) { write(page, String(key), String(value)); },
        removeItem(key) { write(page, String(key), null); },
        clear() {
          for (const key of [...records.keys()]) write(page, key, null);
        },
      };
    },
    async flush() {
      for (let delivered = 0; events.length; delivered++) {
        assert.ok(delivered < 2000, 'storage events converge');
        const event = events.shift();
        if (!event.page.active) continue;
        event.page.dispatch('storage', { ...event, storageArea: event.page.storage });
        await Promise.resolve();
      }
    },
  };
}

function fixture(bus, name = 'page', initialTime = NOW) {
  const selectors = new Map();
  const listeners = new Map();
  const documentListeners = new Map();
  const intervals = new Map();
  const timeouts = new Map();
  let sequence = 0;
  let currentTime = initialTime;
  let document;

  class Element {
    constructor(tag = 'div') {
      this.tagName = tag.toUpperCase();
      this.id = '';
      this.hidden = false;
      this.disabled = false;
      this.style = {};
      this.dataset = {};
      this.children = [];
      this.classList = new Classes();
      this.listeners = new Map();
      this.html = '';
      this.innerHTMLWrites = 0;
      this.textContent = '';
      this.scrollTop = 0;
      this.offsetParent = {};
    }

    get innerHTML() { return this.html; }
    set innerHTML(value) { this.html = value; this.innerHTMLWrites++; }
    setAttribute(key, value) { this[key] = value; }
    append(...nodes) { this.children.push(...nodes); }
    prepend(...nodes) { this.children.unshift(...nodes); }
    replaceChildren(...nodes) { this.children = nodes; }
    addEventListener(type, listener) {
      const handlers = this.listeners.get(type) || [];
      handlers.push(listener);
      this.listeners.set(type, handlers);
    }
    dispatch(type, event) {
      for (const listener of this.listeners.get(type) || []) listener(event);
    }
    focus() { document.activeElement = this; }
    querySelector(selector) { return element(selector); }
    querySelectorAll() { return []; }
  }

  function element(selector) {
    if (!selectors.has(selector)) selectors.set(selector, new Element());
    return selectors.get(selector);
  }

  document = {
    activeElement: null,
    hidden: false,
    body: new Element('body'),
    createElement: tag => new Element(tag),
    contains: () => true,
    querySelector: element,
    querySelectorAll: selector => selector === '[data-memories-open]' ? [] : [element(selector)],
    addEventListener(type, listener) {
      const handlers = documentListeners.get(type) || [];
      handlers.push(listener);
      documentListeners.set(type, handlers);
    },
  };

  const page = {
    name,
    active: true,
    dispatch(type, event = {}) {
      for (const listener of listeners.get(type) || []) listener(event);
    },
  };
  page.storage = bus.storageFor(page);
  bus.pages.add(page);
  const window = {
    addEventListener(type, listener) {
      const handlers = listeners.get(type) || [];
      handlers.push(listener);
      listeners.set(type, handlers);
    },
  };
  class PageDate extends Date {
    static now() { return currentTime; }
  }
  const context = vm.createContext({
    console,
    readChapterFourDetail: () => null, readChapterFiveDetail: () => null, FIVE_MEMORY_ITEMS,
    Date: PageDate,
    document,
    window,
    localStorage: page.storage,
    location: { href: `http://example.test/${name}.html`, origin: 'http://example.test' },
    setInterval(callback) { const id = ++sequence; intervals.set(id, callback); return id; },
    clearInterval(id) { intervals.delete(id); },
    setTimeout(callback) { const id = ++sequence; timeouts.set(id, callback); return id; },
    clearTimeout(id) { timeouts.delete(id); },
  });
  vm.runInContext(`${definitions}\n${source}\n` +
    'globalThis.api = initMemories({ isMuted: () => true });', context);
  const plain = value => JSON.parse(JSON.stringify(value));
  return {
    ...page,
    api: context.api,
    element,
    findById: id => document.body.children.find(node => node.id === id),
    run: code => vm.runInContext(code, context),
    snapshot: () => plain(context.api.snapshot()),
    intervalCount: () => intervals.size,
    dispatchWindow: page.dispatch,
    dispatchDocument(type) {
      for (const listener of documentListeners.get(type) || []) listener();
    },
    setTime(value) { currentTime = value; },
    periodicSave() { for (const callback of intervals.values()) callback(); },
    close() { page.dispatch('pagehide'); page.active = false; },
  };
}

const checks = [];
async function check(name, fn) {
  try {
    await fn();
    checks.push({ name, passed: true });
  } catch (error) {
    checks.push({ name, passed: false, error: error.message });
  }
}

await check('normal initMemories entry retains the 80 registered achievements', () => {
  const page = fixture(storageBus());
  assert.equal(page.snapshot().total, 80);
  assert.equal(page.snapshot().count, 0);
  assert.equal(page.run('initMemories() === api'), true);
});

await check('legacy aggregate saves retain achievements and accumulated progress', () => {
  const bus = storageBus([[KEY, JSON.stringify({
    v: 1, unlocked: { origin: NOW - 10, suitcase: NOW - 5 },
    rooms: ['bedroom'], roomLines: ['kitchen'], lines: ['旧日常'],
    words: ['window'], unread: true, lastSeen: NOW,
  })]]);
  const page = fixture(bus);
  const state = page.snapshot();
  assert.deepEqual(state.unlocked.sort(), ['origin', 'suitcase']);
  assert.deepEqual(state.rooms, ['bedroom']);
  assert.deepEqual(state.roomLines, ['kitchen']);
  assert.deepEqual(state.words, ['window']);
  assert.equal(state.lines, 1);
});

await check('two pages initialized before either unlock retain both achievements', async () => {
  const bus = storageBus();
  const first = fixture(bus, 'first');
  const second = fixture(bus, 'second');
  first.api.unlock('origin', { silent: true });
  second.api.unlock('suitcase', { silent: true });
  await bus.flush();
  for (const page of [first, second, fixture(bus, 'reloaded')]) {
    assert.deepEqual(page.snapshot().unlocked.sort(), ['origin', 'suitcase']);
  }
});

await check('legacy pagehide overwrite cannot erase a new page unlock', async () => {
  const bus = storageBus();
  const page = fixture(bus);
  page.api.unlock('suitcase', { silent: true });
  bus.legacyWrite(JSON.stringify({ v: 1, unlocked: { origin: NOW }, lastSeen: NOW }));
  await bus.flush();
  const reloaded = fixture(bus, 'reloaded');
  assert.deepEqual(reloaded.snapshot().unlocked.sort(), ['origin', 'suitcase']);
});

await check('periodic and pagehide saves from a stale live page retain later unlocks', async () => {
  const bus = storageBus();
  const first = fixture(bus, 'first');
  const second = fixture(bus, 'second');
  first.api.unlock('origin', { silent: true });
  second.periodicSave();
  second.close();
  await bus.flush();
  assert.ok(fixture(bus, 'reloaded').snapshot().unlocked.includes('origin'));
});

await check('cross-page storage events update the open overlay and public counters', async () => {
  const bus = storageBus();
  const first = fixture(bus, 'first');
  const second = fixture(bus, 'second');
  first.api.open();
  second.api.unlock('lastMark', { silent: true });
  await bus.flush();
  assert.equal(first.snapshot().count, 1);
  assert.match(first.element('.dm-count').innerHTML, /<b>1<\/b>/);
  assert.equal(first.element('[data-memory-count]').textContent, '1');
  assert.equal(first.element('[data-memory-total]').textContent, '80');
});

await check('room, room-line, line and word progress merge across pages', async () => {
  const bus = storageBus();
  const first = fixture(bus, 'first');
  const second = fixture(bus, 'second');
  first.api.noteRoom('bedroom');
  first.api.noteRoomLine('bedroom', '窗边的第一句');
  first.api.noteWord('window');
  second.api.noteRoom('kitchen');
  second.api.noteRoomLine('kitchen', '厨房的第二句');
  second.api.noteWord('alley');
  await bus.flush();
  const state = fixture(bus, 'reloaded').snapshot();
  assert.deepEqual(state.rooms.sort(), ['bedroom', 'kitchen']);
  assert.deepEqual(state.roomLines.sort(), ['bedroom', 'kitchen']);
  assert.deepEqual(state.words.sort(), ['alley', 'window']);
  assert.equal(state.lines, 2);
  assert.ok(state.unlocked.includes('words'));
});

await check('twenty distinct lines accumulated in two pages still unlock listening', async () => {
  const bus = storageBus();
  const first = fixture(bus, 'first');
  const second = fixture(bus, 'second');
  for (let index = 0; index < 10; index++) first.api.noteRoomLine('bedroom', `甲页日常${index}`);
  for (let index = 0; index < 10; index++) second.api.noteRoomLine('kitchen', `乙页日常${index}`);
  await bus.flush();
  const state = fixture(bus, 'reloaded').snapshot();
  assert.equal(state.lines, 20);
  assert.ok(state.unlocked.includes('listen'));
});

await check('an achievement already received from another page stays idempotent', async () => {
  const bus = storageBus();
  const first = fixture(bus, 'first');
  const second = fixture(bus, 'second');
  first.api.unlock('origin', { silent: true });
  await bus.flush();
  assert.equal(second.api.unlock('origin', { silent: true }), false);
  assert.equal(second.snapshot().count, 1);
});

await check('durable facts recover when the aggregate index write fails', async () => {
  const bus = storageBus();
  const page = fixture(bus);
  bus.configureWriteFailure(key => key === KEY);
  page.api.unlock('suitcase', { silent: true });
  assert.ok(page.snapshot().unlocked.includes('suitcase'));
  bus.configureWriteFailure(() => false);
  assert.ok(fixture(bus, 'reloaded').snapshot().unlocked.includes('suitcase'));
  await bus.flush();
});

await check('a broken aggregate JSON recovers achievements from independent facts', async () => {
  const bus = storageBus();
  const page = fixture(bus);
  page.api.unlock('origin', { silent: true });
  bus.legacyWrite('{');
  await bus.flush();
  assert.ok(fixture(bus, 'reloaded').snapshot().unlocked.includes('origin'));
});

await check('fact-only partial commits recover achievements and accumulated progress', () => {
  const bus = storageBus([
    [KEY, JSON.stringify({ v: 1, unlocked: { origin: NOW }, unread: false, lastSeen: NOW })],
    [factKey('unlocked', 'suitcase'), String(NOW + 1)],
    [factKey('rooms', 'kitchen'), String(NOW + 1)],
    [factKey('roomLines', 'kitchen'), String(NOW + 1)],
    [factKey('lines', '只写入事实的日常'), String(NOW + 1)],
    [factKey('words', 'alley'), String(NOW + 1)],
  ]);
  const state = fixture(bus).snapshot();
  assert.deepEqual(state.unlocked.sort(), ['origin', 'suitcase']);
  assert.deepEqual(state.rooms, ['kitchen']);
  assert.deepEqual(state.roomLines, ['kitchen']);
  assert.deepEqual(state.words, ['alley']);
  assert.equal(state.lines, 1);
  assert.equal(state.unread, true);
});

await check('clearing only the aggregate index rebuilds from stable facts', async () => {
  const bus = storageBus();
  const page = fixture(bus);
  page.api.unlock('origin', { silent: true });
  page.api.noteRoom('bedroom');
  page.api.noteRoomLine('bedroom', '被总表清除后仍能找到的日常');
  page.close();
  bus.records.delete(KEY);
  const restored = fixture(bus, 'restored').snapshot();
  assert.ok(restored.unlocked.includes('origin'));
  assert.deepEqual(restored.rooms, ['bedroom']);
  assert.deepEqual(restored.roomLines, ['bedroom']);
  assert.equal(restored.lines, 1);
  await bus.flush();
});

await check('old read snapshots acknowledge only achievements they actually contained', async () => {
  const bus = storageBus();
  const page = fixture(bus);
  page.api.unlock('origin', { silent: true });
  page.api.open();
  page.api.close();
  page.setTime(NOW + 2);
  page.api.unlock('suitcase', { silent: true });
  bus.legacyWrite(JSON.stringify({ v: 1, unlocked: { origin: NOW }, unread: false, lastSeen: NOW }));
  await bus.flush();
  const state = fixture(bus, 'reloaded').snapshot();
  assert.deepEqual(state.unlocked.sort(), ['origin', 'suitcase']);
  assert.equal(state.unread, true);
  assert.ok(bus.records.has(factKey('read', 'origin')));
  assert.equal(bus.records.has(factKey('read', 'suitcase')), false);
});

await check('stale unread snapshots cannot resurrect an already read notification', async () => {
  const bus = storageBus();
  const page = fixture(bus);
  page.api.unlock('origin', { silent: true });
  page.api.open();
  page.api.close();
  bus.legacyWrite(JSON.stringify({ v: 1, unlocked: { origin: NOW }, unread: true, lastSeen: NOW }));
  await bus.flush();
  assert.equal(fixture(bus, 'reloaded').snapshot().unread, false);
});

await check('opening the book in one page keeps stale writers from clearing newer unread achievements', async () => {
  const bus = storageBus();
  const first = fixture(bus, 'first');
  const second = fixture(bus, 'second');
  first.api.unlock('origin', { silent: true });
  await bus.flush();
  second.api.open();
  second.api.close();
  first.setTime(NOW + 3);
  first.api.unlock('suitcase', { silent: true });
  second.periodicSave();
  await bus.flush();
  const state = fixture(bus, 'reloaded').snapshot();
  assert.equal(state.count, 2);
  assert.equal(state.unread, true);
});

await check('pageshow reconciles facts written while the page missed storage events', () => {
  const bus = storageBus();
  const page = fixture(bus);
  bus.records.set(factKey('unlocked', 'suitcase'), String(NOW + 1));
  page.dispatchWindow('pageshow', { persisted: true });
  assert.ok(page.snapshot().unlocked.includes('suitcase'));
});

await check('visibility resume reconciles facts written while the page was suspended', () => {
  const bus = storageBus();
  const page = fixture(bus);
  bus.records.set(factKey('unlocked', 'suitcase'), String(NOW + 1));
  page.dispatchDocument('visibilitychange');
  assert.ok(page.snapshot().unlocked.includes('suitcase'));
});

await check('bfcache restore restarts exactly one periodic persistence timer', () => {
  const bus = storageBus();
  const page = fixture(bus);
  assert.equal(page.intervalCount(), 1);
  page.dispatchWindow('pagehide', { persisted: true });
  assert.equal(page.intervalCount(), 0);
  page.dispatchWindow('pageshow', { persisted: true });
  assert.equal(page.intervalCount(), 1);
  page.dispatchWindow('pageshow', { persisted: true });
  assert.equal(page.intervalCount(), 1);
  page.setTime(NOW + 120_000);
  page.periodicSave();
  assert.equal(bus.rawSave().lastSeen, NOW + 120_000);
});

await check('combined room and word progress unlocks derived achievements in every page', async () => {
  const bus = storageBus();
  const first = fixture(bus, 'first');
  const second = fixture(bus, 'second');
  const rooms = ['bedroom', 'hall', 'living', 'kitchen', 'balcony', 'parents', 'bath'];
  rooms.forEach((room, index) => {
    const page = index < 4 ? first : second;
    page.api.noteRoom(room);
    page.api.noteRoomLine(room, `${room}的日常`);
  });
  first.api.noteWord('window');
  second.api.noteWord('alley');
  await bus.flush();
  for (const page of [first, second, fixture(bus, 'reloaded')]) {
    const state = page.snapshot();
    assert.equal(state.rooms.length, 7);
    assert.equal(state.roomLines.length, 7);
    assert.equal(state.words.length, 2);
    for (const id of ['seven', 'rooms', 'words']) assert.ok(state.unlocked.includes(id), id);
  }
});

await check('completed chapter saves silently reconcile twoHomes during initialization', () => {
  const bus = storageBus([
    ['dust.chapter.one.v2', JSON.stringify({ completed: true })],
    ['dust.chapter.two.v1', JSON.stringify({ completed: true })],
  ]);
  const page = fixture(bus);
  assert.ok(page.snapshot().unlocked.includes('twoHomes'));
  assert.equal(page.findById('dust-memory-toast').classList.contains('is-visible'), false);
});

await check('unchanged periodic sync preserves open detail markup and scroll position', () => {
  const page = fixture(storageBus());
  page.api.unlock('origin', { silent: true });
  page.api.open();
  page.element('.dm-groups').dispatch('click', {
    target: { closest: () => ({ dataset: { id: 'origin' } }) },
  });
  const detail = page.element('.dm-detail-body');
  const shell = page.element('.dm-shell');
  const toggle = page.element('.dm-grid-toggle input');
  toggle.checked = false;
  toggle.dispatch('change', { target: toggle });
  shell.scrollTop = 140;
  const writes = detail.innerHTMLWrites;
  page.periodicSave();
  assert.equal(detail.innerHTMLWrites, writes);
  assert.equal(shell.scrollTop, 140);
  assert.equal(page.element('.dm-preview').classList.contains('no-grid'), true);
});

await check('the latest eighty distinct lines survive reverse lexical order and reload', async () => {
  const bus = storageBus();
  const page = fixture(bus);
  const encountered = [];
  for (let index = 0; index < 100; index++) {
    page.setTime(NOW + index);
    const text = `${String(100 - index).padStart(3, '0')}日常`;
    encountered.push(text);
    page.api.noteRoomLine('bedroom', text);
  }
  assert.equal(page.snapshot().lines, 80);
  assert.deepEqual(bus.rawSave().lines, encountered.slice(-80));
  page.setTime(NOW + 200);
  page.api.noteRoomLine('bedroom', '000刚遇见的新日常');
  encountered.push('000刚遇见的新日常');
  assert.deepEqual(bus.rawSave().lines, encountered.slice(-80));
  const restored = fixture(bus, 'restored', NOW + 300);
  assert.equal(restored.snapshot().lines, 80);
  assert.deepEqual(bus.rawSave().lines, encountered.slice(-80));
  await bus.flush();
});

await check('one scan derives all achievements and updates the open book in one save', () => {
  const bus = storageBus();
  const page = fixture(bus);
  page.api.open();
  const rooms = ['bedroom', 'hall', 'living', 'kitchen', 'balcony', 'parents', 'bath'];
  const progress = {
    v: 1, unlocked: {}, rooms, roomLines: rooms, words: ['window', 'alley'],
    lines: Array.from({ length: 20 }, (_, i) => '对话' + i),
  };
  bus.records.set(KEY, JSON.stringify(progress));
  for (const key of ['dust.chapter.one.v2', 'dust.chapter.two.v1']) {
    bus.records.set(key, JSON.stringify({ completed: true }));
  }
  const before = bus.scans();
  page.periodicSave();
  assert.equal(bus.scans() - before, 1);
  const saved = bus.rawSave();
  for (const id of ['seven', 'rooms', 'listen', 'words', 'twoHomes']) {
    assert.equal(saved.unlocked[id], NOW);
    assert.equal(saved.read[id], NOW);
  }
  assert.equal(page.snapshot().unread, false);
  assert.equal(page.element('[data-memory-count]').textContent, '5');
  const next = bus.scans();
  page.periodicSave();
  assert.equal(bus.scans() - next, 1);
});

await check('line timestamp metadata stays bounded when old facts remain recoverable', () => {
  const bus = storageBus(Array.from({ length: 100 }, (_, i) => [
    factKey('lines', '日常' + i), String(NOW + i),
  ]));
  const page = fixture(bus);
  assert.equal(page.run('Object.keys(read().lineTimes).length'), 80);
  assert.equal(page.snapshot().lines, 80);
  assert.ok(bus.records.has(factKey('lines', '日常0')));
  assert.equal(bus.rawSave().lines[0], '日常20');
});

await check('malformed fact records do not inflate registered achievement counts', () => {
  const bus = storageBus([
    [FACT_PREFIX + '%broken', '1'],
    [FACT_PREFIX + encodeURIComponent('{}'), '1'],
    [factKey('unknown', 'origin'), '1'],
    [factKey('unlocked', 'suitcase'), '-1'],
    [factKey('unlocked', 'lastMark'), 'Infinity'],
    [factKey('unlocked', 'cuff'), 'NaN'],
    [factKey('rooms', 'unknown'), '1'],
    [factKey('words', 'unknown'), '1'],
    [factKey('unlocked', 'origin'), String(NOW)],
    [factKey('unlocked', 'future-achievement'), String(NOW)],
  ]);
  const state = fixture(bus).snapshot();
  assert.equal(state.count, 1);
  assert.equal(state.total, 80);
  assert.ok(state.unlocked.includes('origin'));
  assert.ok(state.unlocked.includes('future-achievement'));
  assert.deepEqual(state.rooms, []);
  assert.deepEqual(state.words, []);
});

await check('malformed old progress is filtered while valid registered data stays usable', () => {
  const bus = storageBus([[KEY, JSON.stringify({
    v: 1, unlocked: { origin: NOW, unknown: NOW },
    rooms: ['bedroom', 'unknown', null], roomLines: ['kitchen', 1],
    lines: ['有效日常', 7], words: ['window', 'unknown'], lastSeen: 'bad',
  })]]);
  const state = fixture(bus).snapshot();
  assert.equal(state.count, 1);
  assert.equal(state.total, 80);
  assert.deepEqual(state.rooms, ['bedroom']);
  assert.deepEqual(state.roomLines, ['kitchen']);
  assert.deepEqual(state.words, ['window']);
  assert.equal(state.lines, 1);
});

await check('unavailable storage keeps the current page playable', () => {
  const bus = storageBus();
  bus.configureReadFailure(true);
  bus.configureWriteFailure(() => true);
  const page = fixture(bus);
  assert.equal(page.api.unlock('origin', { silent: true }), true);
  assert.ok(page.snapshot().unlocked.includes('origin'));
  page.api.open();
  page.api.close();
  page.periodicSave();
  page.close();
});

await check('an older page cannot regress the latest lastSeen metadata', () => {
  const bus = storageBus();
  const first = fixture(bus, 'first');
  const second = fixture(bus, 'second');
  first.setTime(NOW + 60_000);
  first.periodicSave();
  second.close();
  assert.equal(bus.rawSave().lastSeen, NOW + 60_000);
});

const failed = checks.filter(item => !item.passed);
console.log(JSON.stringify({ passed: checks.length - failed.length, failed: failed.length, checks }, null, 2));
if (failed.length) process.exitCode = 1;
