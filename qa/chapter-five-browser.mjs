// Real-browser coverage for chapter five, saved journeys, input and shared memories.
// Uses a new Chrome browser context with no access to production profiles.
// BASE_URL=http://127.0.0.1:4255 CDP_URL=http://127.0.0.1:9375 node qa/chapter-four-browser.mjs
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const BASE = (process.env.BASE_URL || 'http://127.0.0.1:4255').replace(/\/$/, '');
const CDP = (process.env.CDP_URL || 'http://127.0.0.1:9375').replace(/\/$/, '');
const KEY = 'dust.memories.v1';
const FACT_PREFIX = 'dust.memory.fact.v1.';
const output = process.env.QA_OUTPUT_DIR
  ? process.env.QA_OUTPUT_DIR.replace(/\/$/, '') + '/'
  : fileURLToPath(new URL('./artifacts/ch5-gameplay-20261118/', import.meta.url));
await fs.mkdir(output, { recursive: true });

const report = {
  method: 'Actual chapter pages in a dedicated Chrome browser context. CDP focus emulation keeps gameplay visible after headless window reloads. Real background freezing and audio output are checked separately in chapter-five-integration.mjs.',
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
  for (let attempt = 0; attempt < 240; attempt++) {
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
    async close() {
      await browser.call('Target.closeTarget', { targetId }).catch(() => {});
      transport.close();
    },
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
      await eventually(page, '!!window.__dustFive', 'The memory API did not initialize');
    },
    snapshot() { return page.evaluate('window.__dustFive.snapshot()'); },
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
  return page.evaluate(`window.__dustFive.advance(${seconds})`);
}
async function resumeReload(page) {
  await page.evaluate('window.__dustFive.save()');
  const before = await page.snapshot();
  await page.navigate(`${BASE}/chapter-five.html?qa=1`);
  await click(page, '#continue');
  const after = await page.snapshot();
  check('刷新后恢复时段和当前位置', before.stageId === after.stageId && before.room === after.room, {before:before.stageId, after:after.stageId, room:after.room});
  return after;
}
const main = await createPage('chapter-five.html?qa=1', '主线');
try {
  const travelFrames = await main.evaluate(`(async()=>{
    const { STAGES } = await import('./chapter-five-story.js?v=ch5-20261118');
    const { drawFiveTravel } = await import('./chapter-five-scenes.js?v=ch5-20261118');
    const scratch = document.createElement('canvas'); scratch.width=768; scratch.height=432;
    const context = scratch.getContext('2d'); let frames=0;
    for (const stage of STAGES) for (const segment of stage.next?.segments || [])
      for (const pose of ['fold','peek','hold']) for (const carrier of [{id:'coat'},{id:'box'}]) {
        drawFiveTravel(context,{segment,pose,carrier,index:0,foldX:0,kind:stage.id},{...stage,flags:stage.initial,time:7});frames++;
      }
    return frames;
  })()`);
  check('全部随行场景与两类承托真实Canvas可绘制',travelFrames>100,{frames:travelFrames});
  await screenshot(main, 'intro-desktop');
  await click(main, '#start');
  const seen = new Set(), travels = [], storyPositions = [];
  let pauseChecked = false;
  for (let loop = 0; loop < 1200; loop++) {
    const s = await main.snapshot();
    if (s.cinematic) break;
    if (!seen.has(s.stageId)) {
      seen.add(s.stageId); storyPositions.push({stage:s.stageId,room:s.room,car:s.flags.carLocation});
      await screenshot(main, s.stageId+'-entry');
    }
    if (!pauseChecked && seen.size > 2) {
      await click(main, '#pause');
      const before = await main.snapshot(); await advance(main, 30);
      check('暂停冻结剧情和动作', (await main.snapshot()).time === before.time);
      await click(main, '#resume'); pauseChecked = true;
    }
    if (s.transition) { await advance(main, 2); continue; }
    if (s.travel) {
      travels.push(s.stageId);
      await advance(main, 5);
      const travelling = await main.snapshot();
      if (travelling.travel) {
        const restored = await resumeReload(main);
        check('随行刷新保留路线段与承托', restored.travel?.index === travelling.travel.index && JSON.stringify(restored.travel?.carrier) === JSON.stringify(travelling.travel.carrier), {travelling:travelling.travel,restored:restored.travel});
      }
      await advance(main, 220); continue;
    }
    if (!s.ready) {
      if (s.eventRoom && s.eventTarget && !s.route) {
        await main.evaluate(`window.__dustFive.target(${JSON.stringify(s.eventRoom)},${JSON.stringify(s.eventTarget)})`);
      }
      await advance(main, 4);
      continue;
    }
    await main.evaluate('window.__dustFive.rest()');
    await advance(main, 14);
    if (loop === 1199) throw Error('Main progression exceeded guard '+JSON.stringify(await main.snapshot()));
  }
  let end = await main.snapshot();
  check('六幕主线可抵达片尾', !!end.cinematic && end.completed && seen.size >= 24, {seen:[...seen],end});
  report.storyPositions = storyPositions; report.travels = travels;
  const checkpoint = end.endingCheckpoint;
  check('确认前完整现场检查点已保存', checkpoint?.flags?.boxOpen && checkpoint.dust.support && checkpoint.room, checkpoint);
  let current = end.cinematic.elapsed;
  for (const time of [7, 14.5, 18, 26, 34, 45, 55, 68]) {
    if (time > current) await advance(main, time-current);
    current = (await main.snapshot()).cinematic.elapsed;
    await screenshot(main, 'ending-'+time.toString().replace('.','-'));
    if (time === 34) {
      const restored = await resumeReload(main);
      check('片尾刷新续播', Math.abs(restored.cinematic.elapsed-current) < 1, restored.cinematic);
      current = restored.cinematic.elapsed;
    }
  }
  await advance(main, 80);
  check('片尾75秒完成', (await main.snapshot()).cinematic.elapsed === 75);
  await screenshot(main, 'ending-complete');
  await click(main, '#stay');
  const returned = await main.snapshot();
  check('返回保留完成事实与开放的盒口', returned.completed && !returned.cinematic && returned.flags.boxOpen && returned.flags.carLocation === 'box-final', returned.flags);
  check('返回真实确认落点', returned.room === checkpoint.room && returned.dust.support === checkpoint.dust.support && Math.abs(returned.dust.x-checkpoint.dust.x)<.1, {checkpoint:checkpoint.dust,returned:returned.dust});
  await main.evaluate('window.__dustFive.rest()'); await advance(main, 80);
  await click(main, '#ending-replay');
  check('重看片尾从头开始', (await main.snapshot()).cinematic.elapsed < 1);
  await click(main, '#cinema-back');
  await resumeReload(main);
  check('完成后刷新可留在最终房间', !(await main.snapshot()).cinematic && (await main.snapshot()).completed);
  await click(main, '#pause');
  await main.evaluate('document.querySelector("#act-list button").click()');
  check('已到幕可重访', (await main.snapshot()).replay);
  await advance(main, 8); await click(main, '#pause'); await click(main, '#return-main');
  check('重访回到完成现场', (await main.snapshot()).completed && !(await main.snapshot()).replay);

  for (const room of ['NR','NP','NK','NT','NH','NE']) {
    const page = await createPage('chapter-five.html?qa=1&stage=5-24', '片尾起点-'+room);
    await click(page, '#start'); await advance(page, 200);
    await page.evaluate(`window.__dustFive.go(${JSON.stringify(room)})`); await advance(page, 50);
    check('最终场景各区可达 '+room, (await page.snapshot()).room===room, await page.snapshot());
    await page.evaluate('window.__dustFive.rest()'); await advance(page, 30);
    if (!(await page.snapshot()).cinematic) { await page.evaluate('window.__dustFive.rest()'); await advance(page, 3); }
    const final = await page.snapshot();
    check('从实际承托确认片尾 '+room, final.cinematic && final.endingCheckpoint.room===room, final);
    await screenshot(page, 'ending-from-'+room);
    await advance(page, 17); await screenshot(page, 'ending-room-route-'+room);
    await page.close();
  }
  const mobile = await createPage('chapter-five.html?qa=1&stage=5-18', '移动端');
  for (const [width,height] of [[390,844],[320,568],[844,390]]) {
    await mobile.call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:true});
    await mobile.call('Emulation.setTouchEmulationEnabled',{enabled:true});
    if (!(await mobile.snapshot()).started) await click(mobile, '#start');
    await advance(mobile, 4);
    const bounds=await mobile.evaluate(`({width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth,canvas:document.querySelector('canvas').getBoundingClientRect().toJSON()})`);
    check('移动布局无横向溢出 '+width+'x'+height,bounds.scroll<=bounds.width+1,bounds);
    await screenshot(mobile,'mobile-'+width+'x'+height);
    await click(mobile,'#pause'); await screenshot(mobile,'mobile-pause-'+width+'x'+height); await click(mobile,'#resume');
  }
  check('浏览器无运行异常',report.errors.length===0,report.errors);
} catch(error) {
  report.failure=String(error.stack||error); await screenshot(main,'failure').catch(()=>{}); console.error(report.failure); process.exitCode=1;
} finally {
  await fs.writeFile(output+'browser-report.json',JSON.stringify(report,null,2));
  await browser.call('Target.disposeBrowserContext',{browserContextId}).catch(()=>{}); browser.close();
  console.log(JSON.stringify({checks:report.checks.length,passed:report.checks.filter(item=>item.passed).length,errors:report.errors.length,output,failure:report.failure||null},null,2));
}
