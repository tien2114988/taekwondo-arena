// Hình khối nhân vật (võ sĩ và trọng tài), điêu khắc hoàn toàn bằng code.
// Dựng ở thế tay buông 50° cho vai và nách biến dạng đẹp khi vào thế thủ.
import { U, I, not, mirrorX, sph, ell, cone, box, plane, smin, smax, smooth, mix, clamp, add, sub, dot, len, norm, cross, noise } from './sdf.mjs';

/* ---------- khớp: J = T-pose (khớp clip Mixamo), K = thế điêu khắc ---------- */
export const J = {
  Hips: [0, 1.01, 0], Spine: [0, 1.09, 0], Spine1: [0, 1.2, 0], Spine2: [0, 1.32, -0.005], Neck: [0, 1.535, -0.012], Head: [0, 1.598, 0], HeadTop_End: [0, 1.838, 0.01],
};
for (const [s, k] of [['Left', 1], ['Right', -1]]) Object.assign(J, {
  [s + 'Shoulder']: [k * 0.045, 1.49, -0.01], [s + 'Arm']: [k * 0.185, 1.472, -0.005], [s + 'ForeArm']: [k * 0.468, 1.472, -0.005], [s + 'Hand']: [k * 0.724, 1.472, -0.005],
  [s + 'UpLeg']: [k * 0.093, 0.975, 0], [s + 'Leg']: [k * 0.1, 0.527, 0.008], [s + 'Foot']: [k * 0.105, 0.09, -0.015], [s + 'ToeBase']: [k * 0.112, 0.025, 0.1], [s + 'Toe_End']: [k * 0.115, 0.022, 0.17],
});
export const K = structuredClone(J);
export const D1 = norm([0.64, -0.77, 0.02]), D2 = norm([0.52, -0.84, 0.16]); // hướng bắp tay, cẳng tay trái
const L1 = 0.283, L2 = 0.256;
const LEGD = norm([0.1, -1, 0]);
{
  const el = add(K.LeftArm, D1, L1), wr = add(el, D2, L2), kn = add(K.LeftUpLeg, LEGD, 0.448), an = add(add(K.LeftUpLeg, LEGD, 0.885), [0, 0, 1], -0.02), dx = an[0] - J.LeftFoot[0], dy = an[1] - J.LeftFoot[1];
  const L = { ForeArm: el, Hand: wr, Leg: add(kn, [0, 0, 1], 0.008), Foot: an, ToeBase: add(J.LeftToeBase, [dx, dy, 0]), Toe_End: add(J.LeftToe_End, [dx, dy, 0]) };
  for (const n in L) { K['Left' + n] = L[n]; K['Right' + n] = [-L[n][0], L[n][1], L[n][2]]; }
}
const SOLE = K.LeftFoot[1] - 0.09; // mặt sàn trong thế điêu khắc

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
  const q = abs(p), t = dot(sub(q, K.LeftArm), D1), s = S(p);
  let w = torsoW(p);
  if (p[1] > 1.2) w = blend(w, { [s + 'Shoulder']: 1 }, 0.5 * smooth(0.07, 0.16, q[0]) * smooth(1.36, 1.44, p[1]));
  return blend(w, armW(p), smooth(-0.045, 0.085, t) * smooth(0.13, 0.19, q[0]));
}
export function pantsW(p) {
  const l = blend(legW(p, 'Right'), legW(p, 'Left'), smooth(-0.03, 0.03, p[0]));
  return blend(l, torsoW(p), smooth(0.86, 1.03, p[1] + 0.25 * Math.max(0, -p[2] - 0.02)));
}
export const footW = (p) => { const s = S(p); return blend({ [s + 'Foot']: 1 }, { [s + 'ToeBase']: 1 }, smooth(0.08, 0.115, p[2])); };
/** Vạt áo, đuôi đai: nửa theo hông, nửa theo đùi. */
export function skirtW(p) {
  const l = blend({ RightUpLeg: 1 }, { LeftUpLeg: 1 }, smooth(-0.09, 0.09, p[0]));
  return blend({ Hips: 1 }, l, 0.72 * smooth(1.0, 0.78, p[1]));
}
const rigid = (b) => () => ({ [b]: 1 });
const sided = (b) => (p) => ({ [S(p) + b]: 1 });

/* ---------- vải ---------- */
const { abs: A } = Math;
/** Nếp vải: gờ nhiễu kéo dài ngang trục; `k` = biên độ. */
const fold = (p, along, around, k) => { const n = 1 - A(noise(p[0] * around + p[1] * 3, p[1] * along + p[0] * 5, p[2] * around)); return k * (n * n - 0.45); };
const near = (v, at, w) => Math.exp(-(((v - at) / w) ** 2));

