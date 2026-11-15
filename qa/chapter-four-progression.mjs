// Fourth-chapter progression checks through normal controls and real routes.
// QA time advancement uses the shipped update loop. No movement warp is used.
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const BASE = (process.env.BASE_URL || 'http://127.0.0.1:4196').replace(/\/$/, '');
const CDP = (process.env.CDP_URL || 'http://127.0.0.1:9373').replace(/\/$/, '');
const output = process.env.QA_OUTPUT_DIR || fileURLToPath(new URL('./artifacts/ch4-detail-20261115/playthrough/', import.meta.url));
await fs.mkdir(output, { recursive: true });
const report = { method: 'Isolated Chrome contexts, normal clicks and keyboard input, real route movement, QA-only time. Legal save fixtures start below the kitchen counter and beside a moving table. Focus emulation is enabled for gameplay; audio background behavior is covered separately.', checks: [], scenarios: [], errors: [], screenshots: [] };
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

async function connect(url, label) {
  const socket = new WebSocket(url);
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
  let sequence = 0;
  const pending = new Map();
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
      report.errors.push({ label, text: detail.exception?.description || detail.text });
    }
  };
  return {
    close() { socket.close(); },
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

const info = await (await fetch(CDP + '/json/version')).json();
const browser = await connect(info.webSocketDebuggerUrl, 'browser');
let activeScenario = '';
function check(name, passed, detail = null) {
  report.checks.push({ scenario: activeScenario, name, passed: !!passed, detail });
  if (!passed) throw Error(name + '\n' + JSON.stringify(detail));
}
async function eventually(page, expression) {
  for (let attempt = 0; attempt < 100; attempt++) {
    try { if (await page.evaluate(expression)) return; } catch {}
    await wait(50);
  }
  throw Error('Page did not satisfy ' + expression);
}
async function createPage(query) {
  const { browserContextId } = await browser.call('Target.createBrowserContext');
  const { targetId } = await browser.call('Target.createTarget', { url: 'about:blank', browserContextId, newWindow: true });
  const target = (await (await fetch(CDP + '/json/list')).json()).find(item => item.id === targetId);
  const transport = await connect(target.webSocketDebuggerUrl, activeScenario);
  const page = {
    ...transport,
    async evaluate(expression) {
      const r = await transport.call('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
      return r.result.value;
    },
    async dispose() { transport.close(); await browser.call('Target.disposeBrowserContext', { browserContextId }); },
    snapshot() { return page.evaluate('window.__dustFour.snapshot()'); },
    advance(seconds) { return page.evaluate(`window.__dustFour.advance(${seconds})`); },
  };
  await page.call('Runtime.enable');
  await page.call('Page.enable');
  await page.call('Network.enable');
  await page.call('Network.setCacheDisabled', { cacheDisabled: true });
  await page.call('Emulation.setFocusEmulationEnabled', { enabled: true });
  await viewport(page, 1440, 1000);
  await page.call('Page.navigate', { url: BASE + '/chapter-four.html?' + query });
  await eventually(page, '!!window.__dustFour');
  return page;
}
async function viewport(page, width, height) {
  await page.call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 1000 });
  await page.call('Emulation.setTouchEmulationEnabled', { enabled: width < 1000, maxTouchPoints: 1 });
  await wait(80);
}
async function pointFor(page, selector, text = null) {
  return page.evaluate(`(() => {
    const nodes = [...document.querySelectorAll(${JSON.stringify(selector)})];
    const node = ${text === null ? 'nodes[0]' : `nodes.find(item => item.textContent.trim() === ${JSON.stringify(text)})`};
    if (!node || node.hidden || node.disabled) return null;
    const rect = node.getBoundingClientRect();
    const x = rect.x + rect.width / 2, y = rect.y + rect.height / 2;
    const hit = document.elementFromPoint(x, y);
    return { x, y, width: rect.width, height: rect.height, visible: rect.width > 0 && rect.height > 0 && rect.top >= 0 && rect.bottom <= innerHeight + 1 && !!hit && node.contains(hit) };
  })()`);
}
async function click(page, selector, text = null) {
  const point = await pointFor(page, selector, text);
  if (!point?.visible) throw Error('Control is not reachable ' + selector + ' ' + text + '\n' + JSON.stringify(point));
  await page.call('Input.dispatchMouseEvent', { type: 'mousePressed', x: point.x, y: point.y, button: 'left', clickCount: 1 });
  await page.call('Input.dispatchMouseEvent', { type: 'mouseReleased', x: point.x, y: point.y, button: 'left', clickCount: 1 });
  await wait(40);
}
async function key(page, key, seconds = .1) {
  await page.call('Input.dispatchKeyEvent', { type: 'keyDown', key });
  await page.advance(seconds);
  await page.call('Input.dispatchKeyEvent', { type: 'keyUp', key });
}
async function start(page) {
  await click(page, '#start');
  await click(page, '#sound');
}
async function clickWorld(page, x, y) {
  const point = await page.evaluate(`(() => {
    const rect = document.getElementById('world').getBoundingClientRect();
    return { x: rect.x + ${x} / 768 * rect.width, y: rect.y + ${y} / 432 * rect.height };
  })()`);
  await page.call('Input.dispatchMouseEvent', { type: 'mousePressed', ...point, button: 'left', clickCount: 1 });
  await page.call('Input.dispatchMouseEvent', { type: 'mouseReleased', ...point, button: 'left', clickCount: 1 });
  await wait(40);
}
async function go(page, roomName) {
  await click(page, '#pause');
  await click(page, '#room-list button', roomName);
  await page.advance(35);
}
async function settle(page) {
  if ((await page.snapshot()).dust.support) return;
  await click(page, '[data-action=settle]');
  await page.advance(25);
  check('能在当前区域的实际承托上落稳', !!(await page.snapshot()).dust.support, await page.snapshot());
}
async function waitRoute(page, max = 30) {
  for (let elapsed = 0; elapsed < max; elapsed += .2) {
    const s = await page.snapshot();
    if (!s.route) return s;
    await page.advance(.2);
  }
  throw Error('Route did not finish\n' + JSON.stringify(await page.snapshot()));
}
async function capture(page, name) {
  const shot = await page.call('Page.captureScreenshot', { format: 'png' });
  await fs.writeFile(output + '/' + name + '.png', Buffer.from(shot.data, 'base64'));
  report.screenshots.push(name + '.png');
}
async function scenario(name, query, run) {
  activeScenario = name;
  const page = await createPage(query);
  try {
    await run(page);
    report.scenarios.push({ name, passed: true });
  } catch (error) {
    report.scenarios.push({ name, passed: false, error: error.stack, state: await page.snapshot() });
    await capture(page, name + '-failure').catch(() => {});
  } finally { await page.dispose(); }
}

