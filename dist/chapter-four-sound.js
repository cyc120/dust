import { fade } from './music.js?v=score-4';
import { SceneMusic } from './recorded-music.js?v=recordings-4';

const CUES = ['departure', 'homecoming', 'questions', 'lamplight', 'shelter', 'onward'];
const LEVELS = [.62, .66, .59, .54, .5, .62];
const TONES = [2400, 2800, 2200, 1700, 2100, 2500];
const OUTSIDE = new Set(['schoolhall', 'landing', 'officehall']);
const clamp = (value, low = 0, high = 1) => Math.max(low, Math.min(high, value));

// One transport owns the recordings, synthesis fallback and nearby objects.
// The graph is created by start() in the first user gesture.
export class ChapterFourSound {
  constructor() {
    this.c = null;
    this.muted = false;
    this.paused = true;
    this.disposed = false;
    this.voices = new Set();
    this.targets = new Map();
    this.nextDrop = 0;
    this.mix = null;
  }

  start() {
    if (this.disposed) return;
    if (this.c) { this.resume(); return; }
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    const c = this.c = new Audio();
    this.master = c.createGain();
    this.master.gain.value = 0;
    this.limiter = c.createDynamicsCompressor();
    this.limiter.threshold.value = -12;
    this.limiter.knee.value = 12;
    this.limiter.ratio.value = 4;
    this.limiter.attack.value = .006;
    this.limiter.release.value = .3;
    this.master.connect(this.limiter);
    this.limiter.connect(c.destination);
    this.effects = c.createGain();
    this.effects.gain.value = .8;
    this.effects.connect(this.master);
    this.air = c.createGain();
    this.air.gain.value = 0;
    this.air.connect(this.master);
    this.airFilter = c.createBiquadFilter();
    this.airFilter.type = 'lowpass';
    this.airFilter.frequency.value = 420;
    this.airFilter.connect(this.air);
    this.noise = c.createBuffer(1, c.sampleRate * 5, c.sampleRate);
    const samples = this.noise.getChannelData(0);
    let brown = 0;
    for (let index = 0; index < samples.length; index++) {
      brown = (brown + (Math.random() * 2 - 1) * .025) / 1.03;
      samples[index] = brown * 2;
    }
    const first = samples[0], last = samples[samples.length - 1];
    for (let index = 0; index < samples.length; index++) {
      samples[index] -= first + (last - first) * index / (samples.length - 1);
    }
    this.airSource = c.createBufferSource();
    this.airSource.buffer = this.noise;
    this.airSource.loop = true;
    this.airSource.connect(this.airFilter);
    this.airSource.start();
    this.music = new SceneMusic(c, this.master);
    this.resume();
  }

  resume() {
    if (this.c && !this.disposed && this.c.state !== 'closed') this.c.resume().catch(() => {});
  }

  target(param, value, seconds = .35) {
    if (!this.c || !param || !Number.isFinite(value)) return;
    if (Math.abs((this.targets.get(param) ?? Infinity) - value) < .0001) return;
    this.targets.set(param, value);
    const now = this.c.currentTime;
    if (param.cancelAndHoldAtTime) param.cancelAndHoldAtTime(now);
    else { param.cancelScheduledValues(now); param.setValueAtTime(param.value, now); }
    if (value === 0) fade(param, 0, now, Math.min(seconds, .06));
    else param.setTargetAtTime(value, now, seconds);
  }

  setMuted(value) {
    const muted = !!value;
    if (muted && !this.muted) this.releaseCues();
    this.muted = muted;
    this.music?.setMuted(muted);
    this.target(this.master?.gain, this.muted || this.paused ? 0 : 1, .035);
  }

  setPaused(value) {
    const paused = !!value;
    if (paused && !this.paused) this.releaseCues();
    this.paused = paused;
    this.music?.setPaused(paused);
    this.target(this.master?.gain, this.muted || this.paused ? 0 : 1, .035);
  }

