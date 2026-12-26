/** Ba buổi tập trước giải (career/camp.js), trong phòng tập ban đêm: chạy bộ mặc áo khoác kín, đá vợt thầy cầm, sparring mặc võ phục không giáp. App: view/gym.gd. */
import * as THREE from 'three';
import { tr } from './lang.js';
import { silver } from './backstage.js';
import { Official } from './referee.js';
import { trackSuit } from '../fighters/surface.js';
import { RUN_STRIDE, runPose, stand } from '../fighters/poses.js';

const REST = stand([0.27, -0.37, 0.08], [-0.27, -0.37, 0.08], 0, 0.03, 0.17), V = new THREE.Vector3();
const R = 4.1;                                       // bán kính vòng chạy
const SLOW = 0.7, FAST = 1.25, TAP = 0.2, FADE = 0.3; // nhịp chạy: dưới, trên mức này là sai nhịp; mỗi lần bấm cộng TAP, mỗi giây tự giảm FADE
const LEG = 2.4;                                     // chạy đúng nhịp bấy nhiêu giây thì được một chấm
export const LEGS = 6;                               // số chấm; mỗi chấm một phần của JOBS.run
const BACK = 0.57, SIDE = 0.32, LOW = 1.14, HIGH = 1.66, DOWN = 0.94; // thầy đứng lùi sau và lệch sang bên đích đá; cao của lá vợt
const GRIP = 0.21, PALM = 0.075; // từ giữa lá vợt xuống chỗ nắm, từ chỗ nắm về cổ tay
/** Dáng cầm vợt: chân trước chân sau, chùng gối, tay kia để trước bụng. */
const HOLD = (() => { const p = stand([0.2, -0.1, 0.4], [-0.13, -0.2, 0.27], 0.1, 0.1, 0.15); p[1] = 0.93; p[11] = -0.2; p[12] = 0.55; p[20] = 0.22; return p; })();

export class Gym {
  /** @param {{scene:object, store:object, coach:object, rig:object, hud:object, referee:object, chung:object, hong:object, onDone:()=>void}} d */
  constructor(d) {
    Object.assign(this, d);
    this.on = '';
    this.runner = new Official(d.scene, d.store, ['suit'], 'chung', { roughness: 0.5, wrinkle: 0.06 });
    trackSuit(this.runner.model.getObjectByName('suit'), d.store, true);
    this.pad = paddle(); d.scene.add(this.pad);
    this.show(false);
  }
  show(b) { this.runner.root.visible = this.pad.visible = b; }

  /** @param {'run'|'paddle'|'spar'} kind  @param {object} me mặt của mình */
  start(kind, me) {
    const { chung, hong, coach, runner, rig } = this;
    Object.assign(this, { on: kind, t: 0, a: 0, pace: 0.95, far: 0, ok: 0, good: 0, cue: '', done: false, y: DOWN, bang: 0 });
    silver(coach, true); coach.root.visible = true; this.referee.root.visible = false;
    coach.at = kind === 'run' ? { x: 0, z: 0, yaw: 0 } : kind === 'spar' ? { x: 0, z: -2.4, yaw: 0 } : this.post();
    chung.root.visible = kind !== 'run'; hong.root.visible = kind === 'spar'; runner.root.visible = kind === 'run'; this.pad.visible = kind === 'paddle';
    for (const f of [chung, hong]) { f.armed(false); f.wearHelmet(false); f.held.visible = false; f.ring.visible = false; }
    if (kind === 'paddle') coach.grip = (q) => this.grip(q);
    if (kind !== 'run') return;
    runner.face(me.who, me.tone);
    rig.play(() => { const a = this.a + 0.62, { x, z } = this.spot(); return { pos: [Math.sin(a) * R * 1.42, 1.35, Math.cos(a) * R * 1.42], look: [x * 0.9, 1.22, z * 0.9], fov: 42 }; }); // máy quay chạy lùi phía trước, thấy cả thầy đứng giữa vòng
    this.tell();
  }
  /** Chỗ thầy đứng cầm vợt, luôn quay về phía mình. */
  post() { const { chung, hong } = this, yaw = Math.atan2(chung.x - hong.x, chung.z - hong.z), s = Math.sin(yaw), c = Math.cos(yaw); return { x: hong.x - s * BACK - c * SIDE, z: hong.z - c * BACK + s * SIDE, yaw }; }
  spot(a = this.a) { return { x: Math.sin(a) * R, z: Math.cos(a) * R }; }
  tell() { this.hud.lesson({ title: tr('Chạy bộ'), text: tr('Bấm nút CHẠY đều theo nhịp nháy'), ok: this.ok, need: LEGS, cue: this.done ? tr('HOÀN THÀNH') : this.cue, btn: this.done ? null : 'sau' }); }

