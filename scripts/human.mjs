// Đầu, bàn tay, bàn chân người thật lấy từ lưới MakeHuman (CC0, raw/makehuman) và đặt vào khung xương của game.
import { readFileSync } from 'node:fs';
import { add, sub, dot, len, norm, cross, smooth, mix, clamp, noise } from './sdf.mjs';
import { K, D2, spineW, footW } from './model.mjs';

const DIR = 'raw/makehuman/', text = (f) => readFileSync(DIR + f, 'utf8');
/** Trộn dáng: nam trẻ, vừa cơ, gầy như võ sĩ hạng nhẹ. */
const MORPH = { 'asian-male-young': 0.55, 'caucasian-male-young': 0.45, 'universal-male-young-averagemuscle-minweight': 0.35, 'universal-male-young-maxmuscle-minweight': 0.25, 'universal-male-young-maxmuscle-averageweight': 0.2, 'universal-male-young-averagemuscle-averageweight': 0.2 };

const verts = [], groups = {};
let group = '';
for (const l of text('base.obj').split('\n')) {
  if (l.startsWith('v ')) verts.push(l.slice(2).trim().split(/\s+/).map(Number));
  else if (l.startsWith('g ')) group = l.slice(2).trim();
  else if (l.startsWith('f ')) (groups[group] ??= []).push(l.slice(2).trim().split(/\s+/).map((t) => parseInt(t, 10) - 1));
}
for (const [f, k] of Object.entries(MORPH)) for (const l of text(f + '.target').split('\n')) {
  if (!l || l[0] === '#') continue;
  const [i, x, y, z] = l.trim().split(/\s+/).map(Number); verts[i] = add(verts[i], [x, y, z], k);
}
{ // về mét, cao 1,80 m, đứng trên y = 0
  const ys = groups.body.flat().map((i) => verts[i][1]), lo = Math.min(...ys), s = 1.8 / (Math.max(...ys) - lo);
  for (const v of verts) { v[0] *= s; v[1] = (v[1] - lo) * s; v[2] *= s; }
}
const skel = JSON.parse(text('default.mhskel')), weights = JSON.parse(text('default_weights.mhw')).weights;
const joint = (b, end = 'head') => { const l = skel.joints[skel.bones[b][end]]; return l.reduce((a, i) => add(a, verts[i], 1 / l.length), [0, 0, 0]); };
const J = Object.fromEntries(Object.keys(skel.bones).map((b) => [b, [joint(b), joint(b, 'tail')]]));

const rot = (v, axis, a) => { const c = Math.cos(a), s = Math.sin(a), d = dot(v, axis), x = cross(axis, v); return [0, 1, 2].map((i) => v[i] * c + x[i] * s + axis[i] * d * (1 - c)); };

/* nắm hờ bàn tay: gập từng đốt quanh trục ngang bàn tay */
{
  const across = norm(sub(J['finger2-1.L'][0], J['finger5-1.L'][0])), along = norm(sub(J['finger3-1.L'][0], J['wrist.L'][0]));
  const palmN = norm(cross(along, across)); // vuông góc mu bàn tay
  const down = palmN[1] < 0 || Math.abs(palmN[1]) < 0.2 ? palmN : palmN.map((v) => -v), axis = norm(cross(along, down));
  const chain = [];
  for (const f of [2, 3, 4, 5]) chain.push([[`finger${f}-1.L`, 0.75], [`finger${f}-2.L`, 1.15], [`finger${f}-3.L`, 0.7]]);
  chain.push([['finger1-2.L', 0.35], ['finger1-3.L', 0.6]]);
  const moved = {};
  for (const c of chain) {
    const thumb = c[0][0].startsWith('finger1'), ax = thumb ? norm(add(axis, along, -0.6)) : axis;
    c.forEach(([bone], bi) => {
      for (const [i, w] of weights[bone] || []) {
        let p = verts[i]; for (let k = bi; k >= 0; k--) p = add(rot(sub(p, J[c[k][0]][0]), ax, c[k][1]), J[c[k][0]][0]);
        (moved[i] ??= []).push([p, w]);
      }
    });
  }
  for (const i in moved) { const t = moved[i].reduce((a, [, w]) => a + w, 0), o = verts[i]; let q = o.map((v) => v * Math.max(0, 1 - t)); for (const [p, w] of moved[i]) q = add(q, p, w / Math.max(1, t)); verts[i] = q; }
}

