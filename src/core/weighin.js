/** Cân ký trước giải: võ sĩ xếp hàng, ban tổ chức đọc tên, tới ai người đó bước lên cân. Lời và số ký ở ui/career.js (weigh). App: view/weighin.gd. */
import * as THREE from 'three';
import { silver } from './backstage.js';
import { sfx } from '../audio/sfx.js';
import { stand } from '../fighters/poses.js';

export const WAIT = 3.1;                             // giây từ lúc bước đi tới lúc cân dừng số
const SCALE = { x: 0.35, z: -0.3 }, TOP = 0.08, LINE = [-0.95, -1.75, -2.5], OFF = { x: 2.35, z: -1.35 }, DESK = { x: 1.62, z: -0.2 }, COACH = { x: -1.35, z: -1.2, yaw: 0.35 };
const SPEED = 1.25, ROLL = 1.1, FAR = { x: 0, z: 9, vx: 0, vz: 9, canBeHit: false };
const READ = stand([0.13, -0.05, 0.33], [-0.13, -0.05, 0.33], 0, 0.06, 0.15), REST = stand([0.27, -0.37, 0.08], [-0.27, -0.37, 0.08], 0, 0.03, 0.17);

export class WeighIn {
  /** @param {{scene:object, rig:object, coach:object, referee:object, ceremony:object}} d */
  constructor(d) {
    Object.assign(this, d);
    this.on = false;
    const g = this.root = new THREE.Group(), std = (color, o) => new THREE.MeshStandardMaterial({ color, roughness: 0.45, ...o });
    const box = (w, h, dp, m, x, y, z, to = g) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, dp), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; to.add(o); return o; };
    const page = (w, h) => { const c = Object.assign(document.createElement('canvas'), { width: w, height: h }), map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; return { c: c.getContext('2d'), map, mat: new THREE.MeshBasicMaterial({ map }) }; };
    const dark = std(0x1a2140), steel = std(0xc9d0dc, { metalness: 0.6, roughness: 0.3 });
    box(0.62, TOP, 0.58, dark, SCALE.x, TOP / 2, SCALE.z); box(0.54, 0.012, 0.5, steel, SCALE.x, TOP, SCALE.z);
    box(0.05, 1.3, 0.05, steel, SCALE.x + 0.6, 0.65, SCALE.z - 0.22);
    const head = new THREE.Group(); head.position.set(SCALE.x + 0.6, 1.42, SCALE.z - 0.2); head.rotation.y = -0.12; g.add(head);
    box(0.56, 0.3, 0.05, dark, 0, 0, 0, head);
    this.led = page(512, 256); this.wall = page(1024, 512);
    const face = (w, h, m, x, y, z, to) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); o.position.set(x, y, z); to.add(o); };
    face(0.52, 0.26, this.led.mat, 0, 0, 0.027, head);
    box(5, 2.5, 0.06, dark, -0.3, 1.25, -2.4); face(4.9, 2.45, this.wall.mat, -0.3, 1.25, -2.366, g);
    this.board = new THREE.Group(); box(0.23, 0.31, 0.012, std(0x6b4a2a), 0, 0, 0, this.board); box(0.2, 0.27, 0.004, std(0xf4f6fa), 0, -0.005, 0.009, this.board);
    this.board.position.set(0, 1.19, 0.37); this.board.rotation.x = 2.3; // kẹp hồ sơ ngửa về phía người đọc
    d.referee.root.add(this.board);
    d.scene.add(g);
    this.show(false);
  }
  show(b) { this.root.visible = this.board.visible = b; }

  /** @param {{lines:{text:string, who?:number, kg?:number}[], max:number}} sc `who`: 0 người được cân trước, 1 mình; có `kg` là đang đứng trên cân  @param {{me:object, foe:object, next:object}} cast mặt và đồ của từng người */
  start(sc, cast) {
    const { coach, referee } = this, [chung, hong, third] = this.ceremony.gather(3);
    this.men = [hong, chung, third].map((f, i) => ({ f, to: { x: LINE[i], z: SCALE.z, yaw: 0.45 } }));
    [cast.foe, cast.me, cast.next].forEach((l, i) => this.men[i].f.look(l));
    for (const { f, to } of this.men) { f.reset(to.x, to.z); f.fx = Math.sin(to.yaw); f.fz = Math.cos(to.yaw); f.rest(f.x, f.z); f.wearHelmet(false); f.held.visible = false; f.ring.visible = false; f.armed(false); f.root.visible = true; f.perform('attention'); }
    Object.assign(this, { on: true, sc, t: 0, kg: 0, u: 0, up: null, shown: '' });
    referee.root.visible = true; referee.at = { ...DESK, yaw: -0.5 };
    silver(coach, true); coach.root.visible = true; coach.at = { ...COACH };
    this.print(sc.max); this.digits();
    this.show(true);
    this.line(0);
  }
  line(i) {
    const l = this.sc.lines[i], close = l.kg !== undefined;
    if (close) { this.up = this.men[l.who]; this.up.to = { ...SCALE, yaw: 0 }; this.kg = l.kg; this.u = 0; }
    else if (this.up) { this.up.to = { ...OFF, yaw: -0.5 }; this.up = null; this.men.slice(1).forEach((m, k) => { m.to = { x: LINE[k], z: SCALE.z, yaw: 0.45 }; }); }
    if (l.who !== undefined && !close) sfx.chime();
    const cam = close ? [[0.75, 1.42, 2.95], [0.5, 0.98, -0.3], 36] : l.who === 1 ? [[-0.5, 1.4, 3.1], [-0.35, 0.92, -0.3], 42] : [[-0.1, 1.5, 4.3], [-0.2, 0.75, -0.4], 42];
    this.rig.play((t) => ({ pos: [cam[0][0], cam[0][1], cam[0][2] - Math.min(0.35, t * 0.05)], look: cam[1], fov: cam[2] }));
  }
  /** Không chờ nữa: đứng ngay lên cân, số dừng luôn. */
  rush() { const { f, to } = this.up || this.men[0]; f.x = f.vx = to.x; f.z = f.vz = to.z; this.u = Math.max(this.u, ROLL); }

  update(dt) {
    this.t += dt;
    for (const m of this.men) {
      const { f, to } = m, dx = to.x - f.x, dz = to.z - f.z, far = Math.hypot(dx, dz);
      if (far > 0.02) {
        if (f.act !== 'walk') f.perform('walk');
        const v = Math.min(far, SPEED * Math.min(1, 0.25 + f.t * 2, 0.25 + far * 2) * dt);
        f.x += (dx / far) * v; f.z += (dz / far) * v; f.fx = dx / far; f.fz = dz / far;
      } else { if (f.act !== 'attention') f.perform('attention'); f.fx = Math.sin(to.yaw); f.fz = Math.cos(to.yaw); }
      f.t += dt; f.clock += dt;
      f.render(dt, FAR);
      f.root.position.y = TOP * THREE.MathUtils.smoothstep(0.42 - Math.hypot(f.vx - SCALE.x, f.vz - SCALE.z), 0, 0.16);
    }
    if (this.up && Math.hypot(this.up.f.x - SCALE.x, this.up.f.z - SCALE.z) < 0.03) { const was = this.u; this.u += dt; if (was < ROLL && this.u >= ROLL) { if (this.kg > this.sc.max) sfx.block(); else sfx.chime(); } }
    this.digits();
    this.referee.walk(dt, DESK.x, DESK.z, -0.5, READ);
    this.coach.walk(dt, COACH.x, COACH.z, COACH.yaw, REST);
  }
  /** Bảng số: đang nhảy thì trắng, dừng thì xanh là đạt, đỏ là dư. */
  digits() {
    const { u, kg } = this, end = u >= ROLL, v = !this.up || !u ? 0 : end ? kg : kg * (1 - Math.exp(-7 * u)) + Math.sin(u * 31) * 0.9 * (1 - u / ROLL), text = v.toFixed(1), key = text + end;
    if (key === this.shown) return;
    this.shown = key;
    const { c, map } = this.led;
    c.fillStyle = '#05070f'; c.fillRect(0, 0, 512, 256);
    c.fillStyle = !end || !this.up ? '#eef3ff' : kg > this.sc.max ? '#ff3b4e' : '#38e08a';
    c.textBaseline = 'middle'; c.textAlign = 'right'; c.font = '800 190px "Avenir Next Condensed","Arial Narrow",sans-serif'; c.fillText(text, 400, 138);
    c.textAlign = 'left'; c.font = '800 70px "Avenir Next Condensed","Arial Narrow",sans-serif'; c.fillText('kg', 414, 178);
    map.needsUpdate = true;
  }
  print(max) {
    const { c, map } = this.wall, g = c.createLinearGradient(0, 0, 1024, 512);
    g.addColorStop(0, '#0b2a86'); g.addColorStop(1, '#1f5fe0');
    c.fillStyle = g; c.fillRect(0, 0, 1024, 512); c.fillStyle = '#ffce45'; c.fillRect(0, 300, 1024, 8);
    c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = 'italic 900 170px "Avenir Next Condensed","Arial Narrow",sans-serif'; c.fillText('WEIGH-IN', 512, 130, 940);
    c.font = '800 90px "Avenir Next Condensed","Arial Narrow",sans-serif'; c.fillText(`TAEKWONDO  −${max} KG`, 512, 236, 900);
    map.needsUpdate = true;
  }
  stop() {
    if (!this.on) return;
    this.on = false; this.show(false);
    this.coach.root.visible = false; this.coach.at = null; this.referee.reset();
    for (const { f } of this.men) { f.root.position.y = 0; f.armed(true); f.wearHelmet(true); }
    this.men[2].f.root.visible = false;
    this.rig.play(null);
  }
}