try {
  await scenario('keyboard-primary-and-menu', 'qa=1', async page => {
    await start(page);
    await click(page, '#chapters');
    await click(page, '#chapter-close');
    await key(page, ' ', .3);
    check('关目录后空格继续借风并保持目录收起', await page.evaluate('document.getElementById("chapter-menu").hidden'), await page.snapshot());
    const beforeUppercase = await page.snapshot();
    await key(page, 'W', .3);
    check('大写WASD与小写使用同一移动输入', (await page.snapshot()).dust.y < beforeUppercase.dust.y - 10, await page.snapshot());
    await page.advance(400);
    await settle(page);
    await key(page, 'e');
    await page.advance(2);
    check('落稳且本段结束后E可确认当前跨时动作', (await page.snapshot()).stageId === 'spring', await page.snapshot());
    await page.advance(400);
    await settle(page);
    await viewport(page, 320, 568);
    await click(page, '#interact');
    await page.advance(2);
    check('小屏停留键可确认当前跨时动作', (await page.snapshot()).stageId === 'graduation', await page.snapshot());
  });

  await scenario('kitchen-under-counter', 'qa=1', async page => {
    await page.evaluate(`(async () => {
      const { createState } = await import('./chapter-four-state.js?v=lights-20261114');
      const state = createState('leak');
      state.room = 'kitchen';
      state.dust = { x: 208, y: 340, support: null, offset: 0 };
      localStorage.setItem('dust.chapter.four.v1', JSON.stringify(state));
    })()`);
    await page.call('Page.reload');
    await wait(150);
    await eventually(page, '!!window.__dustFour && !document.getElementById("continue").hidden');
    await click(page, '#continue');
    await page.advance(400);
    await settle(page);
    check('台下合法位置可绕出并落稳', !(await page.snapshot()).route && !!(await page.snapshot()).dust.support, await page.snapshot());
    await go(page, '窗下的房间');
    check('台下位置仍可沿门路巡视回屋', (await page.snapshot()).room === 'room' && !(await page.snapshot()).route, await page.snapshot());
  });

  await scenario('closed-door-outside-rest', 'stage=afternoon&qa=1', async page => {
    await start(page);
    await go(page, '三楼平台');
    await page.advance(300);
    let s = await page.snapshot();
    check('关门后仍留在外侧并可完成本段', s.room === 'landing' && !s.flags.doorOpen && s.ready, s);
    await settle(page);
    await click(page, '[data-action=next-stage]');
    await page.advance(300);
    s = await page.snapshot();
    check('门外跨时后保留侧位且夜间故事可完成', s.stageId === 'home-night' && s.room === 'landing' && s.ready, s);
    await settle(page);
    await click(page, '[data-action=next-stage]');
    check('门外可以正式结章', (await page.snapshot()).completed, await page.snapshot());
    await click(page, '#stay');
    await click(page, '[data-action=morning]');
    await page.advance(100);
    await go(page, '窗下的房间');
    check('次晨开放门路能从外侧回屋巡视', (await page.snapshot()).stageId === 'morning-after' && (await page.snapshot()).room === 'room', await page.snapshot());
  });

  await scenario('moving-table-route', 'qa=1', async page => {
    await page.evaluate(`(async () => {
      const { createState, commitLine } = await import('./chapter-four-state.js?v=lights-20261114');
      const state = createState('visit');
      commitLine(state); commitLine(state);
      state.room = 'room';
      state.dust = { x: 16, y: 356, support: null, offset: 0 };
      state.motion = { id: 'table', progress: 0 };
      localStorage.setItem('dust.chapter.four.v1', JSON.stringify(state));
    })()`);
    await page.call('Page.reload');
    await wait(150);
    await eventually(page, '!!window.__dustFour && !document.getElementById("continue").hidden');
    await click(page, '#continue');
    await clickWorld(page, 674, 264);
    await waitRoute(page, 35);
    const s = await page.snapshot();
    check('移桌中自动靠近能重规划并绕过桌脚', Math.hypot(s.dust.x - 674, s.dust.y - 264) < 8, s);
    await click(page, '#hotspots button[data-target=coat]');
    check('绕过移动桌子后仍能落在实际袖口', (await page.snapshot()).dust.support === 'coat', await page.snapshot());
  });

  await scenario('route-interruption-and-layers', 'qa=1', async page => {
    await start(page);
    await page.advance(2);
    await click(page, '#hotspots button[data-target=stairs]');
    await key(page, 'd', .4);
    check('手动输入能取消自动靠近', !(await page.snapshot()).route, await page.snapshot());
    await page.advance(400);
    await settle(page);
    await click(page, '#pause');
    const paused = await page.snapshot();
    await click(page, '#memories');
    await page.advance(15);
    await click(page, '.dm-close');
    check('从暂停打开记忆后仍可恢复原暂停层', (await page.snapshot()).paused && (await page.snapshot()).time === paused.time, await page.snapshot());
    await click(page, '#chapters');
    await click(page, '#chapter-close');
    await click(page, '#resume');
    await click(page, '[data-action=next-stage]');
    await page.advance(2);
    check('多层关闭恢复后仍能推进', (await page.snapshot()).stageId === 'spring' && !(await page.snapshot()).frozen, await page.snapshot());
  });

  const journeys = [
    { stage: 'graduation', away: '三楼走廊', kind: 'graduate', to: 'movein', width: 320, height: 568 },
    { stage: 'commute', away: '卫浴门口', kind: 'work', to: 'office-morning', width: 568, height: 320 },
    { stage: 'office-afternoon', away: '办公走廊', kind: 'home', to: 'supper', width: 390, height: 844 },
  ];
  for (const journey of journeys) {
    await scenario('journey-' + journey.kind, 'stage=' + journey.stage + '&qa=1', async page => {
      await start(page);
      await go(page, journey.away);
      await page.advance(300);
      for (let clickCount = 0; !(await page.snapshot()).travel && clickCount < 3; clickCount++) {
        await click(page, '[data-action=next-stage]');
        await waitRoute(page);
      }
      check('从远房间可沿实际门路回衣料并随行', (await page.snapshot()).travel?.kind === journey.kind, await page.snapshot());
      await viewport(page, journey.width, journey.height);
      for (const pose of ['hold', 'peek', 'fold']) {
        const button = await pointFor(page, `[data-travel-pose=${pose}]`);
        check('小屏随行姿态按钮完整可点 ' + pose, !!button?.visible, button);
        await click(page, `[data-travel-pose=${pose}]`);
        check('随行姿态实际生效 ' + pose, (await page.snapshot()).travel?.pose === pose);
      }
      await capture(page, 'journey-' + journey.kind);
      await page.advance(100);
      check('随行自然结束并到达下段', (await page.snapshot()).stageId === journey.to && !(await page.snapshot()).travel, await page.snapshot());
    });
  }
} finally {
  report.checks.push({ scenario: 'suite', name: '新增游玩路径没有脚本异常', passed: report.errors.length === 0, detail: report.errors });
  await fs.writeFile(output + '/progression-report.json', JSON.stringify(report, null, 2));
  browser.close();
  const failed = report.scenarios.filter(item => !item.passed);
  console.log(JSON.stringify({ passed: report.checks.filter(item => item.passed).length,
    failed: report.checks.filter(item => !item.passed).length,
    scenarioFailures: failed.map(item => ({ name: item.name, error: item.error })),
    errors: report.errors.length, report: output + '/progression-report.json' }, null, 2));
  if (failed.length || report.errors.length) process.exitCode = 1;
}
