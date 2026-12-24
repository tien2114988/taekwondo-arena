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
/** Xoay hướng (x, z) ở chỉ số `i` quanh trục đứng. */
const aim = (q, i, a) => { const x = q[i], z = q[i + 2], c = Math.cos(a), s = Math.sin(a); q[i] = x * c + z * s; q[i + 2] = z * c - x * s; };
const shift = (p, dx, dy, dz) => { const q = p.slice(); for (const i of [0, 9, 18]) { q[i] += dx; q[i + 1] += dy; q[i + 2] += dz; } return q; };

/* ------------------------------------------------------------------ thế thủ */
// Tay thi đấu taekwondo: tay trước buông ngang hông, tay sau gập trước bụng (video M-54kg Wuxi 2025).
const GUARD = [0.3, -0.05, 0.31, -0.06, -0.03, 0.32, 0.7, -0.6, -0.45, -0.8, -0.55, -0.2];
const setHands = (p, h, k = 1) => { const q = p.slice(); HANDS.forEach((d, i) => { q[d] = mix(q[d], h[i], k); }); return q; };
export const G = 0.09; // độ cao cổ chân khi đứng
const S = {
  hip: [-0.02, 0.94, 0], hipR: [-0.95, 0.03, 0], ch: [-0.85, 0.07, 0],
  F: [[0.06, G, 0.29], [-0.4, -0.72, 1], [-0.25, 0.1, 1]],
  B: [[-0.08, G + 0.015, -0.32], [-0.95, -0.85, 0.5], [-0.75, 0.1, 0.7]],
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

/**
 * Mỗi võ sĩ thủ một kiểu: [hai bàn tay, hai khuỷu] lệch so với thế chung, độ nhún, độ rộng thế chân.
 * 0 chuẩn · 1 buông tay nhử đối thủ · 2 thủ kín hai tay cao · 3 tay trước đưa ra dò
 */
export const STYLES = [
  { h: GUARD, bounce: 1, wide: 0 },
  { h: [0.32, -0.27, 0.1, -0.22, -0.18, 0.26, 0.6, -0.5, -0.8, -0.8, -0.4, -0.5], bounce: 1.35, wide: 0.05 },
  { h: [0.19, 0.13, 0.32, -0.13, 0.1, 0.3, 0.6, -0.8, 0, -0.6, -0.8, 0], bounce: 0.75, wide: -0.03 },
  { h: [0.22, 0.05, 0.42, -0.1, -0.06, 0.31, 0.5, -0.85, 0, -0.8, -0.55, -0.2], bounce: 1.1, wide: 0.02 },
];
/**
 * Bộ chân sống: nhún trên ụ ngón chân theo nhịp, thế thủ riêng, và người đổi dáng theo hướng đi.
 * @param {number} beat pha nhịp 0..1  @param {number} fwd,side vận tốc tới / sang trái (m/s)  @param {number|null} hop pha 0..1 của bước nhảy tới/lùi
 */
export function live(p, style, beat, fwd, side, hop) {
  const s = STYLES[style], b = 0.5 - 0.5 * Math.cos(beat * TURN), k = s.bounce, go = Math.max(-1, Math.min(1, fwd / 1.8)), across = Math.max(-1, Math.min(1, side / 1.5));
  HANDS.forEach((d, i) => { p[d] += s.h[i] - GUARD[i]; });
  p[11] += s.wide * 0.5; p[20] -= s.wide * 0.5;
  p[1] += (b - 0.55) * 0.034 * k;
  for (const i of [9, 18]) { p[i + 1] += 0.03 * b * k; p[i + 4] -= 0.35 * b * k; } // gót nhấc khỏi thảm
  p[28] += (b - 0.5) * 0.03 * k; p[31] += (b - 0.5) * 0.02 * k;
  // tiến: dồn lên chân trước, hạ người, gót sau nhấc. Lùi: trọng tâm về chân sau, mũi chân trước lướt nhẹ. Đi vòng: hông mở theo hướng đi
  p[2] += go * 0.05; p[4] += go * 0.07; p[7] += go * 0.08; p[1] -= Math.abs(go) * 0.015;
  if (go > 0) { p[19] += 0.03 * go; p[22] -= 0.4 * go; } else { p[10] -= 0.02 * go; p[13] += 0.3 * go; }
  p[3] += across * 0.2; p[6] += across * 0.1; p[0] += across * 0.03; p[5] += across * 0.04;
  if (hop !== null) { // nhảy bước: chùng gối, bật lên rồi đáp; tay vung theo
    const u = Math.sin(Math.PI * hop), d = fwd < 0 ? -1 : 1;
    p[1] += 0.045 * u - 0.03 * Math.sin(TURN * hop); p[10] += 0.03 * u; p[19] += 0.03 * u;
    p[29] += 0.08 * u * d; p[32] -= 0.06 * u * d; p[28] -= 0.04 * u;
  }
  return p;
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
 * lean/toe: chỉnh lúc chạm. arms: tay lúc chạm, [dáng, độ mạnh, vào tay sớm từ lúc nhấc gối].
 * pivot: chân trụ xoay thêm (rad) để gót quay về đối thủ, hông mở theo. side: cổ chân đá lệch ngang (m) cho mu bàn chân ôm vào giáp.
 */
const ARMS = { // [tay trước, tay sau, khuỷu…] theo video: tay cùng bên chân đá vung ra sau giữ thăng bằng
  rear: [0.24, -0.05, 0.3, -0.36, -0.2, -0.1, 0.6, -0.5, -0.4, -0.5, 0.1, -0.9],
  front: [0.38, -0.16, 0.08, -0.1, 0.0, 0.31, 0.5, 0, -0.9, -0.7, -0.7, 0],
};
export const SRC = {
  dam: { clip: 'k_dam', t: [0.96, 1.29, 1.7], punch: 1 },
  // mocap là karate (trụ xoay ít, chạm bằng ức bàn chân), chỉnh lại theo dollyo: chạm bằng mu, gót trụ quay về đối thủ
  tat: { clip: 'k_thap', mixWith: ['k_cao', 0.65, 0.3], t: [0.24, 0.655, 1.2], land: 1, arms: ['rear', 0.85, 1], lean: -0.12, pivot: 0.85, side: -0.17, toe: [-0.1, 0.1, 1] },
  tat_mat: { clip: 'k_cao', t: [0.2, 0.65, 1.2], land: 1, arms: ['rear', 0.85, 1], lean: -0.04, pivot: 0.85, side: -0.09, toe: [-0.1, 0.75, 1] },
  nhanh: { clip: 'k_thap', mixWith: ['k_cao', 0.65, 0.3], flip: 1, t: [0.36, 0.655, 1.1], arms: ['front', 0.9, 1], lean: -0.1, pivot: 0.8, side: 0.17, toe: [0.1, 0.1, 1] },
  nhanh_mat: { clip: 'k_cao', flip: 1, t: [0.34, 0.65, 1.1], arms: ['front', 0.9, 1], lean: -0.04, pivot: 0.8, side: 0.09, toe: [0.1, 0.75, 1] },
  ap: { clip: 'k_thap', mixWith: ['k_cao', 0.65, 0.3], t: [0.3, 0.655, 1.2], land: 1, arms: ['rear', 0.85, 1], lean: -0.16, pivot: 0.85, side: -0.17, toe: [-0.1, 0.1, 1] },
  ap_mat: { clip: 'k_cao', t: [0.26, 0.65, 1.2], land: 1, arms: ['rear', 0.85, 1], lean: -0.12, pivot: 0.85, side: -0.09, toe: [-0.1, 0.75, 1] },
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
 * `reach`: chân đá duỗi còn bấy nhiêu mét (hông tự dời theo). Mốc: 0 = thế thủ, 1 = chạm, 2 = hết khung va chạm, 3 = về thế. y, z = điểm chạm; H = đá mặt.
 */
const SUP = [[0.04, G, 0.1], [0.75, -0.72, 0.7], [0.6, 0.1, 0.85]]; // chân trụ, mũi chân mở ra ngoài
const BAL = { hF: [0.25, -0.02, 0.27], hB: [-0.33, -0.17, 0.02], eF: [0.6, -0.6, -0.4], eB: [-0.6, -0.4, -0.7] }; // tay cùng bên chân đá buông xuống giữ thăng bằng
const BACK = [[0.02, G, 0.08], [-0.25, -0.75, -1], [-0.15, 0.1, -1]]; // chân trụ đã quay lưng: mũi chân chỉ ra xa đối thủ
const TUCK = { hF: [0.2, -0.02, 0.25], hB: [-0.2, 0.02, 0.25], eF: [0.7, -0.7, -0.2], eB: [-0.7, -0.7, -0.2] }; // tay thu trước ngực để xoay nhanh
const OPEN = { hF: [0.36, -0.02, 0.2], hB: [-0.4, -0.1, 0.02], eF: [0.7, -0.6, -0.3], eB: [-0.6, -0.4, -0.7] }; // tay mở ra giữ thăng bằng khi chân quét
/** Viết cho CHÂN SAU đá; đòn chân trước thì lật gương. */
const KEYED = {
  // tay chống lên giáp, dồn hông đẩy một cái rồi thu về
  day: () => [
    [0, {}],
    [0.5, { hip: [0, 0.95, -0.03], hipR: [-0.6, 0.02, 0], ch: [-0.2, 0.04, 0], hF: [0.14, 0.04, 0.24], hB: [-0.14, 0.04, 0.24], eF: [0.7, -0.7, -0.2], eB: [-0.7, -0.7, -0.2] }],
    [1, { hip: [0, 0.945, 0.12], hipR: [-0.4, 0.12, 0], ch: [-0.05, 0.2, 0], hF: [0.13, 0.25, 0.42], hB: [-0.13, 0.25, 0.42], eF: [0.6, -0.8, 0], eB: [-0.6, -0.8, 0] }],
    [2, { hip: [0, 0.945, 0.16], hipR: [-0.35, 0.16, 0], ch: [0, 0.24, 0], hF: [0.13, 0.27, 0.5], hB: [-0.13, 0.27, 0.5], eF: [0.6, -0.8, 0], eB: [-0.6, -0.8, 0] }],
    [3, {}],
  ],
  // chẻ: chân vung thẳng lên quá đầu, rồi gót bổ một mạch qua mặt xuống tới sàn, thân gập theo
  che_sau: (y, z) => {
    const hz = z - 0.6;
    return [
      [0, {}],
      [0.3, { hip: [0, 0.965, 0.06], hipR: [-0.3, 0, 0], ch: [-0.2, 0.02, 0], F: SUP, B: [[-0.1, 0.46, 0.16], [0, -0.5, 0.8], [-0.1, 0.5, 1]], ...BAL }],
      [0.52, { hip: [0, 0.985, 0.1], hipR: [0, -0.12, 0], ch: [0, -0.04, 0], F: SUP, B: [[-0.12, 1.3, 0.78], [0, 0.8, 0.5], [-0.1, 1, 0.2]], ...BAL }],
      [0.76, { hip: [0, 1.0, 0.12], hipR: [0.1, -0.2, 0], ch: [0.1, -0.02, 0], F: SUP, B: [[-0.06, 1.83, 0.34], [0, 0.8, -0.5], [-0.1, 0.6, 0.8]], ...BAL }],
      [1, { hip: [0, 0.99, hz], hipR: [0.15, -0.14, 0], ch: [0.12, 0.08, 0], F: SUP, B: [[0, y, z], [0, 0.95, 0.15], [0, 1, 0.3]], ...BAL }],
      [2, { hip: [0, 0.965, hz + 0.03], hipR: [0.2, 0, 0], ch: [0.15, 0.22, 0], F: SUP, B: [[-0.01, 1.08, z + 0.02], [0, 0.7, 0.7], [0, 1, 0.3]], ...BAL }],
      [2.28, { hip: [0, 0.95, hz + 0.02], hipR: [0.35, 0.06, 0], ch: [0.3, 0.2, 0], F: SUP, B: [[-0.03, 0.42, 0.68], [-0.1, 0.1, 1], [-0.05, 0.8, 0.8]] }],
      [2.55, { hip: [0, 0.94, 0.08], hipR: [0.7, 0.03, 0], ch: [0.6, 0.08, 0], F: [[0.06, G, -0.05], [0.6, -0.72, 0.7], [0.6, 0.1, 0.8]], B: [[-0.05, G + 0.01, 0.3], [0.2, -0.65, 1], [0.1, 0.2, 1]] }],
      [3, null],
    ];
  },
  // đạp chân sau: gối kéo lên sát ngực, bàn chân ngửa ra trước, rồi tống thẳng vào giáp, hông đi theo
  dap_sau: (y, z) => {
    const hz = z - 0.8, hit = { hip: [0, 0.97, hz], hipR: [0.2, -0.36, 0], ch: [0.15, -0.34, 0], F: SUP, ...BAL };
    return [
      [0, {}],
      [0.32, { hip: [0, 0.96, 0.05], hipR: [-0.4, 0, 0], ch: [-0.3, 0.02, 0], F: SUP, B: [[-0.1, 0.55, 0.16], [0, -0.3, 0.9], [-0.1, 0.6, 1]], ...BAL }],
      [0.64, { hip: [0, 0.965, 0.1], hipR: [0, -0.14, 0], ch: [0, -0.1, 0], F: SUP, B: [[-0.06, 1.0, 0.4], [0, 0.7, 0.6], [-0.05, 1, 0.4]], ...BAL }],
      [1, { ...hit, B: [[0, y, z], [0, 1, 0.2], [-0.05, 1, 0.1]], reach: 0.873 }],
      [2, { ...hit, B: [[0, y, z + 0.05], [0, 1, 0.2], [-0.05, 1, 0.1]], reach: 0.873 }],
      [2.3, { hip: [0, 0.96, hz], hipR: [0.2, -0.12, 0], ch: [0.2, -0.06, 0], F: SUP, B: [[-0.05, 0.92, 0.52], [0, 0.5, 0.8], [-0.05, 1, 0.4]], ...BAL }],
      [2.6, { hip: [0, 0.95, 0.1], hipR: [0.6, 0, 0], ch: [0.5, 0.04, 0], F: [[0.06, G, -0.05], [0.6, -0.72, 0.7], [0.6, 0.1, 0.8]], B: [[-0.05, 0.22, 0.36], [0.2, -0.4, 1], [0.1, 0.4, 1]] }],
      [3, null],
    ];
  },
  // đạp chân trước (cut kick): đứng nghiêng, gối co lên trước ngực, thân ngả sau, cạnh bàn chân tống thẳng ra
  dap: (y, z) => {
    const hz = z - 0.86, turnOut = [[0.04, G, 0.08], [1, -0.72, 0.2], [0.8, 0.1, 0.6]], hit = { hip: [0, 0.965, hz], hipR: [1.3, -0.5, 0], ch: [1.05, -0.72, 0], F: turnOut, ...BAL };
    return [
      [0, {}],
      [0.36, { hip: [0, 0.96, 0.04], hipR: [0.95, -0.04, 0], ch: [0.85, 0, 0], F: SUP, B: [[-0.05, 0.6, 0.3], [0.4, -0.2, 0.9], [-0.05, 0.8, 0.8]], ...BAL }],
      [0.66, { hip: [0, 0.965, 0.05], hipR: [1.15, -0.28, 0], ch: [0.95, -0.3, 0], F: turnOut, B: [[-0.03, 1.02, 0.4], [0.6, 0.6, 0.5], [0, 1, 0.4]], ...BAL }],
      [1, { ...hit, B: [[0, y, z], [0.65, 0.75, 0.25], [0.1, 1, 0.1]], reach: 0.873 }],
      [2, { ...hit, B: [[0, y, z + 0.05], [0.65, 0.75, 0.25], [0.1, 1, 0.1]], reach: 0.873 }],
      [2.34, { hip: [0, 0.96, hz * 0.5], hipR: [1.15, -0.2, 0], ch: [0.95, -0.18, 0], F: SUP, B: [[-0.03, 0.92, 0.46], [0.5, 0.3, 0.8], [0, 1, 0.4]], ...BAL }],
      [2.66, { hip: [0, 0.955, 0.02], hipR: [1, -0.02, 0], ch: [0.9, 0, 0], F: [[0.06, G, -0.1], [1, -0.72, 0.45], [0.95, 0.1, 0.5]], B: [[-0.05, 0.26, 0.34], [0.4, -0.4, 1], [0.3, 0.4, 1]] }],
      [3, null],
    ];
  },
  // tuýt (dwi chagi): quay lưng, gối chân sau co sát chân trụ, nhìn qua vai rồi tống gót thẳng ra sau; chân đá hạ xuống phía trước
  tuyt: (y, z) => {
    const hz = z - 0.8, hit = { hip: [0.02, 0.965, hz], hipR: [-3.45, -0.62, 0], ch: [-3.6, -0.98, 0], F: BACK, ...TUCK };
    return [
      [0, {}],
      [0.26, { hip: [0.01, 0.93, 0.06], hipR: [-1.9, 0.02, 0], ch: [-2.15, 0.06, 0], F: [[0.04, G, 0.16], [-1, -0.75, 0.1], [-0.9, 0.1, 0.1]], B: [[-0.1, G + 0.05, -0.2], [-0.8, -0.95, -0.2], [-0.8, 0.1, -0.4]], ...TUCK }],
      [0.52, { hip: [0.01, 0.95, 0.08], hipR: [-2.95, -0.06, 0], ch: [-3.2, -0.08, 0], F: BACK, B: [[0.08, 0.5, -0.06], [0.1, -0.95, -0.4], [0.1, 0.3, -1]], ...TUCK }],
      [0.76, { hip: [0.01, 0.965, 0.1], hipR: [-3.25, -0.36, 0], ch: [-3.45, -0.55, 0], F: BACK, B: [[0.08, 0.9, 0.22], [0.05, -1, 0.1], [0.12, 0, -1]], ...TUCK }],
      [1, { ...hit, B: [[0, y, z], [0.1, -1, 0.3], [0.15, -0.7, -0.6]], reach: 0.873 }],
      [2, { ...hit, B: [[0, y, z + 0.05], [0.1, -1, 0.3], [0.15, -0.7, -0.6]], reach: 0.873 }],
      [2.32, { hip: [0, 0.96, hz * 0.7], hipR: [-3.9, -0.3, 0], ch: [-4.1, -0.4, 0], F: BACK, B: [[0.02, 0.8, 0.44], [0.05, -1, 0.3], [0.5, 0.2, -0.6]], ...TUCK }],
      [2.62, { hip: [0, 0.945, 0.05], hipR: [-4.8, -0.03, 0], ch: [-4.95, -0.03, 0], F: [[0.05, G, -0.06], [0.9, -0.75, -0.5], [0.9, 0.1, -0.1]], B: [[-0.02, 0.2, 0.34], [0.5, -0.7, 0.7], [0.6, 0.2, 0.7]] }],
      [3, null],
    ];
  },
  // lái (dwi huryeo chagi): quay như tuýt nhưng chân vung thẳng từ bên hông, gót quét ngang mặt rồi mới móc gối lại
  lai: (y, z) => {
    const hz = z - 0.55, IN = [[0.02, G, 0.36], ...BACK.slice(1)], hit = { hip: [0.03, 0.985, hz], hipR: [-3.95, -0.5, 0.06], ch: [-4.1, -1.1, 0.12], F: IN, ...OPEN };
    return [
      [0, {}],
      [0.24, { hip: [0.01, 0.93, 0.14], hipR: [-1.9, 0.02, 0], ch: [-2.2, 0.08, 0], F: [[0.04, G, 0.38], [-1, -0.75, 0.1], [-0.9, 0.1, 0.1]], B: [[-0.1, G + 0.05, -0.2], [-0.8, -0.95, -0.2], [-0.8, 0.1, -0.4]], ...TUCK }],
      [0.48, { hip: [0.02, 0.955, 0.24], hipR: [-2.9, -0.06, 0], ch: [-3.3, -0.1, 0], F: IN, B: [[0.14, 0.5, -0.1], [0.3, -0.95, -0.3], [0.4, 0.3, -1]], ...TUCK }],
      [0.76, { hip: [0.02, 0.975, 0.28], hipR: [-3.4, -0.34, 0.03], ch: [-3.75, -0.62, 0.05], F: IN, B: [[0.5, 1.2, 0.42], [0.7, 0.3, 0.2], [0.7, 0.4, -0.7]], ...OPEN }],
      [1, { ...hit, B: [[0, y, z], [0.35, 0.8, 0.8], [1, 0.4, -0.2]], reach: 0.868 }],
      [2, { ...hit, hipR: [-4.3, -0.46, 0.06], ch: [-4.45, -1, 0.12], B: [[-0.36, y - 0.08, z - 0.12], [0, 0.7, 0.8], [0.8, 0.6, 0.3]] }],
      [2.3, { hip: [0, 0.965, hz * 0.8], hipR: [-4.8, -0.2, 0], ch: [-4.95, -0.36, 0], F: IN, B: [[-0.3, 0.86, 0.3], [-0.3, -0.5, 0.7], [0.3, 0.6, 0.9]], ...OPEN }],
      [2.62, { hip: [0, 0.945, 0.1], hipR: [-5.15, -0.02, 0], ch: [-5.25, -0.02, 0], F: [[0.05, G, 0.1], [0.9, -0.75, -0.3], [0.9, 0.1, 0.1]], B: [[-0.05, 0.24, 0.32], [0.3, -0.7, 0.9], [0.4, 0.3, 0.9]] }],
      [3, null],
    ];
  },
};
KEYED.che_truoc = KEYED.che_sau;
/** Hông (x, z) phải dời bao nhiêu để chân đá (chân sau) duỗi còn `len` mét: đòn đạp, móc gót chỉ đẹp khi gối thẳng lúc chạm. */
function reachHip(p, len) {
  const [yaw, tz, tx] = [p[3], p[4], p[5]], n = Math.hypot(tx, 1, tz), up = [tx / n, 1 / n, tz / n]; // trục thân sau khi nghiêng, cùng phép xoay với rig.js
  const x = -0.093 * Math.cos(yaw), z = 0.093 * Math.sin(yaw), y = -0.035, k = 1 / (1 + up[1]), d = up[0] * x + up[2] * z;
  const j = [x + up[0] * y - up[0] * d * k, y * up[1] - d, z + up[2] * y - up[2] * d * k];
  const dy = p[19] - p[1] - j[1], dx = p[18] - p[0] - j[0], dz = p[20] - p[2] - j[2], flat = Math.sqrt(Math.max(0.01, len * len - dy * dy)), h = Math.hypot(dx, dz) || 1;
  return [dx * (1 - flat / h) * 0.5, dz * (1 - flat / h)];
}
/** Nối các dáng mốc bằng đường cong. */
function buildKeyed(m) {
  const S0 = m.startup, S1 = S0 + m.active, T = S1 + m.recovery, land = m.leg === 'back', end = land ? turned(flipPose(STANCE), m.spin ? -TURN : 0) : STANCE;
  const time = (u) => (u <= 1 ? u * S0 : u <= 2 ? S0 + (u - 1) * m.active : S1 + (u - 2) * m.recovery);
  const keys = KEYED[m.id](m.y, m.ext - 0.03).map(([u, o]) => {
    if (!o) return [time(u), ...end];
    const p = pose(o), k = o.reach && reachHip(p, o.reach);
    if (k) { p[0] += k[0]; p[2] += k[1]; }
    return [time(u), ...(u && m.leg === 'front' ? flipPose(p) : p)];
  });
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
    const tuck = hop / 0.17;
    b[1] += hop; b[10] += hop * (1 - hit); b[19] += hop + 0.2 * tuck; b[20] -= 0.12 * tuck; b[22] -= 1.2 * tuck; // đang bay: chân kia co lại, mũi chân buông xuống
    if (k >= 1) return b;
    const a = pose({}); for (let d = 0; d < POSE_LEN; d++) a[d] = warpFree(wind, d + 1, Math.min(t, wind.at(-1)[0]));
    return lerpPose(a, b, k);
  };
  const n = Math.ceil(T * RATE);
  return { list: Array.from({ length: n + 1 }, (_, i) => at((i / n) * T)), n, T, S0, S1, end: turned(STANCE, -TURN), land: false };
}

/** Dựng sẵn cả đòn thành dãy dáng 120 khung/giây. Điểm chạm lấy từ config nên hình khớp với va chạm. */
export function buildKeys(m) {
  if (KEYED[m.id]) return buildKeyed(m);
  if (/^xoay/.test(m.id)) return buildDolgae(m);
  const c = SRC[m.id] || SRC[m.id.replace('_mat', '')], hand = m.leg === 'hand', leg = m.leg === 'front' ? 9 : 18, sup = 27 - leg, [t0, tc, t1] = c.t;
  const S0 = m.startup, S1 = S0 + m.active, T = S1 + m.recovery, clock = warp([[0, t0], [S0, tc], [S1, tc + 0.045], [T, t1]]);
  const raw = (t) => {
    let p = mocap(c.clip, t);
    if (c.mixWith) p = lerpPose(p, mocap(c.mixWith[0], t - tc + c.mixWith[1]), c.mixWith[2]);
    if (c.flip) p = flipPose(p);
    return p;
  };
  const a = raw(t0), b = raw(tc), z = raw(t1), end = c.land ? flipPose(STANCE) : STANCE;
  const goal = hand ? null : [c.side || 0, m.y, m.ext - 0.03];
  // hông đứng ở chỗ chân đá duỗi tự nhiên vừa tới điểm chạm
  const reach = hand ? 0 : Math.min(Math.sqrt(LEG ** 2 - Math.min(0.6, (m.y - b[1]) ** 2)), Math.max(0.74, b[leg + 2] - b[2]) + 0.06);
  const off = (p, to) => [to[0] - p[0], to[2] - p[2]], oa = off(a, STANCE), ob = off(b, hand ? [0, 0, 0.1] : [0, 0, goal[2] - reach]), oz = off(z, end);
  const at = (t) => {
    const up = ease(t / S0), dn = ease((t - S1) / (T - S1)), w = ease((t - S0 * 0.4) / (S0 * 0.6)) * (1 - ease((t - S1) / ((T - S1) * 0.45)));
    let q = raw(clock(t));
    q = shift(q, mix(mix(oa[0], ob[0], up), oz[0], dn), 0, mix(mix(oa[1], ob[1], up), oz[1], dn));
    if (c.lean) { q[4] += c.lean * w; q[7] += c.lean * 1.4 * w; }
    if (c.arms) q = setHands(q, ARMS[c.arms[0]], c.arms[1] * (c.arms[2] ? ease(t / (S0 * 0.45)) * (1 - dn) : w));
    if (c.pivot) {
      const a = c.pivot * (c.flip ? -1 : 1) * ease((t - S0 * 0.2) / (S0 * 0.7)) * (1 - dn);
      aim(q, sup + 3, a); aim(q, sup + 6, a * 0.7); q[3] += a * 0.25;
    }
    if (hand) { const k = ease((t - S0 * 0.4) / (S0 * 0.6)) * (1 - ease((t - S1) / (m.recovery * 0.6))); q[33] = k; q[34] = m.y; q[35] = m.ext; }
    else {
      q[sup + 1] = Math.min(q[sup + 1], G + 0.03); // chân trụ không rời sàn
      for (let d = 0; d < 3; d++) {
        q[leg + d] += (goal[d] - b[leg + d] - (d === 1 ? 0 : ob[d >> 1])) * w;
        if (c.toe) q[leg + 3 + d] = mix(q[leg + 3 + d], c.toe[d], w);
      }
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
/** Bất tỉnh: dựng như đang đứng thả lỏng, fighter.js ngả cả người ra nằm ngửa. */
export const LIMP = (() => {
  const p = stand([0.46, -0.42, -0.06], [-0.4, -0.45, -0.04], 0.12, -0.02, 0.2);
  p[1] = 0.95; p[8] = 0.12;
  p.splice(9, 9, 0.24, G + 0.03, 0.1, 0.6, -0.35, 0.8, 0.5, 0, 1); // một chân hơi co, mũi chân đổ ra ngoài
  p.splice(18, 6, -0.21, G, -0.02, -0.7, -0.35, 0.7);
  return p;
})();
const HOLD = [0.36, -0.22, 0.2], SIDE = [-0.29, -0.44, 0.03]; // tay trái ôm mũ, tay phải buông
const upright = (left, w = 0.045) => { const p = stand(left, SIDE.slice(), 0, 0, w); p[11] = p[20] = 0; p[12] = 0.16; p[21] = -0.16; return p; }; // hai chân ngang nhau, gót sát
/* Bước đi theo số đo dáng đi người thật: chân chạm sàn 60% chu kỳ, chạm bằng gót, rời sàn bằng mũi chân. */
const STRIDE = 1.3, DOWN = 0.6, REACH = 0.3, BALL = 0.13, RISE = G - 0.027; // BALL, RISE: ụ ngón chân nằm trước và dưới cổ chân
/** Bàn chân tại pha u (0 = gót chạm sàn): [z cổ chân, y cổ chân, z mũi chân, y mũi chân]. */
export function footfall(u) {
  const heel = 0.95, roll = (a) => [-BALL * Math.cos(a) + RISE * Math.sin(a), BALL * Math.sin(a) + RISE * Math.cos(a)]; // cổ chân so với ụ ngón khi gót nhấc góc a
  if (u < DOWN) {
    const ball = REACH + BALL - STRIDE * u, a = heel * clamp((u - 0.36) / (DOWN - 0.36)) ** 1.6, up = 0.33 * (1 - ease(u / 0.1)), [z, y] = roll(a - up);
    return up ? [REACH - STRIDE * u, G + 0.012 * up, BALL * Math.cos(up) + RISE * Math.sin(up), BALL * Math.sin(up) - RISE * Math.cos(up)] : [ball + z, 0.027 + y, -z, -y];
  }
  const w = (u - DOWN) / (1 - DOWN), [z0, y0] = roll(heel), from = REACH + BALL - STRIDE * DOWN + z0, v = -STRIDE * (1 - DOWN), w2 = w * w, w3 = w2 * w;
  const a = mix(heel, -0.33, ease(w * 1.25)), [z, y] = roll(a);
  return [from * (2 * w3 - 3 * w2 + 1) + v * 0.4 * (w3 - 2 * w2 + w) + REACH * (3 * w2 - 2 * w3) + v * (w3 - w2), mix(0.027 + y0, G, ease(w)) + 0.035 * Math.sin(Math.PI * w), -z, -y];
}
/** Dáng nghi thức. Đi bộ: chu kỳ tính theo quãng đường nên bàn chân không trượt. */
export function actPose(name, f) {
  const helmetOn = f.helmetOn, left = helmetOn ? [0.29, -0.44, 0.03] : HOLD;
  if (name === 'walk') {
    const ph = ((f.walked / STRIDE) % 1 + 1) % 1, moving = Math.min(1, Math.hypot(f.ux, f.uz) / 0.8), p = upright(left, 0.05), still = p.slice();
    for (const [i, o] of [[9, 0], [18, 0.5]]) { const [z, y, tz, ty] = footfall((ph + o) % 1); p[i + 1] = y; p[i + 2] = z; p[i + 3] *= BALL; p[i + 4] = ty; p[i + 5] = tz; }
    const c = Math.cos(ph * TURN), s = Math.sin(ph * TURN); // c = 1: chân trái đưa trước; s = 1: đứng trụ chân trái
    p[0] = 0.022 * s; p[1] = 0.955 - 0.02 * Math.cos((ph - 0.05) * TURN * 2); // thấp nhất khi hai chân cùng chạm sàn, cao nhất khi chân trụ thẳng; người dồn sang chân trụ
    p[3] = -0.13 * c; p[4] = 0.03; p[5] = 0.035 * s; p[6] = 0.1 * c; p[7] = 0.045; p[8] = -0.02 * s;
    const swing = (k, d) => { p[k + 2] += 0.03 + 0.2 * d; p[k + 1] += 0.03 + 0.05 * Math.max(0, d); }; // tay vung ngược chân, ra trước thì gập khuỷu
    swing(30, c); if (helmetOn) swing(27, -c); else p[28] += 0.008 * Math.cos((ph - 0.05) * TURN * 2);
    return lerpPose(still, p, moving);
  }
  if (name === 'bow') { // gập từ hông chừng 45 độ, lưng thẳng, gối thẳng, tay buông dọc đùi; xuống nhanh, dừng một nhịp rồi mới lên
    const p = upright(left), k = ease(f.t / 0.55);
    p[1] -= 0.015 * k; p[2] -= 0.17 * k; p[4] = 0.75 * k; p[7] = 0.98 * k;
    p[32] += 0.2 * k; if (helmetOn) p[29] += 0.2 * k;
    return p;
  }
  if (name === 'wave') return stand(left, [-0.3, 0.62 + 0.03 * Math.sin(f.t * 9), 0.1 + 0.06 * Math.sin(f.t * 9)], 0, -0.02, 0.12);
  if (name === 'helmet') return stand([0.13, 0.5, 0.16], [-0.13, 0.5, 0.16], 0, 0.1, 0.13);
  return upright(left); // nghiêm
}
