import { fade } from './music.js?v=cleanup-20261116';
import { SceneMusic, CUE_TRACKS } from './recorded-music.js?v=cleanup-20261116';
import { chapterThreeWindowOpening, resolveWindowOpening } from './ventilation.js?v=cleanup-20261116';

const ACT_CUES = ['departure', 'sunrise', 'dormitory', 'lamplight', 'rainletter', 'onward'];
const ACT_LEVELS = [.78, .9, .76, .58, .64, .86];
const AIR_LEVELS = [.018, .056, .021, .011, .022, .025];
const RAIN_LEVELS = [0, 0, 0, 0, .004, 0];
const TONES = [2100, 3200, 2600, 1200, 1550, 2900];
const SPACES = [.18, .34, .23, .18, .2, .3];
const WIND_STRENGTH = [.13, .7, .24, .09, .4, .32];
const clamp = (value, low = 0, high = 1) => Math.max(low, Math.min(high, value));
// Travel keeps a cue's fallback phrase while the post-meadow journey returns
// to the everyday acoustic and chamber recordings.
const TRAVEL_MIX = {
  station: { wind: .26, progress: .72, intimacy: .48, tension: .3, tone: 2200, space: .28 },
  train: { wind: .24, progress: .8, intimacy: .65, tension: .15, tone: 1500, space: .16 },
  arrival: { wind: .52, progress: .94, intimacy: .18, tension: .12, tone: 3000, space: .32 },
  bus: { wind: .56, progress: .78, intimacy: .2, tension: .12, tone: 2800, space: .2, trackId: 'clearAir' },
  checkin: { wind: .28, progress: .87, intimacy: .4, tension: .08, tone: 2300, space: .18, trackId: 'reverie' },
  stairs: { wind: .22, progress: .94, intimacy: .48, tension: .06, tone: 2100, space: .17, trackId: 'reverie' },
};

// A quiet room tone, a rain layer for the autumn night, and the shared score.
export class ChapterThreeSound {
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
    this.rain = c.createGain();
    this.rain.gain.value = 0;
    this.rain.connect(this.master);
    this.effects = c.createGain();
    this.effects.gain.value = 1;
    this.effects.connect(this.master);
    this.music = new SceneMusic(c, this.master);

    this.burst = this.noiseBuffer(c, 8, .025, 1.03);
    this.source = c.createBufferSource();
    this.source.buffer = this.burst;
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

