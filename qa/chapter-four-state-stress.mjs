// Normal browser entry points for multi-tab saves, replay and unavailable storage.
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import {
  createState, eventOf, commitLine, beginTransition, tickTransition,
} from '../dist/chapter-four-state.js';
import { getGeometry } from '../dist/chapter-four-geometry.js';

const BASE = process.env.BASE_URL || 'http://127.0.0.1:4250';
const CDP = process.env.CDP_URL || 'http://127.0.0.1:9452';
const output = process.env.QA_OUTPUT_DIR || fileURLToPath(new URL('./artifacts/ch4-multiround-20261115/state-stress/', import.meta.url));
const KEY = 'dust.chapter.four.v1';
await fs.mkdir(output, { recursive: true });
const report = { method: 'Fresh Chrome contexts, normal controls, QA clock advancement and legal checkpoint fixtures.', checks: [], errors: [] };
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

async function connect(url) {
  const socket = new WebSocket(url);
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
  const pending = new Map();
  let sequence = 0;
  socket.onmessage = event => {
    const message = JSON.parse(event.data);
    if (message.id) {
      const task = pending.get(message.id);
      if (!task) return;
      pending.delete(message.id);
      clearTimeout(task.timer);
      if (message.error) task.reject(Error(JSON.stringify(message.error)));
      else task.resolve(message.result);
    } else if (message.method === 'Runtime.exceptionThrown') {
      const detail = message.params.exceptionDetails;
      report.errors.push(detail.exception?.description || detail.text);
    }
  };
  return {
    close: () => socket.close(),
    call(method, params = {}) {
      return new Promise((resolve, reject) => {
        const id = ++sequence;
        const timer = setTimeout(() => { pending.delete(id); reject(Error('CDP timeout ' + method)); }, 20000);
        pending.set(id, { resolve, reject, timer });
        socket.send(JSON.stringify({ id, method, params }));
      });
    },
  };
}

const metadata = await (await fetch(CDP + '/json/version')).json();
const browser = await connect(metadata.webSocketDebuggerUrl);
const contexts = [];
const pages = [];
function check(name, passed, detail = null) { report.checks.push({ name, passed: !!passed, detail }); }

async function context() {
  const result = await browser.call('Target.createBrowserContext');
  contexts.push(result.browserContextId);
  return result.browserContextId;
}

