/**
 * Tư thế và đòn đánh. Đòn đá, đấm rút từ mocap võ sĩ 4 đẳng (motion.json, xem scripts/bake-motion.mjs),
 * chỉnh theo video thi đấu: thủ cao người, tay thấp; bàn chân tới đúng điểm va chạm trong config.
 *
 * Hệ toạ độ võ sĩ: +Z hướng tới đối thủ, +Y lên, +X bên trái. Viết cho thế
 * CHÂN TRÁI TRƯỚC; bên kia lật gương. F = chân/tay trước, B = chân/tay sau.
 *
 *   hip, hipR   vị trí hông và [xoay, nghiêng tới(+)/ngả sau(-), nghiêng sang]
 *   ch          xoay/nghiêng của ngực
 *   F, B        [cổ chân, hướng mũi chân, hướng đầu gối]
 *   hF, hB      bàn tay trong hệ của NGỰC (gốc giữa ngực, +X trái, +Z trước ngực)
 *   st          [trọng số, y, z] nắm đấm bám điểm chạm trong hệ võ sĩ (chỉ đòn đấm dùng)
 *   eF, eB      hướng khuỷu trong hệ của ngực
 */
import MOTION from './motion.json';

const P = (o) => [...o.hip, ...o.hipR, ...o.ch, ...o.F.flat(), ...o.B.flat(), ...o.hF, ...o.hB, ...o.st, ...o.eF, ...o.eB];
export const POSE_LEN = 42;
const HANDS = [27, 28, 29, 30, 31, 32, 36, 37, 38, 39, 40, 41];
const TURN = Math.PI * 2, fpsOf = (name) => (name.startsWith('k_') ? 60 : 30);
const clamp = (t) => Math.min(1, Math.max(0, t)), ease = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

export const lerpPose = (a, b, t, out = new Array(POSE_LEN)) => { for (let i = 0; i < POSE_LEN; i++) out[i] = a[i] + (b[i] - a[i]) * t; return out; };
/** Cộng góc xoay (sau đòn xoay trọn vòng). */
export const turned = (p, a) => { const q = p.slice(); q[3] += a; q[6] += a; return q; };
/** Lật gương trái/phải (chân trước thành chân sau). Dùng khi đổi chân trụ và để lấy đòn chân trước từ mocap chân sau. */
export function flipPose(p) {
  const q = p.slice(), nx = (d, s) => { q[d] = -p[s]; q[d + 1] = p[s + 1]; q[d + 2] = p[s + 2]; };
  q[0] = -p[0]; q[3] = -p[3]; q[5] = -p[5]; q[6] = -p[6]; q[8] = -p[8];
  for (let i = 0; i < 9; i += 3) { nx(9 + i, 18 + i); nx(18 + i, 9 + i); }
  nx(27, 30); nx(30, 27); nx(36, 39); nx(39, 36);
  return q;
}
/** Dáng mocap tại giây `t` của clip, nội suy cong để vận tốc khớp không gãy ở từng khung. */
export function mocap(name, t) {
  const c = MOTION[name], n = c.length - 1, f = Math.min(n, Math.max(0, t * fpsOf(name))), i = Math.min(n - 1, Math.floor(f)), u = f - i;
  const a = c[Math.max(0, i - 1)], b = c[i], d = c[i + 1], e = c[Math.min(n, i + 2)], out = new Array(POSE_LEN);
  for (let k = 0; k < POSE_LEN; k++) out[k] = b[k] + 0.5 * u * (d[k] - a[k] + u * (2 * a[k] - 5 * b[k] + 4 * d[k] - e[k] + u * (3 * (b[k] - d[k]) + e[k] - a[k])));
  return out;
}
const shift = (p, dx, dy, dz) => { const q = p.slice(); for (const i of [0, 9, 18]) { q[i] += dx; q[i + 1] += dy; q[i + 2] += dz; } return q; };

