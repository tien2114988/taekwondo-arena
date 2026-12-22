import * as THREE from 'three';
import { clone as skeletonClone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { Rig } from '../fighters/rig.js';
import { dress } from '../fighters/fighter.js';
import { STANCE, lerpPose } from '../fighters/poses.js';

/** Dáng trọng tài: hệ pose của võ sĩ, đứng thẳng nhìn ra khán giả (+Z). hF = tay trái, hB = tay phải. */
const stand = (hF, hB, yaw = 0, lean = 0.03, w = 0.17) => {
  const p = STANCE.slice();
  p.splice(0, 9, 0, 0.955, 0, yaw * 0.4, lean, 0, yaw, lean * 2, 0);
  p.splice(9, 18, w, 0.09, 0.03, 0.3, -0.5, 1, 0.2, 0, 1, -w, 0.09, -0.03, -0.3, -0.5, 1, -0.2, 0, 1);
  p.splice(27, 6, ...hF, ...hB);
  p.splice(36, 6, 0.45, -1, -0.35, -0.45, -1, -0.35);
  return p;
};
const L = [0.33, -0.33, 0.1], R = [-0.33, -0.33, 0.1];
const POSE = {
  idle: stand([0.3, -0.16, 0.2], [-0.3, -0.16, 0.2], 0, 0.08, 0.24),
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
    for (const n of ['body', 'armor', 'skin']) model.getObjectByName(n).removeFromParent();
    dress(model.getObjectByName('referee'), { roughness: 0.72, wrinkle: 0.6 });
    this.rig = new Rig(model);
    this.root = new THREE.Group();
    this.root.add(model);
    this.root.position.z = -1.9;
    scene.add(this.root);
    this.pose = POSE.idle.slice();
    this.queue = [];
    this.t = 0;
  }

  /** @param {string} g shijak | kalyeo | chung | hong | winchung | winhong */
  signal(g) {
    this.queue = { shijak: [['open', 0.35], ['close', 0.45]], kalyeo: [['break', 0.8]], chung: [['right', 1.3]], hong: [['left', 1.3]], winchung: [['winR', 1e9]], winhong: [['winL', 1e9]] }[g].map((q) => [...q]);
  }
  reset() { this.queue = []; }

  update(dt, a, b, counting) {
    this.t += dt;
    let want = POSE.idle;
    if (counting) want = Math.sin((counting.t / 0.38) * Math.PI * 2) > 0 ? POSE.count : POSE.idle;
    else if (this.queue.length) { want = POSE[this.queue[0][0]]; if ((this.queue[0][1] -= dt) <= 0) this.queue.shift(); }
    const p = lerpPose(this.pose, want, 1 - Math.exp(-14 * dt), this.pose), x = this.root.position.x;
    const goal = Math.max(-2.6, Math.min(2.6, (a.x + b.x) / 2)), v = Math.max(-1.6, Math.min(1.6, (goal - x) * 2));
    this.root.position.x += v * dt;
    // bước ngang theo trận đấu
    const q = p.slice(), s = Math.min(1, Math.abs(v)), w = Math.sin(this.t * 9);
    q[1] += Math.sin(this.t * 2.2) * 0.004;
    q[10] += Math.max(0, w) * 0.07 * s; q[19] += Math.max(0, -w) * 0.07 * s;
    q[9] += w * 0.05 * s; q[18] += w * 0.05 * s;
    this.rig.apply(q, false, 1);
  }
}
