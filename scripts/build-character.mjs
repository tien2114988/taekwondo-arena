#!/usr/bin/env node
// Dựng nhân vật: lưới và ảnh từ Blender (raw/blender, xem scripts/blender/build.sh) → lưới có da + bộ xương Mixamo + 4 clip.
//   raw/mixamo/character.fbx  → chỉ lấy hướng bind của xương
//   raw/mixamo/*.fbx          → clip ngã / đứng dậy / ăn mừng / thua
// Ra: src/assets/fighter.glb, head_*.glb và *.webp (cần lệnh cwebp).  Chạy: node scripts/build-character.mjs
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { clamp, smooth } from './sdf.mjs';
import { J, K, spineW, armW, torsoW, jacketW, pantsW, footW, skirtW, tailW } from './model.mjs';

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
parent.Tail = 'Hips'; worldQ.Tail = new THREE.Quaternion();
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

/* ---------- 2. lưới dựng trong Blender (scripts/blender/build.sh) ---------- */
const read = (n) => JSON.parse(readFileSync(`raw/blender/${n}.json`)), cloth = read('cloth');
const head = (p) => spineW(p[1] + 0.075 * smooth(0, 0.06, p[2]) * smooth(1.52, 1.56, p[1])), // cằm và hàm dưới thấp ngang cổ nhưng phải theo đầu
   S = (p) => (p[0] >= 0 ? 'Left' : 'Right');