async function page(browserContextId, { checkpoint = null, blocked = false, ignoreStorageEvents = false } = {}) {
  const { targetId } = await browser.call('Target.createTarget', { url: 'about:blank', browserContextId, newWindow: true });
  const info = (await (await fetch(CDP + '/json/list')).json()).find(item => item.id === targetId);
  const transport = await connect(info.webSocketDebuggerUrl);
  const item = {
    ...transport, targetId,
    async evaluate(expression) {
      const response = await transport.call('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
      if (response.exceptionDetails) throw Error(response.exceptionDetails.exception?.description || response.exceptionDetails.text);
      return response.result.value;
    },
    snapshot() { return item.evaluate('window.__dustFour.snapshot()'); },
    advance(seconds) { return item.evaluate(`window.__dustFour.advance(${seconds})`); },
  };
  pages.push(item);
  await item.call('Runtime.enable');
  await item.call('Page.enable');
  await item.call('Network.enable');
  await item.call('Network.setCacheDisabled', { cacheDisabled: true });
  await item.call('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await item.call('Emulation.setFocusEmulationEnabled', { enabled: true });
  if (checkpoint) await item.call('Page.addScriptToEvaluateOnNewDocument', {
    source: `localStorage.setItem(${JSON.stringify(KEY)}, ${JSON.stringify(JSON.stringify(checkpoint))});`,
  });
  if (blocked) await item.call('Page.addScriptToEvaluateOnNewDocument', {
    source: `Storage.prototype.getItem = function() { throw new DOMException('Blocked by browser settings', 'SecurityError'); };
      Storage.prototype.setItem = function() { throw new DOMException('Blocked by browser settings', 'SecurityError'); };`,
  });
  if (ignoreStorageEvents) await item.call('Page.addScriptToEvaluateOnNewDocument', {
    source: 'window.addEventListener("storage", event => event.stopImmediatePropagation());',
  });
  await item.call('Page.navigate', { url: BASE + '/chapter-four.html?qa=1' });
  for (let attempt = 0; attempt < 200; attempt++) {
    try { if (await item.evaluate('!!window.__dustFour')) return item; } catch {}
    await wait(50);
  }
  throw Error('Chapter did not initialize');
}

async function click(item, selector) {
  await item.call('Page.bringToFront');
  const point = await item.evaluate(`(() => {
    const node = document.querySelector(${JSON.stringify(selector)});
    if (!node || node.hidden || node.disabled) return null;
    node.scrollIntoView({ block: 'nearest' });
    const rect = node.getBoundingClientRect();
    return rect.width && rect.height ? { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 } : null;
  })()`);
  if (!point) throw Error('Control unavailable ' + selector);
  await item.call('Input.dispatchMouseEvent', { type: 'mousePressed', ...point, button: 'left', clickCount: 1 });
  await item.call('Input.dispatchMouseEvent', { type: 'mouseReleased', ...point, button: 'left', clickCount: 1 });
  await wait(50);
}

function finished(id) {
  const state = createState(id);
  while (eventOf(state)) commitLine(state);
  const surface = getGeometry(state.room, state).surfaces[0];
  state.dust = { x: surface.x1 + (surface.x2 - surface.x1) * .4, y: surface.y - 2, support: surface.id, offset: .4 };
  return state;
}

async function advanceToSpring(game) {
  await game.advance(100);
  await click(game, '[data-action="next-stage"]');
  await game.advance(2);
  await game.evaluate('window.__dustFour.save()');
}

try {
  const single = await page(await context());
  await click(single, '#start');
  await click(single, '#pause');
  await click(single, '#act-list button');
  check('从第四章暂停菜单重访会记入公共回望', await single.evaluate('window.__dustMemoriesInstance.snapshot().unlocked.includes("back")'), await single.snapshot());

  const sharedContext = await context();
  const older = await page(sharedContext, { ignoreStorageEvents: true });
  await click(older, '#start');
  await click(older, '#pause');
  const newer = await page(sharedContext);
  await click(newer, '#continue');
  await advanceToSpring(newer);
  const beforeClose = await newer.evaluate(`JSON.parse(localStorage.getItem(${JSON.stringify(KEY)}))`);
  check('屏蔽存储事件的旧页面在关闭前确实保留旧阶段', (await older.snapshot()).stageId === 'window', await older.snapshot());
  await browser.call('Target.closeTarget', { targetId: older.targetId });
  await wait(100);
  const afterClose = await newer.evaluate(`JSON.parse(localStorage.getItem(${JSON.stringify(KEY)}))`);
  check('关闭落后的旧页面不覆盖另一页面的新主线', beforeClose.stageId === 'spring' && afterClose.stageId === 'spring', { before: beforeClose, after: afterClose });

  const resumeContext = await context();
  const leader = await page(resumeContext);
  await click(leader, '#start');
  const waitingAtIntro = await page(resumeContext);
  await click(waitingAtIntro, '#sound');
  await advanceToSpring(leader);
  await click(waitingAtIntro, '#continue');
  check('停留在启程页后续读采用另一页最新存档', (await waitingAtIntro.snapshot()).stageId === 'spring', await waitingAtIntro.snapshot());
  check('启程页续读保留当前选择的静音', (await waitingAtIntro.snapshot()).muted === true, await waitingAtIntro.snapshot());

  const restartContext = await context();
  const fresh = await page(restartContext);
  await click(fresh, '#start');
  const former = await page(restartContext);
  await click(former, '#continue');
  await advanceToSpring(former);
  await click(fresh, '#pause');
  await click(fresh, '#restart');
  await click(fresh, '#restart-yes');
  const restarted = await fresh.evaluate(`JSON.parse(localStorage.getItem(${JSON.stringify(KEY)}))`);
  check('显式重新开始可以建立新的主线起点', restarted.stageId === 'window' && (await fresh.snapshot()).stageId === 'window', restarted);
  await browser.call('Target.closeTarget', { targetId: former.targetId });
  await wait(100);
  const afterRestartClose = await fresh.evaluate(`JSON.parse(localStorage.getItem(${JSON.stringify(KEY)}))`);
  check('重新开始后关闭旧页面不会恢复旧主线', afterRestartClose.stageId === 'window', afterRestartClose);

  for (const item of pages) { item.close(); await browser.call('Target.closeTarget', { targetId: item.targetId }).catch(() => {}); }
  for (const id of contexts.splice(0)) await browser.call('Target.disposeBrowserContext', { browserContextId: id }).catch(() => {});

  for (const phase of ['source', 'target']) {
    const fixture = finished('first-night');
    beginTransition(fixture, 'commute');
    tickTransition(fixture, phase === 'source' ? .1 : .6);
    const phaseContext = await context();
    const game = await page(phaseContext, { checkpoint: fixture });
    await click(game, '#continue');
    await click(game, '#pause');
    check(phase + '转场半段可暂停并保留合法提交阶段', (await game.snapshot()).transition?.phase === phase, await game.snapshot());
    await click(game, '#act-list button');
    await game.advance(1);
    const savedMain = await game.evaluate(`JSON.parse(localStorage.getItem(${JSON.stringify(KEY)}))`);
    check(phase + '转场中重访保存原主线阶段', savedMain.stageId === fixture.stageId && savedMain.transition.phase === phase, savedMain);
    await click(game, '#pause');
    await click(game, '#return-main');
    await game.advance(2);
    const restored = await game.snapshot();
    check(phase + '转场重访返回可完成原跨时', !restored.transition && restored.stageId === 'commute' && !restored.replay, restored);
    game.close();
    await browser.call('Target.closeTarget', { targetId: game.targetId }).catch(() => {});
    await browser.call('Target.disposeBrowserContext', { browserContextId: phaseContext }).catch(() => {});
  }

  const blocked = await page(await context(), { blocked: true });
  await click(blocked, '#start');
  await blocked.advance(100);
  await click(blocked, '[data-action="next-stage"]');
  await blocked.advance(2);
  check('浏览器禁止存储时仍可正常跨时', (await blocked.snapshot()).stageId === 'spring', await blocked.snapshot());
  await blocked.evaluate('window.__dustFour.target("schoolhall", "window")');
  await blocked.advance(10);
  check('浏览器禁止存储时当前页仍保留见证与详情', (await blocked.snapshot()).evidence['ch4.window-years']?.includes('aftermath') && await blocked.evaluate('window.__dustMemoriesInstance.snapshot().unlocked.includes("ch4.window-years")'), await blocked.snapshot());
  check('边界流程无未捕获异常', report.errors.length === 0, report.errors);
} catch (error) {
  report.failure = error.stack;
} finally {
  await fs.writeFile(output + '/state-stress-report.json', JSON.stringify(report, null, 2));
  for (const item of pages) { item.close(); await browser.call('Target.closeTarget', { targetId: item.targetId }).catch(() => {}); }
  for (const id of contexts) await browser.call('Target.disposeBrowserContext', { browserContextId: id }).catch(() => {});
  browser.close();
  const summary = { passed: report.checks.filter(item => item.passed).length, failed: report.checks.filter(item => !item.passed).length, errors: report.errors.length, failure: report.failure || null, report: output + '/state-stress-report.json' };
  console.log(JSON.stringify(summary, null, 2));
  if (summary.failed || summary.errors || summary.failure) process.exitCode = 1;
}
