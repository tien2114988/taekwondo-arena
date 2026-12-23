/** Tiếng của phim: tiếng đòn lấy nguyên từ game, nhạc và khán giả tự tổng hợp. Trả về file WAV dạng base64. */
import { Sfx } from '/src/audio/sfx.js';

const SR = 48000;
export async function renderAudio({ log, crowd, total, fps, B, shots }) {
  const c = new OfflineAudioContext(2, Math.ceil(total * SR), SR), at = (id) => shots.find((s) => s.id === id).t;
  const out = c.createDynamicsCompressor(); out.threshold.value = -10; out.ratio.value = 5; out.attack.value = 0.004; out.release.value = 0.16; const last = c.createGain(); last.gain.setValueAtTime(1, total - 1.1); last.gain.linearRampToValueAtTime(0.0001, total - 0.02); out.connect(last).connect(c.destination);
  const bus = (v) => { const g = c.createGain(); g.gain.value = v; g.connect(out); return g; };
  const music = bus(0.62), fx = bus(1.25), hall = bus(1.1);

  // vang nhà thi đấu
  let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  const ir = c.createBuffer(2, SR * 2, SR); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); for (let i = 0; i < d.length; i++) d[i] = rnd() * Math.exp((-i / SR) * 3.4); }
  const verb = c.createConvolver(); verb.buffer = ir; verb.connect(bus(0.22)); fx.connect(verb);
  const noise = c.createBuffer(1, SR * 4, SR); { const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = rnd(); }

  const env = (t, a, peak, dur, to = music) => { const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); g.connect(to); return g; };
  const osc = (type, f0, t, dur, g, f1) => { const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + Math.min(dur, 0.12)); o.connect(g); o.start(t); o.stop(t + dur + 0.02); return o; };
  const hiss = (t, dur, type, f, q, peak, to = music, f1, a = 0.002) => { const s = c.createBufferSource(), b = c.createBiquadFilter(); s.buffer = noise; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (f1) b.frequency.exponentialRampToValueAtTime(f1, t + dur); s.connect(b).connect(env(t, a, peak, dur, to)); s.start(t, (t * 1.37) % 3); s.stop(t + dur + 0.02); };

  // --- nhạc: trống tự sự lúc vào sân, dồn dập từ "Shi-jak"
  const kick = (t, v = 1) => { osc('sine', 150, t, 0.32, env(t, 0.002, 0.95 * v, 0.32), 46); hiss(t, 0.02, 'highpass', 3000, 0.7, 0.18 * v); };
  const taiko = (t, v = 1, f = 92) => { osc('sine', f, t, 0.7, env(t, 0.003, 0.9 * v, 0.7), f * 0.5); hiss(t, 0.09, 'lowpass', 900, 0.8, 0.5 * v); const w = env(t, 0.003, 0.35 * v, 0.7, verb); osc('sine', f, t, 0.5, w, f * 0.55); };
  const snare = (t, v = 1) => { hiss(t, 0.17, 'bandpass', 1900, 0.6, 0.55 * v); osc('triangle', 210, t, 0.1, env(t, 0.002, 0.3 * v, 0.1), 150); };
  const hat = (t, v = 1) => hiss(t, 0.045, 'highpass', 8200, 0.7, 0.2 * v);
  const note = (n) => 36.708 * 2 ** (n / 12); // Rê trầm
  const bass = (t, n, dur, v = 1) => { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 5; f.frequency.setValueAtTime(1100, t); f.frequency.exponentialRampToValueAtTime(190, t + dur); f.connect(env(t, 0.004, 0.6 * v, dur)); osc('sawtooth', note(n + 12), t, dur, f); osc('square', note(n), t, dur, f); };
  const stab = (t, ns, dur, v = 1) => { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(2600, t); f.frequency.exponentialRampToValueAtTime(500, t + dur); f.connect(env(t, 0.012, 0.2 * v, dur)); f.connect(env(t, 0.012, 0.09 * v, dur, verb)); for (const n of ns) for (const d of [-7, 6]) osc('sawtooth', note(n + 36), t, dur, f).detune.value = d; };

  const drop = at('danh'), menu = at('hang'), end = total;
  // trên giao diện thì nhạc nhẹ lại, vào trận là dồn dập
  const calm = (t) => { for (const [a, b] of [[menu, menu + 12.7 * B], [menu + 25.4 * B, at('p2p') + 6 * B], [at('p2p') + 26.5 * B, end]]) if (t >= a - 0.01 && t < b - 0.01) return true; return false; };
  { const g = c.createGain(); g.gain.setValueAtTime(0.0001, 0); g.gain.linearRampToValueAtTime(0.045, 3); g.gain.linearRampToValueAtTime(0.09, drop - 0.1); g.gain.linearRampToValueAtTime(0.0001, drop); const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(140, 0); f.frequency.linearRampToValueAtTime(700, drop); f.connect(g); g.connect(music); for (const [n, d] of [[12, 0], [12, 8], [19, -5], [24, 4]]) osc('sawtooth', note(n), 0, drop, f).detune.value = d; }
  const beats = Math.round(total / B);
  for (let i = 0; i < beats; i++) {
    const t = i * B, k = i % 4;
    if (t < drop - 0.01) { // vào sân
      if (k === 0 || i === 7) taiko(t, 1); if (i >= 4 && k === 2) taiko(t, 0.6, 110);
      if (i >= 7) for (const h of [0, 0.5]) hat(t + h * B, 0.7);
      if (i >= 10) for (const h of [0, 0.25, 0.5, 0.75]) taiko(t + h * B, 0.3 + 0.1 * (h + i - 10), 150);
    } else if (calm(t)) {
      const j = Math.round((t - menu) / B), q = j % 4, root = [0, -4, 3, -2][Math.floor(j / 4) % 4];
      if (q % 2 === 0) kick(t, 0.7); if (q % 2) snare(t, 0.4); hat(t, 0.6); hat(t + B / 2, 1);
      for (const h of [0, 0.5]) bass(t + h * B, root, 0.2, 0.7); if (q === 0) stab(t, [root + 12, root + 19, root + 24], B * 2.6, 0.8);
    } else {
      const j = Math.round((t - drop) / B), b4 = Math.floor(j / 4), q = j % 4, root = [0, 0, -4, -2][b4 % 4];
      kick(t); if (q % 2) snare(t); if (j % 8 === 7) for (const h of [0.5, 0.75]) snare(t + h * B, 0.6);
      for (const h of [0, 0.25, 0.5, 0.75]) { hat(t + h * B, h === 0.5 ? 1.5 : 0.7); if (h) bass(t + h * B, root + (h === 0.75 && q === 3 ? 7 : 0), 0.15, h === 0.5 ? 1 : 0.75); }
      if (q === 0) stab(t, [root, root + 7, root + 12, root + (root ? 16 : 15)], B * 1.4); if (q === 2) stab(t + B / 2, [root + 12, root + 19], B * 0.5, 0.7);
      if (q === 0) taiko(t, 0.6); if (q === 3) taiko(t + B / 2, 0.45, 120);
    }
  }
  hiss(drop - 4 * B, 4 * B, 'bandpass', 400, 1.2, 0.3, music, 7000, 4 * B - 0.03);
  for (const t of [drop, menu + 12.7 * B, at('p2p') + 6 * B]) { taiko(t, 1.25, 70); hiss(t, 1.8, 'highpass', 3500, 0.5, 0.22, music); stab(t, [0, 7, 12, 19], 1.6, 1.2); }

  // --- khán giả: to nhỏ theo mức hào hứng của khán đài trong game
  for (const [f, q, v, r] of [[520, 0.6, 1, 1], [1050, 0.8, 0.55, 0.83], [2300, 0.7, 0.16, 1.21]]) {
    const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = noise; s.loop = true; s.playbackRate.value = r; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q;
    const step = 6, a = new Float32Array(Math.ceil(crowd.length / step)); for (let i = 0; i < a.length; i++) { const x = crowd[i * step], tt = (i * step) / fps; a[i] = v * (0.1 + 0.34 * x) * (0.85 + 0.15 * Math.sin(tt * 5.3 + f)) * Math.min(1, tt / 1.2) * Math.min(1, Math.max(0.0, (total - tt) / 1.4)); }
    g.gain.setValueCurveAtTime(a, 0, total - 0.01); s.connect(b).connect(g).connect(hall); s.start(0);
  }

  // --- tiếng đòn của game, đặt đúng khung hình
  let now = 0;
  Object.defineProperty(c, 'currentTime', { get: () => now });
  const game = Object.assign(Object.create(Sfx.prototype), { ctx: c, master: fx, _noise: null, ensure() { return c; } }), quiet = Object.assign(Object.create(game), { master: bus(0.35) });
  for (const [t, k] of log) {
    now = Math.max(0, t);
    if (k === 'whistle' || k === 'kiap') quiet[k]();
    else game[k]();
  }

  const buf = await c.startRendering(), n = buf.length, L = buf.getChannelData(0), R = buf.getChannelData(1), dv = new DataView(new ArrayBuffer(44 + n * 4)), str = (o, s) => [...s].forEach((ch, i) => dv.setUint8(o + i, ch.charCodeAt(0)));
  str(0, 'RIFF'); dv.setUint32(4, 36 + n * 4, true); str(8, 'WAVEfmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 2, true); dv.setUint32(24, SR, true); dv.setUint32(28, SR * 4, true); dv.setUint16(32, 4, true); dv.setUint16(34, 16, true); str(36, 'data'); dv.setUint32(40, n * 4, true);
  for (let i = 0; i < n; i++) { dv.setInt16(44 + i * 4, Math.max(-1, Math.min(1, L[i])) * 32767, true); dv.setInt16(46 + i * 4, Math.max(-1, Math.min(1, R[i])) * 32767, true); }
  const u = new Uint8Array(dv.buffer); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768));
  return btoa(s);
}