/* ------------------------------------------------------------------ thế thủ */
// Tay thi đấu taekwondo: tay trước buông ngang hông, tay sau gập trước bụng (video M-54kg Wuxi 2025).
const GUARD = [0.27, -0.2, 0.2, -0.05, -0.1, 0.3, 0.5, -0.3, -0.8, -0.75, -0.55, -0.35];
const setHands = (p, h, k = 1) => { const q = p.slice(); HANDS.forEach((d, i) => { q[d] = mix(q[d], h[i], k); }); return q; };
export const G = 0.09; // độ cao cổ chân khi đứng
const S = {
  hip: [-0.02, 0.968, 0], hipR: [-0.95, 0, 0], ch: [-0.9, 0, 0],
  F: [[0.05, G, 0.26], [-0.45, -0.72, 1], [-0.4, 0.1, 1]],
  B: [[-0.07, G, -0.27], [-1, -0.72, 0.45], [-0.95, 0.1, 0.5]],
  hF: GUARD.slice(0, 3), hB: GUARD.slice(3, 6), st: [0, 1.28, 0.68], eF: GUARD.slice(6, 9), eB: GUARD.slice(9, 12),
};
const pose = (o) => P({ ...S, ...o });
export const STANCE = pose({});

const LOOP = MOTION.fighting_idle, MEAN = LOOP[0].map((_, i) => LOOP.reduce((a, p) => a + p[i], 0) / LOOP.length);
/** Thế thủ sống: thế đứng taekwondo + dao động nhún, lắc người của mocap. `t` giây, `amp` độ mạnh. */
export function idlePose(t, amp = 1) {
  const len = (LOOP.length - 1) / 30, m = mocap('fighting_idle', ((t % len) + len) % len), q = STANCE.slice();
  for (let i = 0; i < 33; i++) if (i < 9 || i >= 27) q[i] += (m[i] - MEAN[i]) * amp * (i >= 27 ? 0.45 : i === 1 ? 0.6 : 0.8);
  return q;
}

export const BLOCK = pose({ // khép tay che giáp, thu người
  hip: [-0.02, 0.905, -0.07], hipR: [-0.85, -0.02, 0], ch: [-0.6, 0.08, 0],
  hF: [0.17, -0.02, 0.3], hB: [-0.12, 0.2, 0.27], eF: [0.55, -0.8, 0.1], eB: [-0.55, -0.8, 0.1],
});
/** Áp sát: người thẳng, ngực quay về đối thủ, hai tay chống lên giáp họ. */
export const CLINCH = pose({
  hip: [0, 0.965, 0.03], hipR: [-0.7, 0.05, 0], ch: [-0.35, 0.1, 0],
  hF: [0.15, 0.02, 0.33], hB: [-0.15, 0.06, 0.33], eF: [0.7, -0.7, 0], eB: [-0.7, -0.7, 0],
});
/**
 * Trúng đòn, `u` 0..1. Có giáp nên người thật chỉ co bụng, lắc vai rồi lùi bước (chung kết +80 kg Paris 2024),
 * vì vậy chỉ lấy một phần biên độ của mocap; đá mặt thì đầu bật rõ hơn.
 */
const HIT = { body: ['body_hit', 0.5, 1.45, 0.72, 0.2], head: ['head_hit', 0.06, 0.9, 0.24, 0.8] };
export function hitPose(zone, u) {
  const [clip, a, b, peak, amp] = HIT[zone], k = u < 0.3 ? mix(a, peak, ease(u / 0.3)) : mix(peak, b, (u - 0.3) / 0.7), w = Math.sin(Math.PI * clamp(u * 1.15 + 0.08));
  const p = lerpPose(STANCE, mocap(clip, k), amp * (1 - ease((u - 0.5) / 0.5)));
  for (let i = 9; i < 27; i++) p[i] = STANCE[i]; // chân do feet.js lo
  p[2] -= 0.07 * w;
  if (zone === 'head') { p[7] -= 0.4 * w; p[4] -= 0.12 * w; }
  return p;
}