/* ---------- thân ---------- */
const trunk0 = U(0.09,
  ell([0, 1.35, 0], [0.163, 0.2, 0.112]), ell([0, 1.16, 0.002], [0.138, 0.19, 0.1]), mirrorX(cone([0, 1.475, -0.012], [0.155, 1.468, -0.008], 0.07, 0.066)), ell([0, 1.0, 0], [0.155, 0.12, 0.118]));
const sleeve0 = mirrorX(U(0.03, cone(K.LeftArm, K.LeftForeArm, 0.06, 0.05), cone(K.LeftForeArm, add(K.LeftHand, D2, -0.012), 0.05, 0.05)));
const wristCut = mirrorX(plane(D2, dot(add(K.LeftHand, D2, -0.028), norm(D2))));
const vneck = (p) => { const y = p[1]; return p[2] < -0.03 ? smax(1.525 - y, -9, 0.01) : A(p[0]) - Math.max(0.0, (y - 1.375) * 0.58) - 0.004; }; // âm = trong cổ chữ V
const neckHole = (p) => smax(vneck(p), 1.38 - p[1], 0.01);
const trunk = trunk0;
const jacketRaw = U(0.055, trunk, sleeve0);
export const jacket = (p) => {
  const q = abs(p), t = dot(sub(q, K.LeftArm), D1), e = dot(sub(q, K.LeftForeArm), bis);
  const arm = smooth(0, 0.08, t), k = 0.007 * arm * (0.35 + 1.3 * near(e, 0, 0.07) + 0.9 * near(e, 0.2, 0.06)) + 0.004 * (1 - arm);
  let d = jacketRaw(p) - fold(p, 13, 13, k);
  d = smax(d, wristCut(p), 0.006);
  return smax(d, -Math.max(neckHole(p), -trunk(p) - 0.014), 0.004);
};
const lapel = (p) => { const s = trunk(p) - 0.004, e = p[2] < -0.02 ? A(p[1] - 1.525) : A(vneck(p) - 0.011) * 0.93; return Math.max(smax(A(s) - 0.0065, e - 0.0135, 0.004), 1.355 - p[1]); };

/* ---------- quần ---------- */
const hem = SOLE + 0.07;
const leg0 = mirrorX(U(0.05, cone(add(K.LeftUpLeg, [0, 0.02, -0.006]), add(K.LeftLeg, [0, 0.03, 0]), 0.096, 0.071), cone(add(K.LeftLeg, [0, 0.03, 0]), add(K.LeftFoot, [0, 0.03, 0.01]), 0.071, 0.081)));
export const pants = (p) => {
  const y = p[1], k = 0.0075 * (0.3 + 1.2 * near(y, K.LeftLeg[1], 0.08) + 1.3 * near(y, hem + 0.05, 0.06) + 0.8 * near(y, 0.9, 0.05));
  let d = smin(leg0(p), smax(ell([0, 0.985, -0.008], [0.152, 0.125, 0.122])(p), y - 1.05, 0.02), 0.06) - fold(p, 11, 13, k);
  return smax(d, hem - y, 0.012);
};

/* ---------- vạt áo ---------- */
const oval = (a, b) => (p) => { const r = Math.hypot(p[0] / a, p[2] / b); return (r - 1) * Math.min(a, b) * 1.08; };
const skirtS = (p) => { const u = clamp((1.05 - p[1]) / 0.27), v = Math.sqrt(clamp((0.988 - p[1]) / 0.2)), th = Math.atan2(p[0], p[2]); return oval(mix(0.172, 0.252, v), mix(0.142, 0.216, v))(p) - u * (0.007 * Math.sin(th * 8 + 1) + 0.005 * Math.sin(th * 13)); };
const skirt = (p) => { const u = clamp((1.05 - p[1]) / 0.27); let d = smax(skirtS(p), A(p[1] - 0.915) - 0.137, 0.003); return smax(d, 0.004 + 0.045 * smooth(0.25, 1, u) - A(p[2] + 0.01) + (A(p[0]) > 0.1 ? 0 : -1), 0.006); };

