/**
 * Lễ trao huy chương trên sàn: bục 2 – 1 – 3 (– 3), huy chương trên cổ, rồi pháo lửa, pháo hoa, giấy màu khi gọi tên nhà vô địch.
 * Gọi tên từ hạng ba lên: mỗi người một nhịp, nhà vô địch sau cùng. Ai cũng cởi giáp, chỉ mặc võ phục; giải quốc tế thì khoác thêm quốc kỳ.
 */
import * as THREE from 'three';
import { PointsNodeMaterial } from 'three/webgpu';
import { instancedBufferAttribute, uv } from 'three/tsl';
import { Flag, flagImage } from './flag.js';
import { Fighter } from '../fighters/fighter.js';
import { bottleDir, champagne, POP } from '../fighters/poses.js';
import { trackSuit } from '../fighters/surface.js';
import { Official } from './referee.js';
import { sfx } from '../audio/sfx.js';

const Z = -0.6, W = 1.14, DEEP = 1.05;              // bục: chỗ đặt, bề ngang mỗi bậc, bề sâu
const STEP = [0.72, 0.48, 0.3, 0.3];                // cao từng hạng
const METAL = [0xffc22e, 0xd5dde8, 0xc87a3c], GLOW = [0xffcf4a, 0xb9cbe6, 0xe0975c];
export const CALL = { third: 0.5, second: 1.4, first: 2.6, wide: 4.6 }; // mốc giờ gọi tên
const GAG = 5, STARE = [7, 10.6]; // anh áo xanh đứng dưới sàn, cạnh bục, lấy sâm panh ra khui như trong meme; mấy người trên bục đứng nhìn
const JETS = [-4.2, -3, 3, 4.2].map((x) => [x, -1.8]).concat([[-4.6, 0.4], [4.6, 0.4]]);
const SPARKS = 1700, PAPER = 260, r = (a, b = 0) => b + Math.random() * (a - b), ease = (t, a, b) => THREE.MathUtils.smoothstep(t, a, b);
const PAPERS = [0xffcf4a, 0x2f7bff, 0xe8334a, 0xffffff, 0x35d07f].map((c) => new THREE.Color(c));

