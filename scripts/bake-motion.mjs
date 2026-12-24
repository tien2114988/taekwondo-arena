#!/usr/bin/env node
// Rút chuyển động mocap thành dáng 42 số của poses.js:
//   raw/karate/*.c3d  võ sĩ 4 đẳng thật (Vicon 200 Hz) → đòn đá, đấm, 60 khung/giây
//   raw/mixamo/*.fbx  → nhún, đá chẻ, đá xoay sau, trúng đòn, 30 khung/giây
// Ra: src/fighters/motion.json.  Chạy: node scripts/bake-motion.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { J } from './model.mjs';
import { readC3D } from './c3d.mjs';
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
const out = {}, CLIPS = ['fighting_idle', 'body_hit', 'head_hit', 'spinning_back_kick'];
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

/* ---------------------------------------------------------------- võ sĩ thật (C3D) */
// Hệ Vicon: Z lên, đá về phía -Y. Hệ game: Y lên, Z tới đối thủ, X bên trái.
const KFPS = 60, KARATE = { // tên: [file, giây bắt đầu, giây kết thúc]
  k_dam: ['S01-E01-T01', 1, 3], k_thap: ['S03-E01-T01', 3.3, 4.9], k_cao: ['S04-E01-T02', 1.05, 2.6], k_xoay: ['S05-E01-T02', 1.2, 2.75], k_thang: ['S02-E01-T01', 1.4, 2.9],
};
const G = 0.09, mid = (a, b) => a.clone().add(b).multiplyScalar(0.5), unit = (a) => a.normalize();
const frameQ = (left, up) => { const x = unit(left.clone()), z = unit(V().crossVectors(x, up)), y = V().crossVectors(z, x); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); };
for (const [name, [file, ta, tb]] of Object.entries(KARATE)) {
  const c = readC3D(`raw/karate/2017-01-31-B0367-${file}.c3d`), ix = Object.fromEntries(c.labels.map((l, i) => [l, i]));
  const at = (t, n) => { const f = t * c.rate, i = Math.floor(f), a = c.frames[i][ix[n]], b = c.frames[i + 1][ix[n]] || a, k = f - i, m = a.map((v, d) => (v + (b[d] - v) * k) / 1000); return V(m[0], m[2], -m[1]); };
  const len = (a, b, t) => d(at(t, a), at(t, b)), t0 = ta, L = (len('LHJC', 'LKJC', t0) + len('LKJC', 'LAJC', t0) + len('RHJC', 'RKJC', t0) + len('RKJC', 'RAJC', t0)) / 2, AR = (len('LSJC', 'LEJC', t0) + len('LEJC', 'LWJC', t0) + len('RSJC', 'REJC', t0) + len('REJC', 'RWJC', t0)) / 2;
  const kl = (d(j('LeftUpLeg'), j('LeftLeg')) + d(j('LeftLeg'), j('LeftFoot'))) / L, ka = (d(j('LeftArm'), j('LeftForeArm')) + d(j('LeftForeArm'), j('LeftHand'))) / AR;
  let floor = 9; for (let t = ta; t < tb; t += 0.02) floor = Math.min(floor, at(t, 'LAJC').y, at(t, 'RAJC').y);
  const o0 = mid(at(ta, 'LAJC'), at(ta, 'RAJC')), frames = [], peak = { r: 0 };
  let yh = -0.6, yc = -0.6;
  for (let i = 0; i <= Math.round((tb - ta) * KFPS); i++) {
    const t = ta + i / KFPS, P = (n) => { const p = at(t, n); return V((p.x - o0.x) * kl, (p.y - floor) * kl + G, (p.z - o0.z) * kl); };
    const lh = P('LHJC'), rh = P('RHJC'), hc = mid(lh, rh), left = lh.clone().sub(rh);
    const pf = mid(P('LASI'), P('RASI')).sub(mid(P('LPSI'), P('RPSI'))), pup = V().crossVectors(pf, left);
    const H = frameQ(left, pup).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -0.2)); // chậu người thật vốn nghiêng trước ~11 độ
    const C = frameQ(P('LSJC').sub(P('RSJC')), mid(P('C7'), P('CLAV')).sub(mid(P('T10'), P('STRN'))));
    const h = euler(H, yh), ch = euler(C, yc); yh = h[0]; yc = ch[0];
    const chest = new THREE.Quaternion().setFromUnitVectors(UP, V(ch[2], 1, ch[1]).normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(UP, ch[0])), inv = chest.clone().invert();
    const hip = hc.clone().add(V(0, J.Hips[1] - J.LeftUpLeg[1], 0).applyQuaternion(H));
    const legs = [], hands = [], elbows = [];
    for (const [s, sg, side] of [['L', 1, 'Left'], ['R', -1, 'Right']]) {
      const U = P(s + 'HJC'), K = P(s + 'KJC'), A = P(s + 'AJC'), toeM = P(s + 'TOE'), heel = P(s + 'HEE');
      const along = unit(A.clone().sub(U)), knee = K.clone().sub(U); knee.addScaledVector(along, -knee.dot(along));
      const axis = V().crossVectors(along, P(s + 'KNE').sub(K)).multiplyScalar(sg).normalize(), bend = Math.min(1, knee.length() / 0.09);
      const pole = unit(knee.normalize().multiplyScalar(bend).addScaledVector(axis, 1 - bend));
      const fw = unit(toeM.clone().sub(heel)), up = A.clone().sub(mid(toeM, heel)); up.addScaledVector(fw, -up.dot(fw)).normalize();
      legs.push(...A.toArray(), ...fw.multiplyScalar(0.8).addScaledVector(up, -0.6).toArray(), ...pole.toArray());
      const S = P(s + 'SJC'), E = P(s + 'EJC'), W = P(s + 'WJC');
      hands.push(...W.clone().sub(S).multiplyScalar(ka / kl).applyQuaternion(inv).add(j(side + 'Arm')).sub(j('Spine1')).toArray());
      const ax = unit(W.clone().sub(S)), e = E.clone().sub(S); e.addScaledVector(ax, -e.dot(ax)).normalize().applyQuaternion(inv); elbows.push(...e.toArray());
    }
    const r = legs[11] - hip.z; if (r > peak.r) Object.assign(peak, { r, t: i / KFPS, y: legs[10] });
    frames.push([...hip.toArray(), ...h, ...ch, ...legs, ...hands, 0, 1.28, 0.68, ...elbows].map((v) => Math.round(v * 1000) / 1000));
  }
  out[name] = frames;
  console.log(name, 'tỉ lệ', kl.toFixed(3), peak.t ? `chân vươn xa nhất ${peak.r.toFixed(2)} m lúc ${peak.t.toFixed(2)}s, cao ${peak.y.toFixed(2)}` : '');
}
writeFileSync('src/fighters/motion.json', JSON.stringify(out));
console.log('tỉ lệ chân', leg.toFixed(3), 'tay', arm.toFixed(3), Object.entries(out).map(([k, v]) => `${k}:${v.length}`).join(' '), (JSON.stringify(out).length / 1024).toFixed(0) + ' KB');
