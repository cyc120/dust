// Real-browser coverage for the shared memory store and cross-page UI updates.
// Uses a new Chrome browser context with no access to production profiles.
// BASE_URL=http://127.0.0.1:4191 CDP_URL=http://127.0.0.1:9361 node qa/memories-browser.mjs
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const BASE = (process.env.BASE_URL || 'http://127.0.0.1:4191').replace(/\/$/, '');
const CDP = (process.env.CDP_URL || 'http://127.0.0.1:9361').replace(/\/$/, '');
const KEY = 'dust.memories.v1';
const FACT_PREFIX = 'dust.memory.fact.v1.';
const output = fileURLToPath(new URL('./artifacts/memories-storage/', import.meta.url));
await fs.mkdir(output, { recursive: true });

const report = {
  method: 'Actual chapter pages in a dedicated Chrome browser context, sharing origin storage across tabs.',
  checks: [], errors: [], screenshots: [], historyRestore: null,
};
const wait = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));
const pages = [];

async function connection(url, label) {
  const socket = new WebSocket(url);
  await new Promise((resolve, reject) => {
    socket.onopen = resolve;
    socket.onerror = reject;
  });
  let sequence = 0;
  const pending = new Map();
  const events = [];
  socket.onmessage = event => {
    const message = JSON.parse(event.data);
    if (message.id) {
      const task = pending.get(message.id);
      if (!task) return;
      pending.delete(message.id);
      clearTimeout(task.timer);
      if (message.error) task.reject(Error(`${label} ${task.method}: ${JSON.stringify(message.error)}`));
      else task.resolve(message.result);
      return;
    }
    events.push(message);
    if (message.method === 'Runtime.exceptionThrown') {
      const detail = message.params.exceptionDetails;
      report.errors.push({ page: label, text: detail.exception?.description || detail.text });
    }
  };
  return {
    events,
    close() { socket.close(); },
    call(method, params = {}) {
      return new Promise((resolve, reject) => {
        const id = ++sequence;
        const timer = setTimeout(() => {
          pending.delete(id);
          reject(Error(`${label} CDP timeout for ${method}`));
        }, 20000);
        pending.set(id, { resolve, reject, timer, method });
        socket.send(JSON.stringify({ id, method, params }));
      });
    },
  };
}

const info = await (await fetch(`${CDP}/json/version`)).json();
const browser = await connection(info.webSocketDebuggerUrl, 'browser');
const { browserContextId } = await browser.call('Target.createBrowserContext');

function check(name, condition, details = null) {
  report.checks.push({ name, passed: !!condition, details });
  if (!condition) throw Error(`${name}\n${JSON.stringify(details)}`);
}

async function eventually(page, expression, message) {
  let value;
  for (let attempt = 0; attempt < 80; attempt++) {
    try {
      value = await page.evaluate(expression);
      if (value) return value;
    } catch { /* A navigation can briefly replace the evaluation context. */ }
    await wait(50);
  }
  throw Error(`${message}\nLast value ${JSON.stringify(value)}`);
}

async function createPage(path, label) {
  const { targetId } = await browser.call('Target.createTarget', {
    url: 'about:blank', browserContextId, newWindow: true,
  });
  const targets = await (await fetch(`${CDP}/json/list`)).json();
  const target = targets.find(item => item.id === targetId);
  if (!target) throw Error(`Missing target ${label}`);
  const transport = await connection(target.webSocketDebuggerUrl, label);
  const page = {
    label, targetId, ...transport,
    async evaluate(expression) {
      const response = await transport.call('Runtime.evaluate', {
        expression, awaitPromise: true, returnByValue: true,
      });
      if (response.exceptionDetails) {
        throw Error(response.exceptionDetails.exception?.description || response.exceptionDetails.text);
      }
      return response.result.value;
    },
    async navigate(url) {
      await transport.call('Page.navigate', { url });
      await eventually(page, '!!window.__dustMemoriesInstance', 'The memory API did not initialize');
    },
    snapshot() { return page.evaluate('window.__dustMemoriesInstance.snapshot()'); },
  };
  pages.push(page);
  await page.call('Runtime.enable');
  await page.call('Page.enable');
  await page.call('Network.enable');
  await page.call('Network.setCacheDisabled', { cacheDisabled: true });
  await page.call('Emulation.setDeviceMetricsOverride', {
    width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false,
  });
  await page.call('Page.addScriptToEvaluateOnNewDocument', { source: `
    try { window.__memoryBeforeModule = localStorage.getItem(${JSON.stringify(KEY)}); } catch {}
    window.__memoryPageShows = [];
    addEventListener('pageshow', event => window.__memoryPageShows.push(event.persisted));
  ` });
  await page.navigate(`${BASE}/${path}`);
  return page;
}

