import * as THREE from 'three';
import { clone as skeletonClone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { FighterCore } from './fighterCore.js';
import { Rig } from './rig.js';
import { CFG, MOVES } from '../combat/config.js';
import { STANCE, BLOCK, idlePose, hitPose, stepPose, buildKeys, sampleMove, lerpPose, flipPose, turned, strikeIndex } from './poses.js';

const KEYS = Object.fromEntries(Object.values(MOVES).map((m) => [m.id, buildKeys(m)]));
const COLOR = { chung: 0x1f5fe0, hong: 0xd8203a };
const CLIP = { down: ['knocked_down', CFG.downTime], getup: ['getting_up', CFG.getupTime], win: ['victory', 0], lose: ['defeated', 0] };

/** Nếp nhăn nhỏ của vải: nhiễu tính ngay trên GPU theo toạ độ lúc bind nên dính chặt vào áo. */
const WRINKLE = {
  vertex: ['#include <begin_vertex>', '#include <begin_vertex>\nvBind = position;'],
  noise: `varying vec3 vBind;
    float hsh(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    float vn(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
      return mix(mix(mix(hsh(i), hsh(i + vec3(1,0,0)), f.x), mix(hsh(i + vec3(0,1,0)), hsh(i + vec3(1,1,0)), f.x), f.y),
                 mix(mix(hsh(i + vec3(0,0,1)), hsh(i + vec3(1,0,1)), f.x), mix(hsh(i + vec3(0,1,1)), hsh(i + vec3(1,1,1)), f.x), f.y), f.z); }
    float fold(vec3 p) { vec3 q = p + .035 * vn(p * 9.); q.xz += q.y * .45; float a = vn(q * vec3(19., 7., 19.)), b = vn(q.zyx * vec3(37., 15., 37.) + 7.); return a * .009 + b * .0028; }`,
  normal: `#include <normal_fragment_maps>
    { float h = fold(vBind); vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx);
      float det = dot(sx, r1); vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
      normal = normalize(abs(det) * normal - g * WR); }`,
};
/** Gắn vật liệu cho lưới có màu đỉnh; `wrinkle` = độ sâu nếp nhăn (0 = trơn). */
export function dress(mesh, { wrinkle = 0, ...opt }) {
  const m = mesh.material = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, ...opt });
  if (wrinkle) m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBind;').replace(...WRINKLE.vertex);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + WRINKLE.noise).replace('#include <normal_fragment_maps>', WRINKLE.normal.replace('WR', wrinkle.toFixed(2)));
  };
  m.customProgramCacheKey = () => 'w' + wrinkle;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
}

/** Phần nhìn của võ sĩ: đọc FighterCore → dáng IK (hoặc clip Mixamo khi ngã / ăn mừng). */
export class Fighter extends FighterCore {
  constructor(scene, store, side) {
    super(side);
    this.root = new THREE.Group();
    this.model = skeletonClone(store.source);
    this.rig = new Rig(this.model);
    this.model.getObjectByName('referee').removeFromParent();
    dress(this.model.getObjectByName('body'), { roughness: 0.88, wrinkle: 1 });
    dress(this.model.getObjectByName('skin'), { roughness: 0.52 });
    this.model.getObjectByName('skin').castShadow = false; // bóng của áo, mũ đã đủ
    dress(this.model.getObjectByName('armor'), { roughness: 0.38, color: COLOR[side] });
    this.root.add(this.model);
    scene.add(this.root);

    this.mixer = new THREE.AnimationMixer(this.model);
    this.actions = Object.fromEntries(store.clips.map((c) => [c.name, this.mixer.clipAction(c)]));

    // vòng nhịp dưới chân (chỉ hiện ở mức Dễ / Tập luyện)
    this.ring = new THREE.Mesh(
      new THREE.RingGeometry(0.42, 0.47, 40),
      new THREE.MeshBasicMaterial({ color: side === 'chung' ? 0x6fb4ff : 0xff8095, transparent: true, depthWrite: false })
    );
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.visible = false;
    scene.add(this.ring);

    this.pose = STANCE.slice();
    this.from = STANCE;
    this.mirHome = side === 'hong'; // hai bên đều quay ngực về phía khán giả
    this.mir = this.mirHome;
    this.clipK = 0;
    this.beatOff = side === 'hong' ? 0.5 : 0;
  }

  setMirror(m) { if (m !== this.mir) { this.mir = m; this.pose = flipPose(this.pose); } }

