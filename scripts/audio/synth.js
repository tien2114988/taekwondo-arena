/**
 * Dựng tiếng khán đài và nhạc nền từ dao động và tiếng ồn, không dùng file âm thanh của ai. Chạy một lần bằng build.sh:
 * trình duyệt mất chừng 20 giây để tính nên không làm lúc chơi.
 * Nhạc 90 nhịp/phút nên một ô nhịp dài 2,67 giây, khớp mốc của màn vào sân (2,67 – 5,33 – 8,0 giây).
 */
const RATE = 44100, TAIL = 2.5;
const BEAT = 60 / 90, BAR = BEAT * 4;

let seed = 7;
const rnd = (a = 1, b = 0) => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return b + (seed / 2 ** 32) * (a - b); };
const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

/** Dựng một đoạn dài `secs`; phần ngân sau đó được cộng vòng lại đầu nên lặp không nghe vết nối. */
async function loop(secs, draw) {
  const n = Math.round(secs * RATE), c = new OfflineAudioContext(2, n + TAIL * RATE, RATE), dry = c.createGain(), wet = c.createConvolver(), send = c.createGain();
  const noise = c.createBuffer(1, RATE * 2, RATE), ir = c.createBuffer(2, RATE * 1.8, RATE);
  noise.getChannelData(0).forEach((_, i, d) => { d[i] = rnd(1, -1); });
  for (const ch of [0, 1]) ir.getChannelData(ch).forEach((_, i, d) => { d[i] = rnd(1, -1) * (1 - i / d.length) ** 3.2; });
  wet.buffer = ir;
  dry.connect(c.destination); send.connect(wet).connect(c.destination);
  draw({ c, noise, dry, send });
  const long = await c.startRendering(), out = new AudioBuffer({ length: n, numberOfChannels: 2, sampleRate: RATE });
  for (const ch of [0, 1]) {
    const a = long.getChannelData(ch), b = a.slice(0, n);
    for (let i = n; i < a.length; i++) b[i - n] += a[i];
    out.copyToChannel(b, ch);
  }
  return out;
}

/** Nối nguồn → bộ lọc → âm lượng theo thời gian → vị trí trái phải → khô + vang. `env` = [[giây, âm lượng]…] */
function route(k, src, filters, env, pan, wet, t, end) {
  const { c } = k, g = c.createGain(), p = c.createStereoPanner();
  p.pan.value = pan;
  g.gain.setValueAtTime(0, t);
  for (const [at, v] of env) g.gain.linearRampToValueAtTime(v, t + at);
  for (const [type, freq, q, vol = 1] of filters) {
    const f = c.createBiquadFilter(), v = c.createGain();
    f.type = type; f.frequency.value = freq; f.Q.value = q; v.gain.value = vol;
    src.connect(f).connect(v).connect(g);
  }
  if (!filters.length) src.connect(g);
  g.connect(p); p.connect(k.dry);
  if (wet) { const s = c.createGain(); s.gain.value = wet; p.connect(s).connect(k.send); }
  src.start(t, src.buffer ? rnd(0.9) : undefined); src.stop(end);
}
const osc = (c, type, freq, detune = 0) => { const o = c.createOscillator(); o.type = type; o.frequency.value = freq; o.detune.value = detune; return o; };
const hiss = (k) => { const s = k.c.createBufferSource(); s.buffer = k.noise; s.loop = true; return s; };

// ba cộng hưởng của vòm miệng cho từng nguyên âm [Hz, độ hẹp, độ to]
const VOWEL = { a: [[780, 6, 1], [1250, 8, 0.6], [2700, 9, 0.3]], o: [[480, 6, 1], [880, 8, 0.5], [2500, 9, 0.15]], e: [[540, 6, 1], [1850, 9, 0.6], [2600, 9, 0.35]] };
/** Một người hô: giọng gốc `f`, lên giọng rồi xuống. */
function shout(k, t, dur, f, vowel, vol, wet = 0.5) {
  const o = osc(k.c, 'sawtooth', f), top = f * rnd(1.35, 1.1), size = rnd(1.15, 0.9), pan = rnd(0.9, -0.9);
  o.frequency.setValueAtTime(f * 0.85, t); o.frequency.linearRampToValueAtTime(top, t + dur * rnd(0.4, 0.15)); o.frequency.linearRampToValueAtTime(f * 0.9, t + dur);
  route(k, o, VOWEL[vowel].map(([h, q, v]) => ['bandpass', h * size, q, v]), [[dur * 0.12, vol], [dur * 0.6, vol * 0.8], [dur, 0]], pan, wet, t, t + dur);
}