/* ------------------------------------------------------------------ đòn */
/**
 * t = [bắt đầu, chạm, đặt chân] (giây trong clip). mixWith: [clip, giây chạm, tỉ lệ] trộn thêm clip khác.
 * flip: lật gương để đá chân trước. land: đá chân sau xong đặt chân xuống phía trước (đổi thế).
 * yaw/lean/toe/knee: chỉnh lúc chạm. arms: tay lúc chạm. path: ép quỹ đạo bàn chân [phần của khởi động, x, y so với điểm chạm, z].
 */
const ARMS = { // [tay trước, tay sau, khuỷu…] theo video: tay cùng bên chân đá vung ra sau giữ thăng bằng
  rear: [0.24, -0.05, 0.3, -0.36, -0.2, -0.1, 0.6, -0.5, -0.4, -0.5, 0.1, -0.9],
  front: [0.38, -0.16, 0.08, -0.1, 0.0, 0.31, 0.5, 0, -0.9, -0.7, -0.7, 0],
};
export const SRC = {
  dam: { clip: 'k_dam', t: [0.96, 1.29, 1.7], punch: 1 },
  tat: { clip: 'k_thap', mixWith: ['k_cao', 0.65, 0.3], t: [0.24, 0.655, 1.2], land: 1, arms: ['rear', 0.5] },
  tat_mat: { clip: 'k_cao', t: [0.2, 0.65, 1.2], land: 1, arms: ['rear', 0.4] },
  nhanh: { clip: 'k_thap', mixWith: ['k_cao', 0.65, 0.3], flip: 1, t: [0.36, 0.655, 1.1], arms: ['front', 0.6] },
  nhanh_mat: { clip: 'k_cao', flip: 1, t: [0.34, 0.65, 1.1], arms: ['front', 0.6] },
  dap: { clip: 'k_tong', flip: 1, t: [0.46, 0.73, 1.16], arms: ['front', 0.7], yaw: -1.35, far: 0.1, lean: -0.16, toe: [-0.85, 0.45, 0.25], knee: [-0.35, 0.9, 0] },
  ap: { clip: 'k_thap', mixWith: ['k_cao', 0.65, 0.3], t: [0.3, 0.655, 1.2], land: 1, arms: ['rear', 0.4] },
  ap_mat: { clip: 'k_cao', t: [0.26, 0.65, 1.2], land: 1, arms: ['rear', 0.4] },
  dap_sau: { clip: 'k_tong', t: [0.4, 0.73, 1.16], land: 1, arms: ['rear', 0.4], yaw: 0.2, lean: -0.1, toe: [0, 0.95, 0.3], knee: [-0.15, 1, 0] },
  che_truoc: { clip: 'axe_kick', flip: 1, t: [0.14, 0.62, 1.5], upright: 0.75, yaw: -0.7, arms: ['front', 0.5], toe: [0, 0.55, 0.85], knee: [0, 1, 0.3], path: [[0.42, 0.16, -0.72, 0.42], [0.74, 0.02, 0.3, 0.5], [0.86, 0, 0.3, 0.62]], down: 1 },
  che_sau: { clip: 'axe_kick', t: [0.14, 0.62, 1.5], land: 1, upright: 0.75, yaw: 0.5, arms: ['rear', 0.5], toe: [0, 0.55, 0.85], knee: [0, 1, 0.3], path: [[0.42, -0.16, -0.72, 0.36], [0.74, -0.02, 0.3, 0.5], [0.86, 0, 0.3, 0.62]], down: 1 },
  lai: { clip: 'k_xoay', t: [0.3, 0.88, 1.45], turn: 1, hold: 0.79, lean: 0.05, toe: [0.1, -0.9, 0.35], knee: [0.2, -1, 0] },
};
const RATE = 120, LEG = 0.862; // LEG: chân duỗi gần thẳng