/* ---------- đai đen ---------- */
const beltY = 1.012, beltS = (p) => oval(0.189, 0.159)(p);
const belt = U(0, (p) => smax(A(beltS(p)) - 0.007, A(p[1] - beltY) - 0.02, 0.005), box([0.004, beltY - 0.002, 0.172], [0.026, 0.02, 0.014], 0.01));
const tail = (x0, x1, l) => { const a = [x0, beltY - 0.012, 0.19], b = [x1, beltY - l, 0.24], v = norm(sub(a, b)), u = norm(cross(v, [0, 0, 1])); return box([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], [0.019, l / 2, 0.0055], 0.005, [u, v, cross(u, v)]); };
const beltTails = U(0, tail(0.012, 0.055, 0.25), tail(-0.008, -0.04, 0.21));

/* ---------- giáp thân (hogu) ---------- */
const barrel = (p) => {
  const y = p[1], a = mix(0.166, 0.173, smooth(1.05, 1.4, y)), b = mix(0.136, 0.133, smooth(1.1, 1.4, y)) + 0.007 * near(y, 1.2, 0.1);
  const r = ((A(p[0]) / a) ** 2.5 + (A(p[2]) / b) ** 2.5) ** (1 / 2.5);
  return (r - 1) * b * 1.05;
};
const cutArm = mirrorX(cone([0.2, 1.47, -0.005], [0.27, 1.36, -0.005], 0.093, 0.1));
const hoguCut = (p) => { // âm = phần được giáp che
  const [x, y, z] = p, f = z > 0;
  const top = f ? y - (1.445 - 0.055 * near(x, 0, 0.075)) : y - 1.44;
  const bottom = (f ? 1.03 + 1.3 * x * x : 1.06 + 0.4 * x * x) - y;
  let d = smax(top, bottom, 0.03);
  d = smax(d, -cutArm(p), 0.03);
  return f ? d : smax(d, 0.038 - A(x), 0.02);
};
const strapS = (p) => trunk(p) - 0.018;
const strapCut = (p) => smax(A(A(p[0]) - 0.1 - 0.02 * smooth(1.5, 1.4, p[1])) - 0.036, 1.4 - p[1], 0.02);
const quilt = (p) => { const y = p[1], g = (v) => Math.exp(-((v / 0.006) ** 2)); return p[2] > -0.05 ? 0.006 * Math.max(g(y - 1.335), g(y - 1.125), g(A(p[0]) - 0.112 + 0.25 * (y - 1.23)) * smooth(1.11, 1.13, y) * smooth(1.35, 1.33, y)) : 0.004 * g(((y * 14) % 1) / 14 - 0.03); };
export const hogu = (p) => smin(smax(A(barrel(p) - 0.014) - 0.016 + quilt(p), hoguCut(p), 0.022), smax(A(strapS(p)) - 0.013, strapCut(p), 0.014), 0.025);
const pipe = (f, g, r) => (p) => Math.hypot(f(p), g(p)) - r;
const hoguPipe = U(0.004, pipe((p) => barrel(p) - 0.018, hoguCut, 0.0085));
const laces = (p) => {
  if (p[2] > 0) return 1;
  let d = 1; const s = A(barrel(p) - 0.02);
  for (let i = 0; i < 4; i++) { const y = 1.12 + i * 0.078; for (const k of [1, -1]) d = Math.min(d, A((p[1] - y) - k * p[0] * 0.75) * 0.8); }
  return Math.max(smax(Math.hypot(s, d) - 0.0062, A(p[0]) - 0.062, 0.004), A(p[1] - 1.24) - 0.17);
};
const chestDots = (p) => { // chấm cảm biến trắng trên giáp
  const [x, y, z] = p; if (z < 0) return 1;
  const s = A(barrel(p) - 0.031) - 0.0022, c = 0.026; let d = 1;
  for (let r = 0; r < 4; r++) for (let i = -3; i <= 3; i++) { const cx = (i + (r % 2) / 2) * c, cy = 1.2 - r * c * 0.87; if (A(cx) + r * 0.012 < 0.085) d = Math.min(d, Math.hypot(x - cx, y - cy) - 0.0075); }
  d = Math.min(d, A(Math.hypot(x, y - 1.275) - 0.03) - 0.005, Math.max(A(x) - 0.004, A(y - 1.275) - 0.016));
  return smax(s, d, 0.002);
};

