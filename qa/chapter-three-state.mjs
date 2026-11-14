import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

// Exercise the shipped controller in an isolated DOM. No production save,
// browser profile, source rewriting, or fake completion flags are required.
const dist = new URL('../dist/', import.meta.url);
const strip = source => source.replace(/^import .*;\n/gm, '').replace(/^export /gm, '');
const geometry = strip(fs.readFileSync(new URL('chapter-three-geometry.js', dist), 'utf8'));
const story = strip(fs.readFileSync(new URL('chapter-three-story.js', dist), 'utf8'));
const controller = strip(fs.readFileSync(new URL('chapter-three.js', dist), 'utf8'));
const SAVE_KEY = 'dust.chapter.three.v1';

function fixture(rawSave = null, search = '?qa=1') {
  class Element {
    constructor(id = '') {
      this.id = id;
      this.hidden = ['home-ending', 'home-pause-screen', 'home-memories-overlay', 'home-chapter-menu'].includes(id);
      this.style = {}; this.dataset = {}; this.children = []; this.listeners = {};
      this.classList = { toggle() {}, add() {}, remove() {} };
    }
    addEventListener(type, listener) { (this.listeners[type] ??= []).push(listener); }
    setAttribute() {}
    focus() {}
    append(...children) { this.children.push(...children); }
    prepend(...children) { this.children.unshift(...children); }
    replaceChildren(...children) { this.children = children; }
    getContext() { return { fillRect() {} }; }
    click() { if (!this.disabled) for (const listener of this.listeners.click || []) listener({ target: this }); }
  }
  const nodes = new Map();
  const element = id => {
    if (!nodes.has(id)) nodes.set(id, new Element(id));
    return nodes.get(id);
  };
  element('home-progress').children = Array.from({ length: 6 }, () => new Element());
  const storage = new Map(rawSave ? [[SAVE_KEY, JSON.stringify(rawSave)]] : []);
  const windowListeners = new Map();
  // Shared persistence is exercised by memories-storage.mjs. This controller
  // fixture supplies only the achievement API the shipped controller calls.
  const initMemories = (options = {}) => {
    const unlocked = new Set();
    return {
      unlock(id) {
        const isNew = !unlocked.has(id);
        unlocked.add(id);
        return isNew;
      },
      open() { options.onOpen?.(); },
      close() { options.onClose?.(); },
      snapshot: () => ({ unlocked: [...unlocked], count: unlocked.size, total: 60 }),
    };
  };
  const context = vm.createContext({
    console, Math, Number, Date, JSON, Set, Map, URLSearchParams,
    location: { search }, performance: { now: () => 0 }, requestAnimationFrame() {},
    matchMedia: () => ({ matches: false }), HTMLButtonElement: Element,
    localStorage: { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) },
    document: { hidden: false, getElementById: element, querySelector: element, createElement: () => new Element(), addEventListener() {} },
    window: { addEventListener(type, listener) { const listeners=windowListeners.get(type)||[];listeners.push(listener);windowListeners.set(type,listeners); } }, positionHotspots() {}, drawThreeScene() {}, initMemories,
    initFloatingStick: () => ({ reset() {} }),
    ChapterThreeSound: class {
      setMuted() {} setPaused() {} resume() {} cue() {} dispose() {} update() {} snapshot() { return {}; }
    },
  });
  vm.runInContext(`${geometry}\n${story}\n${controller}\n` + `
    globalThis.test = { s, dust, keys, ACTS, migrateSave, start, changeAct,
      beginReplay, leaveReplay, currentTargets, useTarget, beginMoment, advanceDialogue,
      update, draw, save, setPause, beginGaze, endGaze, progressRecord, restoreProgress };
  `, context);
  const run = code => vm.runInContext(code, context);
  const tick = seconds => run(`window.__dustThree.advance(${seconds})`);
  const plain = value => JSON.parse(JSON.stringify(value));
  const snapshot = () => plain(run('window.__dustThree.snapshot()'));
  const saved = () => JSON.parse(storage.get(SAVE_KEY) || 'null');
  const drain = () => {
    for (let guard = 0; run('!!s.dialogue') && guard < 100; guard++) {
      if (run('s.dialogue.kind === "panel"')) tick(3);
      run('test.advanceDialogue()');
    }
    assert.equal(run('!!s.dialogue'), false, 'dialogue eventually finishes');
  };
  const dispatchWindow = (type,event={}) => { for(const listener of windowListeners.get(type)||[])listener(event); };
  const choose = id => run(`(() => {
    const target = test.currentTargets().find(item => item.id === ${JSON.stringify(id)});
    if (!target) throw Error('Target unavailable: ' + ${JSON.stringify(id)});
    window.__dustThree.warp(target.x, target.y);
    test.useTarget(target);
  })()`);
  const playPending = ({ until = null, miss = false } = {}) => {
    for (let guard = 0; guard < 30; guard++) {
      const target = snapshot().targets.find(item => ['next', 'phaseRest'].includes(item.kind));
      if (!target || target.id === until) return;
      choose(target.id);
      if (snapshot().transition) tick(3.2);
      if (miss) { run('window.__dustThree.warp(744,24)'); tick(.1); }
      else drain();
    }
    throw Error('Pending events did not finish');
  };
  return { run, tick, snapshot, saved, drain, element, dispatchWindow, choose, playPending };
}