async function click(page, selector) {
  await page.call('Page.bringToFront');
  const point = await page.evaluate(`(() => {
    const node = document.querySelector(${JSON.stringify(selector)});
    if (!node || node.hidden || node.disabled) return null;
    node.scrollIntoView({ block: 'nearest' });
    const box = node.getBoundingClientRect();
    return box.width && box.height ? { x: box.x + box.width / 2, y: box.y + box.height / 2 } : null;
  })()`);
  if (!point) throw Error(`Cannot click ${selector} on ${page.label}`);
  await page.call('Input.dispatchMouseEvent', {
    type: 'mousePressed', ...point, button: 'left', clickCount: 1,
  });
  await page.call('Input.dispatchMouseEvent', {
    type: 'mouseReleased', ...point, button: 'left', clickCount: 1,
  });
  await wait(80);
}

async function screenshot(page, name) {
  const image = await page.call('Page.captureScreenshot', { format: 'png' });
  await fs.writeFile(`${output}${name}.png`, Buffer.from(image.data, 'base64'));
  report.screenshots.push(name + '.png');
}

async function detailState(page) {
  return page.evaluate(`(() => {
    const root = document.getElementById('dust-memories');
    const grid = root.querySelector('.dm-grid-toggle input');
    const shell = root.querySelector('.dm-shell');
    return {
      checked: grid?.checked, scroll: shell.scrollTop,
      maxScroll: shell.scrollHeight - shell.clientHeight,
      focused: document.activeElement === grid,
      title: root.querySelector('.dm-detail-copy h3')?.textContent,
      badge: root.querySelector('.dm-badge')?.textContent,
      gridNodeRetained: window.__memoryGridNode === grid,
    };
  })()`);
}

