// Environmental textures only. No recorded voices or speech APIs.
export class Soundscape {
  constructor() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    const c = this.context = new Audio();
    this.master = c.createGain();
    this.master.gain.value = 0;
    this.master.connect(c.destination);
    const buffer = c.createBuffer(1, c.sampleRate * 6, c.sampleRate);
    const data = buffer.getChannelData(0);
    let brown = 0;
    for (let i = 0; i < data.length; i++) {
      brown = (brown + (Math.random() * 2 - 1) * .02) / 1.025;
      data[i] = brown * 2.8;
    }
    this.source = c.createBufferSource();
    this.source.buffer = buffer;
    this.source.loop = true;
    this.filter = c.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = 660;
    const highpass = c.createBiquadFilter();
    highpass.type = 'highpass';
    highpass.frequency.value = 65;
    this.source.connect(this.filter);
    this.filter.connect(highpass);
    highpass.connect(this.master);
    this.source.start();
    this.context.resume().catch(() => {});
  }

  update(scene, time, gust, quiet, muted) {
    if (!this.context) return;
    const c = this.context, now = c.currentTime;
    const levels = [.11, .095, .09, .055, .023];
    const filters = [680, 610, 210, 490, 320];
    const movement = Math.sin(time * .27) * .018;
    const volume = muted ? 0 : ((levels[scene] + movement + gust * .045) * (quiet ? .24 : 1));
    this.master.gain.setTargetAtTime(Math.max(0, volume), now, .6);
    this.filter.frequency.setTargetAtTime(filters[scene] + Math.sin(time * .18) * 80 + gust * 350, now, .6);
    this.source.playbackRate.setTargetAtTime(scene === 2 ? .72 : 1, now, 1);
  }

  resume() { this.context?.resume().catch(() => {}); }
}