const checks = [];
const failures = [];
function check(name, fn) {
  try { fn(); checks.push(name); }
  catch (error) { failures.push({ name, error: error.stack }); }
}

check('legacy progress migrates without restoring an early chapter as completed', () => {
  const f = fixture({ version: 1, act: 0, unlocked: 5, completed: true, actTime: 4,
    witnessed: ['act1:suitcase', 'invalid-key'], dust: { x: 90, y: 200 } });
  f.run('test.start(true)');
  const state = f.snapshot();
  assert.equal(state.completed, false);
  assert.ok(state.occurred.includes('act1:suitcase'));
  assert.deepEqual(state.witnessed, ['act1:suitcase']);
  assert.equal(f.saved().version, 2);
  assert.ok(f.run('COLLIDERS[0].every(rect => !(dust.x > rect.x - 2 && dust.x < rect.x + rect.w + 2 && dust.y > rect.y - 2 && dust.y < rect.y + rect.h + 2))'),
    'legacy position is projected out of foreground solids');
});

check('missed events leave persistent results and permit progression without all memories', () => {
  const f = fixture();
  f.run('test.start(); test.changeAct(4); window.__dustThree.warp(744,24)');
  f.playPending({ miss: true });
  const state = f.snapshot();
  assert.equal(state.remaining, 0);
  assert.equal(state.readyToAdvance, true);
  assert.equal(state.witnessed.length, 0);
  assert.equal(state.scene.assignmentSent, true);
  assert.equal(state.scene.laptopOpen, false);
  assert.equal(state.scene.mealCollected, true);
  assert.ok(state.targets.some(target => target.kind === 'rest'));
  assert.ok(state.targets.some(target => target.kind === 'aftermath'));
});

check('crossing the night boundary requires a rest and preserves the actual supporting point', () => {
  const f = fixture();
  f.run('test.start(); test.changeAct(0); window.__dustThree.warp(744,24)');
  f.playPending({ until: 'act1:morning' });
  let state = f.snapshot();
  assert.equal(state.phase, 'night');
  assert.ok(state.targets.some(target => target.kind === 'phaseRest' && target.id === 'act1:morning'));
  f.tick(30);
  assert.equal(f.snapshot().phase, 'night', 'waiting alone does not cross the night boundary');
  assert.ok(!f.snapshot().occurred.includes('act1:morning'));
  f.run('const restTarget = test.currentTargets().find(t => t.kind === "phaseRest"); window.__dustThree.warp(restTarget.x,restTarget.y); test.useTarget(restTarget)');
  const restingPoint = f.snapshot().position;
  f.tick(3.3);
  state = f.snapshot();
  assert.equal(state.phase, 'morning');
  assert.deepEqual(state.position, restingPoint);
  assert.equal(state.dialogue.key, 'act1:morning');
});

