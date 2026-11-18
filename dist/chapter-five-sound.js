import { ChapterFourSound } from './chapter-four-sound.js?v=cleanup-20261116';

const clamp = (value, low = 0, high = 1) => Math.max(low, Math.min(high, value));
const CUES = ['homecoming', 'questions', 'pocket', 'lamplight', 'shelter', 'afterglow'];
const TRACKS = ['clearAir', 'inThisMoment', 'hiraeth', 'clearAir', 'solace', 'solace'];
const OUTSIDE = new Set(['landing', 'NE', 'officehall', 'elder-entry']);

// The established transport owns recordings, synthesis, mute and visibility.
// Chapter five supplies its own programme and a progressively distant ending.
export class ChapterFiveSound extends ChapterFourSound {
  update(state = {}) {
    if (!this.c || this.disposed) return;
    const act = clamp(Number(state.act) || 0, 0, 5);
    const flags = state.flags || {};
    const room = state.room || 'room';
    const cinematic = state.cinematic;
    const elapsed = cinematic ? clamp(Number(cinematic.elapsed) || 0, 0, 75) : 0;
    const outside = OUTSIDE.has(room) || !!state.travel;
    const opening = flags.windowOpen === false ? 0 : 1;
    const distant = !!state.event && state.event.room !== room;
    const attenuation = distant ? .22 : 1;
    const retreat = cinematic ? clamp(1 - Math.max(0, elapsed - 7) / 23) : 1;
    const wind = opening * (outside ? .38 : .15) * retreat;
    const air = (outside ? .012 : .004) * wind;
    this.musicQuiet = false;
    this.setMuted(state.muted === true);
    this.setPaused(state.paused === true || document.hidden);
    this.target(this.air.gain, air, .8);
    this.target(this.airFilter.frequency, outside ? 620 : 310, .8);
    this.target(this.effects.gain, .68 * attenuation * retreat, .5);
    const repair = ['5-08', '5-18'].includes(state.stageId);
    const closing = !!cinematic;
    const level = closing ? .34 * clamp((72 - elapsed) / 20) : repair ? .23 : act >= 4 ? .4 : .49;
    const trackId = closing || repair ? null : TRACKS[act];
    const cue = closing ? elapsed < 30 ? 'afterglow' : 'cosmos' : CUES[act];
    this.music.update(cue, {
      muted: this.muted, paused: this.paused, dialogue: !!state.event && !distant,
      level, tone: closing ? 1500 : repair ? 1600 : 2300,
      space: closing ? .45 : .17, wind,
      progress: closing ? elapsed / 75 : act / 6,
      tension: 0, intimacy: act >= 4 ? .86 : .62,
      ending: closing, trackId,
    });
    this.mix = { stage: state.stageId, act, room, wind, air, opening, outside,
      attenuation, dialogue: !!state.event && !distant, cinematic: closing,
      elapsed, retreat, level, trackId, cue };
  }
}
