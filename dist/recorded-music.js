import { AdaptiveScore, fade, glide } from './music.js?v=cleanup-20261116';
import { SCORES } from './score-data.js?v=cleanup-20261116';

export const MUSIC_TRACKS = {
  clearAir: {
    title: 'Clear Air', artist: 'Kevin MacLeod', file: './audio/music/clear-air.mp3', gain: .156,
    source: 'https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100626',
  },
  reverie: {
    title: 'Reverie', artist: 'Scott Buckley', file: './audio/music/reverie.mp3', gain: .116,
    source: 'https://www.scottbuckley.com.au/library/reverie/',
  },
  hiraeth: {
    title: 'Hiraeth', artist: 'Scott Buckley', file: './audio/music/hiraeth.mp3', gain: .112,
    source: 'https://www.scottbuckley.com.au/library/hiraeth/',
  },
  cylinderFive: {
    title: 'Cylinder Five', artist: 'Chris Zabriskie', file: './audio/music/cylinder-five.mp3', gain: .099,
    source: 'https://chriszabriskie.com/cylinders/',
  },
  inThisMoment: {
    title: 'In This Moment', artist: 'Scott Buckley', file: './audio/music/in-this-moment.mp3', gain: .160325,
    source: 'https://www.scottbuckley.com.au/library/in-this-moment/',
  },
  solace: {
    title: 'Solace', artist: 'Scott Buckley', file: './audio/music/solace.mp3', gain: .114815,
    source: 'https://www.scottbuckley.com.au/library/solace/',
  },
  hymnToTheDawn: {
    title: 'Hymn to the Dawn', artist: 'Scott Buckley', file: './audio/music/hymn-to-the-dawn.mp3', gain: .288403,
    source: 'https://www.scottbuckley.com.au/library/hymn-to-the-dawn/',
  },
};

export const CUE_TRACKS = {
  town: 'clearAir', river: 'clearAir', homecoming: 'clearAir', dormitory: 'clearAir',
  shelter: 'solace', questions: 'reverie', adolescence: 'inThisMoment', onward: 'reverie',
  departure: 'hiraeth', distance: 'hiraeth', rainletter: 'hiraeth',
  threshold: 'cylinderFive', night: 'cylinderFive', lamplight: 'cylinderFive', afterglow: 'cylinderFive',
  sunrise: 'hymnToTheDawn',
};

const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
// The recordings end on long fades. Folding the tail back into the head with
// an equal-power curve lets the loop return as a breath instead of a cut.
const LOOP_FADE_SECONDS = 3.2;

// Keep the existing score transport as the immediate and offline fallback.
// Recordings share its AudioContext, user gesture, pause state and destination.
export class SceneMusic extends AdaptiveScore {
  constructor(context, destination) {
    const synthesisOutput = context.createGain();
    synthesisOutput.connect(destination);
    super(context, synthesisOutput);
    this.synthesisOutput = synthesisOutput;
    this.recordingBus = context.createGain();
    this.recordingBus.gain.value = 0;
    this.recordingBus.connect(destination);
    this.recordingFilter = context.createBiquadFilter();
    this.recordingFilter.type = 'lowpass';
    this.recordingFilter.frequency.value = 8000;
    this.recordingFilter.Q.value = .4;
    this.recordingFilter.connect(this.recordingBus);
    this.recordingVoices = new Set();
    this.recordedBuffers = new Map();
    this.recording = null;
    this.desiredTrackId = undefined;
    this.usingRecording = false;
    this.status = 'ready';
    this.requestToken = 0;
    this.loadingPromise = null;
  }

  schedule(layer, horizon) {
    if (!this.usingRecording) super.schedule(layer, horizon);
  }

