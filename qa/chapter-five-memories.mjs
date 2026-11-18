import assert from 'node:assert/strict';
import {
  FIVE_MEMORY_ITEMS, createChapterFiveMemories, readChapterFiveDetail,
} from '../dist/chapter-five-memories.js';
import { MEMORY_BRANCHES, STAGES, inspectObject } from '../dist/chapter-five-story.js';
import { createState, commitLine, lineOf, tickStory, beginEnding } from '../dist/chapter-five-state.js';
import { ROOMS, getGeometry } from '../dist/chapter-five-geometry.js';
import { GROUPS, ICONS } from '../dist/memories-data.js';

const listeners = new Map();
const documentListeners = new Map();
globalThis.window = {
  addEventListener(type, handler) {
    const handlers = listeners.get(type) || new Set();
    handlers.add(handler);
    listeners.set(type, handlers);
  },
  removeEventListener(type, handler) { listeners.get(type)?.delete(handler); },
};
globalThis.document = {
  hidden: false,
  addEventListener(type, handler) {
    const handlers = documentListeners.get(type) || new Set();
    handlers.add(handler);
    documentListeners.set(type, handlers);
  },
  removeEventListener(type, handler) { documentListeners.get(type)?.delete(handler); },
};

const instances = [];
let passed = 0;
let inspectedEvidenceCount = 0;
let storyEvidenceCount = 0;
const check = (name, run) => {
  run();
  passed++;
  console.log('PASS ' + name);
};
const factKey = (id, branch) => 'dust.memory.evidence.v1.' + encodeURIComponent(JSON.stringify([id, branch]));

function storage() {
  const records = new Map();
  return {
    records,
    get length() { return records.size; },
    key(index) { return [...records.keys()][index] ?? null; },
    getItem(key) { return records.get(key) ?? null; },
    setItem(key, value) { records.set(key, String(value)); },
  };
}

function page(store, options = {}) {
  const unlocked = new Set();
  const api = { unlock(id) { unlocked.add(id); }, refresh() {} };
  const instance = createChapterFiveMemories({ api, branches: MEMORY_BRANCHES, storage: store, ...options });
  instances.push(instance);
  return { ...instance, unlocked };
}

function dispatch(type, event = {}) {
  for (const handler of listeners.get(type) || []) handler(event);
}

function assertEvidence(memory, detailPage) {
  assert.ok(Object.hasOwn(MEMORY_BRANCHES, memory.id), memory.id);
  assert.ok(MEMORY_BRANCHES[memory.id].includes(memory.branch), memory.id + '/' + memory.branch);
  detailPage.record(memory.id, memory.branch);
  const detail = detailPage.detail(memory.id);
  assert.ok(detail?.description.trim(), memory.id + ' description');
  assert.ok(detail?.encounter.trim(), memory.id + ' encounter');
  assert.ok(detail.signature.split('|').includes(memory.branch));
}

