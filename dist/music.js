import { SCORES } from './score-data.js?v=cleanup-20261116';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const frequency = midi => 440 * 2 ** ((midi - 69) / 12);

// Hold the actual automation value when changing a fade, including on Safari.
export function fade(param, value, at, seconds = .12) {
  if (param.cancelAndHoldAtTime) param.cancelAndHoldAtTime(at);
  else {
    const held = param.value;
    param.cancelScheduledValues(at);
    param.setValueAtTime(held, at);
  }
  param.linearRampToValueAtTime(value, at + seconds);
}

// Frame-rate tracking must not re-anchor or cancel automation every tick:
// under load Chrome can then jump the parameter to a stale value, and a filter
// kick rings through the bus at full scale. setTargetAtTime alone re-targets
// smoothly from the current value without any cancellation.
export function glide(param, value, at, seconds = .3) {
  param.setTargetAtTime(value, at, Math.max(seconds / 3, .008));
}

// Original chamber miniatures. No downloads, microphone, speech, or audio files.
// A short audio-clock lookahead keeps the pixel renderer out of musical timing.
export class AdaptiveScore {
  constructor(context, destination) {
    this.context = context;
    this.samples = new Map();
    this.layers = new Set();
    this.current = null;
    this.key = null;
    this.muted = false;
    this.paused = false;
    this.disposed = false;
    this.bus = context.createGain();
    this.bus.gain.value = 1;
    this.bus.connect(destination);
    this.room = context.createConvolver();
    this.room.buffer = this.impulse();
    this.room.connect(this.bus);
  }

  impulse() {
    const c = this.context, size = Math.floor(c.sampleRate * 2.6);
    const buffer = c.createBuffer(2, size, c.sampleRate);
    let seed = 173;
    for (let ch = 0; ch < 2; ch++) {
      const data = buffer.getChannelData(ch);
      let previous = 0;
      for (let i = 0; i < size; i++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        previous = previous * .64 + (seed / 2147483648 - 1) * .36;
        const t = i / c.sampleRate;
        data[i] = t < .025 ? 0 : previous * Math.exp(-t * 3.2) * .48;
      }
    }
    return buffer;
  }

  sample(midi, voice) {
    const key = `${voice}:${midi}`;
    if (this.samples.has(key)) return this.samples.get(key);
    const rate = Math.min(24000, this.context.sampleRate);
    const length = voice === 'wood' ? 3.2 : voice === 'pad' || voice === 'bow' ? 9 : 6;
    const buffer = this.context.createBuffer(1, Math.ceil(length * rate), rate);
    const data = buffer.getChannelData(0), f = frequency(midi);
    const harmonics = voice === 'felt' ? [1, .31, .12, .055, .018] :
      voice === 'wood' ? [1, .23, .08, .022] : voice === 'air' ? [1, .09, .025] :
      voice === 'bow' ? [1, .3, .15, .065, .028] :
      voice === 'bell' ? [1, .25, .1, .035] : [1, .16, .045];
    for (let i = 0; i < data.length; i++) {
      const t = i / rate;
      let value = 0;
      for (let h = 0; h < harmonics.length; h++) {
        const partial = voice === 'bell' ? [1, 2.01, 3.98, 6.03][h] : h + 1;
        if (f * partial > rate * .43) continue;
        const detune = voice === 'felt' ? 1 + .00035 * h * h : 1;
        const decay = voice === 'pad' || voice === 'bow' ? Math.exp(-t * .12) :
          Math.exp(-t * (voice === 'wood' ? 1.75 : voice === 'air' ? .62 : .84) * (1 + h * .56));
        const phase = 2 * Math.PI * f * partial * detune * t;
        const wave = voice === 'bow' ? (Math.sin(phase) + Math.sin(phase * 1.0015)) * .5 : Math.sin(phase);
        value += wave * harmonics[h] * decay;
      }
      const attack = 1 - Math.exp(-t / (voice === 'pad' ? .8 : voice === 'bow' ? .35 : voice === 'air' ? .18 : .009));
      const end = Math.min(1, (length - t) / .3);
      data[i] = value * attack * end * .44;
    }
    // Bound the cache: long visits and repeated scene changes reuse these notes.
    if (this.samples.size >= 96) this.samples.delete(this.samples.keys().next().value);
    this.samples.set(key, buffer);
    return buffer;
  }