try {
  const first = await createPage('index.html?qa=1', 'first-chapter');
  const second = await createPage('chapter-two.html?qa=1', 'second-chapter');
  check('两个章节页先初始化，共用80项正式记忆',
    (await first.snapshot()).total === 80 && (await second.snapshot()).total === 80);
  check('新隔离上下文初始记忆为空',
    (await first.snapshot()).count === 0 && (await second.snapshot()).count === 0);

  await Promise.all([
    first.evaluate('window.__dustMemoriesInstance.unlock("origin", {silent:true})'),
    second.evaluate('window.__dustMemoriesInstance.unlock("suitcase", {silent:true})'),
  ]);
  await eventually(first, 'window.__dustMemoriesInstance.snapshot().count === 2', 'First page lost an unlock');
  await eventually(second, 'window.__dustMemoriesInstance.snapshot().count === 2', 'Second page lost an unlock');
  check('两页交错解锁保留两项', (await first.snapshot()).count === 2 && (await second.snapshot()).count === 2);
  const factCount = await first.evaluate(`Object.keys(localStorage).filter(key => key.startsWith(${JSON.stringify(FACT_PREFIX)})).length`);
  check('正常入口提交独立事实', factCount >= 2, factCount);

  const oldIndex = {
    v: 1, unlocked: { origin: Date.now() }, rooms: [], roomLines: [], lines: [], words: [],
    unread: false, lastSeen: Date.now(),
  };
  await first.evaluate(`localStorage.setItem(${JSON.stringify(KEY)}, ${JSON.stringify(JSON.stringify(oldIndex))})`);
  await eventually(second, `JSON.parse(localStorage.getItem(${JSON.stringify(KEY)})).unlocked.suitcase`, 'Old snapshot was not reconciled');
  check('旧索引快照写回后解锁可以恢复', (await second.snapshot()).unlocked.includes('suitcase'));
  check('旧已读快照保留新项未读状态', (await second.snapshot()).unread === true, await second.snapshot());

  await click(first, '#start');
  await click(first, '#memories');
  await eventually(first, '!document.getElementById("dust-memories").hidden', 'Memory overlay did not open');
  await eventually(second, '!window.__dustMemoriesInstance.snapshot().unread', 'Cross-page read marker was not delivered');
  check('一页阅读后，两页已读状态一致', !(await first.snapshot()).unread && !(await second.snapshot()).unread);

  await second.evaluate('window.__dustMemoriesInstance.unlock("lastMark", {silent:true})');
  await eventually(first, 'document.querySelector("#dust-memories .dm-count b").textContent === "3"', 'Open overlay count did not update');
  check('已打开的记忆页静默同步新增计数',
    await first.evaluate('!document.getElementById("dust-memory-toast").classList.contains("is-visible")'));
  check('实际覆盖层保留80张卡片', await first.evaluate('document.querySelectorAll("#dust-memories .dm-card").length') === 80);
  await screenshot(first, 'two-pages-shared-memory');

  await click(first, '.dm-card[data-id="origin"]');
  await first.call('Emulation.setDeviceMetricsOverride', {
    width: 800, height: 420, deviceScaleFactor: 1, mobile: false,
  });
  await click(first, '.dm-grid-toggle input');
  await first.evaluate(`(() => {
    const grid = document.querySelector('.dm-grid-toggle input');
    window.__memoryGridNode = grid;
    grid.focus({preventScroll:true});
    document.querySelector('.dm-shell').scrollTop = 120;
  })()`);
  let detail = await detailState(first);
  check('详情可关闭网格并滚动', detail.checked === false && detail.scroll > 0 && detail.focused, detail);
  const scroll = detail.scroll;
  await first.evaluate('dispatchEvent(new PageTransitionEvent("pageshow", {persisted:true}));document.dispatchEvent(new Event("visibilitychange"))');
  await wait(120);
  detail = await detailState(first);
  check('无变化恢复同步保留网格、滚动与焦点',
    detail.checked === false && detail.gridNodeRetained && detail.focused && detail.scroll === scroll, detail);

  await second.evaluate('window.__dustMemoriesInstance.unlock("cuff", {silent:true})');
  await eventually(first, 'window.__dustMemoriesInstance.snapshot().unlocked.includes("cuff")', 'Unrelated unlock did not arrive');
  detail = await detailState(first);
  check('无关新解锁保留当前详情控件和滚动',
    detail.checked === false && detail.gridNodeRetained && detail.focused && detail.scroll === scroll, detail);
  await screenshot(first, 'detail-grid-preserved');

  await click(first, '.dm-back');
  await click(first, '.dm-card[data-id="sealedWindow"]');
  await click(first, '.dm-grid-toggle input');
  await first.evaluate(`(() => {
    const grid = document.querySelector('.dm-grid-toggle input');
    grid.focus({preventScroll:true});
    document.querySelector('.dm-shell').scrollTop = 100;
  })()`);
  const lockedDetail = await detailState(first);
  await second.evaluate('window.__dustMemoriesInstance.unlock("sealedWindow", {silent:true})');
  await eventually(first, 'document.querySelector(".dm-detail-copy h3").textContent === "窗没有开"', 'Current detail did not unlock');
  detail = await detailState(first);
  check('当前详情解锁后显示正式文案并保留网格选择',
    detail.title === '窗没有开' && detail.badge.includes('已记得') && detail.checked === false, detail);
  check('当前详情解锁后保留滚动和控件焦点',
    detail.scroll === lockedDetail.scroll && detail.focused, { before: lockedDetail, after: detail });

  await first.evaluate('window.__dustMemoriesInstance.close()');
  await first.evaluate(`(() => {
    const api = window.__dustMemoriesInstance;
    for (const room of ['bedroom','hall','living']) api.noteRoom(room);
    api.noteWord('window');
    for(let index=0;index<10;index++) api.noteRoomLine('bedroom','跨页日常甲'+index);
  })()`);
  await second.evaluate(`(() => {
    const api = window.__dustMemoriesInstance;
    for (const room of ['kitchen','balcony','parents','bath']) api.noteRoom(room);
    api.noteWord('alley');
    for(let index=0;index<10;index++) api.noteRoomLine('kitchen','跨页日常乙'+index);
  })()`);
  await eventually(first, 'window.__dustMemoriesInstance.snapshot().unlocked.includes("listen")', 'Combined line progress did not unlock listening');
  let combined = await first.snapshot();
  check('跨页房间进度并集达到七间房', combined.rooms.length === 7 && combined.unlocked.includes('seven'), combined);
  check('跨页词语进度合并解锁两句话', combined.words.length === 2 && combined.unlocked.includes('words'), combined);
  check('跨页20句日常累计解锁静下来听', combined.lines === 20 && combined.unlocked.includes('listen'), combined);

  await first.call('Page.navigate', { url: 'about:blank' });
  await eventually(first, 'location.href === "about:blank"', 'Page did not leave the chapter');
  await second.evaluate('window.__dustMemoriesInstance.unlock("alarmThree", {silent:true})');
  const history = await first.call('Page.getNavigationHistory');
  const previous = history.entries[history.currentIndex - 1];
  await first.call('Page.navigateToHistoryEntry', { entryId: previous.id });
  await eventually(first, '!!window.__dustMemoriesInstance?.snapshot().unlocked.includes("alarmThree")', 'History return did not reconcile facts');
  report.historyRestore = {
    pageshowPersisted: await first.evaluate('window.__memoryPageShows'),
    backForwardCacheNotUsed: first.events.filter(event => event.method === 'Page.backForwardCacheNotUsed').map(event => event.params),
  };
  check('历史返回后同步离开期间的新事实', (await first.snapshot()).unlocked.includes('alarmThree'), report.historyRestore);

  const expected = (await first.snapshot()).unlocked.slice().sort();
  for (const page of [first, second]) {
    await page.evaluate(`addEventListener('pagehide', () => localStorage.setItem(${JSON.stringify(KEY)}, ${JSON.stringify(JSON.stringify(oldIndex))}), {once:true})`);
  }
  for (const page of [first, second]) {
    await page.call('Page.navigate', { url: 'about:blank' });
    await eventually(page, 'location.href === "about:blank"', 'Legacy page did not finish leaving');
  }
  await browser.call('Target.closeTarget', { targetId: first.targetId });
  first.close();
  await browser.call('Target.closeTarget', { targetId: second.targetId });
  second.close();
  const restoredPage = await createPage('index.html?qa=1&memory-reload=1', 'restored-first-chapter');
  const beforeModule = await restoredPage.evaluate('JSON.parse(window.__memoryBeforeModule)');
  check('真实离页最后写回了旧索引快照',
    beforeModule?.unlocked && Object.keys(beforeModule.unlocked).length === 1 && !!beforeModule.unlocked.origin,
    beforeModule);
  combined = await restoredPage.snapshot();
  check('关闭两个页面后，重新打开从事实重建全部解锁',
    JSON.stringify(combined.unlocked.slice().sort()) === JSON.stringify(expected), { expected, actual: combined });
  check('重新打开仍保留跨页累计进度', combined.rooms.length === 7 && combined.words.length === 2 && combined.lines === 20, combined);
  const resumeHidden = await restoredPage.evaluate('document.getElementById("continue").hidden');
  await click(restoredPage, resumeHidden ? '#start' : '#continue');
  await click(restoredPage, '#memories');
  await screenshot(restoredPage, 'restored-memory-after-legacy-pagehide');
  await restoredPage.call('Emulation.setDeviceMetricsOverride', {
    width: 390, height: 844, deviceScaleFactor: 1, mobile: true,
  });
  await wait(120);
  check('恢复后的记忆页在390px竖屏无横向溢出', await restoredPage.evaluate(`(() => {
    const shell = document.querySelector('.dm-shell');
    return shell.scrollWidth <= shell.clientWidth + 1;
  })()`));
  await screenshot(restoredPage, 'portrait-restored-memory');
  check('真实页面无未捕获脚本异常', report.errors.length === 0, report.errors);
} catch (error) {
  report.failure = error.stack;
  process.exitCode = 1;
  console.error(error.stack);
} finally {
  await fs.writeFile(`${output}browser-report.json`, JSON.stringify(report, null, 2));
  for (const page of pages) page.close();
  await browser.call('Target.disposeBrowserContext', { browserContextId });
  browser.close();
  console.log(JSON.stringify({
    passed: report.checks.filter(item => item.passed).length,
    failed: report.checks.filter(item => !item.passed).length,
    errors: report.errors.length,
    failure: report.failure || null,
    report: `${output}browser-report.json`,
  }, null, 2));
}
