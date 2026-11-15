// Fourth-chapter progression checks through normal controls and real routes.
// QA time advancement uses the shipped update loop. No movement warp is used.
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const BASE = (process.env.BASE_URL || 'http://127.0.0.1:4196').replace(/\/$/, '');
const CDP = (process.env.CDP_URL || 'http://127.0.0.1:9373').replace(/\/$/, '');
const output = process.env.QA_OUTPUT_DIR || fileURLToPath(new URL('./artifacts/ch4-detail-20261115/playthrough/', import.meta.url));
await fs.mkdir(output, { recursive: true });
const report = { method: 'Isolated Chrome contexts, normal clicks, keyboard and touch input, real route movement, QA-only time. Legal save checkpoints exercise the counter cavity, moving table, portals, removed supports and chapter entry. Transition pointer checks stop RAF scheduling while keeping the game unpaused. Focus emulation is enabled for gameplay; audio background behavior is covered separately.', checks: [], scenarios: [], errors: [], resourceFailures: [], initializationRetries: [], screenshots: [] };
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

async function connect(url, label) {
  const socket = new WebSocket(url);
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
  let sequence = 0;
  const pending = new Map();
  const requests = new Map();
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
    } else if (message.method === 'Network.requestWillBeSent') {
      requests.set(message.params.requestId, message.params.request.url);
    } else if (message.method === 'Network.loadingFailed' && ['Script', 'Document'].includes(message.params.type)) {
      report.resourceFailures.push({ label, url: requests.get(message.params.requestId), ...message.params });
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
const liveContexts = new Set();
const liveTransports = new Set();
let activeScenario = '';
function check(name, passed, detail = null) {
  report.checks.push({ scenario: activeScenario, name, passed: !!passed, detail });
  if (!passed) throw Error(name + '\n' + JSON.stringify(detail));
}
async function eventually(page, expression) {
  for (let attempt = 0; attempt < 200; attempt++) {
    try { if (await page.evaluate(expression)) return; } catch {}
    await wait(50);
  }
  throw Error('Page did not satisfy ' + expression);
}
async function initialize(page, expression) {
  const errorsBefore = report.errors.length;
  try { await eventually(page, expression); }
  catch (error) {
    if (report.errors.length !== errorsBefore) throw error;
    report.initializationRetries.push({ scenario: activeScenario, reason: error.message });
    await page.call('Page.reload');
    await wait(150);
    await eventually(page, expression);
  }
}
async function createPage(query) {
  const { browserContextId } = await browser.call('Target.createBrowserContext');
  liveContexts.add(browserContextId);
  const { targetId } = await browser.call('Target.createTarget', { url: 'about:blank', browserContextId, newWindow: true });
  const target = (await (await fetch(CDP + '/json/list')).json()).find(item => item.id === targetId);
  const transport = await connect(target.webSocketDebuggerUrl, activeScenario);
  liveTransports.add(transport);
  const page = {
    ...transport,
    async evaluate(expression) {
      const r = await transport.call('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
      return r.result.value;
    },
    async dispose() {
      transport.close(); liveTransports.delete(transport);
      await browser.call('Target.disposeBrowserContext', { browserContextId });
      liveContexts.delete(browserContextId);
    },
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
  await initialize(page, '!!window.__dustFour');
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
async function dragWorld(page) {
  const rect = await page.evaluate('document.getElementById("world").getBoundingClientRect().toJSON()');
  const x = rect.x + rect.width * .4, y = rect.y + rect.height * .45;
  await page.call('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
  await page.call('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x + 80, y: y + 40, buttons: 1 });
  await page.call('Input.dispatchMouseEvent', { type: 'mouseReleased', x: x + 80, y: y + 40, button: 'left', clickCount: 1 });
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
async function seedSave(page, fixture, { resume = true } = {}) {
  await page.evaluate(`(async () => {
    const { createState, commitLine, eventOf } = await import('./chapter-four-state.js?v=lights-20261114');
    const { getGeometry } = await import('./chapter-four-geometry.js?v=lights-20261114');
    const fixture = ${JSON.stringify(fixture)};
    const state = createState(fixture.stage);
    state.muted = fixture.muted === true;
    if (fixture.checkpoint) {
      for (let guard = 0; guard < 400; guard++) {
        if (eventOf(state)?.id === fixture.checkpoint.event && state.lineIndex === fixture.checkpoint.line) break;
        if (!commitLine(state)) throw Error('Checkpoint is unavailable');
      }
    }
    state.room = fixture.room;
    if (fixture.entry) state.entry = fixture.entry;
    if (fixture.support) {
      const surface = getGeometry(state.room, state).surfaces.find(item => item.id === fixture.support);
      if (!surface) throw Error('Support is unavailable');
      state.dust = { x: (surface.x1 + surface.x2) / 2, y: surface.y - 2, support: surface.id, offset: .5 };
    } else state.dust = { ...fixture.dust, support: null, offset: 0 };
    localStorage.setItem('dust.chapter.four.v1', JSON.stringify(state));
  })()`);
  await page.call('Page.reload');
  await wait(150);
  await initialize(page, '!!window.__dustFour && !document.getElementById("continue").hidden');
  if (resume) await click(page, '#continue');
}
async function moveAxis(page, keyName, axis, target) {
  const before = (await page.snapshot()).dust[axis];
  const direction = Math.sign(target - before);
  await page.call('Input.dispatchKeyEvent', { type: 'keyDown', key: keyName });
  try {
    for (let elapsed = 0; elapsed < 12; elapsed += .05) {
      const position = (await page.snapshot()).dust[axis];
      if (Math.abs(position - target) < 5 || (position - target) * direction >= 0) return;
      await page.advance(.05);
    }
    throw Error('Manual movement did not reach ' + axis + '=' + target);
  } finally { await page.call('Input.dispatchKeyEvent', { type: 'keyUp', key: keyName }); }
}
async function travelTouch(page, kind) {
  const point = await page.evaluate(`(() => {
    const zone = window.__dustStick.snapshot().zone;
    for (let y = zone.bottom - 25; y > zone.top + 35; y -= 25) {
      for (let x = zone.left + 70; x < zone.right - 50; x += 40) {
        const hit = document.elementFromPoint(x, y);
        if (hit && !hit.closest('button,a,.c4-caption,.c4-overlay')) return { x, y };
      }
    }
    return null;
  })()`);
  check('随行存在可用摇杆区域 ' + kind, !!point, await page.evaluate('window.__dustStick.snapshot()'));
  const before = (await page.snapshot()).travel.foldX;
  await page.call('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...point, id: 1 }] });
  await page.call('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: point.x + 20, y: point.y - 35, id: 1 }] });
  await page.advance(.4);
  const state = await page.snapshot();
  await page.call('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  check('随行摇杆能横移并向上探头 ' + kind, state.travel.foldX > before + .05 && state.travel.pose === 'peek', state.travel);
  check('随行松手摇杆复位 ' + kind, await page.evaluate('!window.__dustStick.snapshot().active'));
}
async function capture(page, name) {
  const shot = await page.call('Page.captureScreenshot', { format: 'png' });
  await fs.writeFile(output + '/' + name + '.png', Buffer.from(shot.data, 'base64'));
  report.screenshots.push(name + '.png');
}
async function scenario(name, query, run) {
  activeScenario = name;
  let page = null;
  try {
    page = await createPage(query);
    await run(page);
    report.scenarios.push({ name, passed: true });
  } catch (error) {
    report.scenarios.push({ name, passed: false, error: error.stack, state: page ? await page.snapshot().catch(() => null) : null });
    if (page) await capture(page, name + '-failure').catch(() => {});
  } finally { if (page) { await page.dispose(); await wait(100); } }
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
    await initialize(page, '!!window.__dustFour && !document.getElementById("continue").hidden');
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
    await initialize(page, '!!window.__dustFour && !document.getElementById("continue").hidden');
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
    await key(page, 'e', .3);
    check('暂停层外没有仍可触发的主动作', await page.evaluate('document.querySelectorAll("#context-actions button").length === 0 && document.getElementById("next").disabled'), await page.snapshot());
    check('暂停时E保持时段与承托', (await page.snapshot()).stageId === paused.stageId && JSON.stringify((await page.snapshot()).dust) === JSON.stringify(paused.dust), await page.snapshot());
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

  await scenario('transition-pointer-guard', 'qa=1', async page => {
    await start(page);
    await page.advance(400);
    await settle(page);
    // Stop only the browser's frame scheduling. The game's pause flag stays false,
    // and explicit advances still execute the shipped update and drawing paths.
    await page.evaluate('window.requestAnimationFrame = () => 0');
    await wait(100);
    await click(page, '[data-action=next-stage]');
    await page.advance(.2);
    let before = await page.snapshot();
    check('跨时来源半段仍在正常非暂停状态', before.transition?.phase === 'source' && !before.paused && !before.frozen, before);
    await dragWorld(page);
    let after = await page.snapshot();
    check('来源半段拖画布不会改变位置或承托', JSON.stringify(after.dust) === JSON.stringify(before.dust), { before: before.dust, after: after.dust });
    await page.advance(.5);
    before = await page.snapshot();
    check('跨时目标半段已提交到下段', before.transition?.phase === 'target' && before.stageId === 'spring', before);
    await dragWorld(page);
    after = await page.snapshot();
    check('目标半段拖画布不会改变位置或承托', JSON.stringify(after.dust) === JSON.stringify(before.dust), { before: before.dust, after: after.dust });
    await page.advance(.5);
    check('拦截拖动后跨时仍能正常完成', !(await page.snapshot()).transition && (await page.snapshot()).stageId === 'spring', await page.snapshot());
  });

  await scenario('subpixel-route-arrival', 'qa=1', async page => {
    const target = await page.evaluate(`(() => {
      const rect = document.getElementById('world').getBoundingClientRect();
      const x = Math.round(rect.x + 300 / 768 * rect.width);
      const y = Math.round(rect.y + 263 / 432 * rect.height);
      return { x, y, logicalX: (x - rect.x) / rect.width * 768, logicalY: (y - rect.y) / rect.height * 432 };
    })()`);
    await page.call('Page.addScriptToEvaluateOnNewDocument', { source: 'window.requestAnimationFrame = () => 0' });
    await seedSave(page, { stage: 'window', room: 'schoolhall', dust: { x: target.logicalX + .03, y: target.logicalY } });
    await page.call('Input.dispatchMouseEvent', { type: 'mousePressed', x: target.x, y: target.y, button: 'left', clickCount: 1 });
    await page.call('Input.dispatchMouseEvent', { type: 'mouseReleased', x: target.x, y: target.y, button: 'left', clickCount: 1 });
    await page.advance(1);
    check('合法亚像素近点也能完成自动靠近', !(await page.snapshot()).route, await page.snapshot());
  });

  for (const portal of [
    { stage: 'commute', room: 'room', to: 'hall', dust: { x: 735, y: 272 }, out: 'd', back: 'a' },
    { stage: 'office-afternoon', room: 'office', to: 'officehall', dust: { x: 35, y: 277 }, out: 'a', back: 'd' },
    { stage: 'graduation', room: 'dorm', to: 'schoolhall', dust: { x: 735, y: 270 }, out: 'd', back: 'a' },
  ]) {
    await scenario('portal-' + portal.room, 'qa=1', async page => {
      await seedSave(page, portal);
      await page.call('Input.dispatchKeyEvent', { type: 'keyDown', key: portal.out });
      await page.advance(.2);
      check('按住方向键可正常穿门 ' + portal.room, (await page.snapshot()).room === portal.to, await page.snapshot());
      await page.advance(.25);
      check('穿门后持续原方向不会反弹 ' + portal.room, (await page.snapshot()).room === portal.to, await page.snapshot());
      await page.call('Input.dispatchKeyEvent', { type: 'keyUp', key: portal.out });
      await key(page, portal.back, .7);
      check('松手并反向仍可主动返回 ' + portal.room, (await page.snapshot()).room === portal.room, await page.snapshot());
    });
  }

  for (const removal of [
    { stage: 'movein', room: 'room', support: 'carton', checkpoint: { event: 'make-bed', line: 2 }, flag: 'cartonsFlat', next: 'first-night' },
    { stage: 'home-night', room: 'room', support: 'stool', checkpoint: { event: 'return-stool', line: 0 }, flag: 'stoolReturned', next: null },
  ]) {
    await scenario('removed-' + removal.support, 'qa=1', async page => {
      await seedSave(page, removal);
      check('合法读档保持即将移除的承托 ' + removal.support, (await page.snapshot()).dust.support === removal.support, await page.snapshot());
      await page.advance(200);
      const state = await page.snapshot();
      const legal = await page.evaluate(`(async () => {
        const { getGeometry } = await import('./chapter-four-geometry.js?v=lights-20261114');
        const state = window.__dustFour.snapshot();
        return getGeometry(state.room, state).surfaces.some(surface => surface.id === state.dust.support);
      })()`);
      check('承托移除后能落到仍存在的表面 ' + removal.support, state.flags[removal.flag] && state.dust.support !== removal.support && legal && !state.route, state);
      await click(page, '[data-action=next-stage]');
      await page.advance(2);
      const after = await page.snapshot();
      check('承托移除后仍可继续下一段 ' + removal.support, removal.next ? after.stageId === removal.next : after.completed, after);
    });
  }

  await scenario('entry-return-to-dorm', 'qa=1', async page => {
    await seedSave(page, { stage: 'window', room: 'schoolhall', dust: { x: 672, y: 290 }, entry: { phase: 'corridor', x: 736, y: 271 } });
    await key(page, 'd', .2);
    check('承接走廊允许手动回宿舍', (await page.snapshot()).room === 'dorm' && !!(await page.snapshot()).entry, await page.snapshot());
    await moveAxis(page, 'ArrowUp', 'y', 190);
    check('进入宿舍后抬升不会被反弹回走廊', (await page.snapshot()).room === 'dorm', await page.snapshot());
    await moveAxis(page, 'a', 'x', 264);
    await moveAxis(page, 'ArrowDown', 'y', 263);
    let state = await page.snapshot();
    check('宿舍同坐标不会提前清除走廊承接', state.room === 'dorm' && !!state.entry, state);
    await click(page, '[data-action=entry]');
    await waitRoute(page, 30);
    state = await page.snapshot();
    check('实际回到走廊窗台后才结束承接', state.room === 'schoolhall' && !state.entry, state);
  });

  for (const launch of ['continue', 'start']) {
    await scenario('intro-sound-' + launch, 'qa=1', async page => {
      await page.evaluate('localStorage.setItem("dust.chapter.three.v1",JSON.stringify({version:2,act:5,completed:true,muted:false}))');
      await seedSave(page, { stage: 'spring', room: 'schoolhall', dust: { x: 264, y: 263 }, muted: true }, { resume: false });
      check('启程前声音UI优先反映本章静音存档 ' + launch, (await page.snapshot()).muted && await page.evaluate('document.getElementById("sound").getAttribute("aria-pressed") === "false"'), await page.snapshot());
      await click(page, '#sound');
      check('启程前切换声音立即更新当前选择 ' + launch, !(await page.snapshot()).muted && await page.evaluate('document.getElementById("sound").getAttribute("aria-pressed") === "true"'), await page.snapshot());
      await click(page, '#' + launch);
      const state = await page.snapshot();
      const saved = await page.evaluate('JSON.parse(localStorage.getItem("dust.chapter.four.v1"))');
      check('进入游戏保留刚选声音并保存 ' + launch, !state.muted && !saved.muted && state.stageId === (launch === 'continue' ? 'spring' : 'window'), { state, savedMuted: saved.muted });
    });
  }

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
      await travelTouch(page, journey.kind);
      await click(page, '#pause');
      const pausedTravel = (await page.snapshot()).travel;
      await page.evaluate('document.querySelector("[data-travel-pose=fold]").click()');
      await key(page, 'e', .5);
      check('随行暂停后姿态按钮全部禁用 ' + journey.kind, await page.evaluate('[...document.querySelectorAll("[data-travel-pose]")].every(button => button.disabled)'));
      check('随行暂停期间姿态与段落保持 ' + journey.kind, JSON.stringify((await page.snapshot()).travel) === JSON.stringify(pausedTravel), await page.snapshot());
      await click(page, '#resume');
      await capture(page, 'journey-' + journey.kind);
      await page.advance(100);
      check('随行自然结束并到达下段', (await page.snapshot()).stageId === journey.to && !(await page.snapshot()).travel, await page.snapshot());
    });
  }
} finally {
  report.checks.push({ scenario: 'suite', name: '新增游玩路径没有脚本异常', passed: report.errors.length === 0, detail: report.errors });
  await fs.writeFile(output + '/progression-report.json', JSON.stringify(report, null, 2));
  for (const transport of liveTransports) transport.close();
  for (const browserContextId of liveContexts) await browser.call('Target.disposeBrowserContext', { browserContextId }).catch(() => {});
  browser.close();
  const failed = report.scenarios.filter(item => !item.passed);
  console.log(JSON.stringify({ passed: report.checks.filter(item => item.passed).length,
    failed: report.checks.filter(item => !item.passed).length,
    scenarioFailures: failed.map(item => ({ name: item.name, error: item.error })),
    errors: report.errors.length, report: output + '/progression-report.json' }, null, 2));
  if (failed.length || report.errors.length) process.exitCode = 1;
}
