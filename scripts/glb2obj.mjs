#!/usr/bin/env node
// Minimal GLB -> OBJ converter (POSITION + indices only) for Mixamo upload.
// Usage: node scripts/glb2obj.mjs <in.glb> <out.obj>
import { readFileSync, writeFileSync } from 'node:fs';

const [inPath, outPath] = process.argv.slice(2);
if (!inPath || !outPath) { console.error('usage: glb2obj.mjs <in.glb> <out.obj>'); process.exit(1); }

const buf = readFileSync(inPath);
if (buf.readUInt32LE(0) !== 0x46546c67) throw new Error('not a GLB');
const jsonLen = buf.readUInt32LE(12);
const json = JSON.parse(buf.slice(20, 20 + jsonLen).toString('utf8'));
// BIN chunk: [4B length][4B type "BIN\0"][data] right after the JSON chunk
const binLen = buf.readUInt32LE(20 + jsonLen);
const binType = buf.readUInt32LE(24 + jsonLen);
if (binType !== 0x004e4942) throw new Error('missing BIN chunk');
const binStart = 28 + jsonLen;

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
    const o = i * stride;
    const v = [];
    for (let c = 0; c < n; c++) v.push(dv[getter](o + c * size, true));
    out.push(n === 1 ? v[0] : v);
  }
  return out;
}

const mesh = json.meshes[0];
const prim = mesh.primitives[0];
const pos = readAccessor(prim.attributes.POSITION);
const idx = prim.indices != null ? readAccessor(prim.indices) : pos.map((_, i) => i);

const lines = ['# exported from GLB for Mixamo', `o ${mesh.name || 'mesh'}`];
for (const p of pos) lines.push(`v ${p[0].toFixed(6)} ${p[1].toFixed(6)} ${p[2].toFixed(6)}`);
for (let i = 0; i < idx.length; i += 3)
  lines.push(`f ${idx[i] + 1} ${idx[i + 1] + 1} ${idx[i + 2] + 1}`);
writeFileSync(outPath, lines.join('\n') + '\n');
console.log(`wrote ${outPath}: ${pos.length} verts, ${idx.length / 3} tris`);
