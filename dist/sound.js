import { fade, glide } from './music.js?v=cleanup-20261116';
import { SceneMusic } from './recorded-music.js?v=cleanup-20261116';
import { resolveWindowOpening } from './ventilation.js?v=cleanup-20261116';

// Wind, cloth and the original score share one output and one user gesture.
export class Soundscape {
  constructor() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    const c = this.context = new Audio();
    this.muted = false; this.paused = true; this.disposed = false;
    this.targets = new Map();
    this.master = c.createGain(); this.master.gain.value = 0;
    const limiter = this.limiter = c.createDynamicsCompressor();
    limiter.threshold.value = -12; limiter.knee.value = 12;
    limiter.ratio.value = 4; limiter.attack.value = .006; limiter.release.value = .3;
    this.master.connect(limiter); limiter.connect(c.destination);
    this.wind = c.createGain(); this.wind.gain.value = 0; this.wind.connect(this.master);
    const buffer = c.createBuffer(1, c.sampleRate * 7, c.sampleRate);
    const data = buffer.getChannelData(0);
    let brown = 0, seed = 713;
    for (let i = 0; i < data.length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      brown = (brown + (seed / 2147483648 - 1) * .02) / 1.025;
      data[i] = brown * 2.2;
    }
    const first = data[0], last = data[data.length - 1];
    for (let i = 0; i < data.length; i++) data[i] -= first + (last - first) * i / (data.length - 1);
    // Fold the tail back into the head so the 7 s loop joins without a tick.
    const fold = Math.min(Math.round(c.sampleRate * .5), Math.floor(data.length * .12));
    const tail = new Float32Array(fold);
    tail.set(data.subarray(data.length - fold));
    for (let i = 0; i < fold; i++) {
      const t = i / (fold - 1) * Math.PI / 2;
      data[i] = data[i] * Math.sin(t) + tail[i] * Math.cos(t);
    }
    this.source = c.createBufferSource();
    this.source.buffer = buffer;
    this.source.loop = true;
    this.source.loopEnd = (data.length - fold) / c.sampleRate;
    this.filter = c.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = 560;
    this.filter.Q.value = .6;
    const highpass = this.highpass = c.createBiquadFilter();
    highpass.type = 'highpass';
    highpass.frequency.value = 110;
    this.source.connect(this.filter);
    this.filter.connect(highpass);
    highpass.connect(this.wind);
    this.source.start();
    this.music = new SceneMusic(c, this.master);
  }

  output() {
    if (!this.context || this.disposed) return;
    const on = !this.muted && !this.paused;
    fade(this.master.gain, on ? 1 : 0, this.context.currentTime, on ? .7 : .045);
  }

  setMuted(value) {
    if (this.muted === !!value) return;
    this.muted = !!value; this.music?.setMuted(this.muted); this.output();
  }

  setPaused(value) {
    if (this.paused === !!value) return;
    this.paused = !!value; this.music?.setPaused(this.paused); this.output();
  }

  target(param, value, seconds = .6, threshold = .0005) {
    if (param === this.wind.gain && value === 0) {
      if (this.targets.get(param) === 0) return;
      const now = this.context.currentTime;
      if (param.value === 0) {
        param.cancelScheduledValues(now);
        param.setValueAtTime(0, now);
      } else fade(param, 0, now, .15);
      this.targets.set(param, 0);
      return;
    }
    if (Math.abs((this.targets.get(param) ?? Infinity) - value) < threshold) return;
    this.targets.set(param, value);
    glide(param, value, this.context.currentTime, seconds);
  }

  update(scene, time, gust, quiet, muted, {
    origin = false, dialogue = false, completed = false, transition = false, progress = 0,
    windowOpen, flags = {}, stillness = 0,
  } = {}) {
    if (!this.context || this.disposed) return;
    this.setMuted(muted); this.setPaused(quiet || document.hidden);
    const settle = Math.max(0, Math.min(1, stillness)) * (dialogue ? .3 : 1);
    const levels = [.06, .058, .03, .033, .01];
    const filters = [560, 580, 220, 470, 290];
    const movement = 1 + Math.sin(time * .27) * .14;
    const indoors = scene === 2 || scene === 4;
    const opening = indoors ? resolveWindowOpening(windowOpen ?? flags.windowOpen, 0) : 1;
    const wind = opening * Math.min(1,
      ([.48, .34, .07, .27, .035][scene] * movement + gust * .6) * (origin ? .24 : 1));
    const air = opening * (levels[scene] * movement + gust * (scene === 4 ? .007 : .026));
    this.mix = { wind, air, windowOpen: opening > 0, opening, progress, origin, completed };
    this.target(this.wind.gain, air, .6, .0001);
    this.target(this.filter.frequency, filters[scene] + Math.sin(time * .18) * 38 + gust * 180, .6, 3);
    this.target(this.source.playbackRate, scene === 2 ? .72 : 1, 1);
    const key = origin ? 'cosmos' : completed ? 'afterglow' : ['horizon', 'roadside', 'pocket', 'town', 'shelter'][scene];
    this.music.update(key, { muted: this.muted, paused: this.paused, dialogue,
      level: (transition ? .28 : scene === 4 ? .82 : 1) * (1 - settle * .16),
      tone: (scene === 2 ? 1600 : scene === 4 ? 2000 : 3100) * (1 - settle * .14),
      space: scene === 0 ? .3 : scene === 2 ? .12 : .24,
      wind, progress, intimacy: scene === 2 ? .65 : scene === 4 ? .85 : 0,
      tension: scene === 1 ? progress * .2 : 0, ending: completed });
  }

  resume() { if (!this.disposed) this.context?.resume().catch(() => {}); }

  snapshot() { return { ...this.music?.snapshot(), mix: this.mix,
    windGain: this.wind?.gain.value ?? 0, output: this.master?.gain.value ?? 0 }; }

  dispose() {
    if (this.disposed) return;
    this.disposed = true; this.music?.dispose();
    try { this.source?.stop(); } catch { /* already stopped */ }
    for (const node of [this.source, this.filter, this.highpass, this.wind, this.master, this.limiter]) node?.disconnect();
    this.targets?.clear();
    this.context?.close().catch(() => {});
  }
}