/** Lấy các mặt thoả `keep`, chia nhỏ Catmull–Clark `sub` lần. */
function part(faces, keep, subdiv = 0) {
  let f = faces.filter((q) => q.every((i) => keep(verts[i]))), map = new Map(), v = [];
  f = f.map((q) => q.map((i) => { if (!map.has(i)) { map.set(i, v.length); v.push([...verts[i]]); } return map.get(i); }));
  for (let s = 0; s < subdiv; s++) {
    const n = v.length, fp = f.map((q) => q.reduce((a, i) => add(a, v[i], 1 / q.length), [0, 0, 0])), edges = new Map(), key = (a, b) => (a < b ? a * 1e6 + b : b * 1e6 + a);
    f.forEach((q, fi) => q.forEach((a, k) => { const b = q[(k + 1) % q.length], e = key(a, b); if (!edges.has(e)) edges.set(e, { a, b, f: [] }); edges.get(e).f.push(fi); }));
    const nv = v.map((p) => p), vf = Array.from({ length: n }, () => []), ve = Array.from({ length: n }, () => []);
    f.forEach((q, fi) => q.forEach((i) => vf[i].push(fi)));
    fp.forEach((p) => nv.push(p));
    for (const e of edges.values()) {
      const m = add(v[e.a], v[e.b]).map((x) => x / 2); ve[e.a].push(e); ve[e.b].push(e);
      e.id = nv.length; nv.push(e.f.length === 2 ? add(m.map((x) => x / 2), add(fp[e.f[0]], fp[e.f[1]]), 0.25) : m);
    }
    for (let i = 0; i < n; i++) {
      const rim = ve[i].filter((e) => e.f.length < 2), mid = (e) => add(v[e.a], v[e.b]).map((x) => x / 2);
      if (rim.length) { nv[i] = rim.length === 2 ? add(v[i].map((x) => x / 2), add(mid(rim[0]), mid(rim[1])), 0.25) : v[i]; continue; }
      const k = vf[i].length, F = vf[i].reduce((a, x) => add(a, fp[x], 1 / k), [0, 0, 0]), R = ve[i].reduce((a, e) => add(a, mid(e), 1 / ve[i].length), [0, 0, 0]);
      nv[i] = [0, 1, 2].map((d) => (F[d] + 2 * R[d] + (k - 3) * v[i][d]) / k);
    }
    f = f.flatMap((q, fi) => q.map((i, k) => [i, edges.get(key(i, q[(k + 1) % q.length])).id, n + fi, edges.get(key(i, q[(k + q.length - 1) % q.length])).id]));
    v = nv;
  }
  return { v, f: f.flatMap(([a, b, c, d]) => (d === undefined ? [[a, b, c]] : [[a, b, c], [a, c, d]])) };
}
function normals(m) {
  m.n = m.v.map(() => [0, 0, 0]);
  for (const t of m.f) { const c = cross(sub(m.v[t[1]], m.v[t[0]]), sub(m.v[t[2]], m.v[t[0]])); for (const i of t) m.n[i] = add(m.n[i], c); }
  m.n = m.n.map((n) => norm(n)); return m;
}
const mirrored = (m) => ({ v: [...m.v, ...m.v.map((p) => [-p[0], p[1], p[2]])], f: [...m.f, ...m.f.map(([a, b, c]) => [a + m.v.length, c + m.v.length, b + m.v.length])] });
const body = groups.body, mean = (l) => l.reduce((a, i) => add(a, verts[i], 1 / l.length), [0, 0, 0]);

/* ---------- đầu ---------- */
const TOP = 1.822, dy = TOP - 1.8, neck = J.neck01[0], dz = K.Neck[2] - neck[2] - 0.022;
const eyeL = [...new Set(groups['helper-l-eye'].flat())], eyeC = mean(eyeL), eyeR = Math.max(...eyeL.map((i) => len(sub(verts[i], eyeC))));
export const FACE = { eye: add(eyeC, [0, dy, dz]), r: eyeR, chin: J.jaw?.[1] };
const headKeep = (p) => p[1] > 1.4 && Math.abs(p[0]) < 0.125 - 0.4 * Math.max(0, 1.47 - p[1]);
const headOf = (subdiv) => { const m = part(body, headKeep, subdiv); m.v = m.v.map((p) => add(p, [0, dy, dz])); return normals(m); };
const headM = headOf(1), headLow = headOf(0); // trọng tài đứng xa: lưới gốc là đủ