  start(id, combo, opp) {
    // các cú liên hoàn đổi chân: cú sau dùng thế lật gương
    if (this.pose) {
      const m = MOVES[id];
      const chain = combo > 0 && this.lastLeg !== undefined;
      if (chain && m.leg === 'back') this.setMirror(this.lastLeg === 'back' ? !this.mir : this.mir);
      this.lastLeg = m.leg;
      this.from = this.pose.slice();
    }
    super.start(id, combo, opp);
  }

  reset(x) {
    super.reset(x);
    if (!this.pose) return; // đang trong constructor của lớp cha
    this.mir = this.mirHome;
    this.pose = STANCE.slice();
    this.clipK = 0;
    this.playing = null;
    this.mixer.stopAllAction();
  }

  /** Dáng mong muốn + tốc độ bám. */
  wanted(oppGap) {
    if (this.state === 'attack') {
      const m = this.move, ph = this.phase, st = this.startup;
      const u = ph === 'startup' ? this.t / st : ph === 'active' ? 0 : (this.t - st - m.active) / this.recovery;
      const p = sampleMove(KEYS[m.id], this.from, ph, Math.min(1, u)).slice();
      const i = strikeIndex(m) + 2, near = oppGap - CFG.hurt[m.zone].r + 0.04;
      if (ph !== 'startup' || u > 0.7) p[i] = Math.min(p[i], Math.max(0.35, near)); // bàn chân dừng ở mặt giáp
      return [p, 60];
    }
    if (this.state === 'step') {
      const u = this.t / this.stepTime;
      return [stepPose(this.stepBack, Math.min(1, u)), 34];
    }
    if (this.state === 'hit') {
      const u = this.t / this.stun;
      return [hitPose(this.hurtZone, Math.min(1, u)), 40];
    }
    // nhún theo mocap; đi bộ thì hai chân xê dịch cùng nhịp
    const t = this.clock + this.beatOff * 3.1;
    if (this.state === 'block') return [lerpPose(BLOCK, idlePose(t), 0.12), 24];
    const p = idlePose(t), w = this.axis * this.facing * 0.09 * Math.sin((t * Math.PI * 2) / CFG.beat);
    p[11] += w; p[20] -= w;
    if (this.axis) { p[10] += Math.max(0, w) * 0.6; p[19] += Math.max(0, -w) * 0.6; }
    return [p, 22];
  }

  /** Cập nhật hình ảnh sau khi logic đã chạy. */
  render(dt, opp) {
    const [want, rate] = this.wanted(Math.abs(opp.x - this.x));
    if (this.state !== 'attack') {
      // sau đòn xoay, trả góc về cùng vòng với thế đứng
      while (this.pose[3] < -Math.PI * 1.4) this.pose = turned(this.pose, Math.PI * 2);
      this.setMirror(this.mirHome);
    }
    lerpPose(this.pose, want, 1 - Math.exp(-rate * dt), this.pose);

    const clip = CLIP[this.state];
    if (clip && this.playing !== this.state) {
      const a = this.actions[clip[0]];
      const prev = CLIP[this.playing] && this.actions[CLIP[this.playing][0]];
      a.reset().setLoop(clip[1] ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
      a.clampWhenFinished = true;
      a.setEffectiveTimeScale(clip[1] ? a.getClip().duration / clip[1] : 1).play();
      if (prev && this.clipK > 0.5) prev.crossFadeTo(a, 0.15); else if (prev && prev !== a) prev.stop();
      this.playing = this.state;
    } else if (!clip) this.playing = null;
    this.clipK += ((clip ? 1 : 0) - this.clipK) * (1 - Math.exp(-12 * dt));
    if (!clip && this.clipK < 0.01) this.clipK = 0;

    this.rig.beforeMixer();
    if (this.clipK > 0) this.mixer.update(dt);
    this.rig.afterMixer();
    this.rig.apply(this.pose, this.mir, 1 - this.clipK);

    this.root.position.x = this.x;
    this.root.rotation.y = this.facing > 0 ? Math.PI / 2 : -Math.PI / 2;
    if (this.ring.visible) {
      const u = (this.clock / CFG.beat) % 1;
      this.ring.position.set(this.x, 0.03, 0);
      this.ring.scale.setScalar(1 + u * 0.25);
      this.ring.material.opacity = 0.75 * (1 - u);
    }
  }
}
