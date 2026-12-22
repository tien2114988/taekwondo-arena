#!/usr/bin/env node
// Diagnostics for a GLB mesh: components, degenerate tris, bbox, aspect.
import { readFileSync } from 'node:fs';
const buf = readFileSync(process.argv[2]);
const jsonLen = buf.readUInt32LE(12);
const json = JSON.parse(buf.slice(20, 20 + jsonLen).toString('utf8'));
const binStart = 28 + jsonLen; // skip JSON chunk + BIN chunk header (4B length + 4B type)
const compType = { 5126: ['getFloat32', 4], 5123: ['getUint16', 2], 5125: ['getUint32', 4] };
function readAccessor(idx) {
  const acc = json.accessors[idx];
  const view = json.bufferViews[acc.bufferView];
  const off = binStart + (view.byteOffset || 0) + (acc.byteOffset || 0);
  const [getter, size] = compType[acc.componentType];
  const dv = new DataView(buf.buffer, buf.byteOffset + off, view.byteLength);
  const n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[acc.type];
  const stride = view.byteStride || size * n;
  const out = [];
  for (let i = 0; i < acc.count; i++) {
    const o = i * stride; const v = [];
    for (let c = 0; c < n; c++) v.push(dv[getter](o + c * size, true));
    out.push(n === 1 ? v[0] : v);
  }
  return out;
}
const prim = json.meshes[0].primitives[0];
const pos = readAccessor(prim.attributes.POSITION);
const idx = readAccessor(prim.indices);
const nv = pos.length, nt = idx.length / 3;

// bbox
const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
for (const p of pos) for (let c = 0; c < 3; c++) { mn[c] = Math.min(mn[c], p[c]); mx[c] = Math.max(mx[c], p[c]); }

// union-find over vertices via triangles
const par = Int32Array.from({ length: nv }, (_, i) => i);
const find = a => { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a]; } return a; };
const uni = (a, b) => { a = find(a); b = find(b); if (a !== b) par[a] = b; };
for (let t = 0; t < nt; t++) uni(idx[t * 3], idx[t * 3 + 1]), uni(idx[t * 3 + 1], idx[t * 3 + 2]);
const compCount = new Map();
for (let i = 0; i < nv; i++) { const r = find(i); compCount.set(r, (compCount.get(r) || 0) + 1); }
const comps = [...compCount.values()].sort((a, b) => b - a);

// degenerate triangles (zero area) + duplicate verts
let deg = 0;
const key = p => p.map(v => v.toFixed(5)).join(',');
const seen = new Set(); let dup = 0;
for (const p of pos) { const k = key(p); if (seen.has(k)) dup++; seen.add(k); }
for (let t = 0; t < nt; t++) {
  const a = pos[idx[t * 3]], b = pos[idx[t * 3 + 1]], c = pos[idx[t * 3 + 2]];
  const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], ac = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const cr = [ab[1] * ac[2] - ab[2] * ac[1], ab[2] * ac[0] - ab[0] * ac[2], ab[0] * ac[1] - ab[1] * ac[0]];
  if (Math.hypot(...cr) < 1e-12) deg++;
}
console.log(JSON.stringify({
  verts: nv, tris: nt, components: comps.length, topComponents: comps.slice(0, 12),
  degenerateTris: deg, duplicateVerts: dup,
  bboxMin: mn.map(v => +v.toFixed(4)), bboxMax: mx.map(v => +v.toFixed(4)),
  size: mx.map((v, i) => +(v - mn[i]).toFixed(4)),
}, null, 1));
