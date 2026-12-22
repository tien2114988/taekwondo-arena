#!/usr/bin/env node
// Rút chuyển động mocap (raw/mixamo/*.fbx) thành dáng 42 số của poses.js, 30 khung/giây.
// Ra: src/fighters/motion.json.  Chạy: node scripts/bake-motion.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { J } from './model.mjs';
globalThis.window ??= globalThis;

const FPS = 30, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
const load = (f) => { const b = readFileSync(`raw/mixamo/${f}.fbx`); return new FBXLoader().parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), ''); };
const bonesOf = (o) => { const B = {}; o.updateMatrixWorld(true); o.traverse((x) => { if (x.isBone) B[x.name.replace('mixamorig', '')] ??= x; }); return B; };
const pos = (b) => b.getWorldPosition(V()).multiplyScalar(0.01), quat = (b) => b.getWorldQuaternion(new THREE.Quaternion());

const T = bonesOf(load('character')), bind = Object.fromEntries(Object.keys(T).map((n) => [n, { p: pos(T[n]), q: quat(T[n]).invert() }]));
const d = (a, b) => a.distanceTo(b), j = (n) => V(...J[n]);
const leg = (d(j('LeftUpLeg'), j('LeftLeg')) + d(j('LeftLeg'), j('LeftFoot'))) / (d(bind.LeftUpLeg.p, bind.LeftLeg.p) + d(bind.LeftLeg.p, bind.LeftFoot.p));
const arm = (d(j('LeftArm'), j('LeftForeArm')) + d(j('LeftForeArm'), j('LeftHand'))) / (d(bind.LeftArm.p, bind.LeftForeArm.p) + d(bind.LeftForeArm.p, bind.LeftHand.p));
const footUp = J.LeftFoot[1] - bind.LeftFoot.p.y * leg;

/** Xoay thế giới → [xoay quanh trục đứng, nghiêng tới, nghiêng sang] như facingQ của rig.js. */
function euler(D, prev) {
  const u = UP.clone().applyQuaternion(D), y = Math.max(0.3, u.y), tx = u.x / y, tz = u.z / y;
  const q = new THREE.Quaternion().setFromUnitVectors(UP, V(tx, 1, tz).normalize()).invert().multiply(D);
  let yaw = 2 * Math.atan2(q.y, q.w);
  while (yaw - prev > Math.PI) yaw -= Math.PI * 2; while (yaw - prev < -Math.PI) yaw += Math.PI * 2;
  return [yaw, tz, tx];
}
const out = {}, CLIPS = ['fighting_idle', 'roundhouse_kick', 'mma_kick', 'axe_kick', 'spinning_back_kick', 'jab', 'body_block', 'body_hit', 'head_hit', 'step_backward', 'step_forward'];
for (const f of CLIPS) {
  const o = load(f), B = bonesOf(o), clip = o.animations[0], m = new THREE.AnimationMixer(o), frames = [], n = Math.round(clip.duration * FPS);
  m.clipAction(clip).play();
  let yh = -0.8, yc = -0.7;
  for (let i = 0; i <= n; i++) {
    m.setTime(Math.min(clip.duration * 0.9999, i / FPS)); o.updateMatrixWorld(true);
    const D = (b) => quat(B[b]).multiply(bind[b].q), hip = pos(B.Hips).multiplyScalar(leg); hip.y += footUp;
    const h = euler(D('Hips'), yh), c = euler(D('Spine2'), yc); yh = h[0]; yc = c[0];
    const chest = new THREE.Quaternion().setFromUnitVectors(UP, V(c[2], 1, c[1]).normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(UP, c[0])), inv = chest.clone().invert();
    const legs = [], hands = [], elbows = [];
    for (const s of ['Left', 'Right']) {
      const U = pos(B[s + 'UpLeg']), K = pos(B[s + 'Leg']), A = pos(B[s + 'Foot']), toe = V().subVectors(pos(B[s + 'ToeBase']), A).normalize();
      const along = V().subVectors(A, U).normalize(), knee = V().subVectors(K, U); knee.addScaledVector(along, -knee.dot(along));
      if (knee.length() < 0.03) knee.copy(V(0, 0, 1).applyQuaternion(D(s + 'Leg'))); // chân thẳng: lấy hướng xương ống chân
      const a = V().subVectors(A, pos(B.Hips)).multiplyScalar(leg).add(hip);
      legs.push(...a.toArray(), ...toe.toArray(), ...knee.normalize().toArray());
      const S = pos(B[s + 'Arm']), E = pos(B[s + 'ForeArm']), W = pos(B[s + 'Hand']);
      const w = V().subVectors(W, S).multiplyScalar(arm).applyQuaternion(inv).add(j(s + 'Arm')).sub(j('Spine1')); // quanh vai, hệ ngực
      const ax = V().subVectors(W, S).normalize(), e = V().subVectors(E, S); e.addScaledVector(ax, -e.dot(ax)).normalize().applyQuaternion(inv);
      hands.push(...w.toArray()); elbows.push(...e.toArray());
    }
    frames.push([...hip.toArray(), ...h, ...c, ...legs, ...hands, 0, 1.28, 0.68, ...elbows].map((v) => Math.round(v * 1000) / 1000));
  }
  out[f] = frames;
}
writeFileSync('src/fighters/motion.json', JSON.stringify(out));
console.log('tỉ lệ chân', leg.toFixed(3), 'tay', arm.toFixed(3), Object.entries(out).map(([k, v]) => `${k}:${v.length}`).join(' '), (JSON.stringify(out).length / 1024).toFixed(0) + ' KB');