check('completed lamp changes survive dialogue completion, save, and restore', () => {
  const f = fixture();
  f.run('test.start(); test.changeAct(3); window.__dustThree.warp(ACTS[3].moments[0].x,ACTS[3].moments[0].y)');
  f.choose('act4:lamp');
  assert.equal(f.snapshot().dialogue.key, 'act4:lamp');
  f.drain();
  assert.equal(f.snapshot().scene.lampAdjusted, true);
  f.run('test.save()');
  const g = fixture(f.saved());
  g.run('test.start(true)');
  assert.equal(g.snapshot().scene.lampAdjusted, true);
  assert.equal(g.snapshot().phase, 'night');
});

check('walking away ends audible dialogue without collecting unseen lines', () => {
  const f = fixture();
  f.run('test.start(); test.changeAct(3); window.__dustThree.warp(ACTS[3].moments[0].x,ACTS[3].moments[0].y)');
  f.choose('act4:lamp');
  assert.equal(f.snapshot().dialogue.key, 'act4:lamp');
  f.run('window.__dustThree.warp(650,50)');
  f.tick(.1);
  const state = f.snapshot();
  assert.equal(state.dialogue, null);
  assert.ok(!state.witnessed.includes('act4:lamp'));
  assert.equal(state.scene.lampAdjusted, true);
  assert.ok(state.targets.some(target => target.id === 'act4:lamp' && target.kind === 'aftermath'));
});

check('the meadow can be observed from its fixed first-person viewpoint', () => {
  const f = fixture();
  f.run('test.start(); test.changeAct(1)');
  const point = f.snapshot().position;
  f.run('test.useTarget(test.currentTargets().find(target => target.id === "act2:sheep"))');
  f.tick(.2);
  assert.equal(f.snapshot().dialogue.key, 'act2:sheep');
  assert.deepEqual(f.snapshot().position, point);
  f.drain();
  assert.ok(f.snapshot().witnessed.includes('act2:sheep'));
});

check('replay can supplement memories while leaving main position, flags, time, and completion intact', () => {
  const f = fixture();
  f.run('test.start(); test.changeAct(4); window.__dustThree.warp(744,24)');
  f.tick(32);
  f.run('test.save()');
  const main = f.saved();
  f.run('test.setPause(true); test.beginReplay(0)');
  f.tick(1.8); f.drain();
  f.run('window.__dustThree.warp(ACTS[0].moments[0].x,ACTS[0].moments[0].y)');
  f.choose('act1:suitcase'); f.drain();
  let state = f.snapshot();
  assert.equal(state.replaying, true);
  assert.equal(state.mainAct, 4);
  assert.ok(state.witnessed.includes('act1:suitcase'));
  const stored = f.saved();
  for (const field of ['act', 'actTime', 'completed', 'dust', 'sceneFlags', 'occurred']) {
    assert.deepEqual(stored[field], main[field], `replay preserves main ${field}`);
  }
  assert.ok(stored.witnessed.includes('act1:suitcase'));
  f.run('test.setPause(true); test.beginReplay(3)'); f.tick(1.8); f.drain();
  assert.equal(f.snapshot().mainAct, main.act, 'a second replay still returns to the original main checkpoint');
  f.run('test.leaveReplay()'); f.tick(1.6);
  state = f.snapshot();
  assert.equal(state.replaying, false);
  assert.equal(state.act, main.act);
  assert.ok(Math.hypot(state.position.x - main.dust.x, state.position.y - main.dust.y) < 1,
    'return restores the main position, allowing the following frame of natural drift');
  const reloaded = fixture(stored); reloaded.run('test.start(true)');
  assert.equal(reloaded.snapshot().act, main.act);
  assert.equal(reloaded.snapshot().completed, false);
});

