/**
 * Tư thế và đòn đánh. Chuyển động gốc là mocap diễn viên thật (motion.json, xem scripts/bake-motion.mjs),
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
const FPS = 30, TURN = Math.PI * 2;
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
/** Dáng mocap tại giây `t` của clip. */
export function mocap(name, t) {
  const c = MOTION[name], f = Math.min(c.length - 1, Math.max(0, t * FPS)), i = Math.min(c.length - 2, Math.floor(f));
  return lerpPose(c[i], c[i + 1], f - i);
}
const shift = (p, dy, dz) => { const q = p.slice(); q[1] += dy; q[10] += dy; q[19] += dy; q[2] += dz; q[11] += dz; q[20] += dz; return q; };

/* ------------------------------------------------------------------ thế thủ */
// Tay thi đấu taekwondo: tay trước buông ngang hông, tay sau gập trước bụng (video M-54kg Wuxi 2025).
const GUARD = [0.27, -0.2, 0.2, -0.05, -0.1, 0.3, 0.5, -0.3, -0.8, -0.75, -0.55, -0.35];
const setHands = (p, h, k = 1) => { const q = p.slice(); HANDS.forEach((d, i) => { q[d] = mix(q[d], h[i], k); }); return q; };
const G = 0.09; // độ cao cổ chân khi đứng
const S = {
  hip: [-0.02, 0.945, -0.02], hipR: [-0.95, 0.02, 0], ch: [-0.8, 0.06, 0],
  F: [[0.06, G, 0.29], [-0.25, -0.75, 1], [0, 0.1, 1]],
  B: [[-0.09, G + 0.025, -0.33], [-0.9, -0.95, 0.6], [-0.65, 0.1, 0.8]],
  hF: GUARD.slice(0, 3), hB: GUARD.slice(3, 6), st: [0, 1.28, 0.68], eF: GUARD.slice(6, 9), eB: GUARD.slice(9, 12),
};
const pose = (o) => P({ ...S, ...o });
export const STANCE = pose({});

const LOOP = MOTION.fighting_idle, MEAN = LOOP[0].map((_, i) => LOOP.reduce((a, p) => a + p[i], 0) / LOOP.length);
/** Thế thủ sống: thế đứng taekwondo + dao động nhún, lắc người của mocap. `t` giây, `amp` độ mạnh. */
export function idlePose(t, amp = 1) {
  const len = (LOOP.length - 1) / FPS, m = mocap('fighting_idle', ((t % len) + len) % len), q = STANCE.slice();
  for (let i = 0; i < POSE_LEN; i++) if (i < 33) q[i] += (m[i] - MEAN[i]) * amp * (i >= 27 ? 0.45 : 1);
  q[10] = Math.max(G, q[10]); q[19] = Math.max(G, q[19]);
  return q;
}

export const BLOCK = pose({ // khép tay che giáp, thu người
  hip: [-0.02, 0.905, -0.07], hipR: [-0.85, -0.02, 0], ch: [-0.6, 0.08, 0],
  hF: [0.17, -0.02, 0.3], hB: [-0.12, 0.2, 0.27], eF: [0.55, -0.8, 0.1], eB: [-0.55, -0.8, 0.1],
});
/** Trúng đòn: đoạn gập người / bật đầu của mocap, `u` 0..1. */
const HIT = { body: ['body_hit', 0.5, 1.45, 0.72], head: ['head_hit', 0.06, 0.9, 0.24] };
export function hitPose(zone, u) {
  const [clip, a, b, peak] = HIT[zone], k = u < 0.3 ? mix(a, peak, ease(u / 0.3)) : mix(peak, b, (u - 0.3) / 0.7);
  let p = mocap(clip, k);
  if (zone === 'head') { const w = Math.sin(Math.PI * clamp(u * 1.25 + 0.1)); p = shift(p, 0, -0.06 * w); p[7] -= 0.45 * w; p[4] -= 0.12 * w; }
  else p = shift(p, 0, -0.1 * Math.sin(Math.PI * clamp(u * 1.3)));
  return lerpPose(p, STANCE, ease((u - 0.6) / 0.4));
}
/** Lướt lùi / lướt tới một nhịp: hai chân thay nhau rời sàn như mocap, `u` 0..1. */
export function stepPose(back, u) {
  const clip = back ? 'step_backward' : 'step_forward', len = (MOTION[clip].length - 1) / FPS, m = mocap(clip, u * len), a = MOTION[clip][0], q = STANCE.slice();
  const root = (back ? -0.34 : 0.54) * u; // bỏ phần tịnh tiến: logic game tự dời võ sĩ
  for (let i = 0; i < 27; i++) q[i] += (m[i] - a[i] - (i === 2 || i === 11 || i === 20 ? root : 0)) * (i < 3 ? 1 : 1.15);
  const w = Math.sin(Math.PI * u); q[1] += 0.03 * w; q[10] += 0.035 * w; q[19] += 0.035 * w; q[4] += back ? -0.1 * w : 0.1 * w;
  return q;
}

