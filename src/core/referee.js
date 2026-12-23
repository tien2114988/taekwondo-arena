import * as THREE from 'three';
import { clone as skeletonClone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { Rig } from '../fighters/rig.js';
import { dress } from '../fighters/fighter.js';
import { dressSkin, keepOnly } from '../fighters/skin.js';
import { stand, lerpPose } from '../fighters/poses.js';

const L = [0.27, -0.37, 0.08], R = [-0.27, -0.37, 0.08];
const POSE = {
  idle: stand(L, R, 0, 0.03, 0.17),
  open: stand([0.62, 0.2, 0.18], [-0.62, 0.2, 0.18]),              // "Shijak": dang hai tay…
  close: stand([0.12, 0.12, 0.46], [-0.12, 0.12, 0.46]),           // …rồi khép lại
  break: stand([0.3, -0.2, 0.18], [-0.02, 0.1, 0.62], 0.1, 0.16),  // "Kal-yeo": tay chém xuống giữa
  left: stand([0.68, 0.24, 0.12], R, 0.15), right: stand(L, [-0.68, 0.24, 0.12], -0.15), // chỉ người bị phạt
  winL: stand([0.42, 0.72, 0.08], R), winR: stand(L, [-0.42, 0.72, 0.08]),               // giơ tay phía người thắng
  count: stand(L, [-0.16, 0.24, 0.42], -0.15, 0.2),
};

/** Trọng tài chính: theo giữa hai võ sĩ, ra hiệu theo sự kiện trận đấu. Chỉ là hình ảnh. */
export class Referee {
  constructor(scene, store) {
    const model = skeletonClone(store.source);
    keepOnly(model, ['suit', 'skin_referee', 'eyes_referee', 'hair_referee']);
    dress(model.getObjectByName('suit'), store, { roughness: 0.78, wrinkle: 0.25 });
    dressSkin(model, store, 'referee');
    this.rig = new Rig(model);
    this.root = new THREE.Group();
    this.root.add(model);
    scene.add(this.root);
    this.pose = POSE.idle.slice();
    this.t = 0;
    this.reset();
  }

  /** @param {string} g shijak | kalyeo | gonggyeok | chung | hong | both | winchung | winhong */
  signal(g) {
    this.queue = {
      shijak: [['open', 0.35], ['close', 0.45]], kalyeo: [['break', 0.8]], gonggyeok: [['open', 0.3], ['close', 0.5]],
      chung: [['right', 1.5]], hong: [['left', 1.5]], both: [['right', 0.8], ['left', 0.8]], winchung: [['winR', 1e9]], winhong: [['winL', 1e9]],
    }[g].map((q) => [...q]);
    this.near = /^(kalyeo|chung|hong|both|win)/.test(g); // dừng trận thì bước vào gần
  }
  reset() { this.queue = []; this.near = false; this.at = null; }

  /** Luôn đứng phía đối diện máy quay, nhìn được cả hai người. */
  update(dt, a, b, counting) {
    this.t += dt;
    let want = POSE.idle;
    if (counting) want = Math.sin((counting.t / 0.38) * Math.PI * 2) > 0 ? POSE.count : POSE.idle;
    else if (this.queue.length) { want = POSE[this.queue[0][0]]; if ((this.queue[0][1] -= dt) <= 0) this.queue.shift(); }
    else this.near = false;
    const p = lerpPose(this.pose, want, 1 - Math.exp(-14 * dt), this.pose);
    const ax = b.x - a.x, az = b.z - a.z, d = Math.hypot(ax, az) || 1, r = counting || this.near ? 1.25 : 1.95;
    const gx = (a.x + b.x) / 2 + (az / d) * r, gz = (a.z + b.z) / 2 - (ax / d) * r;
    this.at ??= { x: gx, z: gz, yaw: 0 };
    const at = this.at, dx = gx - at.x, dz = gz - at.z, far = Math.hypot(dx, dz), v = far < 0.12 ? 0 : Math.min(2.8, far * 2.4);
    if (v) { at.x += (dx / far) * v * dt; at.z += (dz / far) * v * dt; }
    const face = Math.atan2((a.x + b.x) / 2 - at.x, (a.z + b.z) / 2 - at.z) - at.yaw;
    at.yaw += Math.atan2(Math.sin(face), Math.cos(face)) * (1 - Math.exp(-6 * dt));
    this.root.position.set(at.x, 0, at.z);
    this.root.rotation.y = at.yaw;
    // bước chân theo hướng đang đi
    const q = p.slice(), s = Math.min(1, v), w = Math.sin(this.t * 9), sn = Math.sin(at.yaw), cs = Math.cos(at.yaw);
    const side = far ? (dx * cs - dz * sn) / far : 0, fwd = far ? (dx * sn + dz * cs) / far : 0;
    q[1] += Math.sin(this.t * 2.2) * 0.004;
    for (const [i, k] of [[9, 1], [18, -1]]) { q[i + 1] += Math.max(0, w * k) * 0.07 * s; const o = Math.cos(this.t * 9) * -k * 0.13 * s; q[i] += o * side; q[i + 2] += o * fwd; }
    this.rig.apply(q, false, 1);
  }
}
