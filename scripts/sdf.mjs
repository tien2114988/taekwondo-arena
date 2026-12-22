// Bộ dựng hình nhỏ: mô tả khối bằng hàm khoảng cách (SDF) → lưới bằng surface nets.
// Điểm là mảng [x,y,z]; mỗi khối là hàm p → khoảng cách (âm = bên trong).
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const mix = (a, b, t) => a + (b - a) * t;
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a) => Math.hypot(a[0], a[1], a[2]);
export const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
export const smax = (a, b, k) => -smin(-a, -b, k);
export const U = (k, ...f) => (p) => { let d = f[0](p); for (let i = 1; i < f.length; i++) d = k ? smin(d, f[i](p), k) : Math.min(d, f[i](p)); return d; };
export const I = (k, ...f) => (p) => { let d = f[0](p); for (let i = 1; i < f.length; i++) d = k ? smax(d, f[i](p), k) : Math.max(d, f[i](p)); return d; };
export const not = (f) => (p) => -f(p);
export const mirrorX = (f) => (p) => f([Math.abs(p[0]), p[1], p[2]]);

export const sph = (c, r) => (p) => len(sub(p, c)) - r;
export const ell = (c, r) => (p) => {
  const q = sub(p, c), a = Math.hypot(q[0] / r[0], q[1] / r[1], q[2] / r[2]), b = Math.hypot(q[0] / r[0] ** 2, q[1] / r[1] ** 2, q[2] / r[2] ** 2);
  return b < 1e-9 ? -Math.min(...r) : (a * (a - 1)) / b;
};
/** Khúc nón tròn từ a (bán kính ra) tới b (rb). */
export const cone = (a, b, ra, rb = ra) => { const ab = sub(b, a), l = dot(ab, ab); return (p) => { const q = sub(p, a), t = clamp(dot(q, ab) / l); return len(add(q, ab, -t)) - mix(ra, rb, t); }; };
/** Hộp bo góc trong hệ trục (u,v,w) tâm c. */
export const box = (c, h, r, [u, v, w] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]) => (p) => {
  const q = sub(p, c), x = Math.abs(dot(q, u)) - h[0] + r, y = Math.abs(dot(q, v)) - h[1] + r, z = Math.abs(dot(q, w)) - h[2] + r;
  return Math.hypot(Math.max(x, 0), Math.max(y, 0), Math.max(z, 0)) + Math.min(Math.max(x, y, z), 0) - r;
};
/** Nửa không gian: âm ở phía ngược với n. */
export const plane = (n, d) => { const m = norm(n); return (p) => dot(p, m) - d; };

const hash = (x, y, z) => { let h = (x * 374761393 + y * 668265263 + z * 1274126177) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function noise(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = (t) => t * t * (3 - 2 * t), u = f(x - X), v = f(y - Y), w = f(z - Z);
  const c = (i, j) => mix(hash(X, Y + i, Z + j), hash(X + 1, Y + i, Z + j), u);
  return mix(mix(c(0, 0), c(1, 0), v), mix(c(0, 1), c(1, 1), v), w) * 2 - 1;
}

/** Surface nets. @returns {{v:number[][], n:number[][], f:number[][]}} */
export function polygonize(sdf, [lo, hi], cell) {
  const N = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / cell) + 1), [nx, ny, nz] = N;
  const at = (i, j, k) => i + nx * (j + ny * k), g = new Float32Array(nx * ny * nz);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) g[at(i, j, k)] = sdf([lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell]);
  const id = new Int32Array(g.length).fill(-1), v = [], f = [];
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const c = []; for (let q = 0; q < 8; q++) c.push(g[at(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))]);
    const s = c.filter((x) => x < 0).length;
    if (!s || s === 8) continue;
    const m = [0, 0, 0]; let n = 0;
    for (const [a, b] of E) if (c[a] < 0 !== c[b] < 0) { const t = c[a] / (c[a] - c[b]); for (let q = 0; q < 3; q++) m[q] += mix((a >> q) & 1, (b >> q) & 1, t); n++; }
    id[at(i, j, k)] = v.length;
    v.push([lo[0] + (i + m[0] / n) * cell, lo[1] + (j + m[1] / n) * cell, lo[2] + (k + m[2] / n) * cell]);
  }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const a = g[at(i, j, k)] < 0;
    const quad = (b, q) => { if (a === b) return; const [A, B, C, D] = b ? [q[0], q[2], q[3], q[1]] : [q[0], q[1], q[3], q[2]]; f.push([A, B, C], [A, C, D]); };
    quad(g[at(i + 1, j, k)] < 0, [id[at(i, j, k)], id[at(i, j - 1, k)], id[at(i, j, k - 1)], id[at(i, j - 1, k - 1)]]);
    quad(g[at(i, j + 1, k)] < 0, [id[at(i, j, k)], id[at(i, j, k - 1)], id[at(i - 1, j, k)], id[at(i - 1, j, k - 1)]]);
    quad(g[at(i, j, k + 1)] < 0, [id[at(i, j, k)], id[at(i - 1, j, k)], id[at(i, j - 1, k)], id[at(i - 1, j - 1, k)]]);
  }
  const e = cell * 0.4, grad = (p) => norm([0, 1, 2].map((q) => { const a = p.slice(), b = p.slice(); a[q] += e; b[q] -= e; return sdf(a) - sdf(b); }));
  for (let r = 0; r < 2; r++) for (let i = 0; i < v.length; i++) v[i] = add(v[i], grad(v[i]), -clamp(sdf(v[i]), -cell, cell) * 0.7); // ép đỉnh về đúng mặt
  return { v, n: v.map(grad), f };
}
