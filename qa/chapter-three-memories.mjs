// Achievement layer QA for chapter three: shared overlay, 80 counts, 17 triggers,
// legacy-save reconciliation. Uses the same CDP setup as chapter-three-browser.mjs.
// BASE_URL=http://127.0.0.1:4186 CDP_URL=http://127.0.0.1:9256 node qa/chapter-three-memories.mjs
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const BASE = (process.env.BASE_URL || 'http://127.0.0.1:4186').replace(/\/$/, '');
const CDP = (process.env.CDP_URL || 'http://127.0.0.1:9256').replace(/\/$/, '');
const dir = process.env.QA_OUTPUT_DIR
  ? process.env.QA_OUTPUT_DIR.replace(/\/$/, '') + '/'
  : fileURLToPath(new URL('./artifacts/ch3-memories/', import.meta.url));
await fs.mkdir(dir, { recursive: true });
const report = { checks: [], errors: [], screenshots: [], method: 'Isolated Chrome profile; shared achievements exercised through the real overlay and a full playthrough.' };
const wait = ms => new Promise(r => setTimeout(r, ms));
const browserInfo = await (await fetch(`${CDP}/json/version`)).json();
const browserSocket = new WebSocket(browserInfo.webSocketDebuggerUrl);
await new Promise((resolve, reject) => { browserSocket.onopen = resolve; browserSocket.onerror = reject; });
let browserSequence = 0; const browserPending = new Map();
browserSocket.onmessage = event => { const message = JSON.parse(event.data); const waiting = browserPending.get(message.id); if (waiting) { browserPending.delete(message.id); message.error ? waiting.reject(Error(JSON.stringify(message.error))) : waiting.resolve(message.result); } };
const browserCall = (method, params = {}) => new Promise((resolve, reject) => { const id = ++browserSequence; browserPending.set(id, { resolve, reject }); browserSocket.send(JSON.stringify({ id, method, params })); });
const { browserContextId } = await browserCall('Target.createBrowserContext');
const { targetId } = await browserCall('Target.createTarget', { url: 'about:blank', browserContextId, newWindow: true });
const target = (await (await fetch(`${CDP}/json/list`)).json()).find(item => item.id === targetId);
const socket = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
let sequence = 0; const pending = new Map();
socket.onmessage = event => {
  const m = JSON.parse(event.data);
  if (m.id) { const p = pending.get(m.id); if (p) { pending.delete(m.id); clearTimeout(p.timer); m.error ? p.reject(Error(JSON.stringify(m.error))) : p.resolve(m.result); } }
  else if (m.method === 'Runtime.exceptionThrown') report.errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
};
const call = (method, params = {}) => new Promise((resolve, reject) => { const id = ++sequence; const timer = setTimeout(() => { pending.delete(id); reject(Error('CDP timeout: ' + method)); }, 20000); pending.set(id, { resolve, reject, timer }); socket.send(JSON.stringify({ id, method, params })); });
const evaluate = async expression => { const r = await call('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
const snapshot = () => evaluate('window.__dustThree.snapshot()');
const tick = seconds => evaluate(`window.__dustThree.advance(${seconds})`);
const check = (name, condition, details) => { report.checks.push({ name, passed: !!condition, details }); if (!condition) throw Error(name + ': ' + JSON.stringify(details)); };
async function navigate(query = '?qa=1') {
  await call('Page.navigate', { url: `${BASE}/chapter-three.html${query}` }); await call('Page.bringToFront');
  for (let i = 0; i < 100; i++) { try { if (await evaluate('!!window.__dustThree?.advance')) { await wait(120); return; } } catch {} await wait(50); }
  throw Error('Third chapter did not initialize with its QA clock');
}
async function screenshot(name) { const r = await call('Page.captureScreenshot', { format: 'png' }); await fs.writeFile(`${dir}${name}.png`, Buffer.from(r.data, 'base64')); report.screenshots.push(name + '.png'); }
async function clickId(id) {
  const p = await evaluate(`(()=>{const e=document.getElementById(${JSON.stringify(id)});if(!e||e.hidden||e.disabled)return null;e.scrollIntoView({block:'nearest'});const r=e.getBoundingClientRect();return r.width&&r.height?{x:r.x+r.width/2,y:r.y+r.height/2}:null;})()`);
  if (p) {
    await call('Input.dispatchMouseEvent', { type: 'mousePressed', x: p.x, y: p.y, button: 'left', clickCount: 1 });
    await call('Input.dispatchMouseEvent', { type: 'mouseReleased', x: p.x, y: p.y, button: 'left', clickCount: 1 });
  }
  await wait(20);
  return !!p;
}
async function press(key) {
  await evaluate('document.getElementById("home-world").focus()');
  await call('Input.dispatchKeyEvent', { type: 'keyDown', key }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key }); await wait(15);
}
async function clickTarget(t) {
  await evaluate(`window.__dustThree.warp(${t.x},${t.y})`);
  await tick(.05);
  const p = await evaluate(`(()=>{const b=[...document.querySelectorAll('.home-hotspot')].find(e=>e.getAttribute('aria-label')===${JSON.stringify(t.label)});if(!b)return null;const r=b.getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2};})()`);
  if (p) {
    await call('Input.dispatchMouseEvent', { type: 'mousePressed', x: p.x, y: p.y, button: 'left', clickCount: 1 });
    await call('Input.dispatchMouseEvent', { type: 'mouseReleased', x: p.x, y: p.y, button: 'left', clickCount: 1 });
  } else await press('e');
  await tick(.3);
}
async function size(width, height, mobile) { await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile }); await call('Emulation.setTouchEmulationEnabled', { enabled: mobile, maxTouchPoints: 1 }); }
async function memoriesState() {
  return evaluate(`(()=>{const root=document.getElementById('dust-memories');const shell=root?.querySelector('.dm-shell');return {exists:!!root,hidden:root?.hidden??true,groups:[...root.querySelectorAll('.dm-group h3')].map(e=>e.textContent),cards:root.querySelectorAll('.dm-card').length,masked:[...root.querySelectorAll('.dm-name.is-masked')].map(e=>e.textContent),maskedIds:[...root.querySelectorAll('.dm-card')].filter(c=>c.querySelector('.dm-name.is-masked')).map(c=>c.dataset.id),count:root.querySelector('.dm-count')?.textContent||'',scrollWidth:shell?.scrollWidth||0,clientWidth:shell?.clientWidth||0,footer:root.querySelector('.dm-foot')?.textContent||''};})()`);
}
const EXPECTED_GROUPS = ['第一章 · 路', '第二章 · 六段日子', '第二章 · 这个家', '第三章 · 出发', '第三章 · 远方', '第三章 · 这间宿舍', '第四章 · 灯火', '第五章 · 长日', '风里'];
const EXPECTED_IDS = ['suitcase', 'lastMark', 'cuff', 'platform', 'sealedWindow', 'grassLow', 'farMorning', 'rightStop', 'firstKey', 'bunkBar', 'lampIn', 'alarmThree', 'doorTop', 'wetCoat', 'thisEnd', 'corridorSill', 'tomorrow'];
try {
  await call('Runtime.enable'); await call('Page.enable'); await call('Network.enable'); await call('Network.setCacheDisabled', { cacheDisabled: true });
  await size(1440, 1000, false);
  await navigate();
  await evaluate('localStorage.removeItem("dust.chapter.three.v1");localStorage.removeItem("dust.memories.v1")');
  await navigate();
  await clickId('home-memories'); await wait(120);
  let state = await memoriesState();
  check('共享尘走过覆盖层已注入第三章', state.exists && !state.hidden, state);
  check('九个分组顺序正确', JSON.stringify(state.groups) === JSON.stringify(EXPECTED_GROUPS), state.groups);
  check('总条目为80', state.cards === 80, state.cards);
  check('三枚第三章隐藏条目未解锁前遮罩', ['lastMark', 'sealedWindow', 'thisEnd'].every(id => state.maskedIds.includes(id)), state.maskedIds);
  check('计数文案为0与80', state.count.includes('0') && state.count.includes('80'), state.count);
  check('页脚按注册数写80道痕迹', state.footer.includes('80道痕迹'), state.footer);
  check('桌面无横向溢出', await evaluate('document.documentElement.scrollWidth<=innerWidth'));
  await screenshot('desktop-memories-empty');
  await press('Escape'); await wait(120);
  check('游戏开始前也可收起尘走过', (await memoriesState()).hidden);
  check('暂停入口同步80总数', await evaluate('document.querySelector("#home-pause-memories [data-memory-total]")?.textContent') === '80');

  await clickId('home-start'); await wait(150);
  await clickId('home-memories'); await wait(120);
  let s = await snapshot();
  check('点击页头可打开共享尘走过', !(await memoriesState()).hidden);
  check('打开尘走过时游戏暂停', s.paused === true, { paused: s.paused });
  await press('Escape'); await wait(150);
  s = await snapshot();
  check('Esc 关闭尘走过并回到游戏', (await memoriesState()).hidden, s.paused);
  check('关闭后恢复游玩', s.paused === false, { paused: s.paused });

  await clickId('home-pause'); await clickId('home-pause-memories'); await wait(120);
  state = await memoriesState();
  check('暂停菜单入口可打开尘走过', !state.hidden, state);
  await press('Escape'); await wait(150);
  check('从暂停打开后关闭仍停在暂停', await evaluate('!document.getElementById("home-pause-screen").hidden'));
  await clickId('home-resume');

  await evaluate(`window.__toastShown=0;const t=document.getElementById('dust-memory-toast');new MutationObserver(()=>{if(t.classList.contains('is-visible'))window.__toastShown++;}).observe(t,{attributes:true,attributeFilter:['class']});`);
  const entered = new Set();
  for (let n = 0; n < 1400; n++) {
    s = await snapshot();
    if (s.ending) break;
    if (s.act !== undefined) entered.add(s.act);
    if (s.transition) { await tick(5); continue; }
    if (await evaluate('!document.getElementById("home-gaze-end").hidden')) { await tick(65); await clickId('home-gaze-end'); await tick(.3); continue; }
    if (s.dialogue) { await tick(3.6); await clickId('home-next'); await tick(.1); continue; }
    const story = s.targets.find(t => t.kind === 'story');
    const upcoming = s.targets.find(t => t.kind === 'upcoming');
    const waitTarget = s.targets.find(t => t.kind === 'phaseRest') || s.targets.find(t => t.kind === 'rest' || t.kind === 'leave');
    const any = story || upcoming || waitTarget || s.targets[0];
    if (!any) { await tick(2); continue; }
    await clickTarget(any);
    if (any.kind === 'upcoming' || any.kind === 'rest' || any.kind === 'leave' || any.kind === 'phaseRest') await tick(2);
  }
  s = await snapshot();
  check('自动游玩可结章', s.ending && s.completed, { ending: s.ending, act: s.act });
  check('六幕全部进入', entered.size === 6, [...entered]);
  const unlocked = s.memories?.unlocked || [];
  const missing = EXPECTED_IDS.filter(id => !unlocked.includes(id));
  check('17 条第三章成就全部解锁', missing.length === 0, { missing, count: unlocked.length, unlocked });
  check('成就提示条实际出现过', await evaluate('window.__toastShown') > 0, await evaluate('window.__toastShown'));
  check('计数达到17', s.memories?.count >= 17, s.memories);
  await screenshot('desktop-memories-complete');
  await clickId('home-memories'); await wait(150);
  const completedState = await memoriesState();
  check('完成后第三章隐藏条目已显形', ['lastMark', 'sealedWindow', 'thisEnd'].every(id => !completedState.maskedIds.includes(id)), completedState.maskedIds);
  await screenshot('desktop-memories-list');
  await press('Escape');

  // Clear the store before the next page's scripts run: the outgoing page writes
  // its in-memory state on pagehide, so a plain removeItem would not survive.
  const { identifier } = await call('Page.addScriptToEvaluateOnNewDocument', { source: 'try{for(const key of Object.keys(localStorage)){if(key==="dust.memories.v1"||key.startsWith("dust.memory.fact.v1."))localStorage.removeItem(key)}}catch{}' });
  await navigate(); await clickId('home-continue'); await wait(250);
  await call('Page.removeScriptToEvaluateOnNewDocument', { identifier });
  s = await snapshot();
  const legacy = s.memories?.unlocked || [];
  const legacyMissing = EXPECTED_IDS.filter(id => !legacy.includes(id));
  check('旧存档继续时静默补齐第三章成就', legacyMissing.length === 0 && legacy.length === 17, { legacyMissing, count: legacy.length });
  check('静默补齐不弹提示', await evaluate('!document.getElementById("dust-memory-toast").classList.contains("is-visible")'));

  await size(390, 844, true);
  await navigate();
  check('竖屏隐藏页头尘走过入口', await evaluate('getComputedStyle(document.getElementById("home-memories")).display') === 'none');
  await clickId('home-start'); await wait(120);
  await clickId('home-pause'); await clickId('home-pause-memories'); await wait(200);
  state = await memoriesState();
  check('竖屏共享尘走过可打开', !state.hidden, state);
  check('竖屏80条完整', state.cards === 80, state.cards);
  check('竖屏无横向溢出', state.scrollWidth <= state.clientWidth + 1, state);
  await screenshot('portrait-memories');
  await evaluate('document.querySelector("#dust-memories .dm-close").click()');
  await wait(120);
  await clickId('home-resume');
  await size(844, 390, true);
  await navigate();
  await clickId('home-start'); await wait(120);
  await clickId('home-memories'); await wait(200);
  state = await memoriesState();
  check('横屏共享尘走过可打开', !state.hidden, state);
  check('横屏无横向溢出', state.scrollWidth <= state.clientWidth + 1, state);
  await screenshot('landscape-memories');
  await call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape' }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape' });
  await wait(120);
  check('无浏览器脚本异常', report.errors.length === 0, report.errors);
} catch (error) { report.failure = error.stack; console.error(error.stack); process.exitCode = 1; }
finally {
  await fs.writeFile(`${dir}browser-report.json`, JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ passed: report.checks.filter(c => c.passed).length, failed: report.checks.filter(c => !c.passed).length, errors: report.errors.length, failure: report.failure || null, report: `${dir}browser-report.json` }, null, 2));
  socket.close(); await fetch(`${CDP}/json/close/${target.id}`).catch(() => {}); await browserCall('Target.disposeBrowserContext', { browserContextId }); browserSocket.close();
}
