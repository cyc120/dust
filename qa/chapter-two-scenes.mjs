// Render every chapter-two room, age and lighting variant using the shipped
// drawing functions. Start the static server and a separate CDP-enabled Chrome
// first; this script only creates and closes its own temporary browser tab.
// BASE_URL=http://127.0.0.1:4182 CDP_URL=http://127.0.0.1:9245 node qa/chapter-two-scenes.mjs
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const BASE_URL = (process.env.BASE_URL || 'http://127.0.0.1:4182').replace(/\/$/, '');
const CDP_URL = (process.env.CDP_URL || 'http://127.0.0.1:9245').replace(/\/$/, '');
const artifacts = process.env.ARTIFACT_DIR || fileURLToPath(new URL('./artifacts/', import.meta.url));
await fs.mkdir(artifacts, { recursive: true });
const report = {
  mode: 'render-only',
  baseURL: BASE_URL,
  cdpURL: CDP_URL,
  expected: 84,
  passed: 0,
  failed: 0,
  checks: [],
  errors: [],
  image: 'scenes-surfaces.png',
  legend: { pink: '可见承托上沿', yellow: '休息锚点；尘埃中心位于表面上方2px' },
  limitations: [
    '包含实际剧情中不会到达的昼夜组合，用于绘图健壮性核对。',
    '成功渲染与数值接触检查不代表所有房间的朝向、比例、人物调度均符合设定稿。',
    '未在本脚本中验证完整游戏流程、三维碰撞或整屋米制投影。',
  ],
};
let target, socket, sequence = 0;
const pending = new Map();

