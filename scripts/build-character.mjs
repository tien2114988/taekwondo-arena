#!/usr/bin/env node
// Dựng nhân vật: scripts/model.mjs (khối SDF) → lưới có da + bộ xương Mixamo + 4 clip.
//   raw/mixamo/character.fbx  → chỉ lấy hướng bind của xương
//   raw/mixamo/*.fbx          → clip ngã / đứng dậy / ăn mừng / thua
// Ra: public/assets/fighter.glb.  Chạy: node scripts/build-character.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { polygonize, add, clamp } from './sdf.mjs';
import { J, K, FIGHTER, REFEREE } from './model.mjs';
import { HUMAN } from './human.mjs';

globalThis.window ??= globalThis;
globalThis.self ??= globalThis;
globalThis.FileReader ??= class {
  async readAsArrayBuffer(blob) { this.result = await blob.arrayBuffer(); this.onloadend(); }
};
const ab = (p) => { const b = readFileSync(p); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
const V = (a) => new THREE.Vector3(...a);

/* ---------- 1. xương: đứng ở T-pose, nhưng bind theo thế điêu khắc ---------- */
const fbx = new FBXLoader(), src = fbx.parse(ab('raw/mixamo/character.fbx'), '');
const names = Object.keys(J), bones = {}, worldQ = {}, parent = {};
let hipsSrc; src.updateMatrixWorld(true); src.traverse((o) => { if (o.isBone && o.name === 'mixamorigHips' && !hipsSrc) hipsSrc = o; });
hipsSrc.traverse((o) => { // rig FBX lồng bone trùng tên
  const n = o.name.replace('mixamorig', '');
  if (!o.isBone || !J[n]) return;
  let p = o.parent; while (p?.isBone && p.name === o.name) p = p.parent;
  if (!(n in parent)) parent[n] = p?.isBone ? p.name.replace('mixamorig', '') : null;
  worldQ[n] ??= o.getWorldQuaternion(new THREE.Quaternion());
});
const one = V([1, 1, 1]), wm = {}, sculpt = {};
const childOf = { Arm: 'ForeArm', ForeArm: 'Hand', Hand: 'Hand', UpLeg: 'Leg', Leg: 'Foot' };
for (const n of names) {
  wm[n] = new THREE.Matrix4().compose(V(J[n]), worldQ[n], one);
  const s = /^(Left|Right)(.*)$/.exec(n), turn = new THREE.Quaternion();
  if (s && childOf[s[2]]) { const [a, b] = s[2] === 'Hand' ? [s[1] + 'ForeArm', n] : [n, s[1] + childOf[s[2]]]; turn.setFromUnitVectors(V(J[b]).sub(V(J[a])).normalize(), V(K[b]).sub(V(K[a])).normalize()); }
  sculpt[n] = new THREE.Matrix4().compose(V(K[n]), turn.multiply(worldQ[n]), one);
}
for (const n of names) {
  const b = bones[n] = new THREE.Bone(); b.name = n;
  (parent[n] ? wm[parent[n]].clone().invert().multiply(wm[n]) : wm[n]).decompose(b.position, b.quaternion, b.scale);
}
for (const n of names) if (parent[n]) bones[parent[n]].add(bones[n]);
const bi = Object.fromEntries(names.map((n, i) => [n, i]));
const skeleton = new THREE.Skeleton(names.map((n) => bones[n]), names.map((n) => sculpt[n].clone().invert()));

/* ---------- 2. lưới ---------- */
const inBox = (p, [a, b]) => p.every((v, i) => v > a[i] && v < b[i]);
function build(parts, name, mat, meshes = [], cover = parts) { // cover: các mảnh che lên lưới người (da dưới mũ vẫn giữ vì có lúc bỏ mũ)
  const out = { p: [], n: [], c: [], si: [], sw: [], f: [] };
  const weigh = (w0) => {
    const w = Object.entries(w0).filter(([, v]) => v > 0.004).sort((a, b) => b[1] - a[1]).slice(0, 4), t = w.reduce((a, [, v]) => a + v, 0);
    while (w.length < 4) w.push(['Hips', 0]);
    const q = w.map(([, v]) => Math.round((v / t) * 255)); q[0] += 255 - q.reduce((a, v) => a + v, 0);
    out.si.push(...w.map(([b]) => bi[b])); out.sw.push(...q);
  };
  const near = (p, list) => { let d = 1; for (const o of list) if (inBox(p, o.box)) d = Math.min(d, o.sdf(p)); return d; };
  for (const m of meshes) { // lưới người có sẵn: bỏ phần chìm trong quần áo, tối dần ở mép vải
    const id0 = out.p.length / 3, hid = m.v.map((p) => near(p, cover) < -0.004);
    m.v.forEach((p, i) => { const ao = 1 - 0.45 * clamp((0.03 - near(add(p, m.n[i], 0.02), cover)) / 0.03); out.p.push(...p); out.n.push(...m.n[i]); out.c.push(...m.col(i).map((v) => Math.round(clamp(v * ao) * 255))); weigh(m.w(p)); });
    for (const t of m.f) if (!t.every((i) => hid[i])) out.f.push(...t.map((i) => i + id0));
  }
  parts.forEach((part, pi) => {
    if (mat && part.mat !== mat) return;
    const others = parts.filter((o) => o !== part), m = polygonize(part.sdf, part.box, part.cell);
    const dist = (p, list) => { let d = 1; for (const o of list) if (inBox(p, o.box)) d = Math.min(d, o.sdf(p)); return d; };
    const buried = m.v.map((p) => part.hide?.(p) || dist(p, others) < -0.009); // nằm hẳn trong khối khác → bỏ
    const map = new Map(), base = (i) => {
      if (map.has(i)) return map.get(i);
      const p = m.v[i], n = m.n[i], id = out.p.length / 3;
      let ao = 1; for (const [h, k] of [[0.012, 0.9], [0.03, 0.8], [0.07, 0.65]]) ao *= 1 - k * clamp((h * 0.92 - dist(add(p, n, h), parts)) / h) * 0.75;
      const c = (typeof part.col === 'function' ? part.col(p) : part.col).map((v) => Math.round(clamp(v * (0.25 + 0.75 * ao)) * 255));
      out.p.push(...p); out.n.push(...n); out.c.push(...c); weigh(part.w(p));
      map.set(i, id); return id;
    };
    const n0 = out.f.length;
    for (const t of m.f) if (!t.every((i) => buried[i])) out.f.push(...t.map(base));
    if (process.argv.includes('-v')) console.log('  mảnh', pi, (out.f.length - n0) / 3);
  });
  const g = new THREE.BufferGeometry(), at = (T, a, n, z) => new THREE.BufferAttribute(new T(a), n, z);
  g.setAttribute('position', at(Float32Array, out.p, 3)); g.setAttribute('normal', at(Float32Array, out.n, 3));
  const c4 = []; for (let i = 0; i < out.c.length; i += 3) c4.push(out.c[i], out.c[i + 1], out.c[i + 2], 255);
  g.setAttribute('color', at(Uint8Array, c4, 4, true));
  g.setAttribute('skinIndex', at(Uint8Array, out.si, 4)); g.setAttribute('skinWeight', at(Uint8Array, out.sw, 4, true));
  g.setIndex(out.f);
  const mesh = new THREE.SkinnedMesh(g, new THREE.MeshStandardMaterial({ vertexColors: true })); mesh.name = name; mesh.bind(skeleton, new THREE.Matrix4());
  console.log(name.padEnd(8), out.f.length / 3, 'tam giác,', out.p.length / 3, 'đỉnh');
  return mesh;
}
const root = new THREE.Group(); root.name = 'fighter'; root.add(bones.Hips);
root.add(build(FIGHTER, 'body', 'body'), build(FIGHTER, 'armor', 'armor'), build(FIGHTER, 'helmet', 'helmet'), build(FIGHTER, 'hair', 'hair', HUMAN.hair, []), build(FIGHTER, 'skin', 'skin', HUMAN.fighter, FIGHTER.filter((p) => p.mat !== 'helmet')), build(REFEREE, 'referee', undefined, HUMAN.referee));

/* ---------- 3. clip Mixamo: chỉ giữ xoay + độ cao hông, 20 fps ---------- */
const clips = [], hipScale = J.Hips[1] / 99.8;
for (const f of ['knocked_down', 'getting_up', 'victory', 'defeated']) {
  const c = fbx.parse(ab(`raw/mixamo/${f}.fbx`), '').animations[0], tr = [];
  for (const t of c.tracks) {
    const [b, prop] = t.name.replace('mixamorig', '').split('.');
    if (!(b in bi) || (prop !== 'quaternion' && !(b === 'Hips' && prop === 'position'))) continue;
    const n = Math.max(2, Math.round(c.duration * 20) + 1), times = [], vals = [], it = t.createInterpolant();
    for (let i = 0; i < n; i++) { const tm = (c.duration * i) / (n - 1); times.push(tm); const v = [...it.evaluate(tm)]; vals.push(...(prop === 'position' ? [0, v[1] * hipScale, 0] : v)); }
    tr.push(new t.constructor(`${b}.${prop}`, times, vals));
  }
  clips.push(new THREE.AnimationClip(f, c.duration, tr));
}
const out = await new GLTFExporter().parseAsync(root, { binary: true, animations: clips });
writeFileSync('public/assets/fighter.glb', Buffer.from(out));
console.log(`fighter.glb ${(out.byteLength / 1024).toFixed(0)} KB`);
