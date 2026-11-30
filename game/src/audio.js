// audio.js — every sound in Emberfall Isle is synthesized with WebAudio.
// No audio files are loaded; the context is created on the first user
// gesture and every effect is a short oscillator/noise envelope.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.master = null;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.35;
    this.master.connect(this.ctx.destination);
    return true;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.35;
    return this.muted;
  }

  tone(freq, dur, type, vol, slideTo) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol || 0.2, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noise(dur, vol, filterFreq, type) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type || 'lowpass';
    filter.frequency.value = filterFreq || 1200;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol || 0.25, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(t0);
  }

  chop() {
    this.noise(0.09, 0.4, 900);
    this.tone(140, 0.08, 'triangle', 0.25, 70);
  }

  rockHit() {
    this.noise(0.06, 0.3, 2600, 'highpass');
    this.tone(320, 0.05, 'square', 0.08, 180);
  }

  pickup() {
    this.tone(620, 0.09, 'sine', 0.22);
    setTimeout(() => this.tone(930, 0.12, 'sine', 0.2), 70);
  }

  craft() {
    this.tone(220, 0.07, 'square', 0.16, 160);
    setTimeout(() => this.tone(180, 0.09, 'square', 0.16, 120), 110);
    setTimeout(() => this.tone(330, 0.12, 'triangle', 0.18), 220);
  }

  denied() {
    this.tone(160, 0.16, 'sawtooth', 0.14, 110);
  }

  eat() {
    this.noise(0.08, 0.25, 700);
    setTimeout(() => this.noise(0.08, 0.22, 600), 120);
  }

  hurt() {
    this.tone(220, 0.25, 'sawtooth', 0.22, 70);
  }

  wolfBite() {
    this.noise(0.12, 0.3, 500);
    this.tone(90, 0.18, 'sawtooth', 0.2, 55);
  }

  growl() {
    this.tone(75, 0.7, 'sawtooth', 0.14, 55);
    this.tone(112, 0.7, 'sawtooth', 0.08, 80);
  }

  trapSnap() {
    this.noise(0.07, 0.4, 3200, 'highpass');
    this.tone(500, 0.1, 'square', 0.15, 200);
  }

  fireIgnite() {
    this.noise(0.5, 0.2, 500);
    this.tone(90, 0.4, 'triangle', 0.15, 180);
  }

  wolfDie() {
    this.tone(300, 0.35, 'sawtooth', 0.16, 60);
  }

  dawnChime() {
    const notes = [523, 659, 784, 1047];
    notes.forEach((f, i) => setTimeout(() => this.tone(f, 0.5, 'sine', 0.18), i * 130));
  }

  winFanfare() {
    const notes = [523, 659, 784, 1047, 1319];
    notes.forEach((f, i) => setTimeout(() => this.tone(f, 0.45, 'triangle', 0.2), i * 140));
  }

  loseDirge() {
    const notes = [392, 330, 262, 196];
    notes.forEach((f, i) => setTimeout(() => this.tone(f, 0.55, 'sawtooth', 0.14), i * 200));
  }
}