  /** @param {{attack:string|null}|null} me nút vừa bấm  @param {boolean} high vợt đang đòi đá mặt  @param {boolean} out vợt đang đưa ra */
  update(dt, me, high, out) {
    this.t += dt;
    const { coach, chung, hong } = this;
    if (this.on === 'run') this.run(dt, me);
    else if (this.on === 'paddle') {
      this.y += ((out ? (high ? HIGH : LOW) : DOWN) - this.y) * (1 - Math.exp(-13 * dt));
      this.bang *= Math.exp(-7 * dt);
      const { x, z, yaw } = this.post(), d = 0.08 - 0.07 * this.bang;
      // vợt chĩa chéo lên từ nắm tay, mặt vợt quay về phía cú đá quét vào; vợt càng cao càng dựng đứng
      this.pad.position.set(hong.x + Math.sin(yaw) * d, this.y, hong.z + Math.cos(yaw) * d);
      this.pad.rotation.set(1.15 - 0.95 * Math.min(1, Math.max(0, (this.y - DOWN) / (HIGH - DOWN))), yaw + 0.3 - 0.45 * this.bang, 0.12 * this.bang * Math.sin(this.t * 40), 'YXZ');
      this.pad.updateMatrix();
      coach.walk(dt, x, z, yaw, HOLD);
    } else { const x = (chung.x + hong.x) / 2, z = (chung.z + hong.z) / 2; coach.walk(dt, x * 0.7, Math.min(z - 2.2, -1.6), Math.atan2(x - coach.at.x, z - coach.at.z), REST, 1.6); }
  }
  run(dt, me) {
    const { runner, coach } = this;
    this.pace = Math.min(1.7, Math.max(0.3, this.pace + (me?.attack && !this.done ? TAP : 0) - (this.done ? 0 : FADE * dt)));
    const v = 1.7 + 1.25 * this.pace, d = v * dt, cue = this.pace < SLOW ? tr('NHANH LÊN!') : this.pace > FAST ? tr('CHẬM LẠI!') : '';
    this.a += d / R; this.far += d;
    const { x, z } = this.spot();
    runner.rig.apply(runPose(this.far / RUN_STRIDE), false, 1);
    runner.root.position.set(x, 0, z); runner.root.rotation.y = this.a + Math.PI / 2;
    coach.walk(dt, 0, 0, Math.atan2(x, z), REST);
    if (this.done) return;
    if (!cue && (this.good += dt) >= LEG) { this.good = 0; this.ok++; this.onLeg(this.ok); if (this.ok >= LEGS) { this.done = true; this.onDone(); } this.cue = cue; return this.tell(); }
    if (cue !== this.cue) { this.cue = cue; this.tell(); }
  }
  /** Tay trái của thầy nắm cán vợt, khuỷu gập xuống. */
  grip(q) {
    const { at, rig } = this.coach, p = V.set(0, -GRIP, 0).applyMatrix4(this.pad.matrix), dx = p.x - at.x, dz = p.z - at.z, s = Math.sin(at.yaw), c = Math.cos(at.yaw);
    rig.hand(V.set(dx * c - dz * s, p.y - PALM * 0.3, dx * s + dz * c - PALM)); q.splice(27, 3, V.x, V.y, V.z); q.splice(36, 3, 0.45, -1, -0.1);
  }
  hit() { this.bang = 1; }

  stop() {
    if (!this.on) return;
    this.on = ''; this.show(false);
    this.coach.grip = null; this.coach.root.visible = false; this.coach.at = null; this.referee.root.visible = true;
    for (const f of [this.chung, this.hong]) { f.root.visible = true; f.armed(true); f.wearHelmet(true); }
    this.rig.play(null);
  }
}

/** Vợt đá: hai lá hình giọt nước úp vào nhau, cán ở dưới, gốc ở giữa lá. Mặt lá hướng ±X. */
function paddle() {
  const g = new THREE.Group(), add = (geo, color, x, y = 0) => { const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.5 })); m.position.set(x, y, 0); m.castShadow = true; g.add(m); };
  const drop = (k, h) => new THREE.ExtrudeGeometry(new THREE.Shape(DROP.map(([x, y]) => new THREE.Vector2(x * k, y * k))), { depth: h, bevelEnabled: false }).translate(0, 0, -h / 2).rotateY(Math.PI / 2);
  for (const s of [-1, 1]) { add(drop(1, 0.02), s > 0 ? 0xd8203a : 0x1b2233, s * 0.013); add(drop(0.72, 0.002), 0xffffff, s * 0.0235); add(drop(0.6, 0.002), s > 0 ? 0xd8203a : 0x1b2233, s * 0.0245); }
  add(new THREE.CylinderGeometry(0.017, 0.02, 0.15, 14), 0x14171f, 0, -0.22);
  return g;
}
/** Viền lá vợt: đầu tròn, thuôn dần về cán. */
const DROP = Array.from({ length: 33 }, (_, i) => { const a = -0.42 + (i / 32) * (Math.PI + 0.84); return [Math.cos(a) * 0.105, 0.045 + Math.sin(a) * 0.105]; }).concat([[-0.03, -0.165], [0.03, -0.165]]);