/* ---------- đầu ---------- */
const skull = U(0.035, ell([0, 1.758, -0.008], [0.077, 0.098, 0.097]), ell([0, 1.69, 0.024], [0.06, 0.07, 0.069]), ell([0, 1.644, 0.064], [0.03, 0.022, 0.024]));
export const head = (p) => {
  const q = abs(p); let d = skull(p);
  d = smin(d, cone([0, 1.746, 0.083], [0, 1.756, 0.08], 0.012)(p), 0.02);
  d = smin(d, cone([0.012, 1.756, 0.082], [0.048, 1.757, 0.066], 0.0095, 0.008)(q), 0.016);   // gờ mày
  d = smin(d, cone([0.05, 1.708, 0.05], [0.036, 1.7, 0.066], 0.014)(q), 0.03);                 // gò má
  d = smax(d, -sph([0.031, 1.732, 0.098], 0.0165)(q), 0.012);                                  // hốc mắt
  d = smin(d, cone([0, 1.742, 0.087], [0, 1.7, 0.108], 0.0068, 0.0095)(p), 0.012);              // sống mũi
  d = smin(d, sph([0.0095, 1.697, 0.099], 0.0068)(q), 0.008);
  d = smin(d, ell([0, 1.671, 0.0885], [0.021, 0.0058, 0.0075])(p), 0.008);                      // môi trên
  d = smin(d, ell([0, 1.661, 0.0865], [0.018, 0.0062, 0.0075])(p), 0.008);
  d = smax(d, -(ell([0, 1.6665, 0.0965], [0.024, 0.0016, 0.012])(p)), 0.004);
  return smin(d, cone([0, 1.5, -0.014], [0, 1.66, -0.012], 0.06, 0.056)(p), 0.035);
};

const helmS = ell([0, 1.758, -0.004], [0.106, 0.116, 0.124]);
const faceCut = (p) => p[2] < -0.02 ? 1 : ((A(p[0]) / 0.0675) ** 3.2 + (A(p[1] - 1.69) / 0.094) ** 3.2) ** (1 / 3.2) * 0.075 - 0.075;
const helmBottom = (p) => 1.668 + 0.02 * smooth(0, 0.1, p[2]) - 0.028 * smooth(-0.02, -0.1, p[2]) - p[1];
const pads = (p) => { const [x, y, z] = p, g = (v, w = 0.006) => Math.exp(-((v / w) ** 2)); return 0.006 * Math.max(g(A(x) - 0.042 - 0.1 * (1.86 - y)) * smooth(1.79, 1.81, y), g(y - 1.8 + 0.12 * z), g(z + 0.045) * smooth(1.8, 1.79, y) * smooth(0.06, 0.09, A(x))); };
const cheek = mirrorX(ell([0.089, 1.69, 0.022], [0.021, 0.046, 0.043]));
export const helmet = (p) => {
  let d = smin(helmS(p) + pads(p), cheek(p), 0.025);
  d = smin(d, cone([-0.04, 1.803, 0.098], [0.04, 1.803, 0.098], 0.0165)(p), 0.02);
  d = smax(d, helmBottom(p), 0.022); d = smax(d, -faceCut(p), 0.014);
  d = smax(d, -ell([0, 1.75, -0.002], [0.09, 0.1, 0.108])(p), 0.01);
  d = smax(d, -mirrorX(sph([0.128, 1.722, -0.005], 0.021))(p), 0.007);
  for (const x of [-0.018, 0.018]) d = smax(d, -cone([x, 1.9, 0.045], [x, 1.86, -0.03], 0.0055)(p), 0.004);
  return d;
};
const earDark = mirrorX(sph([0.1, 1.722, -0.005], 0.014));
const strap = mirrorX(U(0, cone([0.081, 1.69, 0.012], [0.056, 1.632, 0.05], 0.0075), cone([0.056, 1.632, 0.05], [0, 1.615, 0.072], 0.0075)));

/* ---------- bàn tay: u = dọc cẳng tay, w = về lòng bàn tay (vào thân), t = phía ngón cái ---------- */
const hu = D2, ht = norm(sub([0, 0, 1], hu.map((v) => v * hu[2]))), hw = norm(cross(ht, hu)), H = K.LeftHand;
const hp = (u, t, w) => add(add(add(H, hu, u), ht, t), hw, w), flip = dot(hw, [-1, 0, 0]) > 0 ? 1 : -1;
const hq = (u, t, w) => hp(u, t, w * flip);
const gloveBand = mirrorX((p) => { const h = dot(sub(p, H), hu); return smax(A(U(0.014, cone(hq(-0.03, 0, 0), hq(0.012, 0, 0), 0.031, 0.028))(p) - 0.002) - 0.004, A(h - 0.004) - 0.011, 0.003); });

