// Fourth-chapter input boundaries and dialog usability through isolated Chrome.
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const BASE = (process.env.BASE_URL || 'http://127.0.0.1:4250').replace(
  /\/$/,
  '',
);
const CDP = (process.env.CDP_URL || 'http://127.0.0.1:9451').replace(/\/$/, '');
const output =
  process.env.QA_OUTPUT_DIR ||
  fileURLToPath(
    new URL('./artifacts/ch4-multiround-20261115/ui-stress/', import.meta.url),
  );
await fs.mkdir(output, { recursive: true });
const report = {
  method:
    'Isolated Chrome contexts, normal mouse, keyboard and multi-touch CDP input. Legal checkpoints use shipped state constructors and line commits. RAF scheduling is disabled for deterministic input checks while the unpaused shipped update loop advances through the QA hook. DOM reads inspect focus, clipping and pointer capture.',
  checks: [],
  scenarios: [],
  errors: [],
  resourceFailures: [],
  layouts: [],
  screenshots: [],
};
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let activeScenario = '';
async function connect(url) {
  const socket = new WebSocket(url);
  await new Promise((resolve, reject) => {
    socket.onopen = resolve;
    socket.onerror = reject;
  });
  let sequence = 0;
  const pending = new Map();
  const requests = new Map();
  socket.onmessage = (event) => {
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
      report.errors.push({
        scenario: activeScenario,
        text: detail.exception?.description || detail.text,
      });
    } else if (message.method === 'Network.requestWillBeSent') {
      requests.set(message.params.requestId, message.params.request.url);
    } else if (
      message.method === 'Network.loadingFailed' &&
      ['Script', 'Document'].includes(message.params.type)
    ) {
      report.resourceFailures.push({
        scenario: activeScenario,
        url: requests.get(message.params.requestId),
        ...message.params,
      });
    }
  };
  return {
    close() {
      socket.close();
    },
    call(method, params = {}) {
      return new Promise((resolve, reject) => {
        const id = ++sequence;
        const timer = setTimeout(() => {
          pending.delete(id);
          reject(Error('CDP timeout ' + method));
        }, 20000);
        pending.set(id, { resolve, reject, timer });
        socket.send(JSON.stringify({ id, method, params }));
      });
    },
  };
}
const info = await (await fetch(CDP + '/json/version')).json();
const browser = await connect(info.webSocketDebuggerUrl);
const contexts = new Set();
const transports = new Set();
function check(name, passed, detail = null) {
  report.checks.push({
    scenario: activeScenario,
    name,
    passed: !!passed,
    detail,
  });
}
async function until(page, expression) {
  for (let attempt = 0; attempt < 160; attempt++) {
    try {
      if (await page.evaluate(expression)) return;
    } catch {}
    await wait(50);
  }
  throw Error('Page did not satisfy ' + expression);
}
async function size(page, width, height) {
  await page.call('Emulation.setDeviceMetricsOverride', {
    width,
    height,
    deviceScaleFactor: 1,
    mobile: width < 1000,
  });
  await page.call('Emulation.setTouchEmulationEnabled', {
    enabled: width < 1000,
    maxTouchPoints: 2,
  });
  await page.evaluate('scrollTo(0,0)');
  await wait(60);
}
async function createPage(width = 1440, height = 1000) {
  const { browserContextId } = await browser.call(
    'Target.createBrowserContext',
  );
  contexts.add(browserContextId);
  const { targetId } = await browser.call('Target.createTarget', {
    url: 'about:blank',
    browserContextId,
    newWindow: true,
  });
  const target = (await (await fetch(CDP + '/json/list')).json()).find(
    (item) => item.id === targetId,
  );
  const transport = await connect(target.webSocketDebuggerUrl);
  transports.add(transport);
  const page = {
    ...transport,
    async evaluate(expression) {
      const result = await transport.call('Runtime.evaluate', {
        expression,
        awaitPromise: true,
        returnByValue: true,
      });
      if (result.exceptionDetails)
        throw Error(
          result.exceptionDetails.exception?.description ||
            result.exceptionDetails.text,
        );
      return result.result.value;
    },
    snapshot() {
      return page.evaluate('window.__dustFour.snapshot()');
    },
    advance(seconds) {
      return page.evaluate(`window.__dustFour.advance(${seconds})`);
    },
    async dispose() {
      transport.close();
      transports.delete(transport);
      await browser.call('Target.disposeBrowserContext', { browserContextId });
      contexts.delete(browserContextId);
    },
  };
  await page.call('Runtime.enable');
  await page.call('Page.enable');
  await page.call('Network.enable');
  await page.call('Network.setCacheDisabled', { cacheDisabled: true });
  await page.call('Emulation.setFocusEmulationEnabled', { enabled: true });
  await page.call('Page.addScriptToEvaluateOnNewDocument', {
    source: 'window.requestAnimationFrame = () => 0',
  });
  await size(page, width, height);
  await page.call('Page.navigate', { url: BASE + '/chapter-four.html?qa=1' });
  await until(page, '!!window.__dustFour && !!window.__dustStick');
  await page.evaluate('document.fonts.ready.then(() => true)');
  return page;
}
async function pointFor(page, selector, scroll = false) {
  return page.evaluate(`(() => {
    const node = document.querySelector(${JSON.stringify(selector)});
    if (!node || node.hidden || node.disabled || !node.getClientRects().length) return null;
    ${scroll ? "node.scrollIntoView({block:'nearest'});" : ''}
    const rect = node.getBoundingClientRect();
    const x = rect.x + rect.width / 2, y = rect.y + rect.height / 2;
    const hit = document.elementFromPoint(x, y);
    return { x, y, rect:rect.toJSON(), visible:rect.width > 0 && rect.height > 0 && rect.top >= -1 && rect.bottom <= innerHeight + 1 && !!hit && node.contains(hit), hit:hit?.id || hit?.className };
  })()`);
}
async function mouse(page, point, type = 'mousePressed', extra = {}) {
  await page.call('Input.dispatchMouseEvent', {
    type,
    x: point.x,
    y: point.y,
    button: 'left',
    clickCount: 1,
    ...extra,
  });
}
async function click(page, selector, scroll = false) {
  const point = await pointFor(page, selector, scroll);
  if (!point?.visible)
    throw Error(
      'Control is not reachable ' + selector + '\n' + JSON.stringify(point),
    );
  await mouse(page, point);
  await mouse(page, point, 'mouseReleased');
  await page.advance(0);
}
async function key(page, key, modifiers = 0) {
  const code =
    key === 'Tab' ? 9 : key === 'Escape' ? 27 : key === 'Enter' ? 13 : 0;
  await page.call('Input.dispatchKeyEvent', {
    type: 'keyDown',
    key,
    code: key,
    modifiers,
    windowsVirtualKeyCode: code,
    ...(key === 'Enter' ? { text: '\r', unmodifiedText: '\r' } : {}),
  });
  await page.call('Input.dispatchKeyEvent', {
    type: 'keyUp',
    key,
    code: key,
    modifiers,
    windowsVirtualKeyCode: code,
  });
  await page.advance(0);
}
async function start(page) {
  await click(page, '#start');
  await click(page, '#sound');
}
async function focus(page) {
  return page.evaluate(
    '({id:document.activeElement?.id,tag:document.activeElement?.tagName,text:document.activeElement?.textContent?.trim().slice(0,80)})',
  );
}
async function touch(page, type, points) {
  await page.call('Input.dispatchTouchEvent', {
    type,
    touchPoints: points.map((point) => ({ id: 1, ...point })),
  });
  await page.advance(0);
}
async function screenshot(page, name) {
  const shot = await page.call('Page.captureScreenshot', { format: 'png' });
  await fs.writeFile(
    output + '/' + name + '.png',
    Buffer.from(shot.data, 'base64'),
  );
  report.screenshots.push(name + '.png');
}
async function reload(page) {
  const origin = await page.evaluate('performance.timeOrigin');
  await page.call('Page.reload');
  await until(
    page,
    `performance.timeOrigin !== ${origin} && !!window.__dustFour`,
  );
}
async function seedSave(page, stage, { ready = false, resume = true } = {}) {
  const record = await page.evaluate(`(async () => {
    const {createState,commitLine,storyReady} = await import('./chapter-four-state.js?v=lights-20261114');
    const {getGeometry} = await import('./chapter-four-geometry.js?v=ch4-detail-20261115');
    const state=createState(${JSON.stringify(stage)});
    if (${ready}) for(let guard=0; !storyReady(state) && guard<200; guard++) {
      if (!commitLine(state)) throw Error('Could not commit legal checkpoint');
    }
    const geometry=getGeometry(state.room,state);
    const target=geometry.targets.find(item=>item.id==='coat') || geometry.targets[0];
    const surface=geometry.surfaces.find(item=>item.id===target?.surfaceId) || geometry.surfaces[0];
    state.dust={x:(surface.x1+surface.x2)/2,y:surface.y-2,support:surface.id,offset:.5};
    state.muted=true;
    return JSON.stringify(state);
  })()`);
  const injection = await page.call('Page.addScriptToEvaluateOnNewDocument', {
    source: `localStorage.setItem('dust.chapter.four.v1',${JSON.stringify(record)})`,
  });
  await reload(page);
  await page.call('Page.removeScriptToEvaluateOnNewDocument', {
    identifier: injection.identifier,
  });
  await until(page, '!document.getElementById("continue").hidden');
  if (resume) await click(page, '#continue');
}
async function scenario(name, run, width = 1440, height = 1000) {
  activeScenario = name;
  let page;
  const firstCheck = report.checks.length;
  try {
    page = await createPage(width, height);
    await run(page);
    const failed = report.checks
      .slice(firstCheck)
      .filter((item) => !item.passed);
    report.scenarios.push({
      name,
      passed: failed.length === 0,
      failed: failed.map((item) => item.name),
    });
    if (failed.length) await screenshot(page, name + '-failure');
  } catch (error) {
    report.scenarios.push({
      name,
      passed: false,
      error: error.stack,
      state: page ? await page.snapshot().catch(() => null) : null,
    });
    if (page) await screenshot(page, name + '-failure').catch(() => {});
  } finally {
    if (page) await page.dispose();
    await wait(80);
  }
}

