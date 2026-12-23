// Mũ bảo hộ: khối SDF ôm sát đầu, có lỗ thoáng và khe tai như mũ thi đấu. Ra raw/blender/helmet.json cho gear.py. Chạy: node scripts/blender/helmet.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { K } from '../model.mjs';
import { U, mirrorX, ell, cone, smin, smax, smooth, clamp, polygonize, norm } from '../sdf.mjs';

const { abs, hypot, exp } = Math, Z = 0.008, g = (v, w) => exp(-((v / w) ** 2));
const inner = U(0.05, ell([0, 1.722, Z], [0.085, 0.102, 0.117]), ell([0, 1.66, Z - 0.012], [0.086, 0.085, 0.1]));
const dome = U(0.05, ell([0, 1.724, Z], [0.102, 0.118, 0.134]), ell([0, 1.664, Z - 0.008], [0.105, 0.085, 0.116]));
/** Gờ nổi: đệm trán, hai sống dọc đỉnh đầu, đệm tai. */
const pads = (p) => {
  const x = abs(p[0]), y = p[1], z = p[2] - Z;
  const brow = 0.0045 * smooth(1.765, 1.758, y) * smooth(0.02, 0.05, z), groove = 0.0042 * g(x - 0.036 - 0.09 * clamp(1.84 - y, 0, 0.12), 0.0045) * smooth(1.762, 1.775, y);
  const side = 0.004 * g(z + 0.052, 0.005) * smooth(0.05, 0.075, x) * smooth(1.79, 1.77, y), ear = 0.007 * smooth(0.052, 0.04, hypot((y - 1.672) * 0.9, z + 0.0));
  return groove + side - brow - ear * smooth(0.06, 0.085, x);
};
const face = (p) => p[2] < 0 ? 1 : ((abs(p[0]) / (0.066 - 0.008 * smooth(1.65, 1.6, p[1]))) ** 3.4 + (abs(p[1] - 1.63) / 0.092) ** 3.4) ** (1 / 3.4) * 0.07 - 0.07;
const bottom = (p) => 1.59 + 0.012 * smooth(-0.03, -0.1, p[2]) - 0.014 * smooth(0.0, 0.05, p[2]) - p[1];
const slot = (a, b, r) => mirrorX(cone(a, b, r));
const holes = [
  slot([0.018, 1.822, 0.075], [0.018, 1.834, 0.055], 0.0085), slot([0.058, 1.8, 0.062], [0.064, 1.806, 0.04], 0.0075), slot([0.017, 1.85, 0.012], [0.017, 1.848, -0.02], 0.0085), slot([0.066, 1.814, -0.005], [0.066, 1.81, -0.032], 0.008),
  slot([0.02, 1.815, -0.098], [0.02, 1.795, -0.11], 0.0085), slot([0.056, 1.772, -0.1], [0.058, 1.752, -0.105], 0.007),
  slot([0.115, 1.7, 0.016], [0.115, 1.69, -0.016], 0.0065), slot([0.118, 1.679, 0.018], [0.118, 1.669, -0.018], 0.0065), slot([0.116, 1.657, 0.016], [0.116, 1.648, -0.014], 0.0065),
];
const shell = (p) => {
  let d = dome(p) + pads(p);
  d = smax(d, bottom(p), 0.012); d = smax(d, -face(p), 0.01); d = smax(d, -inner(p), 0.006);
  for (const h of holes) d = smax(d, -h(p), 0.004);
  return d;
};
const strap = mirrorX(U(0.006, cone([0.088, 1.625, 0.04], [0.036, 1.571, 0.098], 0.0062), cone([0.036, 1.571, 0.098], [0, 1.563, 0.108], 0.0062)));
const cup = (p) => smax(ell([0, 1.572, 0.118], [0.034, 0.02, 0.03])(p), -ell([0, 1.584, 0.112], [0.034, 0.022, 0.03])(p), 0.004);
const box = [[-0.13, 1.54, -0.15], [0.13, 1.86, 0.17]];
mkdirSync('raw/blender', { recursive: true });
writeFileSync('raw/blender/pose.json', JSON.stringify(K)); // khớp xương cho các bước Python
const flat = (m) => ({ v: m.v.map((p) => p.map((x) => +x.toFixed(5))), f: m.f });
const a = polygonize(shell, box, 0.0032), b = polygonize((p) => Math.min(strap(p), cup(p)), [[-0.09, 1.53, 0.03], [0.09, 1.63, 0.16]], 0.003);
writeFileSync('raw/blender/helmet.json', JSON.stringify({ helmet: flat(a), strap: flat(b) }));
console.log('mũ', a.f.length, 'quai', b.f.length);
