import { fade } from './music.js?v=cleanup-20261116';
import { SceneMusic } from './recorded-music.js?v=cleanup-20261116';
import { homeWindowOpening, resolveWindowOpening } from './ventilation.js?v=cleanup-20261116';

const ACT_CUES = ['river', 'questions', 'adolescence', 'threshold', 'distance', 'homecoming'];
const ROOM_LEVELS = { bedroom: 1, hall: .68, living: .88, kitchen: .72, balcony: .8, parents: .4, bath: .32 };
const AIR_LEVELS = { bedroom: .022, hall: .014, living: .019, kitchen: .025, balcony: .043, parents: .011, bath: .014 };

// A quiet score and local household textures share one output, including cues.
export class HomeSound {
  constructor() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    this.muted = false;
    this.paused = true;
    this.disposed = false;
    this.cues = new Set();
    this.targets = new Map();
    if (!Audio) return;
    const c = this.c = new Audio();
    this.master = c.createGain();
    this.master.gain.value = 0;
    const limiter = this.limiter = c.createDynamicsCompressor();
    limiter.threshold.value = -12; limiter.knee.value = 12;
    limiter.ratio.value = 4; limiter.attack.value = .006; limiter.release.value = .3;
    this.master.connect(limiter);
    limiter.connect(c.destination);
    this.air = c.createGain();
    this.air.gain.value = 0;
    this.air.connect(this.master);
    this.effects = c.createGain();
    this.effects.gain.value = 1;
    this.effects.connect(this.master);
    this.music = new SceneMusic(c, this.master);