/* ------------------------------------------------------------------ đòn */
/**
 * Mỗi đòn lấy từ một clip: t = [bắt đầu, co gối, chạm, thu gối, đặt chân] (giây trong clip).
 * flip: lật gương để đá chân trước. turn: vòng xoay còn lại khi về thế đứng.
 * toe/knee: hướng mũi chân và gối lúc chạm. path: ép quỹ đạo chân đá [u, x, y, z] (đòn mocap không có sẵn).
 * lean: ngả thân thêm lúc chạm. arms: tay lúc chạm.
 */
const ARMS = { // [tay trước, tay sau, khuỷu…] theo video: tay cùng bên chân đá vung ra sau giữ thăng bằng
  rear: [0.24, -0.05, 0.3, -0.36, -0.2, -0.1, 0.6, -0.5, -0.4, -0.5, 0.1, -0.9],
  front: [0.38, -0.16, 0.08, -0.1, 0.0, 0.31, 0.5, 0, -0.9, -0.7, -0.7, 0],
};
const SRC = {
  dam: { clip: 'jab', t: [0.02, 0.2, 0.42, 0.62, 0.95], punch: 1 },
  tat: { clip: 'mma_kick', t: [0.16, 0.48, 0.68, 0.84, 1.3], lean: -0.1, arms: ['rear', 0.55] },
  tat_mat: { clip: 'roundhouse_kick', t: [0.5, 0.8, 0.95, 1.16, 1.9], lean: -0.06, arms: ['rear', 0.4] },
  cat: { clip: 'mma_kick', flip: 1, t: [0.36, 0.52, 0.68, 0.82, 1.05], lean: -0.12, arms: ['front', 0.75], toe: [-0.35, 0.75, 0.45], knee: [0.3, 1, 0] },
  cat_mat: { clip: 'roundhouse_kick', flip: 1, t: [0.7, 0.82, 0.95, 1.12, 1.45], lean: -0.08, arms: ['front', 0.75] },
  tong: { clip: 'mma_kick', t: [0.16, 0.44, 0.62, 0.84, 1.3], arms: ['rear', 0.6], yaw: 0.35, lean: -0.05, toe: [0, 0.85, 0.5], knee: [0, 1, 0.1], path: [[0.62, -0.08, -0.42, 0.34]] },
  ngang: { clip: 'mma_kick', flip: 1, t: [0.3, 0.5, 0.68, 0.84, 1.1], arms: ['front', 0.8], lean: -0.22, yaw: -1.75, toe: [-1, 0.15, 0.1], knee: [-0.5, 0.8, 0], path: [[0.66, 0.02, -0.18, 0.26]] },
  moc: { clip: 'spinning_back_kick', flip: 1, unturn: -TURN, t: [0.72, 0.83, 0.955, 1.06, 1.3], arms: ['front', 0.6], toe: [0.7, 0.6, 0.2] },
  che: { clip: 'axe_kick', t: [0.14, 0.4, 0.62, 1.2, 1.55], upright: 0.55, yaw: 0.5, arms: ['rear', 0.5], toe: [0, 0.55, 0.85], knee: [0, 1, 0.3], path: [[0.42, -0.16, -0.72, 0.36], [0.74, -0.02, 0.34, 0.5], [0.86, 0, 0.34, 0.62]], down: 1 },
  xoay: { clip: 'spinning_back_kick', t: [0.28, 0.66, 0.8, 1.2, 1.5], turn: 1, yaw: 3.05, lean: 0, back: 1, toe: [0.1, -0.9, 0.35], knee: [0.2, -1, 0], path: [[0.7, 0.02, -0.4, 0.1]] },
  xoay_mat: { clip: 'spinning_back_kick', t: [0.28, 0.8, 0.955, 1.14, 1.5], turn: 1, toe: [0.75, 0.55, 0.2] },
};