/** Đám đông: nền ồn, vài trăm tiếng hô chồng nhau, vỗ tay, huýt sáo. */
export const crowd = () => loop(10, (k) => {
  for (const [f, q, v, pan] of [[420, 0.6, 0.12, -0.4], [900, 0.7, 0.1, 0.4], [2100, 0.8, 0.035, 0]]) route(k, hiss(k), [['bandpass', f, q, 1]], [[0.02, v], [10, v], [10.02, 0]], pan, 0.2, 0, 10.05);
  for (let i = 0; i < 420; i++) shout(k, rnd(10), rnd(2.2, 0.5), rnd() < 0.45 ? rnd(420, 260) : rnd(230, 120), 'aaoe'[Math.floor(rnd(4))], rnd(0.1, 0.03));
  for (let i = 0; i < 520; i++) route(k, hiss(k), [['bandpass', rnd(2400, 900), 1.4, 1]], [[0.002, rnd(0.16, 0.04)], [0.05, 0]], rnd(1, -1), 0.5, rnd(10), 0.06 + 10 + TAIL);
  for (let i = 0; i < 5; i++) { const t = rnd(9.5), o = osc(k.c, 'sine', 1900); o.frequency.setValueAtTime(1700, t); o.frequency.linearRampToValueAtTime(rnd(2900, 2300), t + 0.18); o.frequency.linearRampToValueAtTime(1800, t + 0.5); route(k, o, [], [[0.04, 0.035], [0.4, 0.03], [0.5, 0]], rnd(0.8, -0.8), 0.8, t, t + 0.55); }
});

// Rê thứ, tám ô nhịp: Dm Bb F C | Dm Bb Gm A
const CHORDS = [[50, 53, 57], [46, 50, 53], [53, 57, 60], [48, 52, 55], [50, 53, 57], [46, 50, 53], [43, 46, 50], [45, 49, 52]];
// giai điệu: [ô nhịp, phách (tính bằng móc kép), nốt, dài (móc kép)]
const TUNE = [
  [0, 0, 74, 3], [0, 3, 77, 3], [0, 6, 79, 2], [0, 8, 81, 6], [0, 14, 79, 2], [1, 0, 77, 3], [1, 3, 79, 3], [1, 6, 77, 2], [1, 8, 74, 8],
  [2, 0, 72, 3], [2, 3, 77, 3], [2, 6, 79, 2], [2, 8, 81, 6], [2, 14, 84, 2], [3, 0, 79, 6], [3, 6, 76, 2], [3, 8, 79, 8],
  [4, 0, 81, 3], [4, 3, 86, 3], [4, 6, 84, 2], [4, 8, 81, 6], [4, 14, 79, 2], [5, 0, 77, 3], [5, 3, 79, 3], [5, 6, 81, 2], [5, 8, 82, 8],
  [6, 0, 81, 3], [6, 3, 79, 3], [6, 6, 77, 2], [6, 8, 79, 4], [6, 12, 82, 4], [7, 0, 81, 6], [7, 6, 79, 2], [7, 8, 81, 8],
];
const KICK = [0, 3, 6, 10, 11], TAIKO = [0, 3, 6, 8, 11, 14, 15];