    const b = this.buffer = c.createBuffer(1, c.sampleRate * 8, c.sampleRate);
    const d = b.getChannelData(0);
    let brown = 0;
    for (let i = 0; i < d.length; i++) {
      brown = (brown + (Math.random() * 2 - 1) * .025) / 1.03;
      d[i] = brown * 2;
    }
    // Equal endpoints avoid a click each time the texture loops.
    const first = d[0], last = d[d.length - 1];
    for (let i = 0; i < d.length; i++) d[i] -= first + (last - first) * i / (d.length - 1);
    this.source = c.createBufferSource();
    this.source.buffer = b;
    this.source.loop = true;
    this.filter = c.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = 420;
    this.highpass = c.createBiquadFilter();
    this.highpass.type = 'highpass';
    this.highpass.frequency.value = 95;
    this.source.connect(this.filter);
    this.filter.connect(this.highpass);
    this.highpass.connect(this.air);
    this.source.start();
  }

  target(param, value, seconds = .5, threshold = .002) {
    if (!this.c || this.disposed || !Number.isFinite(value)) return;
    if (param === this.air.gain && value === 0) {
      if (this.targets.get(param) === 0) return;
      const now = this.c.currentTime;
      if (param.value === 0) {
        param.cancelScheduledValues(now);
        param.setValueAtTime(0, now);
      } else fade(param, 0, now, .15);
      this.targets.set(param, 0);
      return;
    }
    if (Math.abs((this.targets.get(param) ?? Infinity) - value) < threshold) return;
    this.targets.set(param, value);
    const now = this.c.currentTime;
    if (param.cancelAndHoldAtTime) param.cancelAndHoldAtTime(now);
    else {
      param.cancelScheduledValues(now);
      param.setValueAtTime(param.value, now);
    }
    param.setTargetAtTime(value, now, seconds);
  }

  resume() {
    if (!this.c || this.disposed || this.c.state === 'closed') return;
    this.c.resume().catch(() => {});
  }

  setMuted(value) {
    if (value && !this.muted) this.releaseCues();
    this.muted = !!value;
    this.music?.setMuted(this.muted);
    if (this.master) this.target(this.master.gain, this.muted || this.paused ? 0 : 1, .025);
  }

  setPaused(value) {
    if (value && !this.paused) this.releaseCues();
    this.paused = !!value;
    this.music?.setPaused(this.paused);
    if (this.master) this.target(this.master.gain, this.muted || this.paused ? 0 : 1, .035);
  }

  update(room, time, {
    muted = false, quiet = false, night = false, gust = 0, act = 0,
    dialogue = false, doorOpen = true, completed = false, transition = false, progress = 0,
    windowOpen, flags = {}, stillness = 0,
  } = {}) {
    if (!this.c || this.disposed) return;
    this.setMuted(muted);
    this.setPaused(quiet || document.hidden);
    const settle = Math.max(0, Math.min(1, stillness)) * (dialogue ? .3 : 1);
    const closed = room === 'bedroom' && !doorOpen;
    const opening = resolveWindowOpening(windowOpen ?? flags.windowOpen, homeWindowOpening(room, act));
    const breeze = .76 + Math.sin(time * .21) * .16 + Math.sin(time * .071) * .08;
    const exposure = room === 'balcony' ? .62 : room === 'hall' ? .2 : .28;
    const wind = opening * Math.min(1, (exposure * breeze + Math.max(0, gust) * .65 + (act === 5 ? .12 : 0)) *
      (closed ? .28 : 1) * (night ? .6 : 1));
    const tension = !night && (act === 4 ? .62 : act === 3 && !doorOpen ? .42 : act === 2 ? .18 : 0);
    const air = opening * (AIR_LEVELS[room] ?? .019) * (night ? .58 : 1)
      * (closed ? .62 : 1) * (.8 + wind * .65);
    const trackId = completed ? 'cylinderFive' : night ? (act === 1 ? 'solace' : 'cylinderFive') : undefined;
    this.mix = { wind, air, windowOpen: opening > 0, opening, progress, tension, night, closed, trackId };
    this.target(this.air.gain, air, .65, .0001);
    this.target(this.filter.frequency,
      (room === 'balcony' ? 760 : room === 'kitchen' ? 490 : closed ? 250 : 360) + wind * 170, .65);
    this.music.update(completed ? 'afterglow' : night ? 'night' : ACT_CUES[act] ?? 'river', {
      muted: this.muted, paused: this.paused, dialogue,
      level: (ROOM_LEVELS[room] ?? .8) * (closed ? .63 : 1) * (transition ? .72 : 1) * (1 - settle * .16),
      tone: (closed ? 800 : room === 'parents' || room === 'bath' ? 1500 : night ? 2000 : 2600) * (1 - settle * .14),
      space: room === 'balcony' ? .32 : room === 'bath' ? .17 : .24,
      wind, progress, tension, intimacy: night ? .9 : closed ? .75 : room === 'parents' ? .6 : .15,
      ending: completed, trackId,
    });
  }

  cue(kind, muted = false) {
    if (!this.c || this.disposed || muted || this.muted || this.paused || document.hidden || this.c.state !== 'running') return;
    const c = this.c, t = c.currentTime, source = c.createBufferSource();
    const gain = c.createGain(), filter = c.createBiquadFilter();
    source.buffer = this.buffer;
    filter.type = 'bandpass';
    filter.frequency.value = kind === 'door' ? 180 : kind === 'paper' ? 1400 : 570;
    filter.Q.value = .6;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.effects);
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(kind === 'door' ? .04 : .018, t + .025);
    gain.gain.exponentialRampToValueAtTime(.0001, t + (kind === 'door' ? .3 : .19));
    const voice = { source, gain, filter };
    this.cues.add(voice);
    source.onended = () => {
      source.disconnect(); gain.disconnect(); filter.disconnect();
      this.cues.delete(voice);
    };
    source.start(t, Math.random() * 3);
    source.stop(t + .35);
  }

  snapshot() {
    return { muted: this.muted, paused: this.paused, state: this.c?.state ?? 'unavailable', mix: this.mix,
      airGain: this.air?.gain.value ?? 0, score: this.music?.snapshot() ?? null };
  }

  releaseCues() {
    for (const voice of this.cues) {
      voice.source.onended = null;
      try { voice.source.stop(); } catch { /* It may already have ended. */ }
      voice.source.disconnect(); voice.gain.disconnect(); voice.filter.disconnect();
    }
    this.cues.clear();
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.music?.dispose();
    this.releaseCues();
    try { this.source?.stop(); } catch { /* It may already have ended. */ }
    for (const node of [this.source, this.filter, this.highpass, this.air, this.effects, this.master, this.limiter]) node?.disconnect();
    this.targets.clear();
    this.c?.close().catch(() => {});
  }
}
