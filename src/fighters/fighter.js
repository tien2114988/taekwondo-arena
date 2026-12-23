import * as THREE from 'three';
import { clone as skeletonClone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { FighterCore } from './fighterCore.js';
import { Rig } from './rig.js';
import { CFG, MOVES } from '../combat/config.js';
import { STANCE, BLOCK, idlePose, hitPose, actPose, buildKeys, sampleMove, lerpPose, flipPose, strikeIndex } from './poses.js';
import { Feet } from './feet.js';

const _v = new THREE.Vector3();
const KEYS = Object.fromEntries(Object.values(MOVES).map((m) => [m.id, buildKeys(m)]));
const COLOR = { chung: 0x1f5fe0, hong: 0xd8203a };
const CLIP = { down: ['knocked_down', CFG.downTime], getup: ['getting_up', CFG.getupTime], win: ['victory', 0], lose: ['defeated', 0] };

/**
 * Nếp nhăn nhỏ của vải: nhiễu tính ngay trên GPU theo toạ độ lúc bind nên dính chặt vào áo.
 * sway: vạt áo và đuôi đai trễ theo hông (xyz = lệch, w = góc xoáy khi người xoay).
 */
const WRINKLE = {
  vertex: ['#include <begin_vertex>', `#include <begin_vertex>
vBind = position;
{ float k = loose;
  transformed += k * (sway.xyz + vec3(position.z, 0., -position.x) * sway.w + vec3(position.x, .12, position.z) * min(.3, sway.w * sway.w * 2.)); }`],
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
/** Đánh dấu vạt áo và đuôi đai (các mảnh rời nằm gọn quanh hông): 0 ở thắt lưng → 1 ở mép dưới. */
function markLoose(g) {
  if (g.attributes.loose) return;
  const pos = g.attributes.position, idx = g.index.array, up = Int32Array.from({ length: pos.count }, (_, i) => i);
  const root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (let i = 0; i < idx.length; i += 3) { up[root(idx[i])] = root(idx[i + 1]); up[root(idx[i + 1])] = root(idx[i + 2]); }
  const body = new Set(), v = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) if (pos.getY(i) < 0.68 || pos.getY(i) > 1.08) body.add(root(i));
  for (let i = 0; i < pos.count; i++) if (!body.has(root(i))) v[i] = THREE.MathUtils.smoothstep(1 - pos.getY(i), 0, 0.27);
  g.setAttribute('loose', new THREE.BufferAttribute(v, 1));
}
/** Da: máu dưới da ửng đỏ ở mép tối, lỗ chân lông li ti, hơi bóng mồ hôi. */
export function dressSkin(mesh, tone) {
  dress(mesh, { roughness: 0.46, color: tone, envMapIntensity: 0.55 });
  mesh.material.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBind;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBind = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + WRINKLE.noise)
      .replace('#include <color_fragment>', '#include <color_fragment>\n float pore = vn(vBind * 420.), blotch = vn(vBind * 38.); diffuseColor.rgb *= vec3(1.) - vec3(.03, .055, .055) * blotch - .05 * pore;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor += .22 * pore - .08 * blotch;')
      .replace('#include <opaque_fragment>', 'float lum = dot(reflectedLight.directDiffuse, vec3(.33)); outgoingLight += diffuseColor.rgb * vec3(.13, .045, .02) * (1. - smoothstep(0., .35, lum));\n#include <opaque_fragment>');
  };
  mesh.material.customProgramCacheKey = () => 'skin';
}
/** Gắn vật liệu cho lưới có màu đỉnh; `wrinkle` = độ sâu nếp nhăn (0 = trơn). */
export function dress(mesh, { wrinkle = 0, ...opt }) {
  const m = mesh.material = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, ...opt });
  m.userData.sway = { value: new THREE.Vector4() };
  if (wrinkle) markLoose(mesh.geometry);
  if (wrinkle) m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBind;\nuniform vec4 sway; attribute float loose;').replace(...WRINKLE.vertex);
    s.uniforms.sway = m.userData.sway;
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
    dressSkin(this.model.getObjectByName('skin'), side === 'chung' ? 0xfff0d8 : 0xeacb9f);
    this.model.getObjectByName('skin').castShadow = false; // bóng của áo, mũ đã đủ
    for (const n of ['armor', 'helmet']) dress(this.model.getObjectByName(n), { roughness: 0.34, color: COLOR[side] });
    dress(this.model.getObjectByName('hair'), { roughness: 0.6 });
    this.makeHeldHelmet();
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

    this.sway = this.model.getObjectByName('body').material.userData.sway.value;
    this.feet = new Feet();
    this.mirHome = side === 'hong'; // vào hiệp hai bên đều quay ngực về phía khán giả
    this.beatOff = side === 'hong' ? 0.5 : 0;
    this.rest(this.x, this.z);
  }

  /** Về thế thủ ngay, không chuyển tiếp. */
  rest(x, z) {
    this.mir = this.mirHome;
    this.pose = STANCE.slice();       // dáng đang hiện (trước khi ghim chân)
    this.vel = new Array(STANCE.length).fill(0);
    this.off = this.vel.slice();      // độ lệch còn lại từ động tác trước, tắt dần
    this.offV = this.vel.slice();
    this.src = 'idle0'; this.half = this.halfLeg = 0.075;
    this.clipK = 0;
    this.playing = null;
    this.vx = x; this.vz = z; this.ux = this.uz = 0; // vị trí và vận tốc hiển thị
    this.yaw = Math.atan2(this.fx, this.fz);
    this.path = [0, 0];               // quãng đã đi theo hướng nhìn / sang trái, cho vải đuổi theo
    this.walked = 0;
    this.width = 0; this.widthAt = 0;
    this.feet.reset();
    this.cloth = null;
  }

  /** Mũ cầm tay: cùng khối với mũ trên đầu, ôm bên hông trái khi vào sân (Điều 10, 4.1). */
  makeHeldHelmet() {
    const on = this.model.getObjectByName('helmet'), geo = on.geometry.clone().translate(0, -1.72, 0);
    for (const n of ['skinIndex', 'skinWeight']) geo.deleteAttribute(n);
    this.held = new THREE.Mesh(geo, on.material);
    this.held.castShadow = true;
    this.model.add(this.held);
    this.wearHelmet(true);
  }

  wearHelmet(b) {
    this.helmetOn = b;
    this.model.getObjectByName('helmet').visible = b;
    this.model.getObjectByName('hair').visible = !b;
    this.held.visible = !b;
  }

  /** Bắt đầu một dáng nghi thức (đi vào sân, nghiêm, chào, đội mũ). */
  perform(act) {
    this.setMirror(act ? false : this.mirHome);
    this.act = act;
    this.to(act ? 'act' : 'idle');
  }

  setMirror(m) {
    if (m === this.mir) return;
    this.mir = m;
    for (const k of ['pose', 'vel', 'off', 'offV']) this[k] = flipPose(this[k]);
  }

  start(id, combo, opp) {
    if (this.pose) {
      // chân vừa đá đã (hoặc sẽ, nếu liên hoàn) đặt xuống phía trước → chân kia đá tiếp
      if (this.landing || (combo > 0 && this.move?.leg === 'back')) this.setMirror(!this.mir);
      this.landing = false;
    }
    super.start(id, combo, opp);
  }

  reset(x, z = 0) {
    super.reset(x, z);
    if (this.pose) this.wearHelmet(true);
    if (!this.pose) return; // đang trong constructor của lớp cha
    this.rest(x, z);
    this.mixer.stopAllAction();
  }

  /** Dáng mong muốn lúc này. */
  wanted(oppGap) {
    if (this.state === 'attack') {
      const m = this.move, k = KEYS[m.id], ph = this.phase, st = this.startup, a = st + m.active;
      const t = ph === 'startup' ? (this.t / st) * k.S0 : ph === 'active' ? k.S0 + this.t - st : k.S1 + ((this.t - a) / this.recovery) * (k.T - k.S1);
      const p = sampleMove(k, t), i = strikeIndex(m) + 2, near = Math.max(0.35, oppGap - CFG.hurt[m.zone].r + 0.04);
      // bàn chân dừng ở mặt giáp, và chỉ tới đó đúng lúc chạm dù đối thủ đứng gần
      const u = Math.min(1, Math.max(0, (t / k.S0 - 0.4) / 0.6)), stop = near - 0.42 * (1 - u * u * (3 - 2 * u));
      if (p[i] > stop) p[i] += (stop - p[i]) * Math.min(1, u * 5);
      return p;
    }
    if (this.state === 'act') return actPose(this.act, this);
    if (this.state === 'hit') return hitPose(this.hurtZone, Math.min(1, this.t / this.stun));
    const t = this.clock + this.beatOff * 3.1, p = idlePose(t);
    if (this.state === 'block') return lerpPose(BLOCK, p, 0.12);
    // thỉnh thoảng thu/mở thế chân như đang dò cự ly
    if (this.clock > this.widthAt) { this.widthAt = this.clock + 0.7 + Math.random() * 1.1; this.width = Math.random() * 0.2 - 0.12; }
    p[11] += this.width * 0.6; p[20] -= this.width * 0.4;
    // nghiêng người theo gia tốc: lùi thì ngả sau, lao tới thì chúi trước
    const lean = Math.max(-1, Math.min(1, (this.ux * this.fx + this.uz * this.fz) / 5));
    p[4] += lean * 0.12; p[7] += lean * 0.1; p[1] -= Math.abs(lean) * 0.035;
    return p;
  }

  /** Chuyển động tác mà giữ nguyên vị trí và vận tốc khớp: độ lệch so với dáng mới tắt dần như lò xo. */
  blend(want, dt) {
    const src = this.state + (this.state === 'attack' ? this.attackNo : this.state === 'hit' ? this.hits : this.state === 'act' ? this.act : 0);
    if (src !== this.src) {
      this.src = src;
      const turn = Math.round((this.pose[3] - want[3]) / (Math.PI * 2)) * Math.PI * 2;
      for (let i = 0; i < want.length; i++) { this.off[i] = this.pose[i] - (i === 3 || i === 6 ? turn : 0) - want[i]; this.offV[i] = this.vel[i]; }
      this.pose[3] -= turn; this.pose[6] -= turn;
      this.half = this.state === 'hit' ? 0.035 : this.state === 'attack' ? 0.05 : this.state === 'act' ? 0.16 : 0.075;
      // chân đang giơ cao thì hạ xuống từ từ, không rơi phịch
      this.halfLeg = Math.max(this.half, Math.max(this.pose[10], this.pose[19]) > 0.5 ? 0.09 : 0.05);
    }
    for (let i = 0; i < want.length; i++) {
      const y = 1.3862944 / (i >= 9 && i < 27 ? this.halfLeg : this.half), e = Math.exp(-y * dt);
      const j = this.offV[i] + this.off[i] * y;
      this.off[i] = e * (this.off[i] + j * dt);
      this.offV[i] = e * (this.offV[i] - j * y * dt);
      const p = want[i] + this.off[i];
      if (dt > 0) this.vel[i] = Math.max(-25, Math.min(25, (p - this.pose[i]) / dt));
      this.pose[i] = p;
    }
  }

  /** Vạt áo, đuôi đai: mỗi trục là một lò xo mềm đuổi theo hông. */
  swing(dt) {
    const s = this.mir ? -1 : 1, P = this.pose, yaw = P[3] * s, now = [P[0] * s + this.path[1], P[1], P[2] + this.path[0], yaw + this.yaw], c = this.cloth;
    if (!c || dt <= 0 || dt > 0.1) { if (!c) this.cloth = { at: now, lag: [0, 0, 0, 0], v: [0, 0, 0, 0] }; return; }
    for (let i = 0; i < 4; i++) {
      let d = now[i] - c.at[i];
      if (i === 3) d -= Math.round(d / (Math.PI * 2)) * Math.PI * 2;
      if (Math.abs(d) > 0.5) d = 0; // đổi hướng nhìn hoặc về vạch
      c.v[i] += (-230 * c.lag[i] - 9 * c.v[i]) * dt - d * (i === 3 ? 9 : 11);
      const max = i === 3 ? 0.4 : 0.07;
      c.lag[i] = Math.max(-max, Math.min(max, c.lag[i] + c.v[i] * dt));
    }
    c.at = now;
    const [x, y, z, w] = c.lag, sn = Math.sin(yaw), cs = Math.cos(yaw);
    this.sway.set(x * cs - z * sn, y, x * sn + z * cs, w);
  }

  /** Mũ đi theo bàn tay trái; lúc đội thì được nâng lên đầu. */
  carryHelmet() {
    const p = this.rig.p, up = this.act === 'helmet' ? THREE.MathUtils.smoothstep(this.t, 0.1, 0.6) : 0;
    this.held.position.copy(p.LeftHand).add(_v.set(-0.03, 0.05, 0.06)).lerp(_v.copy(p.Head).setY(p.Head.y + 0.12), up);
    this.held.rotation.set(0, 0.9 * (1 - up), -0.35 * (1 - up));
  }

  /** Cập nhật hình ảnh sau khi logic đã chạy. */
  render(dt, opp) {
    // hạ chân đá xuống phía trước xong thì chân đó là chân trước mới
    if (this.state !== 'attack' && this.landing) this.setMirror(!this.mir);
    this.landing = this.state === 'attack' && KEYS[this.move.id].land && this.t > this.startup + this.move.active + this.recovery * 0.55;
    { // vị trí hiển thị bám logic qua lò xo ngắn nên người không khởi động/dừng tức thì
      const y = 1.3862944 / 0.016, e = Math.exp(-y * dt), x0 = this.vx, z0 = this.vz;
      if (Math.hypot(this.vx - this.x, this.vz - this.z) > 1) { this.vx = this.x; this.vz = this.z; this.ux = this.uz = 0; }
      for (const [p, q, u] of [['vx', 'x', 'ux'], ['vz', 'z', 'uz']]) { const d = this[p] - this[q], j = this[u] + d * y; this[p] = this[q] + e * (d + j * dt); this[u] = e * (this[u] - j * y * dt); }
      const mx = this.vx - x0, mz = this.vz - z0;
      this.path[0] += mx * this.fx + mz * this.fz; this.path[1] += mx * this.fz - mz * this.fx;
      this.walked += Math.hypot(mx, mz);
      const turn = Math.atan2(this.fx, this.fz) - this.yaw;
      this.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-22 * dt));
    }
    this.blend(this.wanted(this.gapTo(opp)), dt);
    this.swing(dt);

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
    const shown = this.pose.slice();
    if (this.clipK > 0 || (this.state === 'act' && this.act === 'walk')) this.feet.reset(); else this.feet.update(shown, { x: this.vx, z: this.vz, yaw: this.yaw }, this.mir, dt);
    this.rig.apply(shown, this.mir, 1 - this.clipK);
    if (!this.helmetOn) this.carryHelmet();

    this.root.position.set(this.vx, 0, this.vz);
    this.root.rotation.y = this.yaw;
    if (this.ring.visible) {
      const u = (this.clock / CFG.beat) % 1;
      this.ring.position.set(this.vx, 0.03, this.vz);
      this.ring.scale.setScalar(1 + u * 0.25);
      this.ring.material.opacity = 0.75 * (1 - u);
    }
  }
}