export class Ceremony {
  /** @param {{scene:THREE.Scene, store:object, rig:object, arena:object, camera:THREE.Camera, chung:Fighter, hong:Fighter}} d */
  constructor(d) {
    Object.assign(this, d);
    this.team = [d.chung, d.hong]; // hạng 1, 2; người đứng hạng ba tạo thêm khi cần
    this.on = false; this.flags = [];
    this.medals = this.team.map((f) => this.hang(f));
    this.steps = STEP.map((h, i) => this.block(h, Math.min(i, 2)));
    // tia lửa, pháo hoa: tấm vuông phát sáng theo instance, như CombatFX
    Object.assign(this, { pos: new Float32Array(SPARKS * 3).fill(-99), col: new Float32Array(SPARKS * 3), size: new Float32Array(SPARKS), vel: new Float32Array(SPARKS * 3), life: new Float32Array(SPARKS), full: new Float32Array(SPARKS), base: new Float32Array(SPARKS * 3), fire: new Uint8Array(SPARKS), cursor: 0 });
    this.buffers = [[this.pos, 3], [this.col, 3], [this.size, 1]].map(([a, n]) => new THREE.InstancedBufferAttribute(a, n).setUsage(THREE.DynamicDrawUsage));
    const m = new PointsNodeMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    [m.positionNode, m.colorNode, m.sizeNode] = this.buffers.map((b) => instancedBufferAttribute(b));
    m.opacityNode = uv().sub(0.5).length().mul(2).oneMinus().saturate().mul(1.5);
    this.sparks = Object.assign(new THREE.Sprite(m), { count: SPARKS, frustumCulled: false });
    // giấy màu
    this.paper = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.075, 0.045), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), PAPER);
    this.paper.frustumCulled = false;
    this.bits = Array.from({ length: PAPER }, (_, i) => { this.paper.setColorAt(i, PAPERS[i % PAPERS.length]); return { p: new THREE.Vector3(0, -99, 0), v: new THREE.Vector3(), a: r(6), s: r(9, 3) }; });
    this.bottle = bottle();
    const fan = this.fan = new Official(this.scene, this.store, ['suit'], 'hong', { roughness: 0.86, wrinkle: 0.06 });
    trackSuit(fan.model.getObjectByName('suit'), this.store);
    fan.model.getObjectByName('hair_hong').visible = false; // đầu đinh
    this.hang(fan, 0xa8551e).visible = true;
    this.scene.add(this.sparks, this.paper, ...this.steps, this.bottle);
    this.show(false);
  }

  /** Một bậc: thân sẫm, viền sáng màu huy chương, số hạng ở mặt trước. */
  block(h, i) {
    const g = new THREE.Group(), c = Object.assign(document.createElement('canvas'), { width: 256, height: 256 }), x = c.getContext('2d');
    x.fillStyle = '#141a38'; x.fillRect(0, 0, 256, 256);
    x.fillStyle = '#' + new THREE.Color(GLOW[i]).getHexString(); x.font = 'italic 800 190px "Avenir Next Condensed", "Arial Narrow", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(i + 1, 122, 138);
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
    const body = new THREE.Mesh(new THREE.BoxGeometry(W - 0.02, h, DEEP), new THREE.MeshStandardMaterial({ color: 0x141a38, roughness: 0.35, metalness: 0.3 }));
    const face = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(h, 0.6) * 0.9, Math.min(h, 0.6) * 0.9), new THREE.MeshBasicMaterial({ map })), rim = new THREE.Mesh(new THREE.BoxGeometry(W, 0.035, DEEP + 0.02), new THREE.MeshBasicMaterial({ color: GLOW[i] }));
    body.position.y = h / 2; body.castShadow = body.receiveShadow = true; face.position.set(0, h / 2, DEEP / 2 + 0.006); rim.position.y = h - 0.017;
    g.add(body, face, rim);
    return g;
  }

  /** Đeo huy chương: gắn vào xương ngực lúc nhân vật còn ở dáng gốc. */
  hang({ model, rig }, ribbon = 0x1c46c8) {
    const g = new THREE.Group(), tape = new THREE.MeshStandardMaterial({ color: ribbon, roughness: 0.7, side: THREE.DoubleSide }), metal = new THREE.MeshStandardMaterial({ color: METAL[0], roughness: 0.22, metalness: 0.9, emissive: METAL[0], emissiveIntensity: 0.25 });
    for (const s of [-1, 1]) { // dây từ huy chương lên ngực, vòng ra sau gáy
      const line = [[0.004, 0.05, 0.002], [0.034, 0.13, 0.002], [0.062, 0.2, -0.014], [0.078, 0.26, -0.045], [0.084, 0.31, -0.09], [0.07, 0.345, -0.16]], at = [], ix = [];
      line.forEach(([x, y, z], i) => { at.push(s * (x - 0.012), y + 0.004, z, s * (x + 0.012), y - 0.004, z - 0.002); if (i) { const k = i * 2; ix.push(k - 2, k - 1, k, k, k - 1, k + 1); } });
      const strip = new THREE.BufferGeometry(); strip.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); strip.setIndex(ix); strip.computeVertexNormals(); g.add(new THREE.Mesh(strip, tape));
    }
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.014, 28).rotateX(Math.PI / 2), metal); disc.castShadow = true;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.006, 8, 28), metal); ring.position.z = 0.008;
    g.add(disc, ring);
    g.position.set(0, 1.2, 0.142);
    model.add(g); model.updateMatrixWorld(true); rig.bones.Spine2.attach(g);
    const bind = rig.bones.Spine2.matrixWorld.clone().invert().multiply(model.matrixWorld);
    g.visible = false;
    return Object.assign(g, { metal, bind });
  }

  /** Đủ `n` võ sĩ: hai người đầu là hai võ sĩ của trận. */
  gather(n) { while (this.team.length < n) { const f = new Fighter(this.scene, this.store, this.team.length % 2 ? 'hong' : 'chung'); this.team.push(f); this.medals.push(this.hang(f)); } return this.team; }
  /** @param {number} n số người trên bục (2–4)  @param {(p:{x:number, low:number, wide:number}[])=>void} onPlace chân từng bậc và bề ngang bậc trên màn hình (0..1), mỗi khung hình  @param {string[]} flags cờ từng hạng (biểu tượng), rỗng = không khoác cờ  @param {object[]} looks gương mặt từng hạng (looks.js) */
  start(n, onPlace, flags = [], looks = []) {
    this.gather(n);
    Object.assign(this, { on: true, t: 0, n, onPlace, beat: 0, next: 0, lit: false, still: matchMedia('(prefers-reduced-motion: reduce)').matches });
    const order = n > 3 ? [-0.5, -1.5, 0.5, 1.5] : [0, -1, 1]; // chỗ đứng từng hạng
    this.x = order.slice(0, n).map((k) => k * W);
    this.team.forEach((f, i) => {
      if (i >= n) return;
      if (looks[i]) f.look(looks[i]);
      f.reset(this.x[i], Z + 0.05);
      f.fx = 0; f.fz = 1; f.rest(f.x, f.z);
      f.wearHelmet(false); f.held.visible = false; f.ring.visible = false; f.armed(false);
      f.perform('attention');
      for (let k = 0; k < 90; k++) { f.t += 1 / 60; f.clock += 1 / 60; f.render(1 / 60, FAR); } // đứng nghiêm hẳn rồi mới khoác cờ, không thì tay chọc qua vải
      f.root.position.y = STEP[i];
      this.medals[i].metal.color.setHex(METAL[Math.min(i, 2)]); this.medals[i].metal.emissive.setHex(METAL[Math.min(i, 2)]);
    });
    for (const f of this.flags) f?.off();
    this.team.forEach((f, i) => { const img = i < n && flags[i] && flagImage(flags[i]); if (img) (this.flags[i] ??= new Flag(this.scene)).wear(f, this.medals[i].bind, img); });
    this.steps.forEach((s, i) => s.position.set(this.x[i] ?? 0, 0, Z));
    this.show(true);
    for (const b of this.bits) b.p.y = -99;
    this.life.fill(0); this.pos.fill(-99);
    const hero = this.x[0];
    this.fan.at = { x: Math.max(...this.x) + 1.1, z: Z + 0.45, yaw: 0 };
    this.rig.play((t) => {
      if (t < CALL.first) return { pos: [1.7 - t * 0.35, 1.35, 5.4 - t * 0.25], look: [0, 1.25, Z], fov: 42 };
      const k = ease(t, CALL.first + 1, CALL.wide), a = Math.sin((t - CALL.first) * 0.16) * 0.9 * k;
      const g = ease(t, GAG, GAG + 0.9) * (1 - ease(t, STARE[1], STARE[1] + 1)), bx = this.fan.at.x - 0.8; // ghé lại xem anh áo xanh
      return { pos: [(hero * (1 - k) + a) * (1 - g) + bx * g, 1.15 + 0.55 * k - 0.2 * g, 3 + 3 * k - 1.6 * g], look: [hero * (1 - k) * (1 - g) + bx * g, 1.75 - 0.5 * k + 0.12 * g, Z], fov: 42 };
    });
    sfx.roll(CALL.first);
  }
  stop() {
    if (!this.on) return;
    this.on = false; this.show(false);
    this.rig.play(null);
    for (const f of this.team) { f.root.position.y = 0; f.wearHelmet(true); f.armed(true); }
    for (const f of this.flags) f?.off();
  }
  show(b) {
    this.sparks.visible = this.paper.visible = this.bottle.visible = this.fan.root.visible = b;
    this.steps.forEach((s, i) => { s.visible = b && i < this.n; });
    this.team.forEach((f, i) => { if (i > 1) f.root.visible = b && i < this.n; if (!b) this.medals[i].visible = false; });
  }

  spark(x, y, z, vx, vy, vz, life, size, c, fire = 0) {
    const i = (this.cursor = (this.cursor + 1) % SPARKS), k = i * 3;
    this.pos.set([x, y, z], k); this.vel.set([vx, vy, vz], k); this.base.set([c.r, c.g, c.b], k);
    this.life[i] = this.full[i] = life; this.size[i] = size; this.fire[i] = fire;
  }
  /** Chùm pháo hoa trên cao, phía sau bục. */
  burst(x, y, z, c, n = 110) {
    for (let i = 0; i < n; i++) { const a = r(Math.PI * 2), u = r(1, -1), q = Math.sqrt(1 - u * u), v = r(5.2, 3.8); this.spark(x, y, z, Math.cos(a) * q * v, u * v, Math.sin(a) * q * v * 0.5, r(1.7, 0.9), 0.3, c); }
    sfx.boom(0.5);
  }
  /** Tung giấy màu từ hai bên. */
  toss() { this.bits.forEach((b, i) => { const s = i % 2 ? 1 : -1; b.p.set(s * r(4.6, 3.6), r(0.6), r(0.6, -1.4)); b.v.set(-s * r(4.6, 0.6), r(8.4, 4), r(1.6, -1)); }); }

  update(dt) {
    const t = (this.t += dt), past = (x) => t >= x && t - dt < x;
    for (const [i, at] of [[2, CALL.third], [3, CALL.third], [1, CALL.second], [0, CALL.first]]) {
      if (i >= this.n || !past(at)) continue;
      this.medals[i].visible = true;
      if (i) { this.team[i].perform('bow'); sfx.boom(0.35); this.arena.cheer(0.5); } else this.champion();
    }
    if (this.lit) {
      // lửa phụt theo nhịp, sau đó thưa dần; pháo hoa nổ rải rác
      const u = t - CALL.first, wave = u < 3 || u % 2.2 < 1.2, now = dt * (u > 14 ? 0.4 : 1);
      if (wave) JETS.forEach(([x, z], j) => { if (u > 3 && Math.floor(u / 2.2 + j) % 2) return; for (let n = now * 170; n > 0; n--) if (Math.random() < n) this.spark(x + r(0.08, -0.08), 0.05, z, r(0.35, -0.35), r(8, 5), r(0.35, -0.35), r(0.75, 0.4), r(0.5, 0.26), FIRE, 1); });
      if (wave && !this.wave) sfx.whoosh();
      this.wave = wave;
      if (t > this.next) { this.next = t + r(1.1, 0.45) * (u > 10 ? 2.5 : 1); this.burst((Math.random() < 0.5 ? 1 : -1) * r(5.6, 2.2), r(4.8, 3.2), r(-3.5, -5.5), PAPERS[Math.floor(r(PAPERS.length))]); if (u < 9) this.arena.cheer(1); }
    }
    if (past(STARE[0]) && !this.flags[0]?.f) this.team[0].perform('attention');
    if (past(STARE[1])) this.cheer();
    this.gag(dt);
    // võ sĩ
    this.team.forEach((f, i) => {
      if (i >= this.n) return;
      const a = 0.95 * ease(t, STARE[0], STARE[0] + 0.5) * (1 - ease(t, STARE[1], STARE[1] + 0.5));
      f.fx = Math.sin(a); f.fz = Math.cos(a);
      f.t += dt; f.clock += dt;
      if (i && f.act === 'bow' && f.t > 1.3) f.perform('attention');
      f.render(dt, FAR);
      f.root.position.y = STEP[i];
      this.flags[i]?.update(dt);
    });
    this.fly(dt);
    this.onPlace?.(this.x.map((x, i) => { V.set(x, 0, Z + DEEP / 2).project(this.camera); const at = (V.x + 1) / 2; const low = (1 - V.y) / 2; V.set(x + W, 0, Z + DEEP / 2).project(this.camera); return { x: at, low, wide: (V.x + 1) / 2 - at }; }));
  }

  /** Chai trong tay anh áo xanh; nút bật thì bọt phun theo cổ chai. */
  gag(dt) {
    const f = this.fan, t = this.t - GAG, b = this.bottle, d = V.fromArray(bottleDir(t)).normalize();
    f.t += dt;
    f.show(champagne(t), 0, 0, 0);
    const h = f.rig.p.RightHand;
    b.visible = t > 0.35;
    b.quaternion.slerp(Q.setFromUnitVectors(UP, d), t < 0.4 ? 1 : 1 - Math.exp(-14 * dt));
    b.position.set(f.at.x + h.x + 0.02, h.y + 0.02, f.at.z + h.z + 0.08);
    b.cork.visible = t < POP;
    if (t >= POP && t - dt < POP) { sfx.pop(); this.arena.cheer(0.8); if (!this.still) this.rig.shake(0.25); }
    const u = (t - POP) / 2.8;
    if (u < 0 || u > 1) return;
    const tip = V.set(0, 0.36, 0).multiply(b.scale).applyQuaternion(b.quaternion).add(b.position), v = W3.set(0, 1, 0).applyQuaternion(b.quaternion).multiplyScalar(7.5 * (1 - 0.55 * u));
    for (let n = dt * 420 * (1 - 0.6 * u); n > 0; n--) if (Math.random() < n) this.spark(tip.x, tip.y, tip.z, v.x + r(0.8, -0.8), v.y + r(0.8, -0.8), v.z + r(0.8, -0.8), r(1.2, 0.6), r(0.13, 0.05), FOAM);
  }

  /** Có cờ thì giương cờ, không thì ăn mừng tay không. */
  cheer() { if (!this.flags[0]?.f) this.team[0].celebrate(true); else if (this.team[0].act !== 'flag') this.team[0].perform('flag'); }

  champion() {
    this.lit = true; this.next = this.t;
    this.cheer(); this.flags[0]?.raise();
    this.toss();
    for (let i = 0; i < 90; i++) this.spark(this.x[0], STEP[0] + 0.1, Z - 0.5, r(4, -4), r(7, 2), r(1.5, -1.5), r(1.1, 0.5), 0.13, PAPERS[0]);
    if (!this.still) this.rig.shake(0.55);
    sfx.boom(1); sfx.fanfare();
    this.arena.cheer(1);
  }

  fly(dt) {
    for (let i = 0; i < SPARKS; i++) {
      if (this.life[i] <= 0) continue;
      const k = i * 3, left = (this.life[i] -= dt), u = Math.max(0, left / this.full[i]);
      if (left <= 0) { this.pos[k + 1] = -99; this.size[i] = 0; continue; }
      const drag = Math.exp(-(this.fire[i] ? 2.4 : 1.5) * dt);
      if (this.fire[i]) { this.vel[k] += r(9, -9) * dt; this.size[i] *= 1 + 1.6 * dt; } else this.vel[k + 1] -= 3.4 * dt;
      for (let j = 0; j < 3; j++) { this.vel[k + j] *= drag; this.pos[k + j] += this.vel[k + j] * dt; }
      if (this.fire[i]) { this.col[k] = 1.1 * Math.min(1, u * 2.2); this.col[k + 1] = 0.62 * u * u + 0.06 * u; this.col[k + 2] = 0.12 * u ** 5; } // vàng rực → cam → đỏ
      else { const f = Math.min(1, u * 1.8) * 1.4; for (let j = 0; j < 3; j++) this.col[k + j] = this.base[k + j] * f; }
    }
    for (const b of this.buffers) b.needsUpdate = true;
    this.bits.forEach((b, i) => {
      if (b.p.y > 0.01) {
        const drag = Math.exp(-1.7 * dt); b.v.x *= drag; b.v.z *= drag; b.v.y = Math.max(-0.95, b.v.y * drag - 4.5 * dt);
        b.a += b.s * dt; b.p.addScaledVector(b.v, dt); b.p.x += Math.sin(b.a) * 0.4 * dt;
        if (b.p.y <= 0.012) b.p.y = 0.012 * Math.random(); // rơi xuống sàn thì nằm lại
      } else if (this.lit && Math.random() < dt * 0.35) { b.p.set(r(5, -5), r(5.6, 4.4), r(2, -3)); b.v.set(r(0.6, -0.6), -0.4, r(0.4, -0.4)); }
      D.position.copy(b.p); D.rotation.set(b.p.y > 0.02 ? b.a : -Math.PI / 2, b.p.y > 0.02 ? b.a * 0.7 : 0, i); D.updateMatrix();
      this.paper.setMatrixAt(i, D.matrix);
    });
    this.paper.instanceMatrix.needsUpdate = true;
  }
}
/** Chai sâm panh cỡ lớn, gốc ở giữa thân, cổ chai hướng +Y. */
function bottle() {
  const g = new THREE.Group(), add = (r1, r2, h, y, color, o = {}) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, 18), new THREE.MeshStandardMaterial({ color, roughness: 0.25, ...o })); m.position.y = y; m.castShadow = true; g.add(m); return m; };
  add(0.056, 0.056, 0.24, 0, 0x0f3d22); add(0.02, 0.056, 0.09, 0.165, 0x0f3d22); add(0.018, 0.021, 0.12, 0.27, 0xe0b040, { metalness: 0.7 }); add(0.0575, 0.0575, 0.1, -0.01, 0xf4ead0, { roughness: 0.8 });
  g.cork = add(0.02, 0.016, 0.05, 0.35, 0xc89a62, { roughness: 0.9 });
  g.scale.setScalar(1.4);
  return g;
}
const Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), W3 = new THREE.Vector3(), FOAM = new THREE.Color(0.75, 0.72, 0.6);
const V = new THREE.Vector3(), D = new THREE.Object3D(), FIRE = new THREE.Color(0xff8a2a), FAR = { x: 0, z: 9, vx: 0, vz: 9, canBeHit: false };