    const rainBuffer = this.noiseBuffer(c, 12, 0, 0);
    this.rainSource = c.createBufferSource();
    this.rainSource.buffer = rainBuffer;
    this.rainSource.loop = true;
    this.rainHigh = c.createBiquadFilter();
    this.rainHigh.type = 'highpass';
    this.rainHigh.frequency.value = 900;
    this.rainLow = c.createBiquadFilter();
    this.rainLow.type = 'lowpass';
    this.rainLow.frequency.value = 5200;
    this.rainSource.connect(this.rainHigh);
    this.rainHigh.connect(this.rainLow);
    this.rainLow.connect(this.rain);
    this.rainSource.start();
  }

  noiseBuffer(c, seconds, smooth, decay) {
    const buffer = c.createBuffer(1, Math.ceil(c.sampleRate * seconds), c.sampleRate);
    const data = buffer.getChannelData(0);
    let brown = 0;
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1;
      if (smooth) {
        brown = (brown + white * smooth) / decay;
        data[i] = brown * 2;
      } else data[i] = white;
    }
    // Equal endpoints keep the looping texture from clicking.
    const first = data[0], last = data[data.length - 1];
    for (let i = 0; i < data.length; i++) data[i] -= first + (last - first) * i / (data.length - 1);
    return buffer;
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

  update(act, time, {
    muted = false, quiet = false, dialogue = false, transition = false, completed = false,
    gust = 0, progress = 0, phase = '', gaze = 0, panel = '', flags = {},
    windowOpen, stillness = 0,
  } = {}) {
    if (!this.c || this.disposed) return;
    this.setMuted(muted);
    this.setPaused(quiet || document.hidden);
    const settle = Math.max(0, Math.min(1, stillness)) * (dialogue ? .3 : 1);
    const index = Math.max(0, Math.min(5, act));
    const travel = TRAVEL_MIX[panel];
    const meadow = index === 1 && !travel && !completed;
    const dawn = clamp(gaze);
    const dawnLight = dawn * dawn * (3 - 2 * dawn);
    const outdoors = panel === 'arrival' || (index === 1 && !travel);
    const defaultOpening = travel ? 0 : chapterThreeWindowOpening(index);
    const opening = outdoors ? 1 : resolveWindowOpening(windowOpen ?? flags.windowOpen, defaultOpening);
    const morning = phase === 'morning' || phase === 'day' || phase === 'weekend';
    const naturalWind = WIND_STRENGTH[index] + Math.sin(time * .18) * .055
      + Math.sin(time * .47 + index) * .025;
    const wind = opening * clamp((travel?.wind ?? naturalWind) + clamp(gust) * .48);
    const development = clamp(travel?.progress ?? (index === 1 ? gaze : progress));
    // The unfinished assignment tightens the harmony. The ongoing home call
    // brings the foreground inward while the rain remains outside the window.
    const tension = travel?.tension ?? (
      index === 4 && flags.assignmentLate && !flags.assignmentSent ? .72
        : index === 0 && !morning ? .3 : .08
    );
    const intimacy = meadow ? .58 - dawnLight * .34 : travel?.intimacy ?? (
      flags.callActive ? .88
        : index === 4 && flags.mealCollected ? .74
          : index === 3 && !morning ? .78
            : index === 0 && !morning ? .6 : .24
    );
    const openMorning = !travel && morning && (index === 0 || index === 3);
    const level = ACT_LEVELS[index] * (openMorning ? 1.12 : 1)
      * (meadow ? .52 + dawnLight * .36 : 1)
      * (index === 5 && flags.homeCallDone ? 1.06 : 1) * (transition ? .7 : 1) * (1 - settle * .16);
    const air = opening * AIR_LEVELS[index] * (.78 + wind * .62) * (travel?.intimacy > .6 ? .72 : 1)
      * (flags.callActive ? .65 : 1);
    const rain = RAIN_LEVELS[index] * (.82 + wind * .32) * (flags.callActive ? .65 : 1)
      * (opening > 0 ? .65 + opening * .35 : .55);
    const rainTone = opening > 0 ? 2400 + opening * 2800 : 1800;
    const sceneTone = meadow ? 1600 + dawnLight * 1800 : travel?.tone ?? TONES[index];
    const tone = (sceneTone + (openMorning ? 650 : 0) + wind * (meadow ? 120 : 260)) * (1 - settle * .14);
    const space = travel?.space ?? SPACES[index];
    const cue = completed ? 'afterglow' : ACT_CUES[index];
    let trackId = travel?.trackId;
    if (!completed && index === 3 && !travel) {
      trackId = phase === 'weekend' ? 'clearAir' : morning ? 'reverie' : 'cylinderFive';
    }
    if (!completed && index === 4 && flags.mealCollected) trackId = 'solace';
    if (completed) trackId = undefined;
    this.mix = { phase, panel, wind, windowOpen: opening > 0, opening,
      progress: development, dawnLight, tension, intimacy, trackId: trackId ?? CUE_TRACKS[cue] ?? null,
      air, rain, level, tone, space, dialogue: !!dialogue, ending: !!completed };
    this.target(this.air.gain, air, .8, .0001);
    this.target(this.filter.frequency, 280 + wind * 360, .8);
    this.target(this.rain.gain, rain, index === 4 ? .9 : 1.6, .0001);
    this.target(this.rainLow.frequency, flags.callActive ? Math.min(3700, rainTone) : rainTone, 1.1);
    this.music.update(cue, {
      muted: this.muted,
      paused: this.paused,
      dialogue,
      level, tone, space, wind, progress: development, tension, intimacy,
      ending: completed, trackId,
    });
  }

  cue(kind, muted = false) {
    if (!this.c || this.disposed || muted || this.muted || this.paused || document.hidden || this.c.state !== 'running') return;
    const c = this.c, t = c.currentTime, source = c.createBufferSource();
    const gain = c.createGain(), filter = c.createBiquadFilter();
    source.buffer = this.burst;
    filter.type = 'bandpass';
    filter.frequency.value = kind === 'door' ? 180 : kind === 'water' ? 850 : kind === 'paper' ? 1600 : kind === 'chime' ? 2100 : 570;
    filter.Q.value = .6;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.effects);
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(kind === 'door' ? .04 : kind === 'chime' ? .014 : .02, t + .025);
    gain.gain.exponentialRampToValueAtTime(.0001, t + (kind === 'door' ? .3 : kind === 'chime' ? .8 : .2));
    const voice = { source, gain, filter };
    this.cues.add(voice);
    source.onended = () => {
      source.disconnect(); gain.disconnect(); filter.disconnect();
      this.cues.delete(voice);
    };
    source.start(t, Math.random() * 3);
    source.stop(t + .9);
  }

  snapshot() {
    return { muted: this.muted, paused: this.paused, state: this.c?.state ?? 'unavailable',
      mix: this.mix ? { ...this.mix } : null, airGain: this.air?.gain.value ?? 0,
      score: this.music?.snapshot() ?? null };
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
    try { this.source?.stop(); this.rainSource?.stop(); } catch { /* They may already have ended. */ }
    for (const node of [this.source, this.filter, this.highpass, this.air, this.rainSource, this.rainHigh, this.rainLow, this.rain, this.effects, this.master, this.limiter]) node?.disconnect();
    this.targets.clear();
    this.c?.close().catch(() => {});
  }
}
