import * as THREE from 'three';

/**
 * Áp một pose (xem poses.js) lên skeleton bằng IK 2 khớp giải tích.
 * Mọi phép tính ở hệ toạ độ võ sĩ (gốc = giữa hai chân, +Z = đối thủ).
 */
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0), SIDE = V(1, 0, 0);
const HOGU = { a: 0.215, b: 0.178, lo: 1.03, hi: 1.39 }; // khối giáp quanh thân, xem scripts/model.mjs
const ARM_R = 0.052;
const _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _a = V(), _b = V(), _c = V();

/** Quaternion của hệ trục có Y = dir, X ≈ hinge. */
function basis(dir, hinge) {
  const y = _a.copy(dir).normalize(), z = _b.crossVectors(hinge, y).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(_m.makeBasis(V().crossVectors(y, z), y, z));
}
function facingQ(yaw, tz, tx) {
  return new THREE.Quaternion().setFromUnitVectors(UP, V(tx, 1, tz).normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(UP, yaw));
}

export class Rig {
  /** @param {THREE.Object3D} model đang ở tư thế bind (T-pose), chưa xoay */
  constructor(model) {
    this.bones = {};
    model.updateMatrixWorld(true);
    const inv = model.matrixWorld.clone().invert();
    this.bind = {};
    model.traverse((o) => {
      if (!o.isBone) return;
      this.bones[o.name] = o;
      const m = inv.clone().multiply(o.matrixWorld), p = V(), q = new THREE.Quaternion();
      m.decompose(p, q, V());
      this.bind[o.name] = { p, q, local: o.position.clone(), lq: o.quaternion.clone() };
    });
    const limb = (a, b, c, pole) => {
      const A = this.bind[a].p, B = this.bind[b].p, C = this.bind[c].p;
      const inv2 = (p, q) => { const d = V().subVectors(q, p); return basis(d, V().crossVectors(d, pole)).invert(); };
      return { a, b, c, l1: A.distanceTo(B), l2: B.distanceTo(C), i1: inv2(A, B), i2: inv2(B, C) };
    };
    this.limbs = {};
    for (const s of ['Left', 'Right']) {
      this.limbs[s + 'Leg'] = limb(s + 'UpLeg', s + 'Leg', s + 'Foot', V(0, 0, 1));
      this.limbs[s + 'Arm'] = limb(s + 'Arm', s + 'ForeArm', s + 'Hand', V(0, 0, -1));
      const f = this.bind[s + 'Foot'].p, t = this.bind[s + 'ToeBase'].p;
      this.limbs[s + 'Leg'].toe = f.distanceTo(t);
      this.limbs[s + 'Leg'].foot = basis(V().subVectors(t, f).setX(0), SIDE).invert();
    }
    this.names = Object.keys(this.bones);
    this.clipQ = this.names.map((n) => this.bones[n].quaternion.clone());
    this.clipHip = this.bones.Hips.position.clone();
    this.q = {}; this.p = {};
  }

  /** Đặt xương về kết quả của mixer frame trước (mixer chỉ ghi khi giá trị đổi). */
  beforeMixer() {
    this.names.forEach((n, i) => this.bones[n].quaternion.copy(this.clipQ[i]));
    this.bones.Hips.position.copy(this.clipHip);
  }
  afterMixer() {
    this.names.forEach((n, i) => this.clipQ[i].copy(this.bones[n].quaternion));
    this.clipHip.copy(this.bones.Hips.position);
  }

  /** Đặt hướng (hệ võ sĩ) cho một xương, tính luôn vị trí khớp. */
  set(n, parent, worldQ, k) {
    const b = this.bones[n], pq = this.q[parent];
    this.p[n] = V().copy(this.bind[n].local).applyQuaternion(pq).add(this.p[parent]);
    this.q[n] = worldQ;
    b.quaternion.slerp(pq.clone().invert().multiply(worldQ), k);
  }