/** Đường cong đơn điệu qua các mốc [giờ game, giờ clip]: đổi tốc độ clip mà không gãy vận tốc. */
function warp(k) {
  const n = k.length, h = [], d = [], m = [];
  for (let i = 0; i < n - 1; i++) { h.push(k[i + 1][0] - k[i][0]); d.push((k[i + 1][1] - k[i][1]) / h[i]); }
  for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]));
  return (t) => {
    let i = 0; while (i < n - 2 && t > k[i + 1][0]) i++;
    const u = clamp((t - k[i][0]) / h[i]), a = u * u * (3 - 2 * u);
    return k[i][1] * (1 - a) + k[i + 1][1] * a + h[i] * u * (1 - u) * (m[i] * (1 - u) - m[i + 1] * u);
  };
}

/**
 * Đòn không có mocap, dựng bằng dáng mốc theo video hướng dẫn (RESEARCH §7).
 * Mốc: 0 = thế thủ, 1 = chạm, 2 = hết khung va chạm, 3 = về thế. y, z = điểm chạm; H = đá mặt.
 */
const KEYED = {
  // tay chống lên giáp, dồn hông đẩy một cái rồi thu về
  day: () => [
    [0, {}],
    [0.5, { hip: [0, 0.95, -0.03], hipR: [-0.6, 0.02, 0], ch: [-0.2, 0.04, 0], hF: [0.14, 0.04, 0.24], hB: [-0.14, 0.04, 0.24], eF: [0.7, -0.7, -0.2], eB: [-0.7, -0.7, -0.2] }],
    [1, { hip: [0, 0.945, 0.12], hipR: [-0.4, 0.12, 0], ch: [-0.05, 0.2, 0], hF: [0.13, 0.25, 0.42], hB: [-0.13, 0.25, 0.42], eF: [0.6, -0.8, 0], eB: [-0.6, -0.8, 0] }],
    [2, { hip: [0, 0.945, 0.16], hipR: [-0.35, 0.16, 0], ch: [0, 0.24, 0], hF: [0.13, 0.27, 0.5], hB: [-0.13, 0.27, 0.5], eF: [0.6, -0.8, 0], eB: [-0.6, -0.8, 0] }],
    [3, {}],
  ],
  // tuýt: gối sau nâng lên trước ngực, cẳng chân nằm ngang gập vào trong, rồi hông mở, bàn chân quét từ trong ra ngoài
  tuyt: (y, z, H) => {
    const F = [[0.04, G, 0.1], [0.15, -0.72, 1], [0.1, 0.1, 1]], F2 = [[0.04, G, 0.1], [0.75, -0.72, 0.8], [0.6, 0.1, 0.9]], hz = z - (H ? 0.55 : 0.78);
    return [
      [0, {}],
      [0.34, { hip: [0, 0.965, 0.08], hipR: [-0.35, -0.03, 0], ch: [-0.3, 0, 0], F, B: [[-0.1, 0.38, 0.06], [0, -0.9, 0.4], [-0.1, 0.4, 1]], hF: [0.25, -0.1, 0.24], hB: [-0.16, 0, 0.3], eF: [0.6, -0.7, -0.3], eB: [-0.6, -0.8, -0.2] }],
      [0.68, { hip: [0.03, 0.975, 0.1], hipR: [0.3, -0.14, -0.08], ch: [0.1, -0.12, -0.04], F, B: [[0.2, H ? 1.06 : 0.92, 0.42], [0.75, -0.2, 0.55], [-0.75, 0.75, 0.35]], hF: [0.26, 0, 0.24], hB: [-0.18, 0.02, 0.26], eF: [0.6, -0.7, -0.3], eB: [-0.6, -0.8, -0.2] }],
      [1, { hip: [0.04, 0.975, hz], hipR: [-0.1, H ? -0.5 : -0.3, H ? -0.3 : -0.16], ch: [0.35, H ? -0.42 : -0.24, 0], F: F2, B: [[0, y, z], [-0.72, 0.42, 0.55], [-0.55, 0.85, 0.1]], hF: [0.3, -0.04, 0.16], hB: [-0.28, -0.12, 0.14], eF: [0.6, -0.6, -0.5], eB: [-0.6, -0.8, -0.3] }],
      [2, { hip: [0.04, 0.975, hz], hipR: [-0.35, H ? -0.46 : -0.28, H ? -0.26 : -0.14], ch: [0.3, H ? -0.4 : -0.22, 0], F: F2, B: [[-0.17, y - 0.02, z - 0.05], [-0.85, 0.3, 0.4], [-0.6, 0.8, 0.1]], hF: [0.3, -0.04, 0.16], hB: [-0.28, -0.14, 0.12], eF: [0.6, -0.6, -0.5], eB: [-0.6, -0.8, -0.3] }],
      [2.35, { hip: [0.02, 0.965, hz * 0.6], hipR: [0.1, -0.12, -0.04], ch: [0.2, -0.08, 0], F, B: [[-0.2, 0.62, 0.4], [-0.3, -0.6, 0.7], [-0.45, 0.7, 0.7]] }],
      [3, null],
    ];
  },
};
/** Nối các dáng mốc bằng đường cong. */
function buildKeyed(m) {
  const S0 = m.startup, S1 = S0 + m.active, T = S1 + m.recovery, land = m.leg === 'back', end = land ? flipPose(STANCE) : STANCE;
  const time = (u) => (u <= 1 ? u * S0 : u <= 2 ? S0 + (u - 1) * m.active : S1 + (u - 2) * m.recovery);
  const keys = KEYED[m.id.replace('_mat', '')](m.y, m.ext - 0.03, m.zone === 'head').map(([u, o]) => [time(u), ...(o ? pose(o) : end)]);
  const n = Math.ceil(T * RATE), list = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: POSE_LEN }, (_, d) => warpFree(keys, d + 1, (i / n) * T)));
  return { list, n, T, S0, S1, end, land };
}
/**
 * Xoay 360 (dolgae): trụ chân trước xoay lưng về đối thủ, gối chân sau vung vòng qua để lấy đà,
 * bật lên, rồi chính chân trước ban đầu đá vòng cầu trên không. Phần đá lấy từ mocap vòng cầu.
 */