const flap = (p) => (Math.abs(p[0]) < 0.32 ? smooth(1.03, 0.97, p[1]) : 0); // phần áo dưới đai
const W = {
  jacket: (p) => { const k = flap(p); return k ? mixW(jacketW(p), skirtW(p), k) : jacketW(p); }, shirt: jacketW, pants: pantsW, trousers: pantsW, belt: skirtW, strapbelt: torsoW, tie: torsoW, collar: torsoW,
  vest: (p) => spineW(Math.min(p[1], 1.47)), panel: torsoW, helmet: () => ({ Head: 1 }), chin: () => ({ Head: 1 }), glove: armW, sock: footW, shoe: footW,
  head, hand: armW, foot: footW, eyes: head, brows: head, lashes: head, hair: head, tail: (p) => spineW(p[1] + 0.03),
};
const mixW = (a, b, t) => { const o = {}; for (const k in a) o[k] = a[k] * (1 - t); for (const k in b) o[k] = (o[k] || 0) + b[k] * t; return o; };
const mix = (a, b, t) => a + (b - a) * t;
/** Xẻ áo hai bên hông, từ dưới đai xuống, rồi kéo tà sau thành tấm phẳng rủ thẳng, chừa lại chút nếp. `back` = phần thuộc tà sau, 0..1. */
function straighten(m) {
  const p = m.p.map((q) => [...q]), n = [...m.n], uv = [...m.uv], TOP = 0.89, back = p.map((q) => smooth(0.04, -0.04, q[2])), twin = new Map();
  const key = m.p.map((q) => q.map((v) => v.toFixed(5)).join()), low = (t) => t.every((i) => m.p[i][1] < TOP), rear = (t) => t.reduce((z, i) => z + m.p[i][2], 0) < 0;
  const [fore, aft] = [false, true].map((r) => new Set(m.f.filter((t) => low(t) && rear(t) === r).flat().map((i) => key[i])));
  const f = m.f.map((t) => {
    if (!low(t)) return t;
    const r = rear(t);
    return t.map((i) => {
      const cut = fore.has(key[i]) && aft.has(key[i]) && m.p[i][1] < TOP - 0.012;
      if (cut) p[i][2] = 0; // mép xẻ thẳng một đường, không răng cưa
      if (cut && r) { if (!twin.has(i)) { twin.set(i, p.length); p.push([m.p[i][0], m.p[i][1], 0]); n.push(n[i]); uv.push(uv[i]); back.push(1); } return twin.get(i); }
      back[i] = mix(back[i], +r, smooth(TOP, TOP - 0.03, m.p[i][1])); return i;
    });
  });
  p.forEach((q, i) => { // mặt sau theo một đường cong trơn, xoè dần từ đai xuống gấu
    if (!back[i] || Math.abs(q[0]) > 0.25) return;
    const k = back[i] * smooth(0.985, 0.94, q[1]), t = Math.min(1, Math.max(0, (q[1] - 0.79) / 0.19)), a = Math.atan2(Math.max(0, -q[2]), Math.abs(q[0]));
    const r = ((Math.cos(a) / mix(0.21, 0.171, t)) ** 2.5 + (Math.sin(a) / mix(0.145, 0.121, t)) ** 2.5) ** -0.4;
    q[0] = mix(q[0], Math.sign(q[0]) * r * Math.cos(a), k); q[2] = mix(q[2], -r * Math.sin(a), k);
    if (q[1] < 0.768 && Math.abs(q[0]) < 0.035) q[1] = 0.754; // gấu lõm ở giữa
  });
  const sum = new Map(), at = p.map((q, i) => q.map((v) => v.toFixed(5)).join() + Math.round(back[i]));
  for (const [a, b, c] of f) { const v = V(p[b]).sub(V(p[a])).cross(V(p[c]).sub(V(p[a]))); for (const i of [a, b, c]) sum.set(at[i], (sum.get(at[i]) ?? V([0, 0, 0])).add(v)); }
  return { ...m, p, uv, f, back, n: n.map((v, i) => (back[i] && p[i][1] < 0.985 && Math.abs(p[i][0]) < 0.25 && sum.get(at[i])?.clone().normalize().toArray()) || v) };
}
/** Trọng số từng đỉnh; quanh nách thì san đều theo lưới để giơ tay không gãy khúc. */
function weights(kind, m) {
  let w = m.p.map((q, i) => W[m.tag?.[i] ?? kind](q));
  if (m.back) w = w.map((v, i) => { const k = m.back[i] * flap(m.p[i]); return k ? mixW(v, tailW(m.p[i]), k) : v; });
  if (kind !== 'jacket') return w; // sơ mi có nếp gấp trong nách, san là lòi ra ngoài
  const id = new Map(), key = m.p.map((q, i) => { const k = q.map((v) => v.toFixed(5)).join() + Math.round(m.back?.[i] ?? 0); if (!id.has(k)) id.set(k, id.size); return id.get(k); }), near = [...id].map(() => new Set()), at = []; // đỉnh trùng chỗ (đường cắt UV) tính là một, trừ hai mép xẻ hông
  key.forEach((k, i) => { at[k] = i; });
  for (const t of m.f) for (let e = 0; e < 3; e++) { const a = key[t[e]], b = key[t[(e + 1) % 3]]; near[a].add(b); near[b].add(a); }
  const pit = at.map((i) => { const [x, y] = m.p[i]; return smooth(0.08, 0.13, Math.abs(x)) * smooth(0.36, 0.3, Math.abs(x)) * smooth(1.12, 1.2, y) * smooth(1.46, 1.4, y); });
  let u = at.map((i) => w[i]);
  for (let n = 0; n < 14; n++) u = u.map((a, k) => { if (!pit[k]) return a; const o = {}, z = near[k].size; for (const j of near[k]) for (const b in u[j]) o[b] = (o[b] || 0) + u[j][b] / z; return mixW(a, o, 0.7 * pit[k]); });
  return key.map((k) => u[k]);
}
const NAVY = [0.05, 0.06, 0.1];
/** Ghép các mảnh thành một lưới có da. parts: [[tên trọng số, dữ liệu, màu nhân]] */
function build(name, parts) {
  const p = [], n = [], uv = [], c = [], si = [], sw = [], f = [], loose = [], mo = [], blink = parts.some(([, m]) => m.morph);
  for (const [kind, m, tint = [1, 1, 1]] of parts) {
    const at = p.length / 3;
    const all = weights(kind, m);
    m.p.forEach((q, i) => {
      const w = Object.entries(all[i]).filter(([, v]) => v > 0.004).sort((a, b) => b[1] - a[1]).slice(0, 4), t = w.reduce((a, [, v]) => a + v, 0);
      while (w.length < 4) w.push(['Hips', 0]);
      const k = w.map(([, v]) => Math.round((v / t) * 255)); k[0] += 255 - k.reduce((a, v) => a + v, 0);
      si.push(...w.map(([b]) => bi[b])); sw.push(...k);
      p.push(...q); n.push(...m.n[i]); uv.push(...m.uv[i].map((v) => Math.round(clamp(v) * 65535))); c.push(...tint.map((v) => Math.round(v * 255)), 255);
      loose.push(kind === 'jacket' || kind === 'belt' ? flap(q) * smooth(1, 0.73, q[1]) : 0); mo.push(...(m.morph?.[i] ?? [0, 0, 0]));
    });
    for (const t of m.f) f.push(t[0] + at, t[1] + at, t[2] + at);
  }
  const g = new THREE.BufferGeometry(), A = (T, a, s, z) => new THREE.BufferAttribute(new T(a), s, z);
  g.setAttribute('position', A(Float32Array, p, 3)); g.setAttribute('normal', A(Float32Array, n, 3)); g.setAttribute('uv', A(Uint16Array, uv, 2, true));
  if (c.some((v) => v < 255)) g.setAttribute('color', A(Uint8Array, c, 4, true));
  if (loose.some(Boolean)) g.setAttribute('_loose', A(Float32Array, loose, 1));
  g.setAttribute('skinIndex', A(Uint8Array, si, 4)); g.setAttribute('skinWeight', A(Uint8Array, sw, 4, true)); g.setIndex(f);
  if (blink) { g.morphAttributes.position = [A(Float32Array, mo, 3)]; g.morphTargetsRelative = true; }
  const mesh = new THREE.SkinnedMesh(g, new THREE.MeshStandardMaterial()); mesh.name = name; mesh.bind(skeleton, new THREE.Matrix4());
  console.log(name.padEnd(12), f.length / 3, 'tam giác,', p.length / 3, 'đỉnh');
  return mesh;
}
cloth.jacket = straighten(cloth.jacket);
const part = (...names) => names.map((k) => [k, cloth[k]]);
const root = new THREE.Group(); root.name = 'fighter'; root.add(bones.Hips);
// lên bục thì cởi giáp: 'gear' nhường chỗ cho 'coat' (áo đủ thân, scripts/blender/coat.py)
root.add(build('body', part('pants', 'belt', 'sock')), build('gear', part('jacket', 'vest', 'glove')), build('coat', [['jacket', straighten(read('coat'))]]), build('armor', part('panel')), build('helmet', part('helmet', 'chin')), build('suit', [...part('shirt', 'collar', 'tie', 'strapbelt', 'shoe'), ['trousers', cloth.pants, NAVY]]));
const EXTRA = ['coach', 'minjun', 'kofi', 'omar', 'nils', 'linh', 'anna', 'ada', 'mina', 'bao', 'thu']; // mỗi người một file, web chỉ tải khi có mặt trong trận
function person(who) {
  const m = read(who + '_mesh');
  for (const q of m.skin.p) if (q[2] > 0) q[2] -= 0.03 * smooth(0.012, 0.035, Math.abs(q[0]) - (q[1] - 1.365) * 0.5) * smooth(1.52, 1.48, q[1]) * smooth(1.3, 1.34, q[1]); // ngực khuất trong áo thì lùi vào, khỏi lòi ra khi nhúc nhích vai
  return [build('skin_' + who, [['head', m.skin]]), build('eyes_' + who, ['eyes', 'brows', 'lashes'].map((k) => [k, m[k]])), build('hair_' + who, [['hair', m.hair]]), ...(m.tail ? [build('tail_' + who, [['tail', m.tail]])] : [])];
}
for (const who of ['chung', 'hong', 'referee']) root.add(...person(who));
// ảnh bề mặt
const Q = { cloth: ['-q', '82'], cloth_n: ['-q', '88'], coat_n: ['-q', '86'] };
for (const n of ['cloth', 'cloth_n', 'coat', 'coat_n', ...['chung', 'hong', 'referee', ...EXTRA].flatMap((w) => [w + '_skin', w + '_hair'])]) execFileSync('cwebp', ['-quiet', ...(Q[n] ?? ['-q', '84']), '-alpha_q', '90', '-exact', ...(n.endsWith('_hair') ? ['-resize', '1024', '0'] : n === 'referee_skin' ? ['-resize', '768', '0'] : []), `raw/blender/${n}.png`, '-o', `src/assets/${n}.webp`]);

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
writeFileSync('src/assets/fighter.glb', Buffer.from(out));
console.log(`fighter.glb ${(out.byteLength / 1024).toFixed(0)} KB`);
for (const who of EXTRA) {
  const g = new THREE.Group(); g.name = who; g.add(bones.Hips, ...person(who));
  const o = await new GLTFExporter().parseAsync(g, { binary: true });
  writeFileSync(`src/assets/head_${who}.glb`, Buffer.from(o));
  console.log(who, (o.byteLength / 1024).toFixed(0), 'KB');
}
