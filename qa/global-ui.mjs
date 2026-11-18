// Five-chapter navigation, mobile controls and overlay checks in an isolated browser.
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const BASE = process.env.BASE_URL || 'http://127.0.0.1:4194';
const CDP = process.env.CDP_URL || 'http://127.0.0.1:9364';
const output = process.env.QA_OUTPUT_DIR || fileURLToPath(new URL('./artifacts/global-audit-20261114/ui/', import.meta.url));
await fs.mkdir(output, { recursive: true });
const report = {
  method: 'Isolated Chrome context with normal clicks and dispatched touch events. Focus emulation keeps this UI suite visible. Real background audio is verified separately.',
  checks: [], errors: [], layouts: [], screenshots: [],
};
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

function check(name, passed, detail = null) {
  report.checks.push({ name, passed: !!passed, detail });
  if (!passed) throw Error(name + '\n' + JSON.stringify(detail));
}

const metadata = await (await fetch(CDP + '/json/version')).json();
const browser = await connect(metadata.webSocketDebuggerUrl);
const { browserContextId } = await browser.call('Target.createBrowserContext');
const { targetId } = await browser.call('Target.createTarget', { url: 'about:blank', newWindow: true, browserContextId });
const target = (await (await fetch(CDP + '/json/list')).json()).find(item => item.id === targetId);
const page = await connect(target.webSocketDebuggerUrl);
async function evaluate(expression) {
  const response = await page.call('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (response.exceptionDetails) throw Error(response.exceptionDetails.exception?.description || response.exceptionDetails.text);
  return response.result.value;
}
async function until(expression) {
  let value;
  for (let attempt = 0; attempt < 100; attempt++) {
    try { value = await evaluate(expression); if (value) return value; } catch {}
    await wait(50);
  }
  throw Error('Timed out ' + expression + '\n' + JSON.stringify(value));
}
async function click(selector) {
  const point = await evaluate(`(() => {
    const node = document.querySelector(${JSON.stringify(selector)});
    if (!node || node.hidden || node.disabled) return null;
    node.scrollIntoView({ block: 'nearest' });
    const rect = node.getBoundingClientRect();
    const x = rect.x + rect.width / 2, y = rect.y + rect.height / 2;
    const hit = document.elementFromPoint(x, y);
    if (!hit || !node.contains(hit)) return null;
    return rect.width && rect.height ? { x, y } : null;
  })()`);
  if (!point) {
    const detail = await evaluate(`(() => {
      const node = document.querySelector(${JSON.stringify(selector)});
      if (!node) return { exists: false };
      const rect = node.getBoundingClientRect();
      const hit = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
      return { hidden: node.hidden, disabled: node.disabled, rect: rect.toJSON(), hit: hit?.outerHTML.slice(0, 500) };
    })()`);
    throw Error('Control is not clickable ' + selector + '\n' + JSON.stringify(detail));
  }
  await page.call('Input.dispatchMouseEvent', { type: 'mousePressed', ...point, button: 'left', clickCount: 1 });
  await page.call('Input.dispatchMouseEvent', { type: 'mouseReleased', ...point, button: 'left', clickCount: 1 });
  await wait(100);
}
async function capture(name) {
  const shot = await page.call('Page.captureScreenshot', { format: 'png' });
  await fs.writeFile(output + '/' + name + '.png', Buffer.from(shot.data, 'base64'));
  report.screenshots.push(name + '.png');
}
async function size(width, height) {
  await page.call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 1000 });
  await page.call('Emulation.setTouchEmulationEnabled', { enabled: width < 1000, maxTouchPoints: 2 });
  await wait(100);
  await evaluate('scrollTo(0,0)');
}
async function touchStick(label) {
  const point = await evaluate(`(() => {
    const area = window.__dustStick.snapshot().zone;
    for (let y = area.bottom - 25; y > area.top + 12; y -= 25) {
      for (let x = area.left + 65; x < area.right - 60; x += 45) {
        const node = document.elementFromPoint(x, y);
        if (node && !node.closest('button,a,input,.home-caption,.c4-caption,.home-overlay,.c4-overlay')) return { x, y, hit: node.tagName + '.' + node.className };
      }
    }
    return null;
  })()`);
  check(label + '存在可触达的摇杆区域', !!point, await evaluate('window.__dustStick.snapshot()'));
  await page.call('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: point.x, y: point.y, id: 1 }] });
  const pressed = await evaluate('({ stick: window.__dustStick.snapshot(), state: window.__dustFour?.snapshot(), scrollY })');
  await page.call('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: point.x + 30, y: point.y - 10, id: 1 }] });
  await wait(100);
  const active = await evaluate('window.__dustStick.snapshot()');
  await page.call('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await wait(80);
  check(label + '触摸可启动并推动摇杆', active.active && active.x > .2 && active.mag > .2, { point, pressed, active });
  check(label + '松手后摇杆归零', await evaluate('!window.__dustStick.snapshot().active && window.__dustStick.snapshot().mag === 0'));
}

async function checkMemories(chapter, label) {
  const headerVisible = await evaluate(`document.querySelector(${JSON.stringify(chapter.memories)}).getClientRects().length > 0`);
  if (headerVisible) await click(chapter.memories);
  else {
    await click(chapter.pause);
    await click(chapter.pauseMemories);
  }
  check(label + '公共记忆页包含80项', await evaluate('document.querySelectorAll(".dm-card").length === 80'));
  await click('.dm-close');
  if (!headerVisible) await click(chapter.resume);
}

const chapters = [
  { number: 1, path: 'index.html', api: '__dustOne', start: '#start', menu: '#chapters', close: '#chapter-menu-close', menuId: 'chapter-menu', memories: '#memories', fullscreen: '#fullscreen', pause: '#pause', resume: '#resume', pauseMemories: '#pause-memories' },
  { number: 2, path: 'chapter-two.html', api: '__dustHome', start: '#home-start', menu: '#home-chapters', close: '#home-chapter-close', menuId: 'home-chapter-menu', memories: '#home-memories', fullscreen: '#home-fullscreen', pause: '#home-pause', resume: '#home-resume', pauseMemories: '#home-pause-memories' },
  { number: 3, path: 'chapter-three.html', api: '__dustThree', start: '#home-start', menu: '#home-chapters', close: '#home-chapter-close', menuId: 'home-chapter-menu', memories: '#home-memories', fullscreen: '#home-fullscreen', pause: '#home-pause', resume: '#home-resume', pauseMemories: '#home-pause-memories' },
  { number: 4, path: 'chapter-four.html', api: '__dustFour', start: '#start', menu: '#chapters', close: '#chapter-close', menuId: 'chapter-menu', memories: '#memories', fullscreen: '#fullscreen', pause: '#pause', resume: '#resume', pauseMemories: '#pause-screen [data-memories-open]' },
  { number: 5, path: 'chapter-five.html', api: '__dustFive', start: '#start', menu: '#chapters', close: '#chapter-close', menuId: 'chapter-menu', memories: '#memories', fullscreen: '#fullscreen', pause: '#pause', resume: '#resume', pauseMemories: '#pause-screen [data-memories-open]' },
];

try {
  await page.call('Runtime.enable');
  await page.call('Page.enable');
  await page.call('Network.enable');
  await page.call('Network.setCacheDisabled', { cacheDisabled: true });
  await page.call('Emulation.setFocusEmulationEnabled', { enabled: true });
  for (const chapter of chapters) {
    await size(390, 844);
    await page.call('Page.navigate', { url: `${BASE}/${chapter.path}?qa=1` });
    await until(`!!window.${chapter.api} && !!window.__dustStick`);
    await click(chapter.start);
    await evaluate(`window.${chapter.api}.advance?.(35)`);
    await wait(chapter.number === 2 ? 3400 : 100);
    for (const [width, height] of [[320, 568], [390, 844], [844, 390], [1440, 1000]]) {
      await size(width, height);
      const label = `ch${chapter.number}-${width}`;
      const layout = await evaluate(`({ width: innerWidth, scrollWidth: document.documentElement.scrollWidth,
        controls: [...document.querySelectorAll('.masthead button')].filter(node => node.getClientRects().length).map(node => {
          const rect = node.getBoundingClientRect();
          return { id: node.id, x: rect.x, y: rect.y, width: rect.width, height: rect.height };
        }) })`);
      report.layouts.push({ label, ...layout });
      check(label + '无横向溢出且设置按钮位于屏内', layout.scrollWidth <= width + 1 && layout.controls.every(rect => rect.x >= -1 && rect.x + rect.width <= width + 1 && rect.y >= -1 && rect.y + rect.height <= height + 1), layout);
      if (width < 1000) {
        const buttons = await evaluate(`(() => [...document.querySelectorAll('.pad-actions button')].map(node => {
          const rect = node.getBoundingClientRect();
          const hit = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
          return { id: node.id, x: rect.x, y: rect.y, width: rect.width, height: rect.height, reachable: !!hit && node.contains(hit) };
        }))()`);
        check(label + '借风与停留按钮完整可见且可触达', buttons.length === 2 && buttons.every(rect => rect.width > 0 && rect.y >= 0 && rect.y + rect.height <= height + 1 && rect.reachable), buttons);
      }
      await click(chapter.menu);
      check(label + '目录列出五章', await evaluate(`document.querySelectorAll('#${chapter.menuId} .chapter-menu-item').length === 5`));
      await click(chapter.close);
      await checkMemories(chapter, label);
      if (width < 1000) await touchStick(label);
      await capture(label);
    }
    await size(390, 844);
    if (await evaluate('document.fullscreenEnabled')) {
      await click(chapter.fullscreen);
      await until('!!document.fullscreenElement');
      check('ch' + chapter.number + '全屏入口正常', await evaluate('!!document.fullscreenElement'));
      await touchStick('ch' + chapter.number + '-fullscreen');
      await click(chapter.menu);
      await click(chapter.close);
      check('ch' + chapter.number + '全屏下目录可打开并收起', true);
      await checkMemories(chapter, 'ch' + chapter.number + '-fullscreen');
      await click(chapter.fullscreen);
      await until('!document.fullscreenElement');
    }
  }
  for (const index of chapters.keys()) {
    const chapter = chapters[index];
    const next = chapters[(index + 1) % chapters.length];
    await page.call('Page.navigate', { url: BASE + '/' + chapter.path });
    await until(`!!window.${chapter.api}`);
    await click(chapter.start);
    await click(chapter.menu);
    await click(`#${chapter.menuId} a[href="./${next.path}"]`);
    await until(`location.pathname.endsWith(${JSON.stringify(next.path)}) && !!window.${next.api}`);
    check(`目录正常跳转第${chapter.number}章到第${next.number}章`, true);
  }
  check('全局UI无未捕获脚本异常', report.errors.length === 0, report.errors);
} catch (error) {
  report.failure = error.stack;
  process.exitCode = 1;
} finally {
  await fs.writeFile(output + '/ui-report.json', JSON.stringify(report, null, 2));
  page.close();
  await browser.call('Target.disposeBrowserContext', { browserContextId });
  browser.close();
  console.log(JSON.stringify({ passed: report.checks.filter(item => item.passed).length,
    failed: report.checks.filter(item => !item.passed).length, errors: report.errors.length,
    failure: report.failure || null, report: output + '/ui-report.json' }, null, 2));
}