function buildDolgae(m) {
  const base = buildKeys({ ...m, id: m.zone === 'head' ? 'nhanh_mat' : 'nhanh', startup: 0.3 }), S0 = m.startup, S1 = S0 + m.active, T = S1 + m.recovery, b0 = base.S0;
  const arms = { hF: [0.3, 0.12, 0.16], hB: [-0.3, 0.12, 0.16], eF: [0.7, -0.6, -0.3], eB: [-0.7, -0.6, -0.3] };
  const wind = [
    [0, {}],
    [0.2, { hip: [0.02, 0.93, 0.06], hipR: [-2, 0.04, 0], ch: [-2.1, 0.05, 0], F: [[0.04, G, 0.14], [-0.9, -0.72, -0.1], [-0.9, 0.1, 0.1]], B: [[-0.14, 0.15, -0.2], [-0.8, -0.9, -0.3], [-0.9, 0.1, -0.3]], ...arms }],
    [0.42, { hip: [0.02, 0.97, 0.06], hipR: [-3.5, 0, 0], ch: [-3.7, 0, 0], F: [[0.02, G + 0.02, 0.06], [0.2, -0.78, -1], [0.2, 0.1, -1]], B: [[0.16, 0.5, -0.1], [0.5, -0.9, -0.3], [0.8, 0.5, -0.2]], ...arms }],
    [0.6, { hip: [0, 1.02, 0.06], hipR: [-4.9, -0.04, 0], ch: [-5.1, 0, 0], F: [[0.02, G + 0.06, 0], [0.9, -1.1, 0.1], [0.9, 0.1, 0.2]], B: [[0.1, 0.62, 0.22], [0.4, -0.9, 0.4], [0.5, 0.5, 0.8]], ...arms }],
    [0.78, { hip: [0, 1.05, 0.08], hipR: [-6.3, -0.08, 0], ch: [-6.3, -0.02, 0], F: [[0.16, 0.62, -0.08], [0.2, -0.9, 0.1], [0.3, 0.6, 0.9]], B: [[-0.08, 0.35, 0.12], [-0.2, -0.95, 0.4], [-0.1, 0.4, 1]], ...arms }],
  ].map(([u, o]) => [u * S0, ...pose(o)]);
  const at = (t) => {
    const k = ease((t / S0 - 0.6) / 0.25), hop = 0.17 * Math.sin(Math.PI * clamp((t - S0 * 0.55) / (S1 + 0.14 - S0 * 0.55))), hit = ease((t / S0 - 0.75) / 0.25) * (1 - ease((t - S1) / 0.14));
    const b = turned(sampleMove(base, Math.max(0, t <= S0 ? b0 - (S0 - t) : b0 + t - S0)), -TURN);
    b[1] += hop; b[10] += hop * (1 - hit); b[19] += hop + 0.1 * hop;
    if (k >= 1) return b;
    const a = pose({}); for (let d = 0; d < POSE_LEN; d++) a[d] = warpFree(wind, d + 1, Math.min(t, wind.at(-1)[0]));
    return lerpPose(a, b, k);
  };
  const n = Math.ceil(T * RATE);
  return { list: Array.from({ length: n + 1 }, (_, i) => at((i / n) * T)), n, T, S0, S1, end: turned(STANCE, -TURN), land: false };
}

