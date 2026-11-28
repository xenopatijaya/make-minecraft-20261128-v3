// Every sound is synthesised on the spot with WebAudio: no files, no network, nothing borrowed.
export class Sfx {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  unlock() {
    if (!this.ctx) {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (Ctor) this.ctx = new Ctor();
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  get ready() {
    return this.ctx && !this.muted;
  }

  tone({ freq = 220, to = 0, dur = 0.12, type = 'square', vol = 0.16, delay = 0 }) {
    if (!this.ready) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (to > 0) osc.frequency.exponentialRampToValueAtTime(to, t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  }

  crunch({ dur = 0.14, vol = 0.16, cutoff = 1500 } = {}) {
    if (!this.ready) return;
    const rate = this.ctx.sampleRate;
    const frames = Math.max(1, Math.floor(rate * dur));
    const buffer = this.ctx.createBuffer(1, frames, rate);
    const data = buffer.getChannelData(0);
    let seed = 7919;
    for (let i = 0; i < frames; i += 1) {
      seed = (seed * 16807) % 2147483647;
      data[i] = ((seed / 2147483647) * 2 - 1) * (1 - i / frames);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const gain = this.ctx.createGain();
    gain.gain.value = vol;
    src.connect(filter).connect(gain).connect(this.ctx.destination);
    src.start();
  }

  dig() {
    this.crunch({ dur: 0.12, vol: 0.14, cutoff: 1200 });
    this.tone({ freq: 170, to: 90, dur: 0.08, type: 'triangle', vol: 0.08 });
  }

  place() {
    this.tone({ freq: 150, to: 82, dur: 0.09, type: 'sine', vol: 0.22 });
    this.crunch({ dur: 0.05, vol: 0.07, cutoff: 700 });
  }

  shard() {
    [660, 880, 1174].forEach((freq, i) => this.tone({ freq, dur: 0.18, type: 'triangle', vol: 0.14, delay: i * 0.07 }));
  }

  flip() {
    this.tone({ freq: 110, to: 540, dur: 0.34, type: 'sawtooth', vol: 0.11 });
    this.tone({ freq: 220, to: 990, dur: 0.3, type: 'sine', vol: 0.1, delay: 0.05 });
  }

  hurt() {
    this.tone({ freq: 300, to: 55, dur: 0.5, type: 'sawtooth', vol: 0.2 });
    this.crunch({ dur: 0.28, vol: 0.14, cutoff: 500 });
  }

  win() {
    [523, 659, 784, 1046].forEach((freq, i) => this.tone({ freq, dur: 0.32, type: 'triangle', vol: 0.15, delay: i * 0.13 }));
  }
}