  makeLayer(key, at) {
    const c = this.context, profile = SCORES[key];
    const input = c.createGain(), filter = c.createBiquadFilter();
    const dry = c.createGain(), wet = c.createGain(), gate = c.createGain();
    filter.type = 'lowpass'; filter.frequency.value = 2600; filter.Q.value = .4;
    dry.gain.value = .82; wet.gain.value = .22; gate.gain.value = 0;
    input.connect(filter); filter.connect(gate); gate.connect(dry); gate.connect(wet);
    dry.connect(this.bus); wet.connect(this.room);
    const stems = {};
    for (const name of ['melody', 'harmony', 'bass', 'motion', 'air']) {
      const node = c.createGain();
      node.gain.value = 0;
      node.connect(input);
      stems[name] = node;
    }
    const events = [
      ...profile.notes.map(n => ({ ...n, voice: n.voice || 'felt', stem: 'melody' })),
      ...profile.chords.flatMap(chord => chord.notes.map((midi, index) => ({
        beat: chord.beat + index * .055, midi, duration: chord.duration,
        velocity: chord.velocity / Math.sqrt(chord.notes.length), voice: 'pad', stem: 'harmony', cycles: chord.cycles,
        pan: (index - (chord.notes.length - 1) / 2) * .24,
      }))),
      ...Object.entries(profile.stems || {}).flatMap(([stem, notes]) => notes.map(n => ({ ...n, stem }))),
    ].sort((a, b) => a.beat - b.beat);
    const layer = { key, profile, input, filter, dry, wet, gate, stems, arrangement: {}, events,
      origin: at + .16, index: 0, cycle: 0, voices: new Set(), retired: false, level: -1 };
    this.layers.add(layer);
    return layer;
  }

  note(layer, event, at) {
    const c = this.context, src = c.createBufferSource(), envelope = c.createGain();
    const panner = c.createStereoPanner ? c.createStereoPanner() : c.createGain();
    if (panner.pan) panner.pan.value = clamp(event.pan || 0, -.65, .65);
    src.buffer = this.sample(event.midi, event.voice);
    const sustain = Math.max(.12, event.duration * 60 / layer.profile.bpm);
    const pad = event.voice === 'pad' || event.voice === 'bow';
    const duration = Math.min(src.buffer.duration - .02, sustain + (pad ? 1.5 : 1.8));
    const peak = clamp(event.velocity, 0, 1) * (pad ? .42 : .9);
    envelope.gain.setValueAtTime(0, at);
    envelope.gain.linearRampToValueAtTime(peak, at + (pad ? Math.min(.9, sustain * .3) : .018));
    envelope.gain.setTargetAtTime(.0001, at + Math.min(sustain, duration * .65), pad ? .45 : .38);
    envelope.gain.linearRampToValueAtTime(0, at + duration);
    src.connect(envelope); envelope.connect(panner); panner.connect(layer.stems[event.stem || 'melody']);
    const voice = { src, envelope, panner, at };
    layer.voices.add(voice);
    src.onended = () => {
      src.disconnect(); envelope.disconnect(); panner.disconnect(); layer.voices.delete(voice);
    };
    src.start(at); src.stop(at + duration + .02);
  }

  schedule(layer, horizon) {
    const now = this.context.currentTime, beatSeconds = 60 / layer.profile.bpm;
    const loopSeconds = layer.profile.beats * beatSeconds;
    if (!layer.events.length) return;
    // A delayed rendering frame never queues a burst of notes from the past.
    if (now - layer.origin > (layer.cycle + 1) * loopSeconds) {
      layer.cycle = Math.floor((now - layer.origin) / loopSeconds); layer.index = 0;
    }
    for (let count = 0; count < 256; count++) {
      const event = layer.events[layer.index];
      const at = layer.origin + layer.cycle * loopSeconds + event.beat * beatSeconds;
      if (at > horizon) break;
      if (at >= now + .005 && (!event.cycles || event.cycles.includes(layer.cycle % 4))) this.note(layer, event, at);
      if (++layer.index >= layer.events.length) { layer.index = 0; layer.cycle++; }
    }
  }

  releaseVoices(layer, seconds = .06) {
    const now = this.context.currentTime;
    for (const voice of layer.voices) {
      fade(voice.envelope.gain, 0, now, seconds);
      try { voice.src.stop(now + seconds + .01); } catch { /* already ended */ }
    }
  }

  stopLayer(layer) {
    // Closing an AudioContext can prevent onended from firing. Release these
    // nodes synchronously so disposal does not retain note buffers or panners.
    for (const voice of layer.voices) {
      voice.src.onended = null;
      try { voice.src.stop(); } catch { /* already ended */ }
      voice.src.disconnect(); voice.envelope.disconnect(); voice.panner.disconnect();
    }
    layer.voices.clear();
    for (const node of Object.values(layer.stems)) node.disconnect();
    for (const node of [layer.input, layer.filter, layer.gate, layer.dry, layer.wet]) node.disconnect();
    this.layers.delete(layer);
  }

  transport(wasSilent) {
    const silent = this.muted || this.paused;
    if (silent === wasSilent) return;
    const now = this.context.currentTime;
    fade(this.bus.gain, silent ? 0 : 1, now, silent ? .045 : .6);
    if (silent) {
      this.frozenAt = now;
      for (const layer of this.layers) this.releaseVoices(layer);
    } else {
      const elapsed = now - (this.frozenAt ?? now);
      for (const layer of this.layers) {
        layer.origin += elapsed;
        if (layer.retired) { this.stopLayer(layer); continue; }
        const beatSeconds = 60 / layer.profile.bpm;
        const position = Math.max(0, (now - layer.origin) / beatSeconds);
        layer.cycle = Math.floor(position / layer.profile.beats);
        layer.index = layer.events.findIndex(event => event.beat >= position % layer.profile.beats);
        if (layer.index < 0) { layer.index = 0; layer.cycle++; }
      }
    }
  }