/** Dựng sẵn cả đòn thành dãy dáng 120 khung/giây. Điểm chạm lấy từ config nên hình khớp với va chạm. */
export function buildKeys(m) {
  if (KEYED[m.id.replace('_mat', '')]) return buildKeyed(m);
  if (/^xoay/.test(m.id)) return buildDolgae(m);
  const c = SRC[m.id] || SRC[m.id.replace('_mat', '')], hand = m.leg === 'hand', leg = m.leg === 'front' ? 9 : 18, sup = 27 - leg, [t0, tc, t1] = c.t;
  const S0 = m.startup, S1 = S0 + m.active, T = S1 + m.recovery, clock = warp([[0, t0], [S0, tc], [S1, tc + 0.045], [T, t1]]);
  const raw = (t) => {
    let p = mocap(c.clip, t);
    if (c.mixWith) p = lerpPose(p, mocap(c.mixWith[0], t - tc + c.mixWith[1]), c.mixWith[2]);
    if (c.flip) p = flipPose(p);
    return c.unturn ? turned(p, c.unturn) : p;
  };
  const a = raw(t0), b = raw(tc), z = raw(t1), held = c.hold && raw(c.hold);
  const spin = c.turn ? Math.round((z[3] - STANCE[3]) / TURN) * TURN : 0, end = c.land ? flipPose(STANCE) : turned(STANCE, spin);
  const goal = hand ? null : [0, m.y, m.ext - 0.03];
  // hông đứng ở chỗ chân đá duỗi tự nhiên vừa tới điểm chạm
  const reach = hand ? 0 : Math.min(Math.sqrt(LEG ** 2 - Math.min(0.6, (m.y - b[1]) ** 2)), Math.max(0.74, b[leg + 2] - b[2]) + 0.06) + (c.far || 0);
  const off = (p, to) => [to[0] - p[0], to[2] - p[2]], oa = off(a, STANCE), ob = off(b, hand ? [0, 0, 0.1] : [0, 0, goal[2] - reach]), oz = off(z, end);
  const at = (t) => {
    const up = ease(t / S0), dn = ease((t - S1) / (T - S1)), w = ease((t - S0 * 0.4) / (S0 * 0.6)) * (1 - ease((t - S1) / ((T - S1) * 0.45)));
    let q = raw(clock(t));
    q = shift(q, mix(mix(oa[0], ob[0], up), oz[0], dn), 0, mix(mix(oa[1], ob[1], up), oz[1], dn));
    if (held) for (const i of [3, 6]) q[i] = mix(q[i], held[i], w);
    if (c.yaw !== undefined) { q[3] = mix(q[3], c.yaw, w); q[6] = mix(q[6], c.yaw * 0.85, w); }
    if (c.upright) for (const i of [4, 5, 7, 8]) q[i] *= 1 - c.upright * ease(t / S0) * (1 - ease((t - T + 0.12) / 0.12));
    if (c.lean) { q[4] += c.lean * w; q[7] += c.lean * 1.4 * w; }
    if (c.arms) q = setHands(q, ARMS[c.arms[0]], c.arms[1] * w);
    if (hand) { const k = ease((t - S0 * 0.4) / (S0 * 0.6)) * (1 - ease((t - S1) / (m.recovery * 0.6))); q[33] = k; q[34] = m.y; q[35] = m.ext; }
    else {
      q[sup + 1] = Math.min(q[sup + 1], G + 0.03); // chân trụ không rời sàn
      for (let d = 0; d < 3; d++) {
        q[leg + d] += (goal[d] - b[leg + d] - (d === 1 ? 0 : ob[d >> 1])) * w;
        if (c.toe) q[leg + 3 + d] = mix(q[leg + 3 + d], c.toe[d], w);
        if (c.knee) q[leg + 6 + d] = mix(q[leg + 6 + d], c.knee[d], w);
      }
      if (c.path && t < S1) {
        const u = t / S0, k = [...[0, c.path[0][0] * 0.4].map((v) => [v, STANCE[leg], STANCE[leg + 1], STANCE[leg + 2]]), ...c.path.map(([t, x, y, z]) => [t, x, m.y + y, z]), [1, ...goal], [S1 / S0, goal[0], goal[1] - 0.06, goal[2]]];
        for (let d = 0; d < 3; d++) q[leg + d] = warpFree(k, d + 1, u);
      }
      if (c.down && t >= S1) for (let d = 0; d < 3; d++) q[leg + d] = mix(goal[d] - (d === 1 ? 0.06 : 0), end[leg + d], ease((t - S1) / ((T - S1) * 0.6)));
    }
    q = lerpPose(STANCE, q, ease(t / (S0 * 0.5)));
    return lerpPose(q, end, ease((t - S1 - (T - S1) * 0.4) / ((T - S1) * 0.6)));
  };
  const n = Math.ceil(T * RATE), list = Array.from({ length: n + 1 }, (_, i) => at((i / n) * T));
  return { list, n, T, S0, S1, end, land: !!c.land };
}
/** Nội suy cong một toạ độ qua các mốc quỹ đạo. */
function warpFree(k, d, u) {
  let i = 0; while (i < k.length - 2 && u > k[i + 1][0]) i++;
  const s = (j) => (j <= 0 || j >= k.length - 1 ? 0 : (k[j + 1][d] - k[j - 1][d]) / (k[j + 1][0] - k[j - 1][0]));
  const h = k[i + 1][0] - k[i][0], x = clamp((u - k[i][0]) / h), a = x * x * (3 - 2 * x);
  return k[i][d] * (1 - a) + k[i + 1][d] * a + h * x * (1 - x) * (s(i) * (1 - x) - s(i + 1) * x);
}