  // Blend the closing fade into the opening so a looping recording never
  // jumps from silence back to full texture. The mix happens in place and the
  // last few seconds become the loop head, so the buffer stays single-copy.
  seamlessLoop(buffer) {
    if (buffer.__dustLoopLength) return buffer.__dustLoopLength;
    const rate = buffer.sampleRate, length = buffer.length;
    const fade = Math.min(Math.round(LOOP_FADE_SECONDS * rate), Math.floor(length * .08));
    if (fade < 2) { buffer.__dustLoopLength = buffer.duration; return buffer.duration; }
    const tail = new Float32Array(fade);
    for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
      const data = buffer.getChannelData(channel);
      tail.set(data.subarray(length - fade));
      for (let i = 0; i < fade; i++) {
        const t = i / (fade - 1) * Math.PI / 2;
        data[i] = data[i] * Math.sin(t) + tail[i] * Math.cos(t);
      }
    }
    buffer.__dustLoopLength = (length - fade) / rate;
    return buffer.__dustLoopLength;
  }

  position(voice = this.recording?.voice) {
    if (!voice) return this.recording?.offset ?? 0;
    const loop = voice.state.loopLength || voice.state.buffer.duration;
    return (voice.offset + Math.max(0, this.context.currentTime - voice.at)) % loop;
  }

  clearRecordingVoice(voice) {
    voice.source.onended = null;
    try { voice.source.stop(); } catch { /* A retired voice may already have ended. */ }
    voice.source.disconnect();
    voice.gain.disconnect();
    if (voice.state.voice === voice) voice.state.voice = null;
    this.recordingVoices.delete(voice);
  }

  releaseRecordingVoice(voice, seconds = .06) {
    const now = this.context.currentTime;
    const stopAt = now + seconds + .02;
    // Pause and mute shorten any crossfade tails that are already retiring.
    if (voice.stopAt && voice.stopAt <= stopAt) return;
    voice.stopAt = stopAt;
    fade(voice.gain.gain, 0, now, seconds);
    try { voice.source.stop(stopAt); } catch { /* Already stopped. */ }
  }

  startRecording() {
    const state = this.recording;
    const context = this.context;
    const offlineScheduling = typeof context.startRendering === 'function' && context.state === 'suspended';
    if (!state || state.voice || this.disposed || this.muted || this.paused ||
        (context.state !== 'running' && !offlineScheduling)) return;
    const source = context.createBufferSource();
    const gain = context.createGain();
    const at = context.currentTime + .012;
    source.buffer = state.buffer;
    source.loop = true;
    source.loopStart = 0;
    source.loopEnd = state.loopLength || state.buffer.duration;
    gain.gain.value = 0;
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(1, at + 1.4);
    source.connect(gain);
    gain.connect(this.recordingFilter);
    const voice = { source, gain, at, offset: state.offset, state, stopAt: null };
    state.voice = voice;
    this.recordingVoices.add(voice);
    source.onended = () => this.clearRecordingVoice(voice);
    source.start(at, Math.min(state.offset, (state.loopLength || state.buffer.duration) - .001));
    // Only a few old tails may coexist during rapid revisits.
    while (this.recordingVoices.size > 3) this.clearRecordingVoice(this.recordingVoices.values().next().value);
  }

  transport(wasSilent) {
    super.transport(wasSilent);
    const silent = this.muted || this.paused;
    if (silent === wasSilent || !this.recordingVoices) return;
    if (silent) {
      if (this.recording) {
        this.recording.offset = this.position();
        this.recording.voice = null;
      }
      for (const voice of this.recordingVoices) this.releaseRecordingVoice(voice, .045);
    } else if (this.usingRecording && !this.updatingSelection) this.startRecording();
  }

  activateRecording(trackId, buffer) {
    if (this.disposed || this.desiredTrackId !== trackId) return;
    this.recording = { trackId, buffer, offset: 0, voice: null, loopLength: this.seamlessLoop(buffer) };
    this.usingRecording = true;
    this.status = 'ready';
    this.loadError = null;
    fade(this.synthesisOutput.gain, 0, this.context.currentTime, 1.4);
    for (const layer of this.layers) this.releaseVoices(layer, 1.4);
    this.startRecording();
  }

  // A recording-to-recording change keeps the fallback score silent unless the
  // new file is slow: the held value and the delay prevent a ghost third layer.
  raiseSynthesis(delay = 0) {
    const gain = this.synthesisOutput?.gain;
    if (!gain) return;
    const now = this.context.currentTime, held = gain.value;
    if (gain.cancelAndHoldAtTime) gain.cancelAndHoldAtTime(now);
    else { gain.cancelScheduledValues(now); gain.setValueAtTime(held, now); }
    if (delay > 0) gain.setValueAtTime(held, now + delay);
    gain.linearRampToValueAtTime(1, now + delay + .9);
  }

  async loadRecording(trackId, signal) {
    const response = await fetch(new URL(MUSIC_TRACKS[trackId].file, import.meta.url), { signal, cache: 'force-cache' });
    if (!response.ok) throw new Error(`Music HTTP ${response.status}`);
    const bytes = await response.arrayBuffer();
    // A single 24 kHz decoded cache keeps long recordings bounded on phones.
    const Offline = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext;
    const decoder = Offline ? new Offline(2, 1, 24000) : this.context;
    return decoder.decodeAudioData(bytes);
  }

  selectRecording(trackId) {
    this.desiredTrackId = trackId;
    const token = ++this.requestToken;
    this.abortController?.abort();
    this.abortController = null;
    this.loadingPromise = null;
    this.usingRecording = false;
    this.recording = null;
    this.loadError = null;
    const retiring = this.recordingVoices.size > 0;
    for (const voice of this.recordingVoices) this.releaseRecordingVoice(voice, 1.8);
    // Only surface the fallback when no outgoing recording can cover the gap.
    this.raiseSynthesis(retiring ? 1.5 : 0);
    if (!trackId) { this.status = 'ready'; return; }
    const cached = this.recordedBuffers.get(trackId);
    if (cached) { this.activateRecording(trackId, cached); return; }
    this.status = 'loading';
    this.abortController = new AbortController();
    this.loadingPromise = this.loadRecording(trackId, this.abortController.signal).then(buffer => {
      if (this.disposed || token !== this.requestToken || this.desiredTrackId !== trackId) return;
      this.recordedBuffers.clear();
      this.recordedBuffers.set(trackId, buffer);
      this.activateRecording(trackId, buffer);
    }).catch(error => {
      if (this.disposed || token !== this.requestToken) return;
      this.status = 'fallback';
      this.loadError = error.name === 'AbortError' ? 'aborted' : 'unavailable';
      this.retryAt = this.context.currentTime + 10;
      // No new file arrived, so let the fallback score take over promptly.
      if (!this.disposed) this.raiseSynthesis(0);
    });
  }

  update(key, options = {}) {
    if (this.disposed || !SCORES[key]) return;
    // Resume only after the new cue has selected its recording. Otherwise an
    // old paused source could briefly restart during a simultaneous cue change.
    this.updatingSelection = true;
    super.update(key, options);
    let trackId = CUE_TRACKS[key] || null;
    if (options.trackId === null) trackId = null;
    else if (typeof options.trackId === 'string' && Object.hasOwn(MUSIC_TRACKS, options.trackId)) trackId = options.trackId;
    if (trackId !== this.desiredTrackId) this.selectRecording(trackId);
    const now = this.context.currentTime;
    if (trackId && this.status === 'fallback' && now >= this.retryAt && !this.muted && !this.paused) {
      this.selectRecording(trackId);
    }
    const track = MUSIC_TRACKS[trackId];
    const wind = clamp(options.wind ?? .2, 0, 1);
    const progress = clamp(options.progress ?? .35, 0, 1);
    const tension = clamp(options.tension ?? 0, 0, 1);
    const intimacy = clamp(options.intimacy ?? 0, 0, 1);
    const development = (.84 + progress * .16 + wind * .06)
      * (1 - tension * .18) * (1 - intimacy * .12);
    const target = track ? track.gain * SCORES[key].gain * clamp(options.level ?? 1, 0, 1.4)
      * development * (options.dialogue ? .48 : 1) * (options.ending ? .8 : 1) : 0;
    if (this.recordingLevel === undefined || Math.abs(this.recordingLevel - target) > .0005) {
      glide(this.recordingBus.gain, target, now, options.dialogue ? .35 : 1.2);
      this.recordingLevel = target;
    }
    const tone = clamp((options.tone ?? 2600) * 2 * (.88 + progress * .18 + wind * .12)
      * (1 - tension * .18) * (1 - intimacy * .12), 1800, 12000);
    if (this.recordingTone === undefined || Math.abs(this.recordingTone - tone) > 20) {
      glide(this.recordingFilter.frequency, tone, now, .8);
      this.recordingTone = tone;
    }
    this.updatingSelection = false;
    if (this.usingRecording) this.startRecording();
  }

  accent() {
    if (!this.usingRecording) { super.accent(); return; }
    if (this.disposed || this.muted || this.paused || !this.current || this.context.state !== 'running') return;
    // Share voice ownership with the score so pause and disposal release the
    // memory glint, while routing it around the faded synthesis output.
    const layer = { profile: this.current.profile, voices: this.current.voices,
      stems: { melody: this.recordingFilter } };
    this.note(layer, { midi: 81, duration: .6, velocity: .21, voice: 'felt', pan: .12 }, this.context.currentTime + .02);
  }

  snapshot() {
    const base = super.snapshot();
    const track = MUSIC_TRACKS[this.desiredTrackId];
    return { ...base, source: this.usingRecording ? 'recording' : 'synthesis', status: this.status,
      trackId: this.desiredTrackId ?? null, trackTitle: track?.title ?? '', trackArtist: track?.artist ?? '',
      position: this.position(), recordingVoices: this.recordingVoices.size,
      loopLength: this.recording?.loopLength ?? 0,
      recordingBuffers: this.recordedBuffers.size, recordingLevel: this.recordingLevel ?? 0,
      recordingTone: this.recordingTone ?? 0,
      voices: base.voices + this.recordingVoices.size, loadError: this.loadError ?? null };
  }

  dispose() {
    if (this.disposed) return;
    super.dispose();
    this.requestToken++;
    this.abortController?.abort();
    for (const voice of this.recordingVoices) this.clearRecordingVoice(voice);
    this.recordedBuffers.clear();
    this.recording = null;
    this.loadingPromise = null;
    this.synthesisOutput.disconnect();
    this.recordingFilter.disconnect();
    this.recordingBus.disconnect();
  }
}