try {
  await scenario('dialog-keyboard-focus', async (page) => {
    await start(page);
    await key(page, 'Escape');
    check(
      '键盘打开暂停后焦点位于暂停层',
      await page.evaluate(
        'document.getElementById("pause-screen").contains(document.activeElement)',
      ),
      await focus(page),
    );
    await key(page, 'Tab', 8);
    check(
      '暂停层反向Tab不会落到下层',
      await page.evaluate(
        'document.getElementById("pause-screen").contains(document.activeElement)',
      ),
      await focus(page),
    );
    await click(page, '#chapters');
    await key(page, 'Tab', 8);
    check(
      '目录首项反向Tab仍在目录内',
      await page.evaluate(
        'document.getElementById("chapter-menu").contains(document.activeElement)',
      ),
      await focus(page),
    );
    await key(page, 'Escape');
    check(
      '收起目录回到原暂停层继续按钮',
      (await focus(page)).id === 'resume' && (await page.snapshot()).paused,
      await focus(page),
    );
    await click(page, '#memories');
    await key(page, 'Escape');
    check(
      '从暂停收起记忆后焦点回到暂停层',
      await page.evaluate(
        'document.getElementById("pause-screen").contains(document.activeElement)',
      ),
      { focus: await focus(page), state: await page.snapshot() },
    );
    await click(page, '#resume');
    check(
      '关闭所有叠层后恢复画布键盘输入',
      (await focus(page)).id === 'world' && !(await page.snapshot()).frozen,
      await focus(page),
    );
  });

  await scenario(
    'intro-viewport-matrix',
    async (page) => {
      for (const saved of [false, true]) {
        if (saved) await seedSave(page, 'spring', { resume: false });
        for (const [width, height] of [
          [320, 480],
          [320, 568],
          [568, 320],
          [667, 375],
          [844, 390],
          [1440, 1000],
        ]) {
          await size(page, width, height);
          const layout = await page.evaluate(`(() => {
          const intro=document.getElementById('intro');
          const boundary=intro.getBoundingClientRect();
          return {width:innerWidth,height:innerHeight,scrollWidth:document.documentElement.scrollWidth,boundary:boundary.toJSON(),buttons:[...intro.querySelectorAll('button')].filter(node=>!node.hidden).map(node=>{
            const rect=node.getBoundingClientRect(),hit=document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2);
            return {id:node.id,rect:rect.toJSON(),within:rect.top>=boundary.top-1&&rect.bottom<=boundary.bottom+1&&rect.left>=boundary.left-1&&rect.right<=boundary.right+1,reachable:!!hit&&node.contains(hit)};
          })};
        })()`);
          const label = (saved ? 'saved' : 'new') + '-' + width + 'x' + height;
          report.layouts.push({ scenario: activeScenario, label, ...layout });
          check(
            '启程按钮完整可达 ' + label,
            layout.scrollWidth <= width + 1 &&
              layout.buttons.every((item) => item.within && item.reachable),
            layout,
          );
          await screenshot(page, 'intro-' + label);
        }
      }
    },
    390,
    844,
  );

  await scenario(
    'touch-cancel-and-modal',
    async (page) => {
      await start(page);
      const rect = await page.evaluate(
        'document.getElementById("world").getBoundingClientRect().toJSON()',
      );
      const point = {
        x: rect.x + rect.width * 0.48,
        y: rect.y + rect.height * 0.42,
      };
      const before = await page.snapshot();
      await touch(page, 'touchStart', [point]);
      await touch(page, 'touchMove', [{ x: point.x + 22, y: point.y - 15 }]);
      await touch(page, 'touchCancel', []);
      const cancelled = await page.snapshot();
      check(
        '画布手势取消前确实移动尘埃',
        Math.hypot(
          cancelled.dust.x - before.dust.x,
          cancelled.dust.y - before.dust.y,
        ) > 5,
        { before: before.dust, after: cancelled.dust },
      );
      await page.advance(0.5);
      const afterCancel = await page.snapshot();
      check(
        '取消画布拖动后不会继续沿拖动方向漂移',
        Math.abs(afterCancel.dust.x - cancelled.dust.x) < 3 &&
          afterCancel.dust.y >= cancelled.dust.y - 1,
        { cancelled: cancelled.dust, after: afterCancel.dust },
      );
      const zone = await page.evaluate('window.__dustStick.snapshot().zone');
      const stickPoint = { x: 75, y: zone.bottom - 24 };
      await touch(page, 'touchStart', [stickPoint]);
      await touch(page, 'touchMove', [
        { x: stickPoint.x + 30, y: stickPoint.y - 15 },
      ]);
      check(
        '取消前摇杆确实有方向输入',
        await page.evaluate(
          'window.__dustStick.snapshot().active&&window.__dustStick.snapshot().mag>.5',
        ),
        await page.evaluate('window.__dustStick.snapshot()'),
      );
      await touch(page, 'touchCancel', []);
      check(
        'pointercancel让摇杆完全复位',
        await page.evaluate(
          '!window.__dustStick.snapshot().active&&window.__dustStick.snapshot().mag===0',
        ),
        await page.evaluate('window.__dustStick.snapshot()'),
      );
      const gust = await pointFor(page, '#gust');
      await touch(page, 'touchStart', [{ x: gust.x, y: gust.y }]);
      const gustBefore = await page.snapshot();
      await page.advance(0.15);
      const gustActive = await page.snapshot();
      check(
        '借风触摸按住期间可以抬升',
        gustActive.dust.y < gustBefore.dust.y - 4,
        { before: gustBefore.dust, active: gustActive.dust },
      );
      await touch(page, 'touchCancel', []);
      await page.advance(0.4);
      const gustCancelled = await page.snapshot();
      check(
        '取消借风后不会持续抬升',
        gustCancelled.dust.y >= gustActive.dust.y - 1,
        { active: gustActive.dust, after: gustCancelled.dust },
      );
      await touch(page, 'touchStart', [stickPoint]);
      await touch(page, 'touchMove', [
        { x: stickPoint.x + 30, y: stickPoint.y - 15 },
      ]);
      await key(page, 'Escape');
      const modal = await page.snapshot();
      check(
        '打开暂停立即释放活跃摇杆',
        modal.paused &&
          (await page.evaluate('!window.__dustStick.snapshot().active')),
        modal,
      );
      await touch(page, 'touchMove', [
        { x: stickPoint.x + 60, y: stickPoint.y - 35 },
      ]);
      await page.advance(5);
      check(
        '暂停遮罩期间旧手指移动不会推动世界',
        JSON.stringify((await page.snapshot()).dust) ===
          JSON.stringify(modal.dust),
        await page.snapshot(),
      );
      await touch(page, 'touchEnd', []);
      await click(page, '#resume');
      await page.advance(0.4);
      check(
        '关闭暂停后没有残留摇杆输入',
        await page.evaluate('!window.__dustStick.snapshot().active'),
        await page.evaluate('window.__dustStick.snapshot()'),
      );
    },
    390,
    844,
  );

  await scenario(
    'short-landscape-pause-scroll',
    async (page) => {
      await seedSave(page, 'home-night', { ready: true });
      await size(page, 568, 320);
      await click(page, '#pause');
      const overlay = await page.evaluate(
        'document.getElementById("pause-screen").getBoundingClientRect().toJSON()',
      );
      check(
        '短横屏暂停层拥有独立滚动内容',
        await page.evaluate(
          'document.getElementById("pause-screen").scrollHeight>document.getElementById("pause-screen").clientHeight',
        ),
        overlay,
      );
      const before = await page.evaluate(
        'document.getElementById("pause-screen").scrollTop',
      );
      const point = {
        x: overlay.x + overlay.width * 0.5,
        y: overlay.bottom - 10,
      };
      await touch(page, 'touchStart', [point]);
      for (let n = 1; n <= 5; n++) {
        await touch(page, 'touchMove', [{ x: point.x, y: point.y - n * 12 }]);
        await wait(20);
      }
      await touch(page, 'touchEnd', []);
      await wait(100);
      const scroll = await page.evaluate(
        'document.getElementById("pause-screen").scrollTop',
      );
      check('真实手势能滚动短横屏暂停内容', scroll > before + 5, {
        before,
        scroll,
      });
      check(
        '暂停滚动不会启动摇杆',
        await page.evaluate('!window.__dustStick.snapshot().active'),
        await page.evaluate('window.__dustStick.snapshot()'),
      );
      await click(page, '#restart', true);
      check(
        '滚动后重新开始确认可见',
        await page.evaluate(
          '!document.getElementById("restart-confirm").hidden',
        ),
      );
      await click(page, '#restart-no', true);
      check(
        '取消重新开始仍保留原时段',
        (await page.snapshot()).stageId === 'home-night' &&
          (await page.snapshot()).paused,
        await page.snapshot(),
      );
      await click(page, '#resume', true);
      check(
        '短横屏暂停滚动后仍可继续游玩',
        !(await page.snapshot()).frozen,
        await page.snapshot(),
      );
      await screenshot(page, 'short-landscape-resumed');
    },
    390,
    844,
  );

  await scenario('ending-and-restart-focus', async (page) => {
    await seedSave(page, 'home-night', { ready: true });
    await click(page, '[data-action=next-stage]');
    check(
      '正常结章后焦点落在再待一会儿',
      (await focus(page)).id === 'stay' && (await page.snapshot()).completed,
      await focus(page),
    );
    await key(page, 'Tab', 8);
    const previous = await focus(page);
    check(
      '结章首按钮反向Tab回到前一可聚焦链接',
      previous.tag === 'A' && previous.text.includes('终章'),
      previous,
    );
    await key(page, 'Tab');
    check(
      '结章末按钮Tab回到首按钮',
      (await focus(page)).id === 'stay',
      await focus(page),
    );
    await click(page, '#ending-chapters');
    await click(page, '#chapter-current');
    check(
      '结章收起目录后焦点回到结章',
      (await focus(page)).id === 'stay',
      await focus(page),
    );
    await click(page, '#memories');
    await key(page, 'Escape');
    check(
      '结章收起记忆后焦点回到结章',
      (await focus(page)).id === 'stay',
      await focus(page),
    );
    await reload(page);
    await until(page, '!document.getElementById("continue").hidden');
    await click(page, '#continue');
    check(
      '已完成存档继续后焦点在结章首按钮',
      (await focus(page)).id === 'stay' && (await page.snapshot()).completed,
      await focus(page),
    );
    await click(page, '#stay');
    check(
      '离开结章遮罩后画布获得焦点',
      (await focus(page)).id === 'world' && !(await page.snapshot()).frozen,
      await focus(page),
    );
    await click(page, '#pause');
    await click(page, '#restart', true);
    check(
      '打开重新开始确认时焦点在确认按钮',
      (await focus(page)).id === 'restart-yes',
      await focus(page),
    );
    await click(page, '#restart-no', true);
    check(
      '取消重新开始后焦点回到原按钮',
      (await focus(page)).id === 'restart',
      await focus(page),
    );
    await click(page, '#restart', true);
    await key(page, 'Enter');
    check(
      '键盘确认重新开始后恢复首幕与画布焦点',
      (await page.snapshot()).stageId === 'window' &&
        !(await page.snapshot()).paused &&
        (await focus(page)).id === 'world',
      { focus: await focus(page), state: await page.snapshot() },
    );
  });

  await scenario('rapid-confirmation', async (page) => {
    await seedSave(page, 'spring', { ready: true });
    const point = await pointFor(page, '[data-action=next-stage]');
    for (let n = 0; n < 10; n++) {
      await mouse(page, point);
      await mouse(page, point, 'mouseReleased');
      await page.advance(0.015);
    }
    const transition = await page.snapshot();
    check(
      '连续点击确认只创建一次跨时',
      transition.transition?.from === 'spring' &&
        transition.transition?.to === 'graduation' &&
        transition.stageId === 'spring',
      transition,
    );
    await page.advance(1.1);
    check(
      '连续点击跨时后只进入下一时段',
      (await page.snapshot()).stageId === 'graduation' &&
        !(await page.snapshot()).transition,
      await page.snapshot(),
    );
    await seedSave(page, 'graduation', { ready: true });
    await click(page, '[data-action=next-stage]');
    if (!(await page.snapshot()).travel) {
      await page.advance(30);
      await click(page, '[data-action=next-stage]');
    }
    const before = await page.snapshot();
    check(
      '衣料就位后能开始毕业随行',
      before.travel?.kind === 'graduate',
      before,
    );
    const next = await pointFor(page, '#next');
    for (let n = 0; n < 12; n++) {
      await mouse(page, next);
      await mouse(page, next, 'mouseReleased');
      await page.advance(0.02);
    }
    const rapid = await page.snapshot();
    check(
      '随行连续点击遵守最短段落时长',
      rapid.travel?.index === before.travel?.index &&
        rapid.stageId === 'graduation',
      rapid,
    );
    await page.advance(1.2);
    await click(page, '#next');
    check(
      '连续点击后经过最短时长仍可正常推进',
      (await page.snapshot()).travel?.index === before.travel.index + 1,
      await page.snapshot(),
    );
    await page.advance(100);
    check(
      '连续点击测试后仍能正常完成随行',
      (await page.snapshot()).stageId === 'movein' &&
        !(await page.snapshot()).travel,
      await page.snapshot(),
    );
  });

  await scenario(
    'multitouch-and-rotation',
    async (page) => {
      await start(page);
      const point = { x: 75, y: 820, id: 1 };
      const shifted = { ...point, x: 105, y: 805 };
      const gust = await pointFor(page, '#gust');
      const second = { x: gust.x, y: gust.y, id: 2 };
      await touch(page, 'touchStart', [point]);
      await touch(page, 'touchMove', [shifted]);
      await touch(page, 'touchStart', [shifted, second]);
      const before = await page.snapshot();
      await page.advance(0.2);
      const active = await page.snapshot();
      check(
        '双指摇杆与借风可以同时起效',
        active.dust.x > before.dust.x + 10 && active.dust.y < before.dust.y - 8,
        {
          before: before.dust,
          active: active.dust,
          stick: await page.evaluate('window.__dustStick.snapshot()'),
        },
      );
      await touch(page, 'touchEnd', [second]);
      const released = await page.snapshot();
      check(
        '松开借风手指仍保留主摇杆',
        await page.evaluate('window.__dustStick.snapshot().active'),
        await page.evaluate('window.__dustStick.snapshot()'),
      );
      await page.advance(0.2);
      const oneFinger = await page.snapshot();
      check(
        '松开借风后只保留摇杆本身的抬升分量',
        oneFinger.dust.y - released.dust.y > -15,
        { before: released.dust, after: oneFinger.dust },
      );
      await touch(page, 'touchCancel', []);
      check(
        '双指取消后摇杆复位',
        await page.evaluate(
          '!window.__dustStick.snapshot().active&&window.__dustStick.snapshot().mag===0',
        ),
      );
      await size(page, 568, 320);
      const zone = await page.evaluate('window.__dustStick.snapshot().zone');
      const rotated = { x: 60, y: 295, id: 1 };
      await touch(page, 'touchStart', [rotated]);
      await touch(page, 'touchMove', [{ ...rotated, x: 90, y: 285 }]);
      check(
        '旋转到短横屏后摇杆区域与输入更新',
        zone.right === 284 &&
          (await page.evaluate(
            'window.__dustStick.snapshot().active&&window.__dustStick.snapshot().x>.2',
          )),
        { zone, stick: await page.evaluate('window.__dustStick.snapshot()') },
      );
      await touch(page, 'touchEnd', []);
      check(
        '旋转后松手仍正常复位',
        await page.evaluate('!window.__dustStick.snapshot().active'),
      );
      await size(page, 390, 844);
      check(
        '回到竖屏后摇杆区域更新',
        await page.evaluate('window.__dustStick.snapshot().zone.right===390'),
        await page.evaluate('window.__dustStick.snapshot()'),
      );
    },
    390,
    844,
  );

  await scenario(
    'intro-memories-focus',
    async (page) => {
      for (const saved of [false, true]) {
        if (saved) await seedSave(page, 'spring', { resume: false });
        await click(page, '#memories');
        await click(page, '.dm-card');
        await key(page, 'Escape');
        check(
          '启动前记忆详情Escape返回列表 ' + saved,
          await page.evaluate(
            '!document.querySelector(".dm-list-view").hidden && !document.getElementById("dust-memories").hidden',
          ),
        );
        await key(page, 'Escape');
        check(
          '启动前收起记忆回到当前启程按钮 ' + saved,
          (await focus(page)).id === (saved ? 'continue' : 'start') &&
            !(await page.snapshot()).started,
          await focus(page),
        );
        await click(page, '#chapters');
        for (let index = 0; index < 12; index++) await key(page, 'Tab');
        check(
          '启动前目录多次Tab始终位于目录 ' + saved,
          await page.evaluate(
            'document.getElementById("chapter-menu").contains(document.activeElement)',
          ),
          await focus(page),
        );
        await key(page, 'Escape');
        check(
          '启动前收起目录回到当前启程按钮 ' + saved,
          (await focus(page)).id === (saved ? 'continue' : 'start'),
          await focus(page),
        );
      }
    },
    390,
    844,
  );

  await scenario(
    'native-lost-pointer-capture',
    async (page) => {
      await start(page);
      await page.evaluate(`window.addEventListener('pointerdown', event => {
      window.__qaLastPointer = event.pointerId;
    }, {capture:true});
    window.__qaPointerEvents=[];
    for (const type of ['pointerdown','pointermove','gotpointercapture','lostpointercapture','pointerup']) {
      window.addEventListener(type,event=>window.__qaPointerEvents.push({type,id:event.pointerId,target:event.target.className||event.target.id}),{capture:true});
    }`);
      const point = { x: 75, y: 820, id: 1 };
      await touch(page, 'touchStart', [point]);
      await touch(page, 'touchMove', [{ ...point, x: 105, y: 805 }]);
      check(
        '释放捕获前主摇杆正在移动',
        await page.evaluate(
          'window.__dustStick.snapshot().active && window.__dustStick.snapshot().mag > .5',
        ),
        await page.evaluate('window.__dustStick.snapshot()'),
      );
      const captured = await page.evaluate(`(() => {
      const deck = document.querySelector('.stick-deck');
      const captured = deck.hasPointerCapture(window.__qaLastPointer);
      deck.releasePointerCapture(window.__qaLastPointer);
      return captured;
    })()`);
      await touch(page, 'touchMove', [{ ...point, x: 110, y: 800 }]);
      await wait(100);
      check(
        '原生lostpointercapture立即清除摇杆输入',
        captured &&
          (await page.evaluate(
            '!window.__dustStick.snapshot().active && window.__dustStick.snapshot().mag === 0',
          )),
        {
          captured,
          stick: await page.evaluate('window.__dustStick.snapshot()'),
          events: await page.evaluate('window.__qaPointerEvents'),
        },
      );
      await touch(page, 'touchEnd', []);
      await touch(page, 'touchStart', [point]);
      await touch(page, 'touchMove', [{ ...point, x: 100, y: 810 }]);
      check(
        '丢失捕获后新手势仍能重新开始',
        await page.evaluate(
          'window.__dustStick.snapshot().active && window.__dustStick.snapshot().x > .2',
        ),
        await page.evaluate('window.__dustStick.snapshot()'),
      );
      await touch(page, 'touchEnd', []);
    },
    390,
    844,
  );

  await scenario(
    'gameplay-viewport-matrix',
    async (page) => {
      await start(page);
      for (const [width, height] of [
        [320, 480],
        [320, 568],
        [480, 320],
        [568, 320],
        [667, 375],
        [844, 390],
      ]) {
        await size(page, width, height);
        const controls = await page.evaluate(`(() => {
        const selectors = '#chapters,#memories,#sound,#pause,#fullscreen,#next,#gust,#interact';
        return [...document.querySelectorAll(selectors)].filter(node => !node.hidden && node.getClientRects().length).map(node => {
          const rect = node.getBoundingClientRect();
          const hit = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
          return { id:node.id, rect:rect.toJSON(), reachable:!!hit && node.contains(hit) };
        });
      })()`);
        const label = width + 'x' + height;
        report.layouts.push({ scenario: activeScenario, label, controls });
        check(
          '游玩时设置与推进控制完整可达 ' + label,
          controls.every(
            (item) =>
              item.reachable &&
              item.rect.top >= -1 &&
              item.rect.bottom <= height + 1 &&
              item.rect.left >= -1 &&
              item.rect.right <= width + 1,
          ),
          controls,
        );
        await screenshot(page, 'gameplay-' + label);
      }
    },
    390,
    844,
  );

  await scenario(
    'gust-button-keyboard',
    async (page) => {
      await start(page);
      for (
        let index = 0;
        index < 20 && (await focus(page)).id !== 'gust';
        index++
      ) {
        await key(page, 'Tab');
      }
      check(
        '借风按钮可通过键盘Tab聚焦',
        (await focus(page)).id === 'gust',
        await focus(page),
      );
      const before = await page.snapshot();
      await page.call('Input.dispatchKeyEvent', {
        type: 'keyDown',
        key: ' ',
        code: 'Space',
        windowsVirtualKeyCode: 32,
        text: ' ',
      });
      await page.advance(0.25);
      const held = await page.snapshot();
      check('聚焦借风按钮时按住空格仍可借风', held.dust.y < before.dust.y - 5, {
        before: before.dust,
        held: held.dust,
        focus: await focus(page),
      });
      await page.call('Input.dispatchKeyEvent', {
        type: 'keyUp',
        key: ' ',
        code: 'Space',
        windowsVirtualKeyCode: 32,
      });
      await page.advance(0.3);
      const released = await page.snapshot();
      check('借风按钮松开空格后停止抬升', released.dust.y >= held.dust.y - 1, {
        held: held.dust,
        released: released.dust,
      });
    },
    390,
    844,
  );
} finally {
  activeScenario = 'suite';
  check('本轮无运行时异常', report.errors.length === 0, report.errors);
  check(
    '本轮无脚本或页面资源失败',
    report.resourceFailures.length === 0,
    report.resourceFailures,
  );
  await fs.writeFile(
    output + '/ui-stress-report.json',
    JSON.stringify(report, null, 2),
  );
  for (const transport of transports) transport.close();
  for (const browserContextId of contexts)
    await browser
      .call('Target.disposeBrowserContext', { browserContextId })
      .catch(() => {});
  browser.close();
  console.log(
    JSON.stringify(
      {
        checks: report.checks.length,
        passed: report.checks.filter((item) => item.passed).length,
        failed: report.checks
          .filter((item) => !item.passed)
          .map((item) => ({
            scenario: item.scenario,
            name: item.name,
            detail: item.detail,
          })),
        scenarioFailures: report.scenarios.filter((item) => !item.passed),
        report: output + '/ui-stress-report.json',
      },
      null,
      2,
    ),
  );
  if (
    report.scenarios.some((item) => !item.passed) ||
    report.errors.length ||
    report.resourceFailures.length
  )
    process.exitCode = 1;
}