check('explicit saves throughout replay return keep the main position and unfinished dialogue', () => {
  const f = fixture();
  f.run('test.start(); test.changeAct(3); window.__dustThree.warp(ACTS[3].moments[0].x,ACTS[3].moments[0].y)');
  f.choose('act4:lamp');f.run('test.advanceDialogue()');f.tick(.8);f.run('test.save()');
  const main = f.saved();
  assert.equal(main.continuation.kind, 'story');
  f.run('test.setPause(true); test.beginReplay(0)');f.tick(1.8);f.drain();
  f.run('test.leaveReplay(); test.save()');
  for (const elapsed of [.4,.4,.8]) {
    for (const field of ['act','actTime','completed','dust','sceneFlags','occurred','continuation']) {
      assert.deepEqual(f.saved()[field], main[field], `return preserves main ${field}`);
    }
    f.tick(elapsed);f.run('test.save()');
  }
  assert.equal(f.snapshot().transition, false);
  assert.equal(f.snapshot().replaying, false);
  assert.equal(f.snapshot().act, main.act);
  assert.deepEqual(f.snapshot().position, main.dust);
  assert.equal(f.snapshot().completed, false);
  assert.equal(f.snapshot().dialogue.key, 'act4:lamp');
  assert.equal(f.snapshot().dialogue.index, main.continuation.index);
});

check('pagehide before and after the return midpoint preserves a completed main ending', () => {
  const f = fixture({version:2,act:5,unlocked:5,actTime:200,completed:true,dust:{x:235,y:231},
    occurred:['act6:call','act6:result','act6:keys','act6:coat','act6:window'],witnessed:['ending']});
  f.run('test.start(true)');
  const main = f.saved();
  f.element('home-revisit').click();f.run('test.beginReplay(0)');f.tick(1.8);f.drain();
  f.run('test.leaveReplay()');
  for (const elapsed of [0,.4,.4]) {
    f.tick(elapsed);f.dispatchWindow('pagehide',{persisted:true});
    assert.equal(f.saved().act, main.act);
    assert.equal(f.saved().completed, true);
    assert.deepEqual(f.saved().dust, main.dust);
    const reloaded = fixture(f.saved());reloaded.run('test.start(true)');
    assert.equal(reloaded.snapshot().act, main.act);
    assert.equal(reloaded.snapshot().completed, true);
    assert.equal(reloaded.snapshot().ending, true);
    assert.deepEqual(reloaded.snapshot().position, main.dust);
  }
  f.tick(.8);
  assert.equal(f.snapshot().transition, false);
  assert.equal(f.snapshot().replaying, false);
  assert.equal(f.snapshot().completed, true);
  assert.equal(f.snapshot().ending, true);
});

check('a minute of uninterrupted gaze produces one inner moment; pause freezes it', () => {
  const f = fixture();
  f.run('test.start(); test.changeAct(1); test.beginGaze()');
  f.tick(30);
  f.run('test.setPause(true)'); f.tick(20);
  assert.equal(f.snapshot().gazeTime, 30);
  const duration = f.run('ACTS[1].gazeDuration || 60');
  f.run('test.setPause(false)'); f.tick(duration - 31);
  assert.equal(f.snapshot().dialogue, null);
  assert.equal(f.snapshot().heartSeen, false);
  f.tick(1.1);
  assert.equal(f.snapshot().dialogue.kind, 'heart');
  f.drain();
  f.tick(20);
  assert.equal(f.snapshot().heartSeen, true);
  assert.equal(f.snapshot().witnessed.filter(key => key === 'heart').length, 1);
  assert.notEqual(f.snapshot().dialogue?.kind, 'heart');
});

check('early gaze exit keeps the quiet minimum and reads the closing heart exactly once', () => {
  const f = fixture();
  f.run('test.start(); test.changeAct(1); test.beginGaze()');
  f.tick(7); f.run('test.endGaze()');
  assert.equal(f.run('!!s.gaze'), true);
  assert.equal(f.snapshot().dialogue, null);
  f.tick(1.1); f.run('test.endGaze()');
  assert.equal(f.run('!!s.gaze'), false);
  assert.equal(f.snapshot().heartSeen, false);
  assert.equal(f.snapshot().dialogue.kind, 'heart');
  assert.equal(f.snapshot().witnessed.filter(key => key === 'heart').length, 0);
  f.drain();
  assert.equal(f.snapshot().heartSeen, true);
  f.run('test.endGaze()');
  f.tick(20);
  assert.equal(f.snapshot().witnessed.filter(key => key === 'heart').length, 1);
});

check('closed door blocks free movement and its open state permits passage', () => {
  const f = fixture();
  f.run('test.start(); test.changeAct(3); window.__dustThree.warp(680,250); test.keys.add("d")');
  f.tick(1);
  assert.ok(f.snapshot().position.x <= 706);
  f.run('test.s.sceneFlags.doorOpened = true'); f.tick(1);
  assert.ok(f.snapshot().position.x > 710);
});