/* ---------- bàn chân ---------- */
const F = K.LeftFoot, fp = (x, y, z) => [F[0] + x, SOLE + y, z];
const foot0 = mirrorX(U(0.035, sph(fp(0, 0.036, -0.045), 0.035), cone(fp(0, 0.1, -0.018), fp(0, 0.17, -0.014), 0.04, 0.045), cone(fp(0, 0.07, 0), fp(0.004, 0.034, 0.085), 0.038, 0.029), ell(fp(0.006, 0.026, 0.1), [0.046, 0.027, 0.045])));
const sole = (p) => SOLE + 0.002 - p[1];
const sock = (p) => smax(smax(foot0(p) - 0.003, sole(p), 0.01), p[2] - 0.118 - 0.02 * noise(1, 1, 1), 0.006);
const shin = mirrorX(I(0.006, U(0, cone(add(F, [0, 0.01, 0.006]), add(F, [0, 0.1, 0.008]), 0.05, 0.056)), plane([0, -1, 0], -(SOLE + 0.076))));
const shoe = (p) => smax(smin(mirrorX(U(0.03, sph(fp(0, 0.042, -0.048), 0.042), cone(fp(0, 0.075, -0.01), fp(0.004, 0.04, 0.1), 0.045, 0.036), ell(fp(0.005, 0.034, 0.135), [0.045, 0.032, 0.06])))(p), 1, 0.01), sole(p), 0.008);

/* ---------- trọng tài: áo sơ mi, cà vạt ---------- */
const shirt = (p) => { const q = abs(p), e = dot(sub(q, K.LeftForeArm), bis); let d = U(0.05, trunk, mirrorX(U(0.02, cone(K.LeftArm, K.LeftForeArm, 0.066, 0.052), cone(K.LeftForeArm, K.LeftHand, 0.052, 0.041))))(p) - fold(p, 12, 12, 0.002 + 0.005 * near(e, 0, 0.07)); d = smax(d, mirrorX(plane(D2, dot(add(K.LeftHand, D2, 0.002), D2)))(p), 0.005); return smax(d, 1.0 - p[1], 0.004); };
const collar = (p) => { const r = Math.hypot(p[0], (p[2] + 0.004) * 0.95); return smax(A(r - 0.068 - 0.12 * (1.555 - p[1])) - 0.005, A(p[1] - 1.535) - 0.024 + 0.012 * near(p[0], 0, 0.03), 0.003); };
const tie = (p) => p[2] < 0 ? 1 : Math.max(smax(A(trunk(p) - 0.009) - 0.0055, A(p[0]) - mix(0.03, 0.016, smooth(1.08, 1.5, p[1])), 0.004), 1.06 - p[1], p[1] - 1.52);
const trousers = (p) => { const y = p[1]; return smax(smin(mirrorX(U(0.04, cone(add(K.LeftUpLeg, [0, 0.02, 0]), K.LeftLeg, 0.094, 0.068), cone(K.LeftLeg, add(F, [0, -0.02, 0.01]), 0.068, 0.056)))(p), smax(ell([0, 0.985, 0], [0.153, 0.13, 0.121])(p), y - 1.035, 0.01), 0.05) - fold(p, 10, 12, 0.002 + 0.003 * near(y, K.LeftLeg[1], 0.07)), SOLE + 0.045 - y, 0.004); };
const refBelt = (p) => smax(A(trunk(p) - 0.006) - 0.006, A(p[1] - 1.025) - 0.016, 0.004);