const SKIN = [0.72, 0.5, 0.385], LIP = [0.56, 0.3, 0.27], HAIR = [0.03, 0.024, 0.022];
const tint = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
const E0 = FACE.eye, near = (v, at, w) => Math.exp(-(((v - at) / w) ** 2));
const mouthY = E0[1] - 0.0705;
function skinCol(p, n, hair) {
  const x = Math.abs(p[0]), y = p[1] - E0[1], front = smooth(0, 0.05, p[2] - E0[2] + 0.05);
  let c = SKIN.map((v) => v * (0.96 + 0.07 * noise(p[0] * 40, p[1] * 40, p[2] * 40)));
  c = tint(c, [0.74, 0.4, 0.32], front * (0.4 * near(x, 0.042, 0.02) * near(y, -0.035, 0.02) + 0.45 * near(x, 0, 0.013) * near(y, -0.036, 0.014))); // má, đầu mũi
  c = tint(c, [0.5, 0.31, 0.25], 0.4 * front * near(x, E0[0], 0.02) * near(y, -0.004, 0.012));                                      // quầng mắt
  c = tint(c, [0.5, 0.39, 0.33], 0.28 * front * smooth(-0.052, -0.07, y) * smooth(-0.13, -0.11, y));                                // chân râu
  c = tint(c, LIP, front * smooth(0.027, 0.02, x) * near(p[1], mouthY, 0.0075) * 0.85);
  const bx = (x - 0.012) / 0.043, arch = 0.0195 + 0.006 * Math.sin(clamp(bx) * 2.4); // lông mày
  c = tint(c, HAIR, front * smooth(-0.05, 0.08, bx) * smooth(1.08, 0.85, bx) * smooth(0.0062 - 0.003 * bx, 0.0025, Math.abs(y - arch)) * 0.9);
  if (hair) c = tint(c, HAIR, hair);
  return c;
}
/** Vùng tóc 0..1 trên da đầu. */
const hairZone = (p) => { const y = p[1] - E0[1], z = p[2] - E0[2]; const line = z > -0.03 ? 0.068 : z > -0.075 ? mix(0.012, 0.068, smooth(-0.075, -0.03, z)) : -0.055; return smooth(line - 0.006, line + 0.006, y) * (z < -0.055 && z > -0.1 && y < 0.02 && Math.abs(p[0]) > 0.066 ? 0 : 1); };

const eyeball = (iris) => { // cầu mịn, mống mắt tô theo góc nhìn
  const v = [], f = [], col = [], N = 26, M = 18, c = FACE.eye, r = FACE.r * 0.985;
  for (let i = 0; i <= M; i++) for (let j = 0; j < N; j++) { const a = (i / M) ** 1.5 * Math.PI * 0.62, b = (j / N) * Math.PI * 2, d = [Math.sin(a) * Math.cos(b), Math.sin(a) * Math.sin(b), Math.cos(a)]; v.push(add(c, d, r)); const g = Math.sin(a) * r; col.push(g < 0.0024 ? [0.01, 0.01, 0.01] : g < 0.0058 ? tint(iris, [0.02, 0.015, 0.01], smooth(0.0046, 0.0058, g)) : tint([0.82, 0.79, 0.76], [0.6, 0.42, 0.38], smooth(0.007, 0.012, g))); }
  for (let i = 0; i < M; i++) for (let j = 0; j < N; j++) { const a = i * N + j, b = i * N + ((j + 1) % N); f.push([a, a + N, b], [b, a + N, b + N]); }
  const m = mirrored({ v, f }); return { ...normals(m), col: (i) => col[i % v.length], w: () => ({ Head: 1 }) };
};