/** Dựng sẵn chuỗi dáng của một đòn. Điểm chạm lấy từ config nên hình khớp với va chạm. */
export function buildKeys(m) {
  const c = SRC[m.id], leg = m.leg === 'front' ? 9 : 18, [t0, , tc, , t1] = c.t;
  const raw = (t) => { let p = mocap(c.clip, t); if (c.flip) p = flipPose(p); return c.unturn ? turned(p, c.unturn) : p; };
  const at = raw(tc), start = raw(t0), a = m.ext - 0.03;
  const N = 24, R = 24;
  // dời cả người cho chân đá với tới điểm chạm mà không phải kéo giãn
  const goal = m.leg === 'hand' ? [0, 0, 0] : [0, m.y, a];
  const hipTo = m.leg === 'hand' ? 0 : Math.sqrt(Math.max(0.2, 0.862 ** 2 - (m.y - at[1]) ** 2)); // tầm chân thẳng ở độ cao đó
  const dz = m.leg === 'hand' ? -at[2] + 0.08 : a - hipTo - at[2], dx = -at[0];
  const local = (t) => {
    const s = clamp((t - t0) / (tc - t0)), back = clamp((t - tc) / (t1 - tc)), p = raw(t), k = ease(s) * (1 - ease(back));
    const z = mix(-start[2], dz, ease(s)) * (1 - back) + back * -raw(t1)[2], x = (t < tc ? mix(-start[0], dx, s) : mix(dx, -raw(t1)[0], back));
    const q = shift(p, 0, z); q[0] += x; q[9] += x; q[18] += x;
    if (m.leg !== 'hand') q[28 - leg] = Math.min(q[28 - leg], G + 0.035); // chân trụ không rời sàn
    const w = k * k; // chỉ ép dáng quanh lúc chạm
    if (c.yaw !== undefined) { q[3] = mix(q[3], c.yaw, w); q[6] = mix(q[6], c.yaw * 0.85, w); }
    if (c.back) { q[4] = mix(q[4], -0.4, w); q[7] = mix(q[7], -0.75, w); q[5] = mix(q[5], 0, w); q[8] = mix(q[8], 0, w); }
    if (c.upright) for (const i of [4, 5, 7, 8]) q[i] *= 1 - c.upright * w;
    if (c.lean) { q[4] += c.lean * w; q[7] += c.lean * 1.4 * w; }
    return c.arms ? setHands(q, ARMS[c.arms[0]], c.arms[1] * w) : q;
  };
  const strike = (q, u) => { // u: 0 bắt đầu … 1 chạm; kéo chân đá về quỹ đạo qua điểm chạm
    if (m.leg === 'hand') { q[33] = ease((u - 0.45) / 0.55); q[34] = m.y; q[35] = m.ext; return q; }
    const w = ease((u - 0.55) / 0.45), keys = [...(c.path || []).map(([t, x, y, z]) => [t, x, m.y + y, z]), [1, ...goal]];
    if (c.path) {
      const first = keys[0][0], pts = [[first * 0.45, q[leg], q[leg + 1], q[leg + 2]], ...keys];
      if (u > pts[0][0]) { let i = 0; while (i < pts.length - 2 && u > pts[i + 1][0]) i++; const f = clamp((u - pts[i][0]) / (pts[i + 1][0] - pts[i][0])), s = i === pts.length - 2 ? f : ease(f); for (let d = 0; d < 3; d++) q[leg + d] = mix(pts[i][1 + d], pts[i + 1][1 + d], s); }
    } else for (let d = 0; d < 3; d++) q[leg + d] = mix(q[leg + d], goal[d], w);
    for (let d = 0; d < 3; d++) { if (c.toe) q[leg + 3 + d] = mix(q[leg + 3 + d], c.toe[d], w); if (c.knee) q[leg + 6 + d] = mix(q[leg + 6 + d], c.knee[d], w); }
    return q;
  };
  const s = [], r = [], end = c.turn ? turned(STANCE, at[3] < 0 ? -TURN : TURN) : STANCE;
  for (let i = 0; i <= N; i++) { const u = i / N; s.push(strike(local(mix(t0, tc, u)), u)); }
  const hit = s[N];
  for (let i = 0; i <= R; i++) {
    const u = i / R, q = local(mix(tc, t1, u)), k = 1 - ease(u / 0.4), n = raw(tc);
    if (m.leg === 'hand') { q[33] = 1 - ease(u / 0.5); q[34] = m.y; q[35] = m.ext; } else {
      // độ lệch do ép chân lúc chạm tan dần khi thu chân
      for (let d = 0; d < 9; d++) q[leg + d] += (hit[leg + d] - (d < 3 ? local(tc)[leg + d] : n[leg + d])) * k;
      q[leg + 1] = Math.min(q[leg + 1], m.y); // thu chân, không vung cao hơn điểm chạm
      if (c.down) q[leg + 1] = Math.max(G, mix(hit[leg + 1], G, ease(u / 0.45)));
    }
    r.push(lerpPose(q, end, ease((u - 0.45) / 0.55)));
  }
  return { s, hit, r, end };
}

/** Vị trí điểm chạm trong pose (dùng để rút ngắn khi mục tiêu ở gần). */
export const strikeIndex = (m) => (m.leg === 'hand' ? 33 : m.leg === 'front' ? 9 : 18);

/**
 * Lấy dáng của đòn tại pha hiện tại.
 * @param keys buildKeys(move)  @param from dáng lúc bắt đầu đòn
 * @param ph 'startup'|'active'|'recovery'  @param u tiến độ 0..1 của pha
 */
export function sampleMove(keys, from, ph, u) {
  if (ph === 'active') return keys.hit;
  const l = ph === 'startup' ? keys.s : keys.r, f = clamp(u) * (l.length - 1), i = Math.min(l.length - 2, Math.floor(f)), p = lerpPose(l[i], l[i + 1], f - i);
  return ph === 'startup' ? lerpPose(from, p, ease(u / 0.4), p) : p;
}
