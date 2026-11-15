// Render current and committed painters with identical authored states in Chrome.
import fs from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createState, commitLine, eventOf } from '../dist/chapter-four-state.js';

const base = process.env.BASE_URL || 'http://127.0.0.1:4251';
const cdp = process.env.CDP_URL || 'http://127.0.0.1:9450';
const baselineCommit = process.env.QA_BASELINE_COMMIT || '0bec3f0eef3beb2f5a51dee515d25bcd69d53202';
const output = fileURLToPath(new URL('./artifacts/ch4-multiround-20261115/scene-stress/', import.meta.url));
await fs.mkdir(output, { recursive: true });
function checkpoint(stageId, eventId, committedLines = 0) {
  const state = createState(stageId);
  for (let guard = 0; eventOf(state)?.id !== eventId && guard < 400; guard++) commitLine(state);
  for (let index = 0; index < committedLines; index++) commitLine(state);
  return { ...state, time: 12, event: eventOf(state) };
}
const cases = [
  { id: '01-stored-fold-chair', title: '添置后，折椅收在通道', rooms: ['room', 'hall'], state: checkpoint('familiar', 'small-additions', 3) },
  { id: '02-unfolded-and-stool', title: '来访后，折椅展开、方凳借回', rooms: ['room', 'hall'], state: checkpoint('visit', 'borrow-stool', 3) },
  { id: '03-table-in-motion', title: '桌子移动中，折椅等待展开', rooms: ['room', 'hall'], state: { ...checkpoint('visit', 'move-table', 2), motion: { id: 'table', progress: .25 } } },
  { id: '04-cups-before-pickup', title: '接站前，两杯温水放在桌边', rooms: ['room'], state: checkpoint('visit', 'station-call') },
  { id: '05-lunch-cooking', title: '午饭准备，一位家人与青年在厨房', rooms: ['room', 'kitchen'], state: checkpoint('lunch', 'two-in-kitchen') },
  { id: '06-wait-for-soup', title: '上汤前，两位家人在桌边等', rooms: ['room', 'kitchen'], state: checkpoint('lunch', 'wait-for-soup', 4) },
  { id: '07-all-seated', title: '汤已上桌，三个人坐齐', rooms: ['room', 'kitchen'], state: checkpoint('lunch', 'taste') },
  { id: '08-washing-up', title: '饭后，青年在厨房洗碗', rooms: ['room', 'kitchen'], state: checkpoint('afternoon', 'dishes-after-lunch') },
  { id: '09-wiping-table', title: '一位家人站起来擦桌', rooms: ['room', 'kitchen'], state: checkpoint('afternoon', 'wipe-table') },
  { id: '10-hotel-departure', title: '三人一起经过通道出门', rooms: ['room', 'hall'], state: checkpoint('afternoon', 'hotel') },
];
const before = execFileSync('git', ['show', baselineCommit + ':dist/chapter-four-scenes.js'], { cwd: fileURLToPath(new URL('..', import.meta.url)), encoding: 'utf8' })
  .replace(/from '(\.\/[^']+)'/g, (_, specifier) => `from '${new URL('/dist/' + specifier.slice(2), base).href}'`);
