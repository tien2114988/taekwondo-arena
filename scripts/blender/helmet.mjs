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
  const brow = 0.0065 * smooth(1.772, 1.764, y) * smooth(1.728, 1.736, y) * smooth(0.02, 0.05, z), lip = 0.0045 * smooth(0.02, 0.008, face(p)) * smooth(0, 0.03, z), groove = 0.006 * g(x - 0.036 - 0.09 * clamp(1.84 - y, 0, 0.12), 0.0045) * smooth(1.762, 1.775, y);
  const side = 0.004 * g(z + 0.052, 0.005) * smooth(0.05, 0.075, x) * smooth(1.79, 1.77, y), r = hypot((y - 1.678) * 0.92, z + 0.002), ear = 0.012 * smooth(0.052, 0.044, r) - 0.006 * smooth(0.031, 0.026, r);
  return groove + side - brow - lip - ear * smooth(0.06, 0.085, x); // ụ tai: vành tròn nổi, giữa lõm có lỗ nghe
};
const face = (p) => p[2] < 0 ? 1 : ((abs(p[0]) / (0.066 - 0.008 * smooth(1.65, 1.6, p[1]))) ** 3.4 + (abs(p[1] - 1.63) / 0.092) ** 3.4) ** (1 / 3.4) * 0.07 - 0.07;
const bottom = (p) => 1.59 + 0.012 * smooth(-0.03, -0.1, p[2]) - 0.014 * smooth(0.0, 0.05, p[2]) - p[1];
const slot = (a, b, r) => mirrorX(cone(a, b, r));
const EAR = [0, 1, 2, 3, 4, 5].map((k) => [1.678 + 0.0175 * Math.sin(k * Math.PI / 3), 0.006 + 0.0175 * Math.cos(k * Math.PI / 3)]);
const holes = [
  slot([0.018, 1.814, 0.086], [0.018, 1.836, 0.052], 0.0085), slot([0.058, 1.794, 0.072], [0.066, 1.806, 0.036], 0.008), slot([0.017, 1.85, 0.018], [0.017, 1.848, -0.026], 0.0085), slot([0.066, 1.814, 0.002], [0.066, 1.808, -0.04], 0.0085),
  slot([0.02, 1.815, -0.098], [0.02, 1.795, -0.11], 0.0085), slot([0.056, 1.772, -0.1], [0.058, 1.752, -0.105], 0.007),
  slot([0.085, 1.678, 0.006], [0.13, 1.678, 0.006], 0.0075), ...EAR.map(([y, z]) => slot([0.085, y, z], [0.13, y, z], 0.0048)),
];
const shell = (p) => {
  let d = dome(p) + pads(p);
  d = smax(d, bottom(p), 0.012); d = smax(d, -face(p), 0.01); d = smax(d, -inner(p), 0.006);
  for (const h of holes) d = smax(d, -h(p), 0.004);
  return d;
};
// quai bản dẹt đi dưới hàm, lót cằm ôm sát dưới cằm
const band = (a, b) => { const d = cone(a, b, 0.0125); return (p) => { const t = clamp((p[0] - b[0]) / (a[0] - b[0])), y = b[1] + (a[1] - b[1]) * t; return smax(d(p), abs((p[1] - y) * 0.75 + (abs(p[0]) - (b[0] + (a[0] - b[0]) * t)) * 0.66) - 0.0022, 0.002); }; };
const strap = mirrorX(U(0.004, band([0.088, 1.622, 0.03], [0.046, 1.57, 0.062]), band([0.046, 1.57, 0.062], [0, 1.558, 0.078])));
const cup = (p) => smax(ell([0, 1.568, 0.092], [0.032, 0.014, 0.026])(p), -ell([0, 1.579, 0.09], [0.034, 0.016, 0.03])(p), 0.003);
const box = [[-0.13, 1.54, -0.15], [0.13, 1.86, 0.17]];
mkdirSync('raw/blender', { recursive: true });
writeFileSync('raw/blender/pose.json', JSON.stringify(K)); // khớp xương cho các bước Python
const flat = (m) => ({ v: m.v.map((p) => p.map((x) => +x.toFixed(5))), f: m.f });
const a = polygonize(shell, box, 0.0032), b = polygonize((p) => Math.min(strap(p), cup(p)), [[-0.09, 1.53, 0.03], [0.09, 1.63, 0.16]], 0.003);
writeFileSync('raw/blender/helmet.json', JSON.stringify({ helmet: flat(a), strap: flat(b) }));
console.log('mũ', a.f.length, 'quai', b.f.length);
