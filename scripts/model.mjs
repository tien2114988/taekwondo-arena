// Khớp xương và trọng số da của nhân vật. Lưới dựng trong Blender (scripts/blender) ở thế K: tay buông 50° cho vai và nách biến dạng đẹp khi vào thế thủ.
import { smooth, add, sub, dot, norm } from './sdf.mjs';

/* ---------- khớp: J = T-pose (khớp clip Mixamo), K = thế điêu khắc ---------- */
export const J = {
  Hips: [0, 1.01, 0], Spine: [0, 1.09, 0], Spine1: [0, 1.2, 0], Spine2: [0, 1.32, -0.005], Neck: [0, 1.535, -0.012], Head: [0, 1.598, 0], HeadTop_End: [0, 1.838, 0.01],
};
for (const [s, k] of [['Left', 1], ['Right', -1]]) Object.assign(J, {
  [s + 'Shoulder']: [k * 0.045, 1.49, -0.01], [s + 'Arm']: [k * 0.185, 1.472, -0.005], [s + 'ForeArm']: [k * 0.468, 1.472, -0.005], [s + 'Hand']: [k * 0.724, 1.472, -0.005],
  [s + 'UpLeg']: [k * 0.093, 0.975, 0], [s + 'Leg']: [k * 0.1, 0.527, 0.008], [s + 'Foot']: [k * 0.105, 0.09, -0.015], [s + 'ToeBase']: [k * 0.112, 0.025, 0.1], [s + 'Toe_End']: [k * 0.115, 0.022, 0.17],
});
J.Tail = [0, 0.965, -0.12]; // tà áo sau, xoay quanh mép đai (rig.js tail)
export const K = structuredClone(J);
export const D1 = norm([0.64, -0.77, 0.02]), D2 = norm([0.52, -0.84, 0.16]); // hướng bắp tay, cẳng tay trái
const ARMPIT = norm([D1[1], -D1[0], 0]); // vuông góc bắp tay, chỉ vào sườn
const L1 = 0.283, L2 = 0.256;
const LEGD = norm([0.1, -1, 0]);
{
  const el = add(K.LeftArm, D1, L1), wr = add(el, D2, L2), kn = add(K.LeftUpLeg, LEGD, 0.448), an = add(add(K.LeftUpLeg, LEGD, 0.885), [0, 0, 1], -0.02), dx = an[0] - J.LeftFoot[0], dy = an[1] - J.LeftFoot[1];
  const L = { ForeArm: el, Hand: wr, Leg: add(kn, [0, 0, 1], 0.008), Foot: an, ToeBase: add(J.LeftToeBase, [dx, dy, 0]), Toe_End: add(J.LeftToe_End, [dx, dy, 0]) };
  for (const n in L) { K['Left' + n] = L[n]; K['Right' + n] = [-L[n][0], L[n][1], L[n][2]]; }
}

/* ---------- trọng số da ---------- */
const chain = (v, stops) => { let w = { [stops[0][0]]: 1 }; for (const [b, at, wd] of stops.slice(1)) { const t = smooth(at - wd, at + wd, v); for (const k in w) w[k] *= 1 - t; w[b] = (w[b] || 0) + t; } return w; };
const blend = (a, b, t) => { const o = {}; for (const k in a) o[k] = a[k] * (1 - t); for (const k in b) o[k] = (o[k] || 0) + b[k] * t; return o; };
export const spineW = (y) => chain(y, [['Hips', 0, 1], ['Spine', 1.09, 0.05], ['Spine1', 1.2, 0.05], ['Spine2', 1.31, 0.05], ['Neck', 1.54, 0.025], ['Head', 1.6, 0.025]]);
/** Vị trí dọc theo tay (0 = vai, L1 = khuỷu, L1+L2 = cổ tay), tính theo mặt phân giác ở khuỷu. */
const bis = norm(add(D1, D2)), abs = (p) => [Math.abs(p[0]), p[1], p[2]], S = (p) => (p[0] >= 0 ? 'Left' : 'Right');
export function armW(p) {
  const q = abs(p), s = S(p), e = dot(sub(q, K.LeftForeArm), bis), h = dot(sub(q, K.LeftHand), D2);
  return blend(blend({ [s + 'Arm']: 1 }, { [s + 'ForeArm']: 1 }, smooth(-0.05, 0.05, e)), { [s + 'Hand']: 1 }, smooth(-0.025, 0.015, h));
}
const legW = (p, s) => chain(-p[1], [[s + 'UpLeg', -9, 1], [s + 'Leg', -K.LeftLeg[1], 0.065], [s + 'Foot', -K.LeftFoot[1], 0.025]]);
export const torsoW = (p) => spineW(p[1]);
export function jacketW(p) {
  const q = abs(p), a = sub(q, K.LeftArm), t = dot(a, D1), s = S(p);
  // lệch khỏi trục tay về phía sườn: tay áo < 0.12, sườn áo > 0.17; thiếu bước này thì giơ tay là kéo theo cả sườn áo
  const side = dot(a, ARMPIT), far = 0.1 * smooth(0.3, 0.42, t), sleeve = 1 - smooth(0.07 + 0.05 * smooth(0.12, 0.2, t) + far, 0.19 + far, side);
  let w = torsoW(p);
  if (p[1] > 1.2) w = blend(w, { [s + 'Shoulder']: 1 }, 0.5 * smooth(0.07, 0.16, q[0]) * smooth(1.36, 1.44, p[1]));
  return blend(w, armW(p), smooth(-0.045, 0.085, t) * smooth(0.13, 0.19, q[0]) * sleeve);
}
export function pantsW(p) {
  const l = blend(legW(p, 'Right'), legW(p, 'Left'), smooth(-0.03, 0.03, p[0]));
  return blend(l, torsoW(p), smooth(0.86, 1.03, p[1] + 0.25 * Math.max(0, -p[2] - 0.02)));
}
export const footW = (p) => { const s = S(p); return blend({ [s + 'Foot']: 1 }, { [s + 'ToeBase']: 1 }, smooth(0.08, 0.115, p[2])); };
/** Vạt áo, đuôi đai: trên theo hông, càng xuống càng theo đùi. */
export function skirtW(p) {
  const l = blend({ RightUpLeg: 1 }, { LeftUpLeg: 1 }, smooth(-0.09, 0.09, p[0]));
  return blend({ Hips: 1 }, l, 0.9 * smooth(1.0, 0.84, p[1]));
}
/** Tà áo sau: một tấm phẳng theo khớp Tail, không theo đùi thì chữ mới khỏi méo. */
export const tailW = (p) => blend({ Hips: 1 }, { Tail: 1 }, smooth(1.0, 0.92, p[1]));