/** Vị trí điểm chạm trong pose (dùng để rút ngắn khi mục tiêu ở gần). */
export const strikeIndex = (m) => (m.leg === 'hand' ? 33 : m.leg === 'front' ? 9 : 18);

/** Dáng của đòn sau `t` giây (giờ trong config, đã bỏ phần kéo dài khởi động/hồi đòn). */
export function sampleMove(keys, t) {
  const f = clamp(t / keys.T) * keys.n, i = Math.min(keys.n - 1, Math.floor(f));
  return lerpPose(keys.list[i], keys.list[i + 1], f - i);
}

/* ------------------------------------------------------------------ nghi thức */
/** Dáng đứng thẳng (trọng tài, chào, đi vào sân). hF = tay trái, hB = tay phải; w = nửa bề rộng hai chân. */
export const stand = (hF, hB, yaw = 0, lean = 0.03, w = 0.17) => {
  const p = STANCE.slice();
  p.splice(0, 9, 0, 0.985, 0, yaw * 0.4, lean, 0, yaw, lean * 1.5, 0);
  p.splice(9, 18, w, G, 0.03, 0.3, -0.5, 1, 0.2, 0, 1, -w, G, -0.03, -0.3, -0.5, 1, -0.2, 0, 1);
  p.splice(27, 6, ...hF, ...hB);
  p.splice(36, 6, 0.45, -1, -0.35, -0.45, -1, -0.35);
  return p;
};
const HOLD = [0.36, -0.22, 0.2], SIDE = [-0.31, -0.4, 0.03]; // tay trái ôm mũ, tay phải buông
const STRIDE = 1.36;
/** Dáng nghi thức. Đi bộ: chu kỳ tính theo quãng đường nên bàn chân không trượt. */
export function actPose(name, f) {
  const t = Math.min(1, f.t / 0.5), helmetOn = f.helmetOn, left = helmetOn ? [0.31, -0.4, 0.03] : HOLD;
  if (name === 'walk') {
    const ph = ((f.walked / STRIDE) % 1 + 1) % 1, moving = Math.min(1, Math.hypot(f.ux, f.uz) / 0.8), p = stand(left, SIDE.slice(), 0, 0, 0.075);
    for (const [i, o] of [[9, 0], [18, 0.5]]) {
      const u = (ph + o) % 1, h = STRIDE / 4, k = u < 0.5 ? 1 - u * 4 : -1 + 2 * ease((u - 0.5) * 2), up = u < 0.5 ? 0 : Math.sin((u - 0.5) * TURN);
      p[i + 2] = k * h * moving; p[i + 1] = G + (0.09 * up + (u > 0.38 && u < 0.5 ? (u - 0.38) * 0.4 : 0)) * moving;
      p[i + 4] = mix(-0.5, up > 0 ? mix(-1.3, 0.15, (u - 0.5) * 2) : -0.5 - Math.max(0, u - 0.36) * 4, moving);
    }
    const c = Math.cos(ph * TURN) * moving;
    p[1] = 0.985 - (0.008 + 0.02 * Math.cos(ph * TURN * 2)) * moving; // thấp nhất lúc hai chân chạm sàn, cao nhất khi chân trụ thẳng
    p[3] = -0.1 * c; p[6] = 0.12 * c;
    p[32] += 0.24 * c; p[31] += 0.05 * Math.abs(c); if (helmetOn) p[29] -= 0.24 * c;
    return p;
  }
  if (name === 'bow') { // cúi hơn 30 độ, đầu cúi theo (Điều 10, 4.2)
    const p = stand(left, SIDE, 0, 0.02, 0.07), k = ease(t);
    p[2] -= 0.13 * k; p[1] -= 0.012 * k; p[4] = 0.5 * k; p[7] = 0.85 * k;
    return p;
  }
  if (name === 'wave') return stand(left, [-0.3, 0.62 + 0.03 * Math.sin(f.t * 9), 0.1 + 0.06 * Math.sin(f.t * 9)], 0, -0.02, 0.12);
  if (name === 'helmet') return stand([0.13, 0.5, 0.16], [-0.13, 0.5, 0.16], 0, 0.1, 0.13);
  return stand(left, SIDE, 0, 0, 0.07); // nghiêm
}