/** Nhạc vào sân: trống lớn, dây chạy móc kép, kèn, khán đài hô "hây" ở phách 2 và 4. */
export const theme = () => loop(BAR * 8, (k) => {
  const { c } = k, step = BEAT / 4;
  const drum = (t, f0, f1, dur, vol, wet, pan = 0) => { const o = osc(c, 'sine', f0); o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.5); route(k, o, [], [[0.004, vol], [dur * 0.35, vol * 0.45], [dur, 0]], pan, wet, t, t + dur + 0.02); };
  const hit = (t, type, f, q, dur, vol, wet, pan = 0) => route(k, hiss(k), [[type, f, q, 1]], [[0.002, vol], [dur * 0.3, vol * 0.35], [dur, 0]], pan, wet, t, t + dur + 0.02);
  const synth = (t, note, dur, vol, cut, { det = [-9, 8], wet = 0.25, pan = 0, attack = 0.012, type = 'sawtooth' } = {}) => det.forEach((d, i) => route(k, osc(c, type, hz(note), d), [['lowpass', cut, 0.8, 1]], [[attack, vol], [Math.max(attack + 0.01, dur * 0.7), vol * 0.7], [dur, 0]], pan + (det.length > 1 ? (i / (det.length - 1) - 0.5) * 0.7 : 0), wet, t, t + dur + 0.02));

  CHORDS.forEach((ch, b) => {
    const t0 = b * BAR, at = (s) => t0 + s * step, last = b % 4 === 3;
    for (const s of KICK) drum(at(s), 130, 42, 0.3, 0.5, 0.05);
    for (const s of TAIKO) drum(at(s), 105 - (s % 3) * 12, 58, 0.5, s % 8 ? 0.17 : 0.34, 0.5, s % 2 ? 0.35 : -0.35);
    for (const s of [4, 12]) { hit(at(s), 'bandpass', 1700, 0.7, 0.2, 0.42, 0.35); hit(at(s), 'highpass', 4200, 0.6, 0.12, 0.16, 0.1); drum(at(s), 210, 150, 0.1, 0.25, 0.1); }
    for (let s = 0; s < 16; s++) hit(at(s), 'highpass', 8200, 0.7, s % 4 === 2 ? 0.1 : 0.035, s % 2 ? 0.035 : 0.06, 0, 0.25);
    if (last) for (let s = 12; s < 16; s++) for (const h of [0, 0.5]) drum(at(s + h), 190 - s * 6, 90, 0.16, 0.12 + (s - 12) * 0.05, 0.3, h ? 0.4 : -0.4);
    for (const s of [0, 3, 6, 8, 10, 11, 14]) synth(at(s), ch[0] - 12, step * 1.7, 0.13, 620, { det: [0], wet: 0 });
    for (let s = 0; s < 16; s++) synth(at(s), ch[[0, 2, 1, 2][s % 4]] + (s % 8 > 3 ? 24 : 12), step * 0.9, s % 4 ? 0.032 : 0.055, 2400, { wet: 0.2, pan: -0.3 }); // dây chạy
    for (const s of last ? [0, 6, 12] : [0, 6]) for (const n of ch) synth(at(s), n + 12, step * (s ? 1.6 : 3), 0.062, 2400, { det: [-12, 0, 11], wet: 0.45, attack: 0.02 }); // kèn
    for (const n of ch) synth(t0, n + 12, BAR, 0.014, 1100, { det: [-14, 13], wet: 0.5, attack: 0.4 }); // nền
    for (const s of [4, 12]) for (let i = 0; i < 9; i++) shout(k, at(s) + rnd(0.025), rnd(0.3, 0.2), i % 3 ? rnd(210, 140) : rnd(360, 290), 'e', 0.075, 0.6); // "hây!"
  });
  hit(0, 'highpass', 3800, 0.5, 1.6, 0.22, 0.5); hit(BAR * 4, 'highpass', 3800, 0.5, 1.6, 0.18, 0.5);
  for (const [b, s, n, d] of TUNE) { const t = b * BAR + s * step; synth(t, n, d * step * 0.95, 0.085, 4200, { det: [-8, 0, 9], wet: 0.4 }); synth(t, n - 12, d * step * 0.95, 0.055, 2200, { det: [0], wet: 0.3, type: 'square' }); }
});


/** WAV 16 bit, chừa `pad` giây chồng ở hai đầu để file nén có lệch vài chục mili giây thì chỗ lặp vẫn liền. */
export async function wav(name, pad = 0.2) {
  const b = await { crowd, theme }[name](), n = b.length, p = Math.round(pad * RATE), ch = [0, 1].map((i) => b.getChannelData(i));
  let top = 0; for (const d of ch) for (const x of d) top = Math.max(top, Math.abs(x));
  const all = n + 2 * p, v = new DataView(new ArrayBuffer(44 + all * 4)), str = (at, s) => [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
  str(0, 'RIFF'); v.setUint32(4, 36 + all * 4, true); str(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true); v.setUint32(24, RATE, true); v.setUint32(28, RATE * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); str(36, 'data'); v.setUint32(40, all * 4, true);
  for (let i = 0; i < all; i++) for (const c of [0, 1]) v.setInt16(44 + i * 4 + c * 2, (ch[c][(i - p + n) % n] / top) * 0.92 * 32767, true);
  return new Uint8Array(v.buffer);
}
