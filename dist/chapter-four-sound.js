import { fade } from './music.js?v=cleanup-20261116';
import { SceneMusic } from './recorded-music.js?v=cleanup-20261116';

const CUES = ['departure', 'homecoming', 'questions', 'lamplight', 'shelter', 'onward'];
const LEVELS = [.62, .66, .59, .54, .5, .62];
const TONES = [2400, 2800, 2200, 1700, 2100, 2500];
const STAGE_MUSIC = {
  window: { trackId: 'inThisMoment', level: .48, tone: 2100, intimacy: .62 },
  spring: { trackId: 'inThisMoment', level: .52, tone: 2200, intimacy: .58 },
  graduation: { trackId: 'inThisMoment', level: .56, tone: 2300, intimacy: .62 },
  movein: { trackId: 'clearAir', level: .62, tone: 2800, intimacy: .3 },
  'first-night': { trackId: 'solace', level: .48, tone: 1800, intimacy: .82 },
  commute: { trackId: 'reverie', level: .55, tone: 2400, intimacy: .38 },
  'office-morning': { trackId: 'reverie', level: .5, tone: 2100, intimacy: .55 },
  'office-afternoon': { trackId: 'reverie', level: .54, tone: 2300, intimacy: .4 },
  supper: { trackId: 'clearAir', level: .5, tone: 2300, intimacy: .72 },
  'next-morning': { trackId: 'clearAir', level: .45, tone: 2200, intimacy: .62 },
  familiar: { trackId: 'solace', level: .5, tone: 2100, intimacy: .72 },
  leak: { trackId: null, level: .12, tone: 1200, intimacy: .98 },
  repair: { trackId: null, level: .1, tone: 1300, intimacy: .98 },
  invitation: { trackId: 'reverie', level: .48, tone: 2300, intimacy: .66 },
  visit: { trackId: 'clearAir', level: .58, tone: 2600, intimacy: .4 },
  lunch: { trackId: 'clearAir', level: .56, tone: 2500, intimacy: .5 },
  afternoon: { trackId: 'solace', level: .48, tone: 2200, intimacy: .62 },
  'home-night': { trackId: 'solace', level: .4, tone: 1700, intimacy: .86 },
  'morning-after': { trackId: 'clearAir', level: .48, tone: 2400, intimacy: .58 },
};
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
    this.musicQuiet = false;
    this.lastDropTriggered = false;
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
    this.music?.setPaused(paused || this.musicQuiet);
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
    const programme = STAGE_MUSIC[stage];
    const lastDropLine = stage === 'repair' && state.event?.id === 'test-water' && state.event.line === 2;
    const lineElapsed = Math.max(0, Number(state.lineElapsed) || 0);
    const lastDrop = lastDropLine && lineElapsed < 2.5;
    const waitingAtTable = stage === 'lunch' && state.event?.id === 'wait-for-soup'
      && state.event.line <= 3;
    this.musicQuiet = lastDrop;
    const travel = !!state.travel;
    const outside = OUTSIDE.has(room) || travel;
    const opening = flags.windowOpen === false ? 0 : 1;
    const wind = opening * ((outside ? .46 : .18) + Math.sin(time * .23) * .025);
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
    const completed = !!state.completed;
    const closing = completed && stage !== 'morning-after';
    const trackId = closing ? null : programme?.trackId;
    const level = (programme?.level ?? LEVELS[act]) * (waitingAtTable ? .42 : 1);
    const tone = programme?.tone ?? TONES[act];
    const intimacy = waitingAtTable ? .92 : programme?.intimacy ?? .35;
    this.mix = { act, stage, room, wind, opening, doorOpen, travel, air, dripping,
      waterDistance, attenuation, dialogue, trackId: trackId === undefined ? null : trackId,
      level, tone, intimacy, musicQuiet: this.musicQuiet, waitingAtTable };
    this.music.update(closing ? 'afterglow' : CUES[act], {
      muted: this.muted, paused: this.paused || this.musicQuiet, dialogue,
      level, tone, space: outside ? .3 : .17,
      wind: clamp(wind), progress: clamp(state.progress ?? act / 6),
      tension: stage === 'office-morning' && !flags.papersRedone ? .22 : 0,
      intimacy, ending: closing, trackId,
    });
    if (!lastDropLine) this.lastDropTriggered = false;
    if (lastDropLine && !this.lastDropTriggered) {
      this.lastDropTriggered = true;
      if (lastDrop && lineElapsed < .12 && !this.paused && !this.muted && this.c.state === 'running') this.cue('drip', waterDistance);
    }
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
