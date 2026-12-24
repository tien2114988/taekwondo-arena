import * as THREE from 'three';
import { clone as skeletonClone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { FighterCore, STEP } from './fighterCore.js';
import { Rig } from './rig.js';
import { CFG, MOVES } from '../combat/config.js';
import { STANCE, LIMP, BLOCK, CLINCH, idlePose, hitPose, actPose, buildKeys, sampleMove, lerpPose, flipPose, strikeIndex, live } from './poses.js';
import { Feet, SLACK } from './feet.js';
import { dress, dressSkin, keepOnly, swapHead } from './surface.js';

const _v = new THREE.Vector3();
const KEYS = Object.fromEntries(Object.values(MOVES).map((m) => [m.id, buildKeys(m)]));
const HEEL = /^(dap|tuyt|che)/; // chạm bằng gót hoặc lòng bàn chân
const COLOR = { chung: 0x1f5fe0, hong: 0xd8203a };
const FALL = 0.6; // giây từ lúc trúng đòn tới lúc lưng chạm sàn
const CLIP = { down: ['knocked_down', CFG.downTime], getup: ['getting_up', CFG.getupTime], win: ['victory', 0], lose: ['defeated', 0] };

/** Phần nhìn của võ sĩ: đọc FighterCore → dáng IK (hoặc clip Mixamo khi ngã / ăn mừng). */
export class Fighter extends FighterCore {
  constructor(scene, store, side) {
    super(side);
    this.root = new THREE.Group();
    this.model = skeletonClone(store.source);
    this.rig = new Rig(this.model);
    keepOnly(this.model, ['body', 'gear', 'coat', 'armor', 'helmet', ...['skin_', 'eyes_', 'hair_'].map((k) => k + side)]);
    const part = (n) => this.model.getObjectByName(n);
    for (const n of ['body', 'gear', 'coat']) dress(part(n), store, { roughness: 0.86, wrinkle: 0.3, skin: n === 'coat' ? 'coat' : 'cloth' });
    this.sway = part('body').material.sway.value;
    for (const n of ['gear', 'coat']) part(n).material.sway.value = this.sway; // vạt áo và đuôi đai đung đưa cùng nhau
    this.armed(true);
    dress(part('armor'), store, { roughness: 0.42, color: COLOR[side] });
    dress(part('helmet'), store, { roughness: 0.34, color: COLOR[side] });
    this.store = store;
    this.wearFace(side);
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

    this.feet = new Feet();
    this.mirHome = side === 'hong'; // vào hiệp hai bên đều quay ngực về phía khán giả
    this.style = 0; // kiểu thủ, xem STYLES trong poses.js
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

  wearFace(who) {
    this.who = this.want = who;
    this.lids = dressSkin(this.model, this.store, who);
    this.hair = this.model.getObjectByName('hair_' + who);
    this.hair.visible = !this.helmetOn;
  }

  /** Mang gương mặt khác (looks.js). Chưa có sẵn thì giữ mặt cũ tới khi tải xong; không tải được thì thôi. */
  async look({ who, tone, style }) {
    this.style = style; this.want = who;
    if (who !== this.who) {
      const from = await this.store.head(who).catch(() => null);
      if (!from || this.want !== who) return;
      if (who !== this.who) { swapHead(this.model, from, who); this.wearFace(who); }
    }
    this.model.getObjectByName('skin_' + who).material.color.setRGB(tone, tone ** 1.25, tone ** 1.5);
  }

  wearHelmet(b) {
    this.helmetOn = b;
    this.model.getObjectByName('helmet').visible = b;
    this.hair.visible = !b;
    this.held.visible = !b;
  }

  /** Mặc giáp để đấu, hay cởi hết giáp chỉ còn võ phục (lên bục nhận huy chương). */
  armed(b) {
    for (const n of ['gear', 'armor']) this.model.getObjectByName(n).visible = b;
    this.model.getObjectByName('coat').visible = !b;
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
  wanted(oppGap, opp) {
    if (this.out) return LIMP.slice();
    if (this.state === 'attack') {
      const m = this.move, k = KEYS[m.id], ph = this.phase, st = this.startup, a = st + m.active;
      const t = ph === 'startup' ? (this.t / st) * k.S0 : ph === 'active' ? k.S0 + this.t - st : k.S1 + ((this.t - a) / this.recovery) * (k.T - k.S1);
      const p = sampleMove(k, t), i = strikeIndex(m) + 2, near = Math.max(0.35, oppGap - CFG.hurt[m.zone].r + 0.04 - (HEEL.test(m.id) ? 0.13 : 0)); // đạp bằng gót: cổ chân nằm sau lòng bàn chân
      // bàn chân dừng ở mặt giáp, và chỉ tới đó đúng lúc chạm dù đối thủ đứng gần
      const u = Math.min(1, Math.max(0, (t / k.S0 - 0.4) / 0.6)), stop = near - 0.42 * (1 - u * u * (3 - 2 * u));
      if (p[i] > stop) { const d = (stop - p[i]) * Math.min(1, u * 5); p[i] += d; if (m.kind === 'kick') p[2] += Math.max(-0.2, d * u); } // hông lùi theo, chân đá vẫn duỗi thẳng
      return p;
    }
    if (this.state === 'act') return actPose(this.act, this);
    if (this.state === 'hit') return hitPose(this.hurtZone, Math.min(1, this.t / this.stun));
    const t = this.clock + this.beatOff * 3.1, p = idlePose(t);
    if (this.state === 'block') return lerpPose(BLOCK, p, 0.12);
    if (oppGap < 1.25 && opp.canBeHit) return lerpPose(p, CLINCH, THREE.MathUtils.smoothstep(1.25 - oppGap, 0, 0.35));
    // thỉnh thoảng thu/mở thế chân như đang dò cự ly
    if (this.clock > this.widthAt) { this.widthAt = this.clock + 0.7 + Math.random() * 1.1; this.width = Math.random() * 0.2 - 0.12; }
    p[11] += this.width * 0.6; p[20] -= this.width * 0.4;
    const s = this.mir ? -1 : 1;
    live(p, this.style, this.clock / CFG.beat + this.beatOff, this.ux * this.fx + this.uz * this.fz, (this.ux * this.fz - this.uz * this.fx) * s, this.state === 'step' ? Math.min(1, this.t / this.stepTime) : null);
    if (this.weary) { const w = this.weary; p[4] += w * 0.16; p[7] += w * (0.12 + 0.05 * Math.sin(this.clock * 7)); p[1] -= w * 0.02; } // hết hơi: gập người, vai phập phồng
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
      this.half = this.state === 'hit' ? 0.035 : this.state === 'attack' ? 0.05 : this.out ? 0.12 : this.state === 'act' ? 0.16 : 0.075;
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

  /**
   * Cập nhật hình ảnh sau khi logic đã chạy.
   * `lead`: phần giờ lẻ chưa đủ một bước mô phỏng. Hình đi trước bấy nhiêu nên máy chạy 45 hay 90 hình/giây vẫn trượt đều, không giật.
   */
  render(dt, opp, lead = 0) {
    const { x, z, t, clock } = this, k = lead / STEP;
    this.x += (x - this.ox) * k; this.z += (z - this.oz) * k; this.t += lead; this.clock += lead;
    this.draw(dt, opp);
    Object.assign(this, { x, z, t, clock });
  }

  draw(dt, opp) {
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
    { const u = this.clock % 3.7 - (this.side === 'hong' ? 1.3 : 0.4); const k = u > 0 && u < 0.18 ? Math.sin((Math.PI * u) / 0.18) : +this.out; for (const m of this.lids) m.morphTargetInfluences[0] = k; }
    this.blend(this.wanted(this.gapTo(opp), opp), dt);
    this.swing(dt);

    const clip = !this.out && CLIP[this.state];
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
    this.feet.slack = this.state === 'act' ? 0.015 : SLACK; // đứng nghiêm thì chân phải khép đúng chỗ
    if (this.clipK > 0 || this.out || (this.state === 'act' && this.act === 'walk')) this.feet.reset(); else this.feet.update(shown, { x: this.vx, z: this.vz, yaw: this.yaw }, this.mir, dt);
    this.rig.apply(shown, this.mir, 1 - this.clipK);
    if (!this.helmetOn) this.carryHelmet();

    { // bất tỉnh: đổ thẳng ra sau, gáy hướng ra xa đối thủ, nảy nhẹ một cái
      const u = this.out ? Math.min(1, this.t / FALL) : 0, over = this.t - FALL, up = u < 1 ? u * u : 1 - 0.05 * Math.exp(-over * 9) * Math.abs(Math.sin(over * 14));
      this.model.rotation.x = -up * Math.PI / 2;
      this.model.position.y = up * 0.13;
    }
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