try {
  check('the shared book has 80 unique items, including exactly 20 fifth-chapter items', () => {
    const items = GROUPS.flatMap(group => group.items);
    assert.equal(items.length, 80);
    assert.equal(new Set(items.map(item => item.id)).size, 80);
    assert.equal(FIVE_MEMORY_ITEMS.length, 20);
    assert.equal(Object.keys(MEMORY_BRANCHES).length, 20);
    assert.deepEqual(new Set(FIVE_MEMORY_ITEMS.map(item => item.id)), new Set(Object.keys(MEMORY_BRANCHES)));
    for (const item of FIVE_MEMORY_ITEMS) {
      assert.ok(items.some(shared => shared.id === item.id));
      assert.ok(item.name && item.line && item.how);
      assert.equal(ICONS[item.id].length, 16, item.id);
      assert.ok(ICONS[item.id].every(row => row.length === 16), item.id);
    }
  });

  check('all actual story-line evidence resolves to a registered branch and a detail', () => {
    const seenIds = new Set();
    const book = page(null);
    for (const stage of STAGES) {
      for (const event of stage.events) {
        for (const line of event.lines) {
          if (!line.memory) continue;
          assertEvidence(line.memory, book);
          assert.ok(['seen', 'heard'].includes(line.memory.mode));
          if (line.memory.branch === 'heard') assert.equal(line.memory.mode, 'heard');
          seenIds.add(line.memory.id);
          storyEvidenceCount++;
        }
      }
    }
    assert.equal(seenIds.size, 19);
    assert.equal(seenIds.has('ch5.long-day'), false);
  });

  check('actual object inspections throughout every period emit only describable result branches', () => {
    const book = page(null);
    const inspectionBranches = new Set();
    for (const stage of STAGES) {
      const state = createState(stage.id);
      const inspectCurrentState = () => {
        const rooms = Object.values(ROOMS).filter(room => room.region === stage.region);
        for (const room of rooms) {
          for (const target of getGeometry(room.id, state).targets) {
            const result = inspectObject(stage.id, room.id, target.id, state.flags);
            if (!result?.memory) continue;
            assert.ok(result.text.trim());
            assert.equal(result.memory.branch, 'aftermath');
            assertEvidence(result.memory, book);
            inspectionBranches.add(result.memory.id + '/' + result.memory.branch);
            inspectedEvidenceCount++;
          }
        }
      };
      inspectCurrentState();
      while (lineOf(state)) {
        commitLine(state);
        inspectCurrentState();
      }
    }
    const expected = Object.entries(MEMORY_BRANCHES)
      .filter(([, branches]) => branches.includes('aftermath'))
      .map(([id]) => id + '/aftermath');
    assert.deepEqual(inspectionBranches, new Set(expected));
  });

  check('the twentieth item corresponds to a real final-support confirmation', () => {
    const state = createState('5-24');
    tickStory(state, 600);
    assert.equal(beginEnding(state), false);
    const support = getGeometry('NR', state).surfaces[0];
    state.dust = { x: support.x1, y: support.y - 2, support: support.id, offset: 0 };
    assert.equal(beginEnding(state), true);
    assert.equal(state.completed, true);
    const book = page(null);
    assertEvidence({ id: 'ch5.long-day', branch: 'closing' }, book);
    assert.equal(book.record('ch5.long-day', 'seen'), false);
  });

  check('every legal branch can describe itself without borrowing a witnessed branch', () => {
    for (const [id, branches] of Object.entries(MEMORY_BRANCHES)) {
      for (const branch of branches) {
        const store = storage();
        const book = page(store);
        assert.equal(book.detail(id), null);
        assert.equal(book.record(id, branch), true);
        assert.deepEqual(book.evidence(), { [id]: [branch] });
        assert.equal(book.detail(id).signature, branch);
        assert.equal(readChapterFiveDetail(id, store).signature, branch);
        assert.ok(book.detail(id).description.trim());
        assert.ok(book.detail(id).encounter.trim());
        assert.equal(book.record(id, branch), false);
        assert.equal(store.length, 1);
      }
    }
  });

  check('result-only details describe present objects and do not claim unseen actions or speech', () => {
    const cases = [
      ['borrowed-again', '方凳', ['再次借凳', '看见再次']],
      ['door-marks', '铅笔线', ['经过门边']],
      ['usual-place', '台下柜', ['我拿惯了', '听见商量']],
      ['sheet-corners', '床单', ['两双手', '鼓起', '看两人叠']],
      ['old-box', '旧纸', ['看见开盒', '被拉出来']],
      ['pale-wall', '压痕', ['看见搬']],
      ['car-on-shelf', '书架', ['看见安放']],
      ['cup-home', '早饭桌', ['看见工作杯返家']],
      ['familiar-knock', '边缘', ['两声敲门', '听见邻居']],
      ['cup-nearer', '杯底', ['看见挪杯']],
      ['open-box', '盒口', ['看见安放木车']],
    ];
    for (const [name, presentObject, absentActions] of cases) {
      const book = page(null);
      const id = 'ch5.' + name;
      book.record(id, 'aftermath');
      const detail = book.detail(id);
      const text = detail.description + detail.encounter;
      assert.ok(text.includes(presentObject), id);
      assert.ok(!text.includes('看见') && !text.includes('听见'), id);
      for (const absent of absentActions) assert.ok(!text.includes(absent), id + '/' + absent);
    }
  });

  check('hearing a conversation does not manufacture seeing repair or handover movements', () => {
    const cases = [
      ['two-hands', '工具不齐', ['一人扶住', '轴端压回']],
      ['work-page', '结果记在这里', ['纸页转近', '看见主人']],
      ['porridge', '先吃吧', ['手机扣回', '看见一家人']],
      ['familiar-knock', '两声敲门', ['看到', '看见']],
    ];
    for (const [name, actualSound, unseenActions] of cases) {
      const book = page(null);
      const id = 'ch5.' + name;
      book.record(id, 'heard');
      const detail = book.detail(id);
      const text = detail.description + detail.encounter;
      assert.ok(text.includes(actualSound), id);
      for (const action of unseenActions) assert.ok(!text.includes(action), id + '/' + action);
    }
  });

  check('later witnessing adds its action while retaining the earlier inspected result', () => {
    const book = page(storage());
    book.record('ch5.sheet-corners', 'aftermath');
    const before = book.detail('ch5.sheet-corners');
    assert.ok(!before.description.includes('两双手'));
    book.record('ch5.sheet-corners', 'seen');
    assert.deepEqual(book.evidence()['ch5.sheet-corners'], ['aftermath', 'seen']);
    assert.equal(book.detail('ch5.sheet-corners').signature, 'aftermath|seen');
    assert.ok(book.detail('ch5.sheet-corners').description.includes('两双手'));
    assert.ok(book.detail('ch5.sheet-corners').encounter.includes('收好的床单'));
  });

  check('independent pages merge branches and earlier chapter pages can read the shared facts', () => {
    const store = storage();
    const first = page(store);
    const second = page(store);
    first.record('ch5.open-box', 'aftermath');
    second.record('ch5.open-box', 'seen');
    dispatch('storage', { key: factKey('ch5.open-box', 'seen') });
    assert.deepEqual(first.evidence()['ch5.open-box'], ['aftermath', 'seen']);
    assert.deepEqual(second.evidence()['ch5.open-box'], ['aftermath', 'seen']);
    assert.equal(readChapterFiveDetail('ch5.open-box', store).signature, 'aftermath|seen');
    assert.equal(store.length, 2);
  });

  check('evidence survives interruption between fact storage and the shared-book unlock', () => {
    const store = storage();
    const interrupted = page(store, { api: { unlock() { throw Error('interrupted after evidence'); } } });
    assert.throws(() => interrupted.record('ch5.cup-home', 'aftermath'), /interrupted/);
    assert.ok(Number(store.getItem(factKey('ch5.cup-home', 'aftermath'))) > 0);
    const reopened = page(store);
    assert.ok(reopened.unlocked.has('ch5.cup-home'));
    assert.deepEqual(reopened.evidence(), { 'ch5.cup-home': ['aftermath'] });
  });

  check('unknown chapters, prototype properties, malformed pairs and invalid timestamps do not unlock', () => {
    const store = storage();
    const prefix = 'dust.memory.evidence.v1.';
    store.setItem(prefix + '%broken', '1');
    store.setItem(prefix + encodeURIComponent('{}'), '1');
    store.setItem(prefix + encodeURIComponent('["ch5.open-box"]'), '1');
    store.setItem(factKey('ch5.open-box', 'invented'), '1');
    store.setItem(factKey('ch5.open-box', 'seen'), '-1');
    store.setItem(factKey('ch5.two-hands', 'heard'), 'NaN');
    store.setItem(factKey('ch5.work-page', 'heard'), 'Infinity');
    store.setItem(factKey('ch5.porridge', 'heard'), '0');
    store.setItem(factKey('origin', 'seen'), '1');
    store.setItem(factKey('__proto__', 'seen'), '1');
    store.setItem(factKey('ch5.open-box', 'aftermath'), '1');
    const book = page(store);
    assert.deepEqual(book.evidence(), { 'ch5.open-box': ['aftermath'] });
    assert.deepEqual([...book.unlocked], ['ch5.open-box']);
    assert.equal(book.record('origin', 'seen'), false);
    assert.equal(book.record('ch5.open-box', 'invented'), false);
    assert.equal(book.record('__proto__', 'seen'), false);
    assert.equal(book.record('constructor', 'seen'), false);
  });

  check('restored chapter evidence filters unknown values and persists each accepted fact separately', () => {
    const store = storage();
    const book = page(store);
    book.sync({
      'ch5.sheet-corners': ['aftermath', 'invented', null, 1],
      'ch5.small-hand': ['seen'],
      'ch5.open-box': 'seen',
      'origin': ['seen'],
    });
    assert.deepEqual(book.evidence(), {
      'ch5.sheet-corners': ['aftermath'], 'ch5.small-hand': ['seen'],
    });
    assert.equal(store.length, 2);
    const firstTime = store.getItem(factKey('ch5.sheet-corners', 'aftermath'));
    book.sync();
    assert.equal(store.getItem(factKey('ch5.sheet-corners', 'aftermath')), firstTime);
  });

  check('blocked storage preserves current-page evidence and details', () => {
    const blocked = {
      get length() { throw Error('blocked'); },
      getItem() { throw Error('blocked'); },
      setItem() { throw Error('blocked'); },
    };
    const book = page(blocked);
    assert.equal(book.record('ch5.door-marks', 'aftermath'), true);
    assert.ok(book.detail('ch5.door-marks').description.includes('铅笔线'));
    assert.ok(book.unlocked.has('ch5.door-marks'));
  });

  check('preview evidence uses the supplied context without changing production storage', () => {
    const production = storage();
    globalThis.localStorage = production;
    const preview = page(null);
    preview.record('ch5.long-day', 'closing');
    assert.equal(production.length, 0);
    assert.equal(readChapterFiveDetail('ch5.long-day'), null);
    assert.equal(preview.detail('ch5.long-day').signature, 'closing');
  });

  check('unknown branch configuration cannot bypass registered details', () => {
    const book = page(storage(), { branches: {
      'ch5.open-box': ['invented'], 'origin': ['seen'], 'ch5.long-day': ['closing'],
    } });
    assert.equal(book.record('ch5.open-box', 'invented'), false);
    assert.equal(book.record('ch5.open-box', 'seen'), false);
    assert.equal(book.record('origin', 'seen'), false);
    assert.equal(book.record('ch5.long-day', 'closing'), true);
  });
} finally {
  for (const instance of instances) instance.dispose();
  for (const handlers of listeners.values()) assert.equal(handlers.size, 0);
  for (const handlers of documentListeners.values()) assert.equal(handlers.size, 0);
}

console.log(JSON.stringify({ passed, failed: 0, storyEvidenceCount, inspectedEvidenceCount }));