async function fetchJSON(url, options = {}) {
  const response = await fetch(url, { ...options, signal: AbortSignal.timeout(12000) });
  if (!response.ok) throw new Error(`${response.status} ${url}`);
  return response.json();
}
function command(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++sequence;
    const timer = setTimeout(() => { pending.delete(id); reject(new Error(`CDP timeout: ${method}`)); }, 20000);
    pending.set(id, { resolve, reject, timer });
    socket.send(JSON.stringify({ id, method, params }));
  });
}
async function evaluate(expression) {
  const result = await command('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
  return result.result.value;
}

try {
  target = await fetchJSON(`${CDP_URL}/json/new?about:blank%23chapter-two-scenes-qa`, { method: 'PUT' });
  socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true });
    socket.addEventListener('error', reject, { once: true });
  });
  socket.addEventListener('message', event => {
    const message = JSON.parse(event.data);
    if (message.id) {
      const request = pending.get(message.id);
      if (!request) return;
      pending.delete(message.id);
      clearTimeout(request.timer);
      message.error ? request.reject(new Error(JSON.stringify(message.error))) : request.resolve(message.result);
    } else if (message.method === 'Runtime.exceptionThrown') {
      report.errors.push(message.params.exceptionDetails.exception?.description || message.params.exceptionDetails.text);
    }
  });
  socket.addEventListener('close', () => {
    for (const request of pending.values()) {
      clearTimeout(request.timer);
      request.reject(new Error('CDP scene-audit tab closed'));
    }
    pending.clear();
  });
  await command('Runtime.enable');
  await command('Page.enable');
  await command('Network.enable');
  await command('Network.setCacheDisabled', { cacheDisabled: true });
  await command('Page.navigate', { url: `${BASE_URL}/chapter-two.html#scene-audit` });
  const deadline = Date.now() + 12000;
  while (!await evaluate(`location.href.startsWith(${JSON.stringify(BASE_URL)}) && document.readyState === 'complete'`)) {
    if (Date.now() > deadline) throw new Error('Chapter-two page did not finish loading');
    await new Promise(resolve => setTimeout(resolve, 100));
  }

  const result = await evaluate(`(async () => {
    const [{drawBedroom, BEDROOM_ANCHORS, bedroomSurfaces}, {drawCommonRoom, COMMON_ANCHORS, COMMON_SURFACES}, {ROOM_NAMES}] = await Promise.all([
      import('./home-bedroom.js?scene-audit'), import('./home-common.js?scene-audit'), import('./home-story.js?scene-audit')
    ]);
    const rooms = Object.keys(ROOM_NAMES), checks = [];
    const tileWidth = 384, tileHeight = 240;
    const atlas = document.createElement('canvas');
    atlas.width = tileWidth * 6;
    atlas.height = tileHeight * rooms.length * 2;
    const context = atlas.getContext('2d');
    context.imageSmoothingEnabled = false;
    for (let roomIndex = 0; roomIndex < rooms.length; roomIndex++) {
      const room = rooms[roomIndex];
      for (const night of [false, true]) {
        for (let act = 0; act < 6; act++) {
          const x = act * tileWidth, y = (roomIndex * 2 + Number(night)) * tileHeight;
          const check = {room, act: act + 1, night, passed: false};
          try {
            const canvas = document.createElement('canvas');
            canvas.width = 768; canvas.height = 432;
            const c = canvas.getContext('2d');
            const state = {act, time: 8, night, doorOpen: !(act === 4 && !night), beat: 2, childPresent: true, action: act === 4 && night ? 'supper' : ''};
            if (room === 'bedroom') drawBedroom(c, state); else drawCommonRoom(c, room, state);
            const pixels = c.getImageData(0, 0, 768, 432).data;
            const colors = new Set();
            let opaque = true, checksum = 2166136261;
            for (let py = 12; py < 432; py += 24) for (let px = 12; px < 768; px += 24) {
              const i = (py * 768 + px) * 4;
              colors.add(pixels[i] + ',' + pixels[i+1] + ',' + pixels[i+2]);
              opaque &&= pixels[i+3] === 255;
              checksum = Math.imul(checksum ^ (pixels[i] << 16 | pixels[i+1] << 8 | pixels[i+2]), 16777619) >>> 0;
            }
            if (!opaque || colors.size < 8) throw new Error('Blank, transparent or insufficiently rendered scene');
            const surfaces = room === 'bedroom' ? bedroomSurfaces(act) : COMMON_SURFACES[room];
            const anchors = room === 'bedroom' ? BEDROOM_ANCHORS : COMMON_ANCHORS[room];
            if (!surfaces?.length) throw new Error('No support surfaces');
            const rest = anchors.rest;
            const support = surfaces.find(p => rest.x >= p.x1 && rest.x <= p.x2 &&
              Math.abs(p.y1 + (p.y2-p.y1) * (rest.x-p.x1) / (p.x2-p.x1) - rest.y - 2) <= .2);
            if (!support) throw new Error('Rest anchor does not touch a drawn support edge');
            for (const port of anchors.ports) {
              if (!Number.isFinite(port.floorY) || port.floorY <= port.y || port.floorY > 432)
                throw new Error('Invalid portal floor: ' + port.id);
            }
            // Draw diagnostic overlays only after examining the unmarked pixels.
            c.strokeStyle = '#f178ae'; c.lineWidth = 1.5;
            for (const p of surfaces) { c.beginPath(); c.moveTo(p.x1,p.y1); c.lineTo(p.x2,p.y2); c.stroke(); }
            c.fillStyle = '#fff889'; c.fillRect(rest.x-2,rest.y-2,4,4);
            context.drawImage(canvas, x, y, tileWidth, 216);
            Object.assign(check, {passed: true, supportCount: surfaces.length, restSupport: support.id, portalCount: anchors.ports.length, sampledColors: colors.size, checksum: checksum.toString(16).padStart(8,'0')});
          } catch (error) {
            check.error = error.message;
            context.fillStyle = '#7b2535'; context.fillRect(x,y,tileWidth,216);
          }
          context.fillStyle = '#272722'; context.fillRect(x,y+216,tileWidth,24);
          context.fillStyle = check.passed ? '#f2efdf' : '#ffb8ba'; context.font = '13px sans-serif';
          context.fillText(ROOM_NAMES[room] + ' · 第' + (act+1) + '幕 · ' + (night?'夜间':'日间') + (check.passed?'':' · 失败'),x+8,y+233);
          checks.push(check);
        }
      }
    }
    return {checks, image: atlas.toDataURL('image/png')};
  })()`);
  report.checks = result.checks;
  report.passed = result.checks.filter(check => check.passed).length;
  report.failed = result.checks.length - report.passed;
  await fs.writeFile(join(artifacts, report.image), Buffer.from(result.image.split(',')[1], 'base64'));
} catch (error) {
  report.errors.push(error.message);
} finally {
  socket?.close();
  // Closing this exact target leaves other QA tabs and the browser untouched.
  if (target?.id) {
    try { await fetch(`${CDP_URL}/json/close/${encodeURIComponent(target.id)}`, { signal: AbortSignal.timeout(3000) }); }
    catch { /* The report still describes any earlier rendering failure. */ }
  }
  await fs.writeFile(join(artifacts, 'scenes.json'), JSON.stringify(report, null, 2) + '\n');
}
console.log(JSON.stringify({ passed: report.passed, failed: report.failed, errors: report.errors, report: 'qa/artifacts/scenes.json', image: `qa/artifacts/${report.image}` }, null, 2));
if (report.passed !== report.expected || report.failed || report.errors.length) process.exitCode = 1;
