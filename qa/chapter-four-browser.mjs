// Real-browser coverage for chapter four, saved journeys, input and shared memories.
// Uses a new Chrome browser context with no access to production profiles.
// BASE_URL=http://127.0.0.1:4192 CDP_URL=http://127.0.0.1:9362 node qa/chapter-four-browser.mjs
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const BASE = (process.env.BASE_URL || 'http://127.0.0.1:4192').replace(/\/$/, '');
const CDP = (process.env.CDP_URL || 'http://127.0.0.1:9362').replace(/\/$/, '');
const KEY = 'dust.memories.v1';
const FACT_PREFIX = 'dust.memory.fact.v1.';
const output = process.env.QA_OUTPUT_DIR
  ? process.env.QA_OUTPUT_DIR.replace(/\/$/, '') + '/'
  : fileURLToPath(new URL('./artifacts/ch4-gameplay-20261114/', import.meta.url));
await fs.mkdir(output, { recursive: true });

const report = {
  method: 'Actual chapter pages in a dedicated Chrome browser context. CDP focus emulation keeps gameplay visible after headless window reloads. Real background freezing and audio output are checked separately in chapter-four-audio.mjs.',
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
      await eventually(page, '!!window.__dustFour', 'The memory API did not initialize');
    },
    snapshot() { return page.evaluate('window.__dustFour.snapshot()'); },
  };
  pages.push(page);
  await page.call('Runtime.enable');
  await page.call('Page.enable');
  // Headless Chrome can report a focused, normal window as hidden after reload.
  // Keep this gameplay context active while the audio suite tests real tab hiding.
  await page.call('Emulation.setFocusEmulationEnabled', { enabled: true });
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

async function foreground(page) {
  if (await page.evaluate('!document.hidden')) return;
  await page.call('Page.bringToFront');
  await eventually(page, '!document.hidden', 'The gameplay tab did not become visible');
}

