/** Đoàn vào sân: người cầm bảng đơn vị đi trước, huấn luyện viên theo sau, khói phun ở cửa hầm. Chỉ là hình ảnh; intro.js chỉ chỗ đứng. App: view/escort.gd. */
import * as THREE from 'three';
import { Official } from './referee.js';
import { silver } from './backstage.js';
import { flagImage } from './flag.js';
import { ground } from './medics.js';
import { swapHead, dressSkin } from '../fighters/surface.js';
import { actPose } from '../fighters/poses.js';

const TONE = { chung: ['#0b2a86', '#1f5fe0'], hong: ['#8a0f22', '#d8203a'] }, POLE = 0.3; // cán bảng cách ngực
const V = new THREE.Vector3(), WHITE = new THREE.Color(1, 1, 1);

export class Escort {
  constructor({ scene, store, coach }) {
    this.store = store;
    this.girl = new Official(scene, store, ['suit'], 'chung', { roughness: 0.8, wrinkle: 0.06, color: 0x9fb2d8 });
    this.girl.grip = (q) => { for (const [j, y, e] of [[27, 1.2, 1], [30, 1.04, -1]]) { this.girl.rig.hand(V.set(this.sign.position.x + e * 0.02, y, POLE - 0.03)); q.splice(j, 3, V.x, V.y, V.z); q.splice(j + 9, 3, e * 0.45, -1, -0.25); } };
    this.coach = coach;
    this.sign = this.board();
    this.girl.root.add(this.sign);
    this.puffs = [...Array(14)].map(() => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.smoke ??= soft(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 })); scene.add(m); return m; });
    this.show(false);
  }

  /** Bảng tên trên cán, như ở các giải lớn. */
  board() {
    const g = new THREE.Group(), c = Object.assign(document.createElement('canvas'), { width: 1024, height: 512 }), map = new THREE.CanvasTexture(c), add = (geo, m, y, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(0, y, POLE + z); o.castShadow = true; g.add(o); };
    map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
    const steel = new THREE.MeshStandardMaterial({ color: 0xd9dde6, roughness: 0.3, metalness: 0.7 });
    add(new THREE.CylinderGeometry(0.014, 0.014, 0.9, 10), steel, 1.35);
    add(new THREE.BoxGeometry(0.88, 0.46, 0.03), steel, 1.98);
    add(new THREE.PlaneGeometry(0.84, 0.42), new THREE.MeshStandardMaterial({ map, roughness: 0.5, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.35 }), 1.98, 0.017);
    this.page = c.getContext('2d'); this.map = map;
    return g;
  }

  /** Nhận việc cho một bên. @param {string} unit chữ trên bảng  @param {string} flag cờ dạng chữ, có thể trống  @param {boolean} mine đoàn của mình  @param {string} woman mặt người cầm bảng */
  lead(side, unit, flag, mine, woman) {
    const g = this.page, [dark, light] = TONE[side], pic = flag && flagImage(flag), b = g.createLinearGradient(0, 0, 1024, 512);
    b.addColorStop(0, dark); b.addColorStop(1, light);
    g.fillStyle = b; g.fillRect(0, 0, 1024, 512);
    g.fillStyle = '#fff'; g.fillRect(0, 418, 1024, 10);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    if (pic) { g.fillRect(52, 84, 372, 250); g.drawImage(pic, 60, 92, 356, 234); }
    g.font = '900 270px "Avenir Next Condensed","Arial Narrow",sans-serif'; g.fillText(unit, pic ? 716 : 512, 222, pic ? 530 : 920);
    g.font = '800 54px "Avenir Next Condensed","Arial Narrow",sans-serif'; g.fillText('TAEKWONDO', 512, 472);
    this.map.needsUpdate = true;
    this.sign.position.x = side === 'chung' ? 0.17 : -0.17; // cầm lệch về phía khuất máy quay cho khỏi che mặt
    for (const m of this.puffs) m.material.color.set(light).lerp(WHITE, 0.55).multiplyScalar(1.8);
    silver(this.coach, mine);
    for (const o of [this.girl, this.coach]) { o.last = null; o.walked = 0; }
    this.face(woman);
    this.show(true);
  }

  /** Mặt tải lúc cần, chưa kịp thì cứ đi với mặt đang có. */
  async face(who) {
    if (this.who === who) return;
    const from = await this.store.head(who).catch(() => null);
    if (!from || this.who === who) return;
    swapHead(this.girl.model, from, who); dressSkin(this.girl.model, this.store, who); this.who = who;
  }

  show(b) { this.girl.root.visible = this.coach.root.visible = b; if (!b) for (const m of this.puffs) m.visible = false; }

  /** Một người đi tới (x, z), mặt quay theo `yaw`; bước chân tính theo quãng vừa đi. */
  put(o, x, z, yaw, dt) {
    const d = o.last ? Math.hypot(x - o.last[0], z - o.last[1]) : 0, v = dt > 0 && d < 0.5 ? d / dt : 0;
    o.last = [x, z]; o.walked = (o.walked || 0) + d; o.pace = (o.pace || 0) + (v - (o.pace || 0)) * (1 - Math.exp(-9 * dt));
    const p = actPose('walk', { walked: o.walked, ux: o.pace, uz: 0, helmetOn: true });
    if (o.rig.chest) o.grip?.(p);
    o.rig.apply(p, false, 1);
    o.root.position.set(x, ground(x, z), z); o.root.rotation.y = yaw;
  }

  /** Hai cột khói ở cửa hầm x, t giây sau lúc phun. */
  jets(x, t) {
    this.puffs.forEach((m, i) => {
      const s = i % 2 ? 1 : -1, u = (t - (i >> 1) * 0.09) / 1.7;
      m.visible = u > 0 && u < 1;
      if (!m.visible) return;
      const up = 1 - (1 - u) ** 3;
      m.position.set(x + Math.sin(i * 5.1) * 0.12, -0.5 + up * (2.1 + (i % 5) * 0.22), s * (1.72 + u * 0.35));
      m.scale.setScalar(0.4 + u * 1.3); m.material.rotation = i + u; m.material.opacity = 0.9 * Math.min(1, u * 9) * (1 - u) ** 1.4;
    });
  }
}

/** Đốm khói mềm. */
function soft() {
  const c = Object.assign(document.createElement('canvas'), { width: 128, height: 128 }), g = c.getContext('2d');
  for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 30 * Math.sqrt(i / 26), x = 64 + r * Math.cos(a), y = 64 + r * Math.sin(a), b = g.createRadialGradient(x, y, 0, x, y, 32); b.addColorStop(0, 'rgba(235,240,255,.13)'); b.addColorStop(1, 'rgba(235,240,255,0)'); g.fillStyle = b; g.fillRect(0, 0, 128, 128); }
  return new THREE.CanvasTexture(c);
}