/* ---------- bàn tay: khớp trục cẳng tay + phía ngón cái ---------- */
const frame = (u, t) => { const a = norm(u), b = norm(sub(t, a.map((v) => v * dot(t, a)))); return [a, b, cross(a, b)]; };
const move = (p, from, A, to, B) => { const d = sub(p, from), l = A.map((a) => dot(d, a)); return add(add(add(to, B[0], l[0]), B[1], l[1]), B[2], l[2]); };
const wrist = J['wrist.L'][0], armDir = sub(J['finger3-1.L'][0], wrist);
const A = frame(armDir, sub(J['finger2-1.L'][0], J['finger5-1.L'][0])), B = frame(D2, [0, 0, 1]);
const handM = part(body, (p) => p[0] > 0.1 && dot(sub(p, wrist), A[0]) > -0.075 && dot(sub(p, wrist), A[0]) < 0.25 && len(sub(p, wrist)) < 0.25);
handM.v = handM.v.map((p) => move(p, wrist, A, K.LeftHand, B));

/* ---------- bàn chân ---------- */
const ank = J['foot.L'][0], toe = J['foot.L'][1], C = frame([toe[0] - ank[0], 0, toe[2] - ank[2]], [0, 1, 0]), D = frame([0.03, 0, 1], [0, 1, 0]);
const footM = part(body, (p) => p[0] > 0 && p[1] < 0.2);
const FLOOR = K.LeftFoot[1] - 0.09;
footM.v = footM.v.map((p) => move(p, [ank[0], 0, ank[2]], C, [K.LeftFoot[0], FLOOR, K.LeftFoot[2]], D));

const hands = normals(mirrored(handM)), feet = normals(mirrored(footM));
const S = (p) => (p[0] >= 0 ? 'Left' : 'Right');
const headW = (p) => spineW(p[1]);
const handAt = (p) => dot(sub([Math.abs(p[0]), p[1], p[2]], K.LeftHand), D2);
const GLOVE = [0.88, 0.88, 0.9], SOCK = [0.035, 0.036, 0.045];
const colBy = (m, fn) => { const c = m.v.map((p, i) => fn(p, m.n[i])); return (i) => c[i]; };

const hairShell = (() => { // tóc trọng tài: lớp tóc phồng trên da đầu
  const f = headLow.f.filter((t) => t.every((i) => hairZone(headLow.v[i]) > 0.35));
  const v = headLow.v.map((p, i) => { const k = hairZone(p), top = smooth(0.03, 0.09, p[1] - E0[1]); return add(p, headLow.n[i], k * (0.004 + 0.013 * top + 0.005 * noise(p[0] * 90, p[1] * 25, p[2] * 60)) - 0.001); });
  return normals({ v, f });
})();

/** Phần đầu mũ che kín, không bao giờ nhìn thấy. */
const underHelmet = (p) => { const y = p[1] - E0[1], z = p[2] - E0[2]; return y > 0.062 || (z < -0.075 && y > -0.015); };

/** Mảnh lưới sẵn: { v, n, f, col(i), w(p), mat }. */
export const HUMAN = {
  fighter: [
    { ...headM, f: headM.f.filter((t) => !t.every((i) => underHelmet(headM.v[i]))), col: colBy(headM, (p, n) => skinCol(p, n, hairZone(p))), w: headW, mat: 'skin' },
    { ...eyeball([0.09, 0.045, 0.02]), mat: 'skin' },
    { ...hands, col: colBy(hands, (p) => { const h = handAt(p); return h < 0.098 ? GLOVE : tint(SKIN, [0.68, 0.4, 0.32], smooth(0.1, 0.13, h) * 0.3); }), w: (p) => ({ [S(p) + 'Hand']: 1 }), mat: 'skin' },
    { ...feet, col: colBy(feet, (p) => tint(SOCK, tint(SKIN, [0.68, 0.4, 0.32], 0.25), smooth(0.1, 0.107, p[2] - K.LeftFoot[2]))), w: footW, mat: 'skin' },
  ],
  referee: [
    { ...headLow, col: colBy(headLow, (p, n) => skinCol(p, n, hairZone(p))), w: headW },
    { ...eyeball([0.06, 0.03, 0.015]) },
    { ...hairShell, col: () => HAIR, w: headW },
    { ...hands, col: () => SKIN, w: (p) => ({ [S(p) + 'Hand']: 1 }) },
  ],
};
if (process.argv[1].endsWith('human.mjs')) console.log({ FACE, neck, wrist, ank, head: headM.v.length, hand: handM.v.length, foot: footM.v.length, dims: [0, 1, 2].map((d) => { const l = headM.v.filter((p) => p[1] > E0[1]).map((p) => p[d]); return [Math.min(...l), Math.max(...l)]; }) });