async function click(page, selector) {
  await foreground(page);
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


async function advance(page, seconds) {
  await foreground(page);
  return page.evaluate(`window.__dustFour.advance(${seconds})`);
}
async function settle(page) {
  let state = await page.snapshot();
  if (state.dust.support) return;
  const button = await page.evaluate('!!document.querySelector("[data-action=settle]")');
  if (!button) return;
  await click(page, '[data-action=settle]');
  await advance(page, 25);
  check('在当前空间实体表面落稳', !!(await page.snapshot()).dust.support, await page.snapshot());
}
async function inspect(page, room, id) {
  const allowed = await page.evaluate(`window.__dustFour.target(${JSON.stringify(room)},${JSON.stringify(id)})`);
  check('查看路线有效 '+room+'/'+id, allowed, await page.snapshot());
  await advance(page, 40);
}

try {
  const page = await createPage('chapter-four.html?qa=1', 'fourth-chapter');
  check('正常入口已初始化60项公共记忆', await page.evaluate('window.__dustMemoriesInstance.snapshot().total') === 60);
  await click(page, '#start');
  await click(page, '#sound');
  check('独立新开从走廊窗台开始', (await page.snapshot()).stageId === 'window' && (await page.snapshot()).room === 'schoolhall');
  await advance(page, 90);
  await click(page, '#pause');
  const beforePause = await page.snapshot();
  await advance(page, 90);
  check('暂停冻结事件与尘埃', beforePause.paused && (await page.snapshot()).time === beforePause.time && (await page.snapshot()).dust.x === beforePause.dust.x);
  await click(page, '#resume');
  let lastAct = -1;
  const visited = [];
  for (let guard = 0; guard < 24; guard++) {
    await advance(page, 450);
    let state = await page.snapshot();
    visited.push(state.stageId);
    check('时段事件链可自然完成 '+state.stageId, state.ready, state);
    if (state.stageId === 'spring') await inspect(page, 'schoolhall', 'window');
    if (state.stageId === 'graduation') await inspect(page, 'dorm', 'desk');
    if (state.stageId === 'first-night') await inspect(page, 'room', 'table');
    if (state.stageId === 'familiar') await inspect(page, 'room', 'shelf');
    if (state.stageId === 'invitation') await inspect(page, 'room', 'bowl');
    state = await page.snapshot();
    if (state.act !== lastAct) {
      lastAct = state.act;
      await screenshot(page, 'act-'+(state.act+1));
    }
    if (state.stageId === 'repair') {
      check('维修后厨房恢复供水且滴水停止', state.flags.waterTested && !state.flags.waterOff && state.flags.bathWater);
      await page.evaluate('window.__dustFour.save()');
      await page.call('Page.reload');
      await eventually(page, '!!window.__dustFour && !document.getElementById("continue").hidden', 'Saved continuation missing');
      await click(page, '#continue');
      check('维修状态刷新恢复', (await page.snapshot()).stageId === 'repair' && (await page.snapshot()).flags.waterTested);
    }
    if (state.stageId === 'home-night') break;
    await settle(page);
    await click(page, '[data-action=next-stage]');
    state = await page.snapshot();
    if (state.route) {
      await advance(page, 50);
      state = await page.snapshot();
      check('随行前可沿开放门路回到衣料', state.dust.support === 'coat', state);
      await click(page, '[data-action=next-stage]');
    }
    state = await page.snapshot();
    if (state.travel) {
      const kind = state.travel.kind;
      await click(page, '[data-travel-pose=peek]');
      check('随行可探头 '+kind, (await page.snapshot()).travel.pose === 'peek');
      await screenshot(page, 'travel-'+kind);
      await page.evaluate('window.__dustFour.save()');
      await page.call('Page.reload');
      await eventually(page, '!!window.__dustFour && !document.getElementById("continue").hidden', 'Travel continuation missing');
      await click(page, '#continue');
      check('随行途中刷新保持承托 '+kind, (await page.snapshot()).travel?.kind === kind);
    }
    await advance(page, 90);
  }
  let state = await page.snapshot();
  check('六幕正常路线抵达最后夜间', state.stageId === 'home-night', visited);
  check('归还凳子、三个杯子和闹钟已完成', state.flags.stoolReturned && state.flags.cupsClean && state.flags.alarmSet, state.flags);
  await settle(page);
  await click(page, '[data-action=next-stage]');
  check('主动结章出现完成界面', (await page.snapshot()).completed && await page.evaluate('!document.getElementById("ending").hidden'));
  await screenshot(page, 'completed');
  await click(page, '#stay');
  await page.evaluate('window.__dustFour.save()');
  const endingPosition = (await page.snapshot()).dust;
  report.completedReload = {
    savedBefore: await page.evaluate('JSON.parse(localStorage.getItem("dust.chapter.four.v1"))'),
    snapshotBefore: await page.snapshot(),
  };
  await page.call('Page.reload');
  await eventually(page, '!!window.__dustFour && !document.getElementById("continue").hidden', 'Completed continuation missing');
  await click(page, '#continue');
  check('完成后刷新恢复完成界面及位置', (await page.snapshot()).completed && await page.evaluate('!document.getElementById("ending").hidden') && JSON.stringify((await page.snapshot()).dust) === JSON.stringify(endingPosition));
  await click(page, '#stay');
  await click(page, '[data-action=morning]');
  await advance(page, 90);
  state = await page.snapshot();
  check('结章后次晨巡视保留完成标记和开放门', state.stageId === 'morning-after' && state.completed && state.flags.doorOpen, state);
  await click(page, '#pause');
  await click(page, '#act-list button');
  await advance(page, 20);
  check('重访使用独立现场', (await page.snapshot()).replay && (await page.snapshot()).stageId === 'window');
  await page.evaluate('window.__dustFour.save()');
  await page.call('Page.reload');
  await eventually(page, '!!window.__dustFour && !document.getElementById("continue").hidden', 'Main save missing after replay');
  await click(page, '#continue');
  check('重访刷新恢复正式主线', (await page.snapshot()).stageId === 'morning-after' && !(await page.snapshot()).replay);
  await click(page, '#stay');
  await click(page, '#memories');
  check('公共册含第四章16项', await page.evaluate('document.querySelectorAll(".dm-card").length') === 60);
  check('正常观察与结章证据已经留下', await page.evaluate('window.__dustMemoriesInstance.snapshot().unlocked.includes("ch4.tomorrow-guests")'));
  await screenshot(page, 'memories');
  await click(page, '.dm-close');
  await page.evaluate('window.__dustFour.save()');
  const expectedEvidence = (await page.snapshot()).evidence;
  check('主章节记录保存实际观察证据', Object.keys(expectedEvidence).length > 0 && await page.evaluate('JSON.stringify(JSON.parse(localStorage.getItem("dust.chapter.four.v1")).evidence)') === JSON.stringify(expectedEvidence));
  await page.evaluate(`(() => {
    for (const key of Object.keys(localStorage)) if (key.startsWith('dust.memory.evidence.v1.')) localStorage.removeItem(key);
  })()`);
  await page.call('Page.reload');
  await eventually(page, '!!window.__dustFour && !document.getElementById("continue").hidden', 'Evidence fallback continuation missing');
  check('逐项证据缺失时从合法主存档恢复', JSON.stringify((await page.snapshot()).evidence) === JSON.stringify(expectedEvidence));
  await click(page, '#continue');
  await click(page, '#revisit');
  await click(page, '#pause');
  await click(page, '#return-main');
  check('从重访返回已完成主线恢复结章界面且不残留重访幕题', (await page.snapshot()).completed && await page.evaluate('!document.getElementById("ending").hidden && !document.getElementById("act-card").classList.contains("visible")'));
  await click(page, '#stay');
  for (const [width,height,name] of [[390,844,'portrait-390'],[320,740,'portrait-320'],[844,390,'landscape']]) {
    await page.call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:true});
    await wait(100);
    check(name+'无页面横向溢出', await page.evaluate('document.documentElement.scrollWidth <= innerWidth+1'));
    await screenshot(page,name);
  }
  const savedBeforePreview = await page.evaluate('localStorage.getItem("dust.chapter.four.v1")');
  const previewPage = await createPage('chapter-four.html?stage=lunch&qa=1','preview');
  await click(previewPage,'#start');
  await advance(previewPage,90);
  check('制作预览不覆盖正式存档', await previewPage.evaluate('localStorage.getItem("dust.chapter.four.v1")') === savedBeforePreview);
  const inputPage = await createPage('chapter-four.html?stage=leak&qa=1', 'mixed-input');
  await click(inputPage, '#start');
  await click(inputPage, '#hotspots button');
  const beforeMovement = await inputPage.snapshot();
  await inputPage.call('Input.dispatchKeyEvent', {type:'keyDown',key:'d',code:'KeyD'});
  await advance(inputPage,.5);
  await inputPage.call('Input.dispatchKeyEvent', {type:'keyUp',key:'d',code:'KeyD'});
  check('点击游戏按钮后键盘可以接管移动', !(await inputPage.snapshot()).route && (await inputPage.snapshot()).dust.x > beforeMovement.dust.x + 10);
  const mutedBefore = (await inputPage.snapshot()).muted;
  await inputPage.call('Input.dispatchKeyEvent', {type:'keyDown',key:'m',code:'KeyM'});
  await inputPage.call('Input.dispatchKeyEvent', {type:'keyUp',key:'m',code:'KeyM'});
  check('按钮仍有焦点时M键可切换声音', (await inputPage.snapshot()).muted !== mutedBefore);
  await advance(inputPage,1);
  const beforeE = await inputPage.snapshot();
  await inputPage.call('Input.dispatchKeyEvent', {type:'keyDown',key:'e',code:'KeyE'});
  await inputPage.call('Input.dispatchKeyEvent', {type:'keyUp',key:'e',code:'KeyE'});
  const afterE = await inputPage.snapshot();
  check('远声字幕下E处理近处交互而不跳过异房对白', beforeE.room === 'room' && afterE.eventIndex === beforeE.eventIndex && afterE.lineIndex === beforeE.lineIndex && (!!afterE.route || !!afterE.dust.support), {before:beforeE,after:afterE});
  await inputPage.evaluate('localStorage.setItem("dust.chapter.three.v1",JSON.stringify({version:2,act:5,completed:true,muted:true,dust:{x:522,y:132}}))');
  const entryPage = await createPage('chapter-four.html?from=chapter-three&qa=1', 'chapter-three-handoff');
  await click(entryPage, '#start');
  let entryState = await entryPage.snapshot();
  await screenshot(entryPage,'entry-original');
  check('第三章最终幕任意合法位置沿原画面承接', entryState.entry?.phase === 'old-view' && entryState.entry.x === 522 && entryState.entry.y === 132 && entryState.occurred.length === 0, entryState);
  await click(entryPage, '[data-action=entry]');
  await advance(entryPage,10);
  entryState = await entryPage.snapshot();
  await screenshot(entryPage,'entry-corridor');
  check('从原宿舍门连续来到开门的走廊', entryState.entry?.phase === 'corridor' && entryState.room === 'schoolhall' && entryState.flags.doorOpen && entryState.occurred.length === 0, entryState);
  await entryPage.evaluate('window.__dustFour.save()');
  await entryPage.call('Page.reload');
  await eventually(entryPage, '!!window.__dustFour && !document.getElementById("continue").hidden', 'Handoff continuation missing');
  await click(entryPage, '#continue');
  check('走廊承接途中刷新保留开门与所处侧', (await entryPage.snapshot()).entry?.phase === 'corridor' && (await entryPage.snapshot()).flags.doorOpen);
  await click(entryPage, '[data-action=entry]');
  await advance(entryPage,12);
  entryState = await entryPage.snapshot();
  check('沿走廊到窗台后才开始第四章时序', !entryState.entry && entryState.room === 'schoolhall' && entryState.occurred.length > 0, entryState);
  await entryPage.evaluate('localStorage.setItem("dust.chapter.three.v1",JSON.stringify({version:1,act:0,completed:true,dust:{x:100,y:100}}))');
  await entryPage.call('Page.reload');
  await eventually(entryPage, '!!window.__dustFour', 'Legacy entry reload missing');
  await click(entryPage, '#start');
  check('早幕遗留完成字段不会误作第三章最终画面', !(await entryPage.snapshot()).entry);
  check('正常浏览器流程无未捕获异常', report.errors.length === 0, report.errors);
} catch (error) {
  report.failure = error.stack;
  report.failureDiagnostics = [];
  for (const page of pages) {
    try {
      const state = await page.evaluate(`(() => ({
        href: location.href, ready: document.readyState, hidden: document.hidden,
        continueHidden: document.getElementById('continue')?.hidden,
        introHidden: document.getElementById('intro')?.hidden,
        apiReady: !!window.__dustFour,
        snapshot: window.__dustFour?.snapshot(),
        saved: localStorage.getItem('dust.chapter.four.v1'),
        scripts: [...document.scripts].map(script => ({ src: script.src, type: script.type })),
        resources: performance.getEntriesByType('resource').map(item => ({
          name: item.name, start: item.startTime, duration: item.duration, transfer: item.transferSize,
        })),
      }))()`);
      const network = page.events.filter(event => ['Network.requestWillBeSent', 'Network.responseReceived', 'Network.loadingFinished', 'Network.loadingFailed'].includes(event.method));
      report.failureDiagnostics.push({ page: page.label, state, network });
      await screenshot(page, page.label + '-failure');
    } catch (diagnosticError) {
      report.failureDiagnostics.push({ page: page.label, error: diagnosticError.stack });
    }
  }
  process.exitCode = 1;
  console.error(error.stack);
} finally {
  await fs.writeFile(`${output}browser-report.json`, JSON.stringify(report,null,2));
  for (const page of pages) page.close();
  await browser.call('Target.disposeBrowserContext',{browserContextId});
  browser.close();
  console.log(JSON.stringify({passed:report.checks.filter(item=>item.passed).length,failed:report.checks.filter(item=>!item.passed).length,errors:report.errors.length,failure:report.failure||null,report:output+'browser-report.json'},null,2));
}