  update(state = {}) {
    if (!this.c || this.disposed) return;
    const flags = state.flags || {};
    const stage = state.stageId || '';
    const room = state.room || 'room';
    const time = Number(state.time) || 0;
    if (this.mix?.stage !== stage || time < (this.lastTime ?? 0)) this.nextDrop = time;
    this.lastTime = time;
    const act = clamp(Number(state.act) || 0, 0, 5);
    const travel = !!state.travel;
    const outside = OUTSIDE.has(room) || travel;
    const opening = flags.windowOpen === false ? 0 : 1;
    const wind = (outside ? .46 : opening * .18) + Math.sin(time * .23) * .025 * opening;
    const doorOpen = flags.doorOpen !== false;
    const distantEvent = state.event?.room && state.event.room !== room;
    const attenuation = distantEvent ? (outside && !doorOpen ? .14 : .45) : 1;
    const dialogue = !!state.event && !distantEvent;
    const paused = !!state.paused || document.hidden;
    this.setMuted(!!state.muted);
    this.setPaused(paused);
    const air = (outside ? .013 : .004) * clamp(wind * 2);
    this.target(this.air.gain, air, .9);
    this.target(this.airFilter.frequency, outside ? 620 : 320, .7);
    this.target(this.effects.gain, .8 * attenuation, .2);
    const dripping = stage === 'leak' && !flags.waterOff && !flags.waterTested;
    const waterDistance = room === 'kitchen' ? 1 : room === 'hall' ? .5 : outside && !doorOpen ? .08 : .22;
    this.mix = { act, stage, room, wind, opening, doorOpen, travel, air, dripping, waterDistance, attenuation, dialogue };
    const completed = !!state.completed;
    this.music.update(completed ? 'afterglow' : CUES[act], {
      muted: this.muted, paused: this.paused, dialogue,
      level: LEVELS[act], tone: TONES[act], space: outside ? .3 : .17,
      wind: clamp(wind), progress: clamp(state.progress ?? act / 6),
      tension: stage === 'office-morning' && !flags.papersRedone ? .22 : 0,
      intimacy: ['first-night', 'supper', 'home-night'].includes(stage) ? .72 : .35,
      ending: completed,
    });
    if (!this.paused && !this.muted && dripping && time >= this.nextDrop) {
      this.nextDrop = time + 1.55;
      this.cue('drip', waterDistance);
    }
    if (!dripping) this.nextDrop = time;
  }

  cue(name, volume = 1) {
    if (!this.c || this.disposed || this.muted || this.paused || document.hidden || this.c.state !== 'running') return;
    if (name === 'chime') { this.music?.accent(); return; }
    const c = this.c, now = c.currentTime;
    const metallic = ['keys', 'key', 'bowl', 'cup', 'dish', 'drip', 'water'].includes(name);
    const source = metallic ? c.createOscillator() : c.createBufferSource();
    const gain = c.createGain();
    const filter = c.createBiquadFilter();
    const duration = name === 'door' ? .33 : name === 'drip' ? .14 : metallic ? .45 : .24;
    if (metallic) {
      source.type = name === 'drip' || name === 'water' ? 'sine' : 'triangle';
      source.frequency.setValueAtTime(name === 'drip' || name === 'water' ? 1120 : name === 'keys' || name === 'key' ? 1760 : 920, now);
      if (name === 'drip' || name === 'water') source.frequency.exponentialRampToValueAtTime(580, now + .1);
    } else source.buffer = this.noise;
    filter.type = metallic ? 'lowpass' : 'bandpass';
    filter.frequency.value = name === 'paper' ? 1600 : name === 'door' ? 180 : metallic ? 4200 : 510;
    filter.Q.value = .65;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.effects);
    const peak = (name === 'door' ? .045 : name === 'drip' ? .028 : metallic ? .018 : .026) * clamp(Number(volume) || 0);
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(peak, now + .012);
    gain.gain.exponentialRampToValueAtTime(.0001, now + duration);
    const voice = { source, filter, gain };
    this.voices.add(voice);
    source.onended = () => {
      source.disconnect(); filter.disconnect(); gain.disconnect();
      this.voices.delete(voice);
    };
    if (metallic) source.start(now);
    else source.start(now, Math.random() * 4);
    source.stop(now + duration + .03);
  }

  releaseCues() {
    for (const voice of this.voices) {
      voice.source.onended = null;
      try { voice.source.stop(); } catch {}
      voice.source.disconnect(); voice.filter.disconnect(); voice.gain.disconnect();
    }
    this.voices.clear();
  }

  snapshot() {
    return { state: this.c?.state ?? 'unavailable', muted: this.muted, paused: this.paused,
      masterGain: this.master?.gain.value ?? 0, airGain: this.air?.gain.value ?? 0,
      effectsGain: this.effects?.gain.value ?? 0, voices: this.voices.size,
      mix: this.mix ? { ...this.mix } : null, score: this.music?.snapshot() ?? null };
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.music?.dispose();
    this.releaseCues();
    try { this.airSource?.stop(); } catch {}
    for (const node of [this.airSource, this.airFilter, this.air, this.effects, this.master, this.limiter]) node?.disconnect();
    this.targets.clear();
    this.c?.close().catch(() => {});
  }
}
