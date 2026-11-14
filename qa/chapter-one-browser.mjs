import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const base = (process.env.BASE_URL || 'http://127.0.0.1:4186').replace(/\/$/, '');
const cdp = (process.env.CDP_URL || 'http://127.0.0.1:9256').replace(/\/$/, '');
const output = (process.env.ARTIFACT_DIR || fileURLToPath(new URL('./artifacts/full-audit-20261112/', import.meta.url))).replace(/\/?$/, '/');
await fs.mkdir(output, { recursive: true });
const browser = await (await fetch(cdp + '/json/version')).json();
const socket = new WebSocket(browser.webSocketDebuggerUrl);
await new Promise(resolve => socket.onopen = resolve);
let sequence = 0;
const pending = new Map();
const report = { checks: [], errors: [], screenshots: [] };
socket.onmessage = event => {
  const message = JSON.parse(event.data);
  if (message.id) {
    const request = pending.get(message.id);
    if (request) { pending.delete(message.id); message.error ? request.reject(Error(JSON.stringify(message.error))) : request.resolve(message.result); }
  } else if (message.method === 'Runtime.exceptionThrown') report.errors.push(message.params.exceptionDetails.text);
};
const call = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
  const id = ++sequence; pending.set(id, { resolve, reject });
  socket.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
});
const { browserContextId } = await call('Target.createBrowserContext');
const { targetId } = await call('Target.createTarget', { url: 'about:blank', browserContextId });
const { sessionId } = await call('Target.attachToTarget', { targetId, flatten: true });
const command = (method, params) => call(method, params, sessionId);
const evaluate = async expression => {
  const result = await command('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (result.exceptionDetails) throw Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
  return result.result.value;
};
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
const check = (name, passed, detail) => { report.checks.push({ name, passed: !!passed, detail }); if (!passed) throw Error(name + ' ' + JSON.stringify(detail)); };
const snapshot = () => evaluate('window.__dustOne.snapshot()');
const tick = seconds => evaluate(`window.__dustOne.advance(${seconds})`);
async function navigate() {
  let previous;
  try { previous = await evaluate('performance.timeOrigin'); } catch {}
  await command('Page.navigate', { url: base + '/index.html?qa=1' });
  for (let guard = 0; guard < 100; guard++) {
    try { if (await evaluate(`performance.timeOrigin!==${JSON.stringify(previous)}&&!!window.__dustOne?.advance`)) return; } catch {}
    await delay(50);
  }
  throw Error('Chapter one did not initialize');
}
async function click(id) {
  await command('Page.bringToFront');
  const point = await evaluate(`(()=>{const e=document.getElementById(${JSON.stringify(id)});e.scrollIntoView({block:'nearest'});const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2,hidden:e.hidden};})()`);
  check('可点击 ' + id, !point.hidden, point);
  await command('Input.dispatchMouseEvent', { type: 'mousePressed', x: point.x, y: point.y, button: 'left', clickCount: 1 });
  await command('Input.dispatchMouseEvent', { type: 'mouseReleased', x: point.x, y: point.y, button: 'left', clickCount: 1 });
  await delay(50);
}
async function screenshot(name) {
  const result = await command('Page.captureScreenshot', { format: 'png' });
  await fs.writeFile(output + name + '.png', Buffer.from(result.data, 'base64'));
  report.screenshots.push(name + '.png');
}
try {
  await command('Page.enable'); await command('Runtime.enable');
  await command('Emulation.setFocusEmulationEnabled', { enabled: true });
  await command('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await navigate(); await click('start');
  for (let guard = 0; (await snapshot()).phase === 'intro' && guard < 15; guard++) await tick(5);
  check('流星开场进入沙漠', (await snapshot()).phase === 'playing' && (await snapshot()).scene === 0, await snapshot());
  await screenshot('chapter-one-desert');
  await evaluate('window.__dustOne.warp(1700,278)'); await tick(.1); await tick(3);
  for (let scene = 1; scene <= 4; scene++) {
    if ((await snapshot()).transition) await tick(3);
    check('正常流程进入第' + (scene + 1) + '幕', (await snapshot()).scene === scene, await snapshot());
    const target = (await snapshot()).target;
    await evaluate(`window.__dustOne.warp(${target.x},${target.y})`);
    await tick(1.5);
    await screenshot('chapter-one-scene-' + scene);
    await click('target');
    check('停留进入动作第' + (scene + 1) + '幕', (await snapshot()).phase !== 'playing', await snapshot());
    for (let guard = 0; (await snapshot()).scene === scene && (await snapshot()).phase !== 'finished' && guard < 30; guard++) await tick(2);
  }
  check('五幕可完整结章', (await snapshot()).completed && (await snapshot()).phase === 'finished', await snapshot());
  await screenshot('chapter-one-ending');
  await navigate(); await click('continue');
  check('刷新继续保留结章', (await snapshot()).phase === 'finished' && (await snapshot()).completed, await snapshot());
  await click('stay'); await click('pause');
  await evaluate('document.querySelector("#scene-list button").click()'); await tick(3);
  check('重访保留主线结章', (await snapshot()).replaying && await evaluate('JSON.parse(localStorage.getItem("dust.chapter.one.v2")).completed'), await snapshot());
  await click('pause'); await click('return-main');
  check('返回主线恢复原房间', (await snapshot()).scene === 4 && (await snapshot()).completed && !(await snapshot()).replaying, await snapshot());
  for (const [width, height] of [[390,844],[844,390],[320,568]]) {
    await command('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: true });
    await command('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
    await click('pause');
    await evaluate('document.querySelector("#scene-list button").click()'); await tick(3);
    await click('pause'); await click('return-main');
    check(`第一章${width}×${height}可以返回主线`,!(await snapshot()).replaying&&(await snapshot()).completed,await snapshot());
    await click('pause');
    const layout = await evaluate('({width:innerWidth,scroll:document.documentElement.scrollWidth,returnButton:document.getElementById("return-main").hidden})');
    check(`第一章${width}×${height}无横向溢出`, layout.scroll <= layout.width, layout);
    await screenshot(`chapter-one-pause-${width}`); await click('resume');
  }
  check('无运行异常', report.errors.length === 0, report.errors);
} catch (error) { report.failure = error.stack; process.exitCode = 1; }
finally {
  await fs.writeFile(output + 'chapter-one-browser.json', JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ passed: report.checks.filter(item => item.passed).length, failure: report.failure || null, errors: report.errors, report: output + 'chapter-one-browser.json' }, null, 2));
  await call('Target.disposeBrowserContext', { browserContextId }); socket.close();
}