await fs.writeFile(output + '/before-painter.mjs', before);
const html = `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>第四章场景复检</title>
<style>body{margin:24px;background:#f5f1e6;color:#3c443d;font-family:system-ui,sans-serif}h1{font-size:22px;margin:0 0 14px}main{display:grid;grid-template-columns:768px 768px;gap:16px 24px}figure{margin:0}figcaption{font-size:14px;line-height:26px}canvas{display:block;width:768px;height:432px;image-rendering:pixelated}</style>
<h1 id="title"></h1><main id="panels"></main><script type="module">
import {drawFourScene as current} from '${base}/dist/chapter-four-scenes.js?v=scene-stress-20261115';
import {drawFourScene as previous} from './before-painter.mjs';
const cases=${JSON.stringify(cases)};
const names={room:'窗下房间',hall:'入户通道',kitchen:'小厨房'};
window.showCase=id=>{const item=cases.find(item=>item.id===id);document.querySelector('#title').textContent=item.title;const panels=document.querySelector('#panels');panels.replaceChildren();for(const room of item.rooms){for(const [label,draw] of [['旧绘制逻辑',previous],['当前绘制逻辑',current]]){const figure=document.createElement('figure');const caption=document.createElement('figcaption');caption.textContent=label+' · '+names[room];const canvas=document.createElement('canvas');canvas.width=768;canvas.height=432;figure.append(caption,canvas);panels.append(figure);draw(canvas.getContext('2d'),room,item.state);}}return {id:item.id,rooms:item.rooms,state:item.state};};
window.sceneReady=true;
</script></html>`;
await fs.writeFile(output + '/comparison.html', html);

async function connect(url) {
  const socket = new WebSocket(url);
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
  const pending = new Map();
  let sequence = 0;
  socket.onmessage = event => {
    const response = JSON.parse(event.data);
    const item = pending.get(response.id);
    if (!item) return;
    clearTimeout(item.timer);
    pending.delete(response.id);
    if (response.error) item.reject(Error(JSON.stringify(response.error)));
    else item.resolve(response.result);
  };
  return {
    close: () => socket.close(),
    call(method, params = {}) { return new Promise((resolve, reject) => {
      const id = ++sequence;
      const timer = setTimeout(() => { pending.delete(id); reject(Error('CDP timeout ' + method)); }, 15000);
      pending.set(id, { resolve, reject, timer });
      socket.send(JSON.stringify({ id, method, params }));
    }); },
  };
}
const metadata = await (await fetch(cdp + '/json/version')).json();
const browser = await connect(metadata.webSocketDebuggerUrl);
let contextId;
let page;
const captures = [];
try {
  contextId = (await browser.call('Target.createBrowserContext')).browserContextId;
  const { targetId } = await browser.call('Target.createTarget', { url: 'about:blank', browserContextId: contextId });
  const targets = await (await fetch(cdp + '/json/list')).json();
  page = await connect(targets.find(item => item.id === targetId).webSocketDebuggerUrl);
  await page.call('Runtime.enable');
  await page.call('Page.enable');
  await page.call('Network.enable');
  await page.call('Network.setCacheDisabled', { cacheDisabled: true });
  await page.call('Page.navigate', { url: base + '/qa/artifacts/ch4-multiround-20261115/scene-stress/comparison.html' });
  async function evaluate(expression) {
    const response = await page.call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (response.exceptionDetails) throw Error(response.exceptionDetails.exception?.description || response.exceptionDetails.text);
    return response.result.value;
  }
  for (let attempt = 0; attempt < 100; attempt++) {
    if (await evaluate('!!window.sceneReady')) break;
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  for (const item of cases) {
    await page.call('Emulation.setDeviceMetricsOverride', { width: 1608, height: item.rooms.length === 1 ? 560 : 1032, deviceScaleFactor: 1, mobile: false });
    const scene = await evaluate(`window.showCase(${JSON.stringify(item.id)})`);
    const { data } = await page.call('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
    const filename = item.id + '.png';
    await fs.writeFile(output + '/' + filename, Buffer.from(data, 'base64'));
    captures.push({ filename, ...scene });
  }
  await fs.writeFile(output + '/captures.json', JSON.stringify({ method: 'Identical current authored state fixtures rendered by the fixed baseline and current production painters on real Chrome Canvas. Both versions share the current geometry module to isolate painter changes.', baseline_commit: baselineCommit, captures }, null, 2) + '\n');
  console.log(JSON.stringify({ captures: captures.length, output, contextDisposed: true }, null, 2));
} finally {
  if (page) page.close();
  if (contextId) await browser.call('Target.disposeBrowserContext', { browserContextId: contextId });
  browser.close();
}