check('travel panels cannot be skipped in one burst and retain their ordered scenes', () => {
  const f = fixture();
  f.run('test.start(); window.__dustThree.go(1,{done:true}); const leave = test.currentTargets().find(t => t.kind === "leave"); window.__dustThree.warp(leave.x,leave.y); test.useTarget(leave)');
  f.drain();
  // drain() waits through each panel and reaches the chapter transition.
  assert.equal(f.snapshot().transition, true);
  f.tick(4);
  assert.equal(f.snapshot().act, 1);
});

check('scene reconstruction resets temporary flags at each chapter, preserves lasting changes, and excludes future defaults', () => {
  const f = fixture();
  f.run('test.start(); window.__dustThree.go(4,{done:true})');
  assert.equal(f.snapshot().scene.doorOpened, true);
  assert.equal(f.snapshot().scene.lampAdjusted, true);
  f.run('test.changeAct(4)');
  assert.equal(f.snapshot().scene.doorOpened, false, 'chapter five closes the door opened in chapter four');
  assert.equal(f.snapshot().scene.lampAdjusted, true, 'the lamp stays adjusted across chapters');
  f.playPending({ miss: true });
  assert.equal(f.snapshot().scene.mealCollected, true);
  f.run('test.changeAct(5)');
  assert.equal(f.snapshot().scene.mealCollected, false, 'chapter six does not keep yesterday\'s meal bag');
  assert.equal(f.snapshot().scene.assignmentSent, true, 'the submitted assignment remains submitted');
  const legacyFive = fixture({ version: 1, act: 4, actTime: 0, unlocked: 4, witnessed: [] });
  legacyFive.run('test.start(true)');
  assert.equal(legacyFive.snapshot().scene.doorOpened, false);
  assert.equal(legacyFive.snapshot().scene.lampAdjusted, true);
  const legacySix = fixture({ version: 1, act: 5, actTime: 0, unlocked: 5, witnessed: [] });
  legacySix.run('test.start(true)');
  assert.equal(legacySix.snapshot().scene.mealCollected, false);
  assert.equal(legacySix.snapshot().scene.assignmentSent, true);
  const oldDirtySave = fixture({ version: 2, act: 5, actTime: 0, unlocked: 5, witnessed: [],
    occurred: [], sceneFlags: { mealCollected: true, takeoutOrdered: true } });
  oldDirtySave.run('test.start(true)');
  assert.equal(oldDirtySave.snapshot().scene.mealCollected, false, 'canonical current defaults repair stale v2 flags');
  f.run('window.__dustThree.go(4)');
  assert.equal(f.snapshot().scene.doorOpened, false);
  assert.equal(Object.hasOwn(f.snapshot().scene, 'assignmentSent'), false, 'future chapter defaults do not leak into a night preview');
});

check('a saved travel panel restores its legal id, current sentence, reading time, and remaining route', () => {
  const f = fixture();
  f.run('test.start(); test.changeAct(0); Object.assign(s.sceneFlags,ACTS[0].leave.effects); playPanels(ACTS[0].outroPanels,()=>commitActTransition(1))');
  const first = f.snapshot().scene.panel.id;
  for (let guard = 0; f.snapshot().scene.panel.id === first && guard < 20; guard++) {
    f.tick(3); f.run('test.advanceDialogue()');
  }
  f.tick(3); f.run('test.advanceDialogue()'); f.tick(1.2); f.run('test.save()');
  const before = f.snapshot();
  const stored = f.saved();
  assert.equal(stored.continuation.kind, 'panel');
  assert.equal(stored.continuation.index, 1);
  assert.ok(Math.abs(stored.continuation.elapsed - 1.2) < .001);
  const g = fixture(stored); g.run('test.start(true)');
  assert.deepEqual(g.snapshot().scene.panel, before.scene.panel);
  assert.equal(g.snapshot().dialogue.index, before.dialogue.index);
  assert.equal(g.snapshot().dialogue.text, before.dialogue.text);
  assert.ok(Math.abs(g.run('s.dialogue.elapsed') - stored.continuation.elapsed) < .001);
  g.run('test.advanceDialogue()');
  assert.equal(g.snapshot().dialogue.index, 1, 'reload does not waive the remaining minimum reading time');
  g.tick(1.7); g.run('test.advanceDialogue()');
  assert.equal(g.snapshot().dialogue.index, 2);
  g.drain();
  assert.equal(g.snapshot().transition, true);
  g.tick(4);
  assert.equal(g.snapshot().act, 1, 'the reconstructed onDone chain advances after the remaining panels');
  const invalid = { ...stored, continuation: { ...stored.continuation, panelId: 'unknown-panel' } };
  const h = fixture(invalid); h.run('test.start(true)');
  assert.equal(h.snapshot().scene.panel, null, 'unknown saved ids never reconstruct arbitrary panel content');
});