  ik(limb, parent, target, pole, k) {
    const { a, b, c, l1, l2 } = limb;
    const A = V().copy(this.bind[a].local).applyQuaternion(this.q[parent]).add(this.p[parent]);
    const dir = V().subVectors(target, A);
    const d = Math.min(Math.max(dir.length(), 0.12), (l1 + l2) * 0.998);
    dir.normalize();
    const perp = V().copy(pole).addScaledVector(dir, -pole.dot(dir));
    if (perp.lengthSq() < 1e-5) perp.set(dir.y, -dir.x, 0.01).addScaledVector(dir, -perp.dot(dir));
    perp.normalize();
    const cos = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), sin = Math.sqrt(Math.max(0, 1 - cos * cos));
    const mid = V().copy(A).addScaledVector(dir, cos * l1).addScaledVector(perp, sin * l1);
    const end = V().copy(A).addScaledVector(dir, d);
    const hinge = V().crossVectors(dir, perp);
    const q1 = basis(V().subVectors(mid, A), hinge).multiply(limb.i1), q2 = basis(V().subVectors(end, mid), hinge).multiply(limb.i2);
    this.set(a, parent, q1.clone().multiply(this.bind[a].q), k);
    this.set(b, a, q2.clone().multiply(this.bind[b].q), k);
    return { hinge, q2, c };
  }

  /** Điểm trong hệ võ sĩ → toạ độ bàn tay trong pose (hệ ngực khung vừa rồi). Ghi thẳng vào `v`. */
  hand(v) { return v.sub(this.p.Spine1).applyQuaternion(_q.copy(this.chest).invert()); }

  /** Khoảng cách từ điểm tới mặt giáp (âm = đâm vào giáp). `nor` nhận hướng đẩy ra. */
  hoguDist(pt, nor) {
    const q = V().subVectors(pt, this.hogu.p).applyQuaternion(this.hogu.iq), y = Math.max(HOGU.lo - 1.2 - q.y, q.y - (HOGU.hi - 1.2));
    const r = Math.hypot(q.x / HOGU.a, q.z / HOGU.b) || 1e-3, side = (r - 1) * HOGU.b;
    if (nor) nor.set(q.x / HOGU.a, 0, q.z / HOGU.b).normalize().applyQuaternion(this.hogu.q);
    return y > 0 ? Math.hypot(y, Math.max(0, side)) : Math.max(side, y);
  }

  /** Độ lún của cánh tay vào giáp với khuỷu E và cổ tay W. */
  armSink(A, E, W) {
    let s = 0;
    for (const [p, q, t] of [[A, E, 0.6], [A, E, 0.8], [A, E, 1], [E, W, 0.35], [E, W, 0.7], [E, W, 1.25]]) s = Math.max(s, ARM_R - this.hoguDist(_c.lerpVectors(p, q, t)));
    return s;
  }

  /** Xoay khuỷu quanh trục vai–cổ tay tới chỗ gần nhất mà tay không xuyên giáp. */
  clearPole(limb, parent, target, pole) {
    const A = V().copy(this.bind[limb.a].local).applyQuaternion(this.q[parent]).add(this.p[parent]);
    const n = V(), d = ARM_R + 0.02 - this.hoguDist(target, n);
    if (d > 0) target.addScaledVector(n, d); // bàn tay trượt ra mặt giáp
    const dir = V().subVectors(target, A), D = Math.min(Math.max(dir.length(), 0.12), (limb.l1 + limb.l2) * 0.998); dir.normalize();
    const perp = V().copy(pole).addScaledVector(dir, -pole.dot(dir)).normalize(), W = V().copy(A).addScaledVector(dir, D);
    const cos = (limb.l1 ** 2 + D * D - limb.l2 ** 2) / (2 * limb.l1 * D), sin = Math.sqrt(Math.max(0, 1 - cos * cos));
    let best = perp, cost = Infinity;
    for (let i = 0; i <= 28; i++) {
      const ang = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.11, v = V().copy(perp).applyAxisAngle(dir, ang);
      const c = this.armSink(A, V().copy(A).addScaledVector(dir, cos * limb.l1).addScaledVector(v, sin * limb.l1), W) * 40 + ang * ang * 0.25;
      if (c < cost) { cost = c; best = v; }
    }
    return best;
  }

  /**
   * @param {number[]} P pose phẳng  @param {boolean} mir thế chân phải trước
   * @param {number} k trọng số so với clip Mixamo đang phát
   */
  apply(P, mir, k) {
    if (k <= 0) return this.tail();
    const s = mir ? -1 : 1, B = this.bind;
    const v = (i) => V(P[i] * s, P[i + 1], P[i + 2]);
    const hipD = facingQ(P[3] * s, P[4], P[5] * s), chD = facingQ(P[6] * s, P[7], P[8] * s);

    this.chest = chD;
    const hips = this.bones.Hips;
    this.p.Hips = v(0);
    { // hông không được cao hơn tầm chân trụ, nếu không chân trụ bị nhấc khỏi sàn
      const front = P[10] < P[19], side = front === !mir ? 'Left' : 'Right', limb = this.limbs[side + 'Leg'], t = v(front ? 9 : 18);
      const j = V().copy(this.bind[side + 'UpLeg'].local).applyQuaternion(hipD.clone().multiply(B.Hips.q)).add(this.p.Hips), r = (limb.l1 + limb.l2) * 0.995;
      const top = t.y + Math.sqrt(Math.max(0, r * r - (j.x - t.x) ** 2 - (j.z - t.z) ** 2));
      if (j.y > top) this.p.Hips.y -= j.y - top;
    }
    this.q.Hips = hipD.clone().multiply(B.Hips.q);
    hips.quaternion.slerp(this.q.Hips, k);
    hips.position.lerp(this.p.Hips, k);

    [['Spine', 'Hips', 0.35], ['Spine1', 'Spine', 0.7], ['Spine2', 'Spine1', 1]].forEach(([n, p, t]) =>
      this.set(n, p, hipD.clone().slerp(chD, t).multiply(B[n].q), k));
    // mắt luôn dõi theo đối thủ, nhưng cổ chỉ xoay được ~70°
    const yaw = Math.atan2(Math.sin(P[6] * s), Math.cos(P[6] * s));
    const headYaw = Math.abs(yaw) > 1.25 ? yaw - Math.sign(yaw) * 1.25 : 0;
    const headD = facingQ(headYaw, P[7] * 0.35 + Math.max(0, P[7] - 0.6) * 1.2, P[8] * s * 0.4); // gập sâu (cúi chào) thì đầu theo lưng
    this.set('Neck', 'Spine2', chD.clone().slerp(headD, 0.5).multiply(B.Neck.q), k);
    this.set('Head', 'Neck', headD.multiply(B.Head.q), k);

    this.hogu = { q: chD.clone().slerp(hipD, 0.35) };
    this.hogu.iq = this.hogu.q.clone().invert();
    this.hogu.p = this.p.Spine1;

    const F = mir ? 'Right' : 'Left', K = mir ? 'Left' : 'Right';
    for (const [side, i] of [[F, 9], [K, 18]]) {
      const target = v(i), limb = this.limbs[side + 'Leg'], toe = v(i + 3).normalize();
      const drop = (0.027 - target.y) / limb.toe; // mũi chân không được thấp hơn sàn
      if (toe.y < drop) { const h = Math.hypot(toe.x, toe.z) || 1, f = Math.sqrt(Math.max(0, 1 - drop * drop)) / h; toe.set(toe.x * f, Math.max(-1, drop), toe.z * f); }
      const r = this.ik(limb, 'Hips', target, v(i + 6), k);
      const flat = V().crossVectors(UP, toe).normalize(), up = Math.min(1, Math.max(0, (target.y - 0.25) / 0.35));
      const hinge = flat.lerp(r.hinge.negate(), up);
      if (hinge.lengthSq() < 0.02) hinge.copy(r.hinge);
      this.set(side + 'Foot', side + 'Leg', basis(toe, hinge).multiply(limb.foot).multiply(B[side + 'Foot'].q), k);
      this.bones[side + 'ToeBase'].quaternion.slerp(B[side + 'ToeBase'].lq, k);
    }
    for (const [side, i] of [[F, 27], [K, 30]]) {
      const limb = this.limbs[side + 'Arm'], target = v(i).applyQuaternion(chD).add(this.p.Spine1);
      if (i === 30 && P[33]) target.lerp(V(0, P[34], P[35]), P[33]);
      // xương vai đưa theo hướng bàn tay một chút
      const sh = V().copy(this.bind[side + 'Shoulder'].local).applyQuaternion(this.q.Spine2).add(this.p.Spine2);
      const rest = V(side === 'Left' ? 1 : -1).applyQuaternion(chD), reach = new THREE.Quaternion().setFromUnitVectors(rest, V().subVectors(target, sh).normalize());
      this.set(side + 'Shoulder', 'Spine2', new THREE.Quaternion().slerp(reach, 0.2).multiply(chD).multiply(B[side + 'Shoulder'].q), k);
      const e = i + 9, out = V(P[e] * s, P[e + 1], P[e + 2]).applyQuaternion(chD); // hướng khuỷu
      const r = this.ik(limb, side + 'Shoulder', target, this.clearPole(limb, side + 'Shoulder', target, out), k);
      this.set(side + 'Hand', side + 'ForeArm', r.q2.multiply(B[side + 'Hand'].q), k);
    }
    this.tail();
  }

  /** Tà áo sau rủ thẳng xuống đất, chỉ bị đùi đưa ra sau hoặc mặt thảm hất lên. Tính từ xương nên clip hay IK đều đúng. */
  tail() {
    const B = this.bind, b = this.bones, back = (v) => Math.atan2(-v.z, Math.abs(v.x) - v.y);
    const legs = ['Left', 'Right'].map((s) => back(V().copy(B[s + 'Leg'].local).applyQuaternion(b[s + 'UpLeg'].quaternion).applyQuaternion(B.Hips.q).normalize()));
    const turn = b.Hips.quaternion.clone().multiply(_q.copy(B.Hips.q).invert()), down = V(0, -1, 0).applyQuaternion(turn.invert()); // hướng rơi, nhìn từ hông
    const lean = Math.atan2(-down.z, Math.max(0.2, -down.y)), hang = lean * THREE.MathUtils.smoothstep(-down.y, 0.3, 0.8);
    let a = Math.max(-0.4 /* mông chặn lại */, hang, legs[0] - 0.2, legs[1] - 0.2);
    const room = (b.Hips.position.y - 0.05) / 0.23; // ngồi bệt thì gấu áo xoè ra trên thảm
    if (room < 1 && Math.cos(a - lean) > room) a = lean + Math.acos(Math.max(-1, room));
    _m.makeRotationZ(Math.max(-0.35, Math.min(0.35, Math.atan2(down.x, Math.max(0.2, -down.y)) * 0.5)));
    b.Tail.quaternion.setFromAxisAngle(SIDE, Math.min(a, 1.9)).multiply(_q.setFromRotationMatrix(_m)).premultiply(B.Tail.lq);
  }
}