  setMuted(value) {
    const silent = this.muted || this.paused;
    this.muted = !!value; this.transport(silent);
  }

  setPaused(value) {
    const silent = this.muted || this.paused;
    this.paused = !!value; this.transport(silent);
  }

  update(key, {
    muted = false, paused = false, dialogue = false, level = 1, tone = 2600, space = .25,
    wind = .2, progress = .35, tension = 0, intimacy = 0, ending = false,
  } = {}) {
    if (this.disposed || !SCORES[key]) return;
    this.setMuted(muted); this.setPaused(paused);
    const c = this.context, now = c.currentTime;
    if (key !== this.key) {
      for (const layer of this.layers) {
        if (!layer.retired) {
          layer.retired = true; layer.retireAt = now + 2.5;
          fade(layer.gate.gain, 0, now, 2.1);
        }
      }
      this.key = key; this.current = this.makeLayer(key, now);
      // A cue selected while paused starts at the next user-initiated resume.
      if (this.muted || this.paused) this.frozenAt = now;
      // Rapid re-visits cannot leave an unbounded collection of fading graphs.
      while (this.layers.size > 3) this.stopLayer(this.layers.values().next().value);
    }
    const layer = this.current;
    wind = clamp(wind, 0, 1); progress = clamp(progress, 0, 1);
    tension = clamp(tension, 0, 1); intimacy = clamp(intimacy, 0, 1);
    this.mix = { wind, progress, tension, intimacy, dialogue: !!dialogue, ending: !!ending };
    const arrangement = {
      melody: (.76 + progress * .24) * (1 - tension * .5) * (dialogue ? .52 : 1) * (ending ? .72 : 1),
      harmony: .65 + progress * .22 + tension * .08,
      bass: (.24 + progress * .5) * (1 - intimacy * .4) * (1 - tension * .15),
      motion: (.08 + progress * .38 + wind * .58) * (1 - tension * .7) *
        (dialogue ? .2 : 1) * (1 - intimacy * .55) * (ending ? .35 : 1),
      air: (.05 + wind * .85 + progress * .18) * (1 - intimacy * .68) *
        (dialogue ? .48 : 1) * (ending ? .6 : 1),
    };
    for (const [name, value] of Object.entries(arrangement)) {
      if (Math.abs((layer.arrangement[name] ?? -1) - value) > .018) {
        glide(layer.stems[name].gain, value, now,
          dialogue ? .35 : name === 'air' ? 2.4 : 1.25);
        layer.arrangement[name] = value;
      }
    }
    // The synthesized cues sit at the same measured level as the licensed
    // recordings (within 1 dB), so a cue change never jumps in loudness.
    const target = .8 * layer.profile.gain * clamp(level, 0, 1.4) * (dialogue ? .78 : 1);
    if (Math.abs(layer.level - target) > .001) {
      glide(layer.gate.gain, target, now, dialogue ? .4 : 1.8); layer.level = target;
    }
    const cutoff = clamp(tone, 600, 6000), roomSend = clamp(space, 0, .5);
    if (layer.tone === undefined || Math.abs(layer.tone - cutoff) > 8) {
      glide(layer.filter.frequency, cutoff, now, .8); layer.tone = cutoff;
    }
    if (layer.space !== roomSend) {
      layer.wet.gain.setTargetAtTime(roomSend, now, .6); layer.space = roomSend;
    }
    for (const retiring of this.layers) {
      if (retiring.retired && now > retiring.retireAt) this.stopLayer(retiring);
    }
    if (!this.muted && !this.paused && c.state === 'running') this.schedule(layer, now + .22);
  }

  accent() {
    if (this.disposed || this.muted || this.paused || !this.current || this.context.state !== 'running') return;
    // The memory glint borrows the score's soft timbre instead of a loud UI bell.
    this.note(this.current, { midi: 81, duration: .6, velocity: .21, voice: 'felt', pan: .12 }, this.context.currentTime + .02);
  }

  snapshot() {
    return { cue: this.key, title: SCORES[this.key]?.title || '', muted: this.muted, paused: this.paused,
      ...this.mix, arrangement: { ...this.current?.arrangement },
      layers: this.layers.size, voices: [...this.layers].reduce((n, l) => n + l.voices.size, 0),
      cachedNotes: this.samples.size, state: this.context.state };
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    for (const layer of this.layers) this.stopLayer(layer);
    this.room.disconnect(); this.bus.disconnect(); this.samples.clear();
    this.current = null; this.key = null;
  }
}