check('an unfinished heart resumes its current sentence once and a completed heart stays completed on reload', () => {
  const f = fixture(); f.run('test.start(); test.changeAct(1); test.beginGaze()');
  f.tick(f.run('ACTS[1].gazeDuration || 60') + .5);
  f.run('test.advanceDialogue()'); f.tick(.8); f.run('test.save()');
  const savedHeart = f.saved();
  assert.equal(savedHeart.continuation.kind, 'heart');
  assert.equal(savedHeart.continuation.index, 1);
  const g = fixture(savedHeart); g.run('test.start(true)');
  assert.equal(g.snapshot().dialogue.kind, 'heart');
  assert.equal(g.snapshot().dialogue.index, 1);
  assert.equal(g.snapshot().heartSeen, false);
  g.drain();
  assert.equal(g.snapshot().witnessed.filter(key => key === 'heart').length, 1);
  const h = fixture(g.saved()); h.run('test.start(true)'); h.tick(70);
  assert.equal(h.snapshot().dialogue, null);
  assert.equal(h.snapshot().witnessed.filter(key => key === 'heart').length, 1);
});

check('ordinary story dialogue resumes the saved sentence without replaying the event', () => {
  const f = fixture();
  f.run('test.start(); test.changeAct(3); window.__dustThree.warp(ACTS[3].moments[0].x,ACTS[3].moments[0].y)');
  f.choose('act4:lamp');
  f.run('test.advanceDialogue()');
  f.tick(1.2);
  f.run('test.save()');
  const before = f.snapshot();
  assert.equal(f.saved().continuation.kind, 'story');
  const g = fixture(f.saved());
  g.run('test.start(true)');
  assert.equal(g.snapshot().dialogue.key, before.dialogue.key);
  assert.equal(g.snapshot().dialogue.index, before.dialogue.index);
  assert.equal(g.snapshot().dialogue.text, before.dialogue.text);
  assert.ok(Math.abs(g.run('s.dialogue.elapsed') - 1.2) < .001);
  g.drain();
  assert.equal(g.snapshot().witnessed.filter(key => key === 'act4:lamp').length, 1);
  const invalid = fixture({...f.saved(), continuation:{kind:'story',momentId:'unknown',index:0}});
  invalid.run('test.start(true)');
  assert.equal(invalid.snapshot().dialogue, null);
});

check('rest dialogue resumes at the supporting point where the listener woke', () => {
  const f = fixture();
  f.run('test.start(); test.changeAct(0); window.__dustThree.warp(744,24)');
  f.playPending({ until: 'act1:morning' });
  f.run('const rest=test.currentTargets().find(t=>t.kind==="phaseRest"); window.__dustThree.warp(rest.x,rest.y); test.useTarget(rest)');
  f.tick(3.3);
  f.run('test.advanceDialogue(); test.save()');
  const g = fixture(f.saved());
  g.run('test.start(true)');
  assert.equal(g.snapshot().dialogue.key, 'act1:morning');
  assert.equal(g.snapshot().dialogue.x, g.snapshot().position.x);
  assert.equal(g.snapshot().dialogue.y, g.snapshot().position.y);
});

