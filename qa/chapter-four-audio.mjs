// Actual Web Audio and shared-entry checks in an isolated Chrome context.
// BASE_URL=http://127.0.0.1:4192 CDP_URL=http://127.0.0.1:9362 node qa/chapter-four-audio.mjs
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const BASE = (process.env.BASE_URL || 'http://127.0.0.1:4192').replace(/\/$/, '');
const CDP = (process.env.CDP_URL || 'http://127.0.0.1:9362').replace(/\/$/, '');
const directory = process.env.QA_OUTPUT_DIR
  ? process.env.QA_OUTPUT_DIR.replace(/\/$/, '') + '/'
  : fileURLToPath(new URL('./artifacts/ch4-audio-20261114/', import.meta.url));
await fs.mkdir(directory, { recursive: true });
const report = { method: 'Chrome isolated browser context, actual UI clicks and an analyser on the final Web Audio output.', checks: [], errors: [], samples: [] };
const wait = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));
const transports = [];

async function connect(url) {
  const socket = new WebSocket(url);
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
  let serial = 0;
  const pending = new Map();
  const transport = {
    label: 'browser',
    close() { socket.close(); },
    command(method, params = {}) {
      return new Promise((resolve, reject) => {
        const id = ++serial;
        const timer = setTimeout(() => { pending.delete(id); reject(Error(`${transport.label}: ${method} timeout`)); }, 30000);
        pending.set(id, { resolve, reject, timer, method });
        socket.send(JSON.stringify({ id, method, params }));
      });
    },
    async evaluate(expression) {
      const result = await transport.command('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true, userGesture: true });
      if (result.exceptionDetails) throw Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
      return result.result.value;
    },
  };
  socket.onmessage = event => {
    const message = JSON.parse(event.data), task = pending.get(message.id);
    if (task) {
      pending.delete(message.id); clearTimeout(task.timer);
      if (message.error) task.reject(Error(`${transport.label}: ${task.method} ${JSON.stringify(message.error)}`));
      else task.resolve(message.result);
    } else if (message.method === 'Runtime.exceptionThrown') {
      report.errors.push({ page: transport.label, text: message.params.exceptionDetails.exception?.description || message.params.exceptionDetails.text });
    }
  };
  transports.push(transport);
  return transport;
}

function check(name, passed, details) {
  report.checks.push({ name, passed: !!passed, details });
  if (!passed) throw Error(`${name}\n${JSON.stringify(details)}`);
}

async function until(page, expression, label) {
  for (let index = 0; index < 100; index++) {
    try { if (await page.evaluate(expression)) return; } catch {}
    await wait(50);
  }
  throw Error(label);
}

const version = await (await fetch(`${CDP}/json/version`)).json();
const browser = await connect(version.webSocketDebuggerUrl);
const { browserContextId } = await browser.command('Target.createBrowserContext');

async function page(label) {
  const { targetId } = await browser.command('Target.createTarget', { url: 'about:blank', browserContextId });
  const targets = await (await fetch(`${CDP}/json/list`)).json();
  const transport = await connect(targets.find(target => target.id === targetId).webSocketDebuggerUrl);
  transport.label = label;
  transport.targetId = targetId;
  await transport.command('Runtime.enable');
  await transport.command('Page.enable');
  await transport.command('Network.enable');
  await transport.command('Network.setCacheDisabled', { cacheDisabled: true });
  await transport.command('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await transport.command('Page.addScriptToEvaluateOnNewDocument', { source: `
    window.__qaAudioContexts=[];window.__qaMeters=[];
    const NativeContext=window.AudioContext;
    if(NativeContext){
      window.AudioContext=class extends NativeContext{
        constructor(...args){super(...args);window.__qaAudioContexts.push(this);}
      };
      const nativeConnect=AudioNode.prototype.connect;
      AudioNode.prototype.connect=function(destination,...args){
        const result=nativeConnect.call(this,destination,...args);
        if(destination===this.context.destination){
          const meter=this.context.createAnalyser();meter.fftSize=2048;
          const silent=this.context.createGain();silent.gain.value=0;
          nativeConnect.call(this,meter);nativeConnect.call(meter,silent);nativeConnect.call(silent,destination);
          window.__qaMeters.push(meter);
        }
        return result;
      };
    }
  ` });
  return transport;
}

async function navigate(page, path) {
  await page.command('Page.navigate', { url: `${BASE}/${path}` });
  await page.command('Page.bringToFront');
  const filename = path.split('?')[0];
  await until(page, `location.pathname.endsWith(${JSON.stringify(filename)})&&document.readyState==='complete'`, 'Page did not load ' + path);
  if (filename === 'chapter-four.html') await until(page, '!!window.__dustFour', 'Chapter four did not initialize');
}

async function click(page, selector) {
  await page.command('Page.bringToFront');
  const point = await page.evaluate(`(() => {
    const node=document.querySelector(${JSON.stringify(selector)});
    if(!node||node.hidden||node.disabled)return null;
    node.scrollIntoView({block:'nearest'});
    const rect=node.getBoundingClientRect();
    return rect.width&&rect.height?{x:rect.x+rect.width/2,y:rect.y+rect.height/2}:null;
  })()`);
  if (!point) throw Error('Cannot click ' + selector);
  await page.command('Input.dispatchMouseEvent', { type: 'mousePressed', ...point, button: 'left', clickCount: 1 });
  await page.command('Input.dispatchMouseEvent', { type: 'mouseReleased', ...point, button: 'left', clickCount: 1 });
  await wait(100);
}

async function sample(page, name) {
  await wait(280);
  const result = await page.evaluate(`(() => {
    const snapshot=window.__dustAudio.snapshot();
    const levels=window.__qaMeters.map(meter=>{
      const data=new Float32Array(meter.fftSize);meter.getFloatTimeDomainData(data);
      return {rms:Math.sqrt(data.reduce((sum,value)=>sum+value*value,0)/data.length),peak:Math.max(...data.map(Math.abs))};
    });
    return {snapshot,levels,contexts:window.__qaAudioContexts.length,contextTime:window.__qaAudioContexts[0]?.currentTime};
  })()`);
  report.samples.push({ name, ...result });
  return result;
}

const silent = result => result.snapshot.paused || result.snapshot.muted
  ? result.snapshot.masterGain < .0001 && result.levels.every(level => level.rms < .00001)
  : false;

try {
  const game = await page('chapter-four');
  await navigate(game, 'chapter-four.html?qa=1');
  check('正常入口等待首个手势时没有音频上下文', await game.evaluate('window.__qaAudioContexts.length===0'));
  await click(game, '#start');
  await wait(1500);
  let result = await sample(game, 'initial-window');
  check('首个点击建立一个实际运行的音频上下文', result.contexts === 1 && result.snapshot.state === 'running', result);
  check('初始窗边有实际输出且没有滴水', result.levels.some(level => level.rms > .000001) && !result.snapshot.mix.dripping, result);
  check('配乐已选择录制或合成后备且仅一个输出总线', !!result.snapshot.score?.cue && result.levels.length === 1, result);

  await click(game, '#sound');
  result = await sample(game, 'muted');
  check('声音按钮静音实际输出并释放器物声', result.snapshot.muted && silent(result) && result.snapshot.voices === 0, result);
  await click(game, '#sound');
  result = await sample(game, 'unmuted');
  check('再次打开声音恢复同一个上下文', !result.snapshot.muted && !result.snapshot.paused && result.contexts === 1, result);

  await click(game, '#pause');
  const pausedTime = await game.evaluate('window.__dustFour.snapshot().time');
  result = await sample(game, 'paused');
  check('暂停冻结剧情并停止实际声音', silent(result) && await game.evaluate('window.__dustFour.snapshot().time') === pausedTime, result);
  await click(game, '#resume');
  result = await sample(game, 'resumed');
  check('继续后音频恢复且录制源数量有界', !result.snapshot.paused && result.contexts === 1 && (result.snapshot.score.recordingVoices ?? 0) <= 3, result);

  await click(game, '#memories');
  result = await sample(game, 'memories-open');
  check('记忆页冻结现场并停止实际声音', silent(result) && await game.evaluate('!document.getElementById("dust-memories").hidden'), result);
  await click(game, '.dm-close');
  result = await sample(game, 'memories-closed');
  check('关闭记忆页恢复同一配乐transport', !result.snapshot.paused && result.contexts === 1, result);

  const background = await page('background-tab');
  await background.command('Page.bringToFront');
  await until(game, 'document.hidden', 'Game did not become a background tab');
  const hiddenTime = await game.evaluate('window.__dustFour.snapshot().time');
  result = await sample(game, 'background');
  check('切到其他标签后现场和实际声音停止', silent(result) && await game.evaluate('window.__dustFour.snapshot().time') === hiddenTime, result);
  await game.command('Page.bringToFront');
  await until(game, '!document.hidden', 'Game did not return to foreground');
  result = await sample(game, 'foreground');
  check('回到标签恢复单一音频上下文', !result.snapshot.paused && result.contexts === 1, result);

  await game.evaluate(`
    window.__dustFour.advance(100);
    window.__dustFour.rest();
    window.__dustFour.advance(40);
    window.__dustFour.target('schoolhall', 'window');
    window.__dustFour.advance(10);
  `);
  result = await sample(game, 'first-observed-memory');
  check('亲自查看窗框解锁新记忆时提示音复用同一上下文', result.contexts === 1 &&
    await game.evaluate('window.__dustFour.snapshot().evidence["ch4.window-years"]?.includes("aftermath")'), result);
  await click(game, '#pause');
  result = await sample(game, 'paused-after-memory');
  check('新记忆提示音随游戏暂停停止实际输出', silent(result) && result.contexts === 1 && result.levels.length === 1, result);
  await click(game, '#resume');
  const mainStage = await game.evaluate('window.__dustFour.snapshot().stageId');

  await navigate(game, 'chapter-four.html?stage=leak&qa=1');
  await click(game, '#start');
  result = await sample(game, 'leak-start');
  check('漏水时段启用滴水且按所在区域衰减', result.snapshot.mix.dripping && result.snapshot.mix.waterDistance > 0 && result.snapshot.mix.waterDistance < 1, result);
  await game.evaluate('window.__dustFour.target("kitchen","sink");window.__dustFour.advance(80)');
  result = await sample(game, 'leak-kitchen');
  check('靠近厨房后水声近远量与房间一致', result.snapshot.mix.room === 'kitchen' && result.snapshot.mix.waterDistance === 1, result);
  await game.evaluate('window.__dustFour.advance(400)');
  result = await sample(game, 'kitchen-supply-off');
  check('关厨房供水后滴水结束且卫浴供水独立', !result.snapshot.mix.dripping && await game.evaluate('window.__dustFour.snapshot().flags.bathWater===true'), result);
  check('制作预览没有写入第四章正式主线', await game.evaluate('JSON.parse(localStorage.getItem("dust.chapter.four.v1")).stageId') === mainStage);

  await navigate(game, 'chapter-four.html?stage=repair&qa=1');
  await click(game, '#start');
  await game.evaluate('window.__dustFour.advance(1200)');
  result = await sample(game, 'repair-complete');
  check('修好后的水池保持安静并提交通水测试', !result.snapshot.mix.dripping && await game.evaluate('window.__dustFour.snapshot().flags.waterTested===true'), result);
  check('反复暂停恢复保持单一上下文', result.contexts === 1 && result.levels.length === 1, result);

  for (const filename of ['index.html', 'chapter-two.html', 'chapter-three.html']) {
    await navigate(game, filename);
    const href = await game.evaluate('document.querySelector(".chapter-menu a[href=\'./chapter-four.html\']")?.getAttribute("href")');
    check(filename + '目录提供第四章正常入口', href === './chapter-four.html', href);
  }
  check('第三章结章链接带有承接来源', await game.evaluate('document.querySelector("#home-ending a")?.getAttribute("href")') === './chapter-four.html?from=chapter-three');
  await click(game, '#home-chapters');
  await click(game, '.chapter-menu a[href="./chapter-four.html"]');
  await until(game, '!!window.__dustFour', 'The shared chapter link did not reach chapter four');
  check('目录链接到达第四章真实页面', await game.evaluate('document.title.includes("第四章")'));
  check('实际页面没有未捕获异常', report.errors.length === 0, report.errors);
} catch (error) {
  report.failure = error.stack;
  process.exitCode = 1;
  console.error(error.stack);
} finally {
  await fs.writeFile(directory + 'audio-report.json', JSON.stringify(report, null, 2));
  await browser.command('Target.disposeBrowserContext', { browserContextId });
  for (const transport of transports) transport.close();
  console.log(JSON.stringify({ passed: report.checks.filter(check => check.passed).length, failed: report.checks.filter(check => !check.passed).length, errors: report.errors.length, failure: report.failure || null, report: directory + 'audio-report.json' }, null, 2));
}
