/**
 * Âm thanh tổng hợp hoàn toàn bằng Web Audio API — không cần file audio.
 *
 * Tiếng: bịch (đấm trúng), chát (đá trúng), gió hụt (đánh hụt),
 *        đỡ, còi trọng tài, hô "kiap", click menu.
 *
 * AudioContext tạo sẵn lúc tải trang, `ensure()` mở tiếng ở lần bấm đầu tiên
 * (chính sách autoplay của trình duyệt).
 */

import { Stadium } from './stadium.js';

const clamp01 = (v) => Math.min(1, Math.max(0, v));

export class Sfx {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.volume = 0.8;
    this._noise = null;
    this.stadium = new Stadium();
  }

  /** Bật khán đài và nhạc nền từ đầu bài. */
  play() { const ctx = this.ensure(); if (ctx) this.stadium.start(ctx, this.master); }
  hush() { this.muted = true; this.stadium.stop(); }

  /** Tạo bộ âm thanh lúc đang tải trang: việc này chiếm vài trăm mili giây, để tới lúc bấm vào trận thì khựng. */
  prepare() {
    const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext); // không có khi chạy test ngoài trình duyệt
    if (this.ctx || !AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.volume;
    this.master.connect(this.ctx.destination);
    this.stadium.prepare(this.ctx);
    document.addEventListener('visibilitychange', () => (document.hidden ? this.ctx.suspend() : this.ctx.resume()).catch(() => {})); // rời tab thì nhạc phải tắt
  }

  /** Mở tiếng (trình duyệt chỉ cho mở khi người dùng vừa bấm). @returns {AudioContext|null} null = đang tắt tiếng */
  ensure() {
    this.prepare();
    if (this.ctx && this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
    return this.muted ? null : this.ctx;
  }

  /** 0..1 */
  setVolume(v) {
    this.volume = clamp01(v);
    if (this.master) this.master.gain.value = this.volume;
    try {
      localStorage.setItem('tkd-volume', String(this.volume));
    } catch {
      /* bỏ qua */
    }
  }

  loadVolume() {
    try {
      const v = parseFloat(localStorage.getItem('tkd-volume'));
      if (!Number.isNaN(v)) this.setVolume(v);
    } catch {
      /* bỏ qua */
    }
  }

  /* -------------------------------------------------- tiện ích */
  _noiseBuffer(ctx) {
    if (this._noise) return this._noise;
    const len = ctx.sampleRate * 1.2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this._noise = buf;
    return buf;
  }

  /** Bật tiếng ồn có envelope. */
  _noiseHit({ t, dur, type = 'bandpass', freq = 1000, q = 1, gain = 0.4, freqEnd = null }) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this._noiseBuffer(ctx);
    const flt = ctx.createBiquadFilter();
    flt.type = type;
    flt.frequency.setValueAtTime(freq, t);
    if (freqEnd) flt.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), t + dur);
    flt.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(flt).connect(g).connect(this.master);
    src.start(t);
    src.stop(t + dur + 0.05);
  }

  /** Tiếng "ông" của tần số thấp (thump). */
  _thump({ t, f0 = 130, f1 = 45, dur = 0.14, gain = 0.7, type = 'sine' }) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  /* -------------------------------------------------- tiếng đòn */
  /** Bịch — đấm trúng thân. */
  punch() {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    this._thump({ t, f0: 150, f1: 50, dur: 0.13, gain: 0.75 });
    this._noiseHit({ t, dur: 0.09, type: 'lowpass', freq: 1400, gain: 0.35 });
  }

  /** Chát — đá trúng (sắc, có tiếng "võ đài"). */
  kick() {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    this._thump({ t, f0: 120, f1: 42, dur: 0.17, gain: 0.8 });
    this._noiseHit({ t, dur: 0.14, type: 'bandpass', freq: 2600, q: 1.1, gain: 0.5, freqEnd: 900 });
    this._noiseHit({ t: t + 0.004, dur: 0.06, type: 'highpass', freq: 4500, gain: 0.22 });
  }

  /** Trúng đầu — mạnh hơn, có "rền". */
  headHit() {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    this.kick();
    this._thump({ t: t + 0.01, f0: 90, f1: 30, dur: 0.3, gain: 0.5, type: 'triangle' });
  }

  /** Đỡ trúng — tiếng chạm phòng thủ. */
  block() {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    this._noiseHit({ t, dur: 0.07, type: 'bandpass', freq: 1500, q: 2.5, gain: 0.32 });
    this._thump({ t, f0: 320, f1: 180, dur: 0.07, gain: 0.3, type: 'square' });
  }

  /** Gió hụt — đòn đánh hụt. */
  whoosh() {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    this._noiseHit({ t, dur: 0.26, type: 'bandpass', freq: 500, q: 1.6, gain: 0.2, freqEnd: 2200 });
  }

  /** Hô "kiap" — giọng võ giả lập bằng cộng hưởng. */
  kiap() {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    const dur = 0.34;

    // nền giọng (glottal)
    const src = ctx.createOscillator();
    src.type = 'sawtooth';
    src.frequency.setValueAtTime(185, t);
    src.frequency.exponentialRampToValueAtTime(120, t + dur * 0.8);

    // 2 cộng hưởng tạo "ô/â" rồi "iap"
    const f1 = ctx.createBiquadFilter();
    f1.type = 'bandpass';
    f1.Q.value = 7;
    f1.frequency.setValueAtTime(760, t);
    f1.frequency.linearRampToValueAtTime(1250, t + 0.12);
    f1.frequency.linearRampToValueAtTime(900, t + dur);

    const f2 = ctx.createBiquadFilter();
    f2.type = 'bandpass';
    f2.Q.value = 9;
    f2.frequency.setValueAtTime(1500, t);
    f2.frequency.linearRampToValueAtTime(2400, t + 0.14);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.5, t + 0.03);
    g.gain.setValueAtTime(0.5, t + 0.18);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    src.connect(f1).connect(g);
    src.connect(f2).connect(g);
    g.connect(this.master);
    src.start(t);
    src.stop(t + dur + 0.05);

    // xì hơi ngắn cho consonant "k"
    this._noiseHit({ t, dur: 0.05, type: 'highpass', freq: 3000, gain: 0.18 });
  }

  /** Còi trọng tài — 2 tiếng ngắn. */
  whistle() {
    const ctx = this.ensure();
    if (!ctx) return;
    const blast = (t, dur) => {
      for (const [f, det] of [[2150, 0], [2680, 6]]) {
        const o = ctx.createOscillator();
        o.type = 'square';
        o.frequency.value = f;
        o.detune.value = det;
        const lfo = ctx.createOscillator();
        lfo.frequency.value = 26;
        const lfoG = ctx.createGain();
        lfoG.gain.value = 55;
        lfo.connect(lfoG).connect(o.frequency);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.16, t + 0.02);
        g.gain.setValueAtTime(0.16, t + dur - 0.05);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g).connect(this.master);
        o.start(t);
        o.stop(t + dur + 0.05);
        lfo.start(t);
        lfo.stop(t + dur + 0.05);
      }
    };
    const now = ctx.currentTime;
    blast(now, 0.22);
    blast(now + 0.3, 0.42);
  }

  /** Pháo nổ. @param {number} k độ lớn 0..1 */
  boom(k = 1) {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    this._thump({ t, f0: 95, f1: 28, dur: 0.6, gain: 0.9 * k });
    this._noiseHit({ t, dur: 0.75, type: 'lowpass', freq: 1500, freqEnd: 120, gain: 0.5 * k });
    this._noiseHit({ t: t + 0.12, dur: 0.6, type: 'highpass', freq: 5200, gain: 0.05 * k });
  }

  /** Nút sâm panh bật, rồi bọt xì ra. */
  pop() {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    this._thump({ t, f0: 620, f1: 140, dur: 0.09, gain: 0.8 });
    this._noiseHit({ t, dur: 0.05, freq: 1800, gain: 0.5 });
    for (let i = 0; i < 3; i++) this._noiseHit({ t: t + 0.04 + i * 0.75, dur: 1.1, type: 'highpass', freq: 3200, gain: 0.16 - i * 0.04 });
  }

  /** Trống dồn, to dần trong `secs` giây. */
  roll(secs) {
    const ctx = this.ensure();
    if (!ctx) return;
    for (let i = 0, n = secs / 0.055; i < n; i++) this._thump({ t: ctx.currentTime + i * 0.055, f0: 190, f1: 130, dur: 0.05, gain: 0.05 + 0.3 * (i / n) ** 2, type: 'triangle' });
  }

  /** Kèn chiến thắng: ba nốt ngắn rồi một hợp âm dài. */
  fanfare() {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime + 0.12;
    for (const [at, dur, notes] of [[0, 0.13, [392]], [0.15, 0.13, [392]], [0.3, 0.13, [392]], [0.45, 1.5, [523.25, 659.25, 783.99, 261.63]]]) {
      for (const f of notes) {
        const o = ctx.createOscillator(), flt = ctx.createBiquadFilter(), g = ctx.createGain(), a = t + at;
        o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = f % 9;
        flt.type = 'lowpass'; flt.frequency.setValueAtTime(700, a); flt.frequency.linearRampToValueAtTime(3200, a + 0.06); flt.frequency.exponentialRampToValueAtTime(900, a + dur);
        g.gain.setValueAtTime(0.0001, a); g.gain.exponentialRampToValueAtTime(0.13, a + 0.025); g.gain.setValueAtTime(0.13, a + dur * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, a + dur);
        o.connect(flt).connect(g).connect(this.master);
        o.start(a); o.stop(a + dur + 0.05);
      }
    }
  }

  /** Click nút menu. */
  click() {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    this._thump({ t, f0: 720, f1: 480, dur: 0.05, gain: 0.16, type: 'square' });
  }

  /** Điểm / sự kiện vui (menu, +điểm lớn). */
  chime() {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    [880, 1320].forEach((f, i) => {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t + i * 0.07);
      g.gain.exponentialRampToValueAtTime(0.2, t + i * 0.07 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.07 + 0.4);
      o.connect(g).connect(this.master);
      o.start(t + i * 0.07);
      o.stop(t + i * 0.07 + 0.45);
    });
  }
}

/** Singleton dùng chung cho cả game. */
export const sfx = new Sfx();
export default sfx;