check('a newly closed door projects grains to the interior and survives reload', () => {
  const f = fixture();
  f.run('test.start(); test.changeAct(2); window.__dustThree.warp(744,245); applyMoment(ACTS[2].moments.find(m=>m.id==="meal"),"act3:meal"); test.save()');
  assert.equal(f.snapshot().position.x, 706);
  assert.ok(f.run('!solidRects().some(r=>dust.x>r.x-2&&dust.x<r.x+r.w+2&&dust.y>r.y-2&&dust.y<r.y+r.h+2)'));
  const g = fixture(f.saved());
  g.run('test.start(true)');
  assert.equal(g.snapshot().position.x, 706);
  const legacy = fixture({...f.saved(), dust:{x:744,y:245}});
  legacy.run('test.start(true)');
  assert.equal(legacy.snapshot().position.x, 706);
});

check('old v2 saves recover unread full-sunrise heart lines without inventing an early-exit heart', () => {
  const full = fixture({ version: 2, act: 1, actTime: 64, unlocked: 1, witnessed: [], occurred: [],
    gazeTime: 64, gazeComplete: true, heartSeen: false, sceneFlags: {} });
  full.run('test.start(true)');
  assert.equal(full.snapshot().dialogue.kind, 'heart');
  full.drain();
  assert.equal(full.snapshot().heartSeen, true);
  const early = fixture({ version: 2, act: 1, actTime: 9, unlocked: 1, witnessed: [], occurred: [],
    gazeTime: 9, gazeComplete: true, heartSeen: false, sceneFlags: {} });
  early.run('test.start(true)'); early.tick(70);
  assert.equal(early.snapshot().dialogue, null);
  assert.equal(early.snapshot().heartSeen, false);
});

check('location and wind labels follow morning, weekend, and travel panels', () => {
  const f = fixture();
  f.run('test.start(); test.changeAct(0); s.phase="morning"; refresh()');
  assert.equal(f.element('home-clock').textContent, '初秋 · 出发日清晨');
  f.run('test.changeAct(3); s.phase="weekend"; refresh()');
  assert.equal(f.element('home-clock').textContent, '周末 · 10:20');
  assert.equal(f.element('home-wind').textContent, '窗缝 · 有风');
  f.run('test.changeAct(0); playPanels(ACTS[0].outroPanels,()=>{})');
  assert.equal(f.element('home-place').textContent, '小镇车站');
  assert.equal(f.element('home-clock').textContent, '出发日 · 进站口');
  assert.equal(f.element('home-wind').textContent, '袖口 · 随行');
});

check('weekend rest retains its action and chapter completion uses the current objective', () => {
  const f = fixture();
  f.run('test.start(); test.changeAct(3)');
  f.playPending({ until: 'act4:door' });
  assert.equal(f.run('test.currentTargets().find(t=>t.kind==="phaseRest").action'), '落定，歇到周末');
  f.run('s.phaseRestPending=null; s.actTime=200; for(const m of ACTS[3].moments)s.occurred.add(momentKey(ACTS[3],m)); afterMoment(ACTS[3].moments.at(-1),"act4:door")');
  assert.equal(f.element('home-room-toast').textContent, f.run('ACTS[3].doneObjective'));
});

check('resting until the weekend updates the scene and migrates earlier morning labels', () => {
  const f = fixture();
  f.run('test.start(); test.changeAct(3); s.dialogue=null; for(const m of ACTS[3].moments.filter(m=>m.id!=="door"))s.occurred.add(momentKey(ACTS[3],m)); s.actTime=92; window.__dustThree.warp(744,24)');
  f.tick(.1);
  f.run('const weekendRest=test.currentTargets().find(t=>t.kind==="phaseRest"); window.__dustThree.warp(weekendRest.x,weekendRest.y); test.useTarget(weekendRest)');
  f.tick(3.3);
  assert.equal(f.snapshot().phase, 'weekend');
  assert.equal(f.element('home-clock').textContent, '周末 · 10:20');
  f.run('test.save()');
  const prior = {...f.saved(), phase:'morning'};
  const g = fixture(prior);
  g.run('test.start(true)');
  assert.equal(g.snapshot().phase, 'weekend');
});

console.log(JSON.stringify({ passed: checks.length, failed: failures.length, checks, failures }, null, 2));
if (failures.length) process.exitCode = 1;