/* ---------- danh sách mảnh ---------- */
const LOW = 0.022, low = (f) => (p) => f([p[0], p[1] + LOW, p[2]]); // các khối đầu được vẽ cao hơn cổ 2,2 cm
const HZ = 0.012, helm = (f) => (p) => f([p[0], p[1] + LOW, p[2] - HZ]); // mũ ôm theo đầu người thật
const underHogu = (p) => barrel(p) < 0.012 && hoguCut(p) < -0.028;
const C = { white: [0.93, 0.93, 0.95], sock: [0.9, 0.9, 0.92], skin: [0.79, 0.55, 0.41], lip: [0.66, 0.36, 0.3], black: [0.03, 0.03, 0.035], hair: [0.035, 0.028, 0.025], eye: [0.95, 0.94, 0.92], iris: [0.05, 0.03, 0.02], side: [1, 1, 1], tie: [0.5, 0.03, 0.05], shirt: [0.86, 0.89, 0.95], navy: [0.035, 0.045, 0.075] };
const xs = (x, y0, y1, z0, z1) => [[-x, y0, z0], [x, y1, z1]];
const armBox = xs(0.62, 0.9, 1.6, -0.2, 0.25), headBox = xs(0.13, 1.42, 1.87, -0.16, 0.15), legBox = xs(0.31, SOLE + 0.05, 1.08, -0.17, 0.17), trunkBox = xs(0.25, 0.96, 1.58, -0.21, 0.22);
const footBox = xs(0.3, SOLE - 0.02, SOLE + 0.19, -0.11, 0.21), handBox = xs(0.6, 0.86, 1.12, -0.08, 0.2);
/** sdf: khối · box: vùng quét · cell: cỡ ô lưới · col: màu · w: trọng số da · mat: nhóm vật liệu · hide: phần khuất, bỏ mặt */
export const FIGHTER = [
  { sdf: jacket, box: armBox, cell: 0.0135, col: C.white, w: jacketW, mat: 'body', hide: underHogu },
  { sdf: lapel, box: xs(0.13, 1.34, 1.57, -0.12, 0.16), cell: 0.0082, col: C.black, w: jacketW, mat: 'body' },
  { sdf: pants, box: legBox, cell: 0.0135, col: C.white, w: pantsW, mat: 'body' },
  { sdf: skirt, box: xs(0.29, 0.75, 1.07, -0.26, 0.26), cell: 0.011, col: C.white, w: skirtW, mat: 'body', hide: (p) => skirtS(p) < -0.004 },
  { sdf: belt, box: xs(0.215, 0.97, 1.05, -0.185, 0.205), cell: 0.01, col: C.black, w: skirtW, mat: 'body' },
  { sdf: beltTails, box: xs(0.1, 0.72, 1.03, 0.15, 0.27), cell: 0.0085, col: C.black, w: skirtW, mat: 'body' },
  { sdf: helm(helmet), box: xs(0.14, 1.595, 1.9, -0.16, 0.15), cell: 0.0098, col: C.side, w: rigid('Head'), mat: 'helmet', hide: (p) => { const q = [p[0], p[1] + LOW, p[2] - HZ]; return len(sub(q, [0, 1.752, -0.004])) < 0.094 && q[1] > 1.72 && faceCut(q) > 0.02; } },
  { sdf: helm(earDark), box: xs(0.12, 1.675, 1.745, -0.03, 0.02), cell: 0.006, col: C.black, w: rigid('Head'), mat: 'helmet' },
  { sdf: helm(strap), box: xs(0.1, 1.575, 1.71, -0.01, 0.09), cell: 0.007, col: C.white, w: rigid('Head'), mat: 'helmet' },
  { sdf: hogu, box: trunkBox, cell: 0.013, col: C.side, w: torsoW, mat: 'armor', hide: underHogu },
  { sdf: hoguPipe, box: trunkBox, cell: 0.0095, col: C.white, w: torsoW, mat: 'body' },
  { sdf: laces, box: xs(0.08, 1.05, 1.42, -0.2, -0.12), cell: 0.0078, col: C.white, w: torsoW, mat: 'body' },
  { sdf: chestDots, box: xs(0.11, 1.1, 1.32, 0.13, 0.21), cell: 0.0042, col: C.white, w: torsoW, mat: 'body' },
  { sdf: gloveBand, box: handBox, cell: 0.0075, col: C.side, w: sided('Hand'), mat: 'armor' },
  { sdf: shin, box: xs(0.3, SOLE + 0.06, SOLE + 0.2, -0.1, 0.1), cell: 0.008, col: C.side, w: (p) => pantsW(p), mat: 'armor' },
];
const bigArm = { box: xs(0.62, 0.9, 1.6, -0.2, 0.25), cell: 0.022 };
export const REFEREE = [
  { sdf: shirt, ...bigArm, col: C.shirt, w: jacketW },
  { sdf: collar, box: xs(0.1, 1.49, 1.58, -0.1, 0.1), cell: 0.006, col: C.shirt, w: jacketW },
  { sdf: tie, box: xs(0.05, 1.04, 1.54, 0.03, 0.16), cell: 0.006, col: C.tie, w: torsoW },
  { sdf: trousers, box: legBox, cell: 0.019, col: C.white, w: pantsW },
  { sdf: refBelt, box: xs(0.2, 0.99, 1.06, -0.16, 0.16), cell: 0.008, col: C.black, w: torsoW },
  { sdf: shoe, box: footBox, cell: 0.012, col: C.white, w: footW },
].map((p) => ({ ...p, cell: p.cell * 1.3 })); // đứng xa camera nên lưới thô hơn
