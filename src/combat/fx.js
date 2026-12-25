import * as THREE from 'three';
import { PointsNodeMaterial, SpriteNodeMaterial } from 'three/webgpu';
import { abs, atan, cos, exp, float, fract, instancedBufferAttribute, select, smoothstep, step, uniform, uv, vec4 } from 'three/tsl';
import { vibrate } from '../input/index.js';
import { settings } from '../core/settings.js';

/**
 * Hiệu ứng chiến đấu:
 *  - rung camera (qua CameraRig)
 *  - hạt tia sáng (tấm vuông theo instance, additive)
 *  - điểm bay lên (DOM qua Hud)
 */
const MAX = 320;

export class CombatFX {
  /**
   * @param {THREE.Scene} scene
   * @param {THREE.Camera} camera
   * @param {{shake:(a?:number)=>void}|null} rig
   * @param {{pop:(x:number,y:number,t:string,c?:string)=>void}|null} hud
   */
  constructor(scene, camera, rig = null, hud = null) {
    this.scene = scene;
    this.camera = camera;
    this.rig = rig;
    this.hud = hud;

    this.buzzSides = ['chung'];

    // --- hạt tia sáng ---
    this.pos = new Float32Array(MAX * 3);
    this.col = new Float32Array(MAX * 3);
    this.base = new Float32Array(MAX * 3);
    this.vel = new Float32Array(MAX * 3);
    this.life = new Float32Array(MAX);
    for (let i = 0; i < MAX; i++) this.pos[i * 3 + 1] = -999;

    this.buffers = [this.pos, this.col].map((a) => new THREE.InstancedBufferAttribute(a, 3).setUsage(THREE.DynamicDrawUsage));
    this.mat = new PointsNodeMaterial({ size: 0.075, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    this.mat.positionNode = instancedBufferAttribute(this.buffers[0]);
    this.mat.colorNode = instancedBufferAttribute(this.buffers[1]);
    this.mat.opacityNode = uv().sub(0.5).length().mul(2).oneMinus().saturate().mul(1.6);
    this.points = new THREE.Sprite(this.mat);
    this.points.count = MAX;
    this.points.frustumCulled = false;
    scene.add(this.points);

    // --- quầng sáng có tia của hiệu ứng đòn trúng (looks.js HITS); app: shaders/hit.gdshader ---
    this.look = null; // hiệu ứng mình đang dùng, null = bình thường
    this.burstT = 1;
    const t = (this.uT = uniform(1)), tone = (this.uTone = uniform(new THREE.Color())), rays = (this.uRays = uniform(0));
    const q = uv().sub(0.5), r = q.length().mul(2), zig = select(rays.greaterThan(8), abs(fract(r.mul(5)).sub(0.5)).sub(0.25).mul(2.4), float(0));
    const ray = abs(cos(atan(q.y, q.x).mul(rays).mul(0.5).add(zig))).pow(40).mul(exp(r.mul(-2.2))).mul(smoothstep(0, 0.25, r)).mul(t.oneMinus()).mul(1.6).mul(step(0.5, rays));
    const glow = exp(r.mul(r).mul(t.mul(30).add(16)).negate()).mul(t.oneMinus().pow(3)).mul(1.3);
    const m = new SpriteNodeMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, fog: false });
    m.colorNode = vec4(tone.mul(ray.add(glow)).mul(step(r, 0.95)), 1);
    this.burst = new THREE.Sprite(m);
    this.burst.renderOrder = 5;
    this.burst.visible = false;
    scene.add(this.burst);

    this._cursor = 0;
    this._v = new THREE.Vector3();
  }

  /** Rung điện thoại — chỉ khi `side` là người đang cầm máy. */
  buzz(side, pattern) {
    if (this.buzzSides.includes(side)) vibrate(pattern, settings.vibrate);
  }

  shake(amount = 0.3) {
    this.rig?.shake(amount);
  }

  /** Bắn tia sáng tại điểm va chạm. `side`: ai đá trúng; mình đá thì theo hiệu ứng đang dùng. */
  sparks(x, y, z, color = 0xffffff, n = 10, side = '') {
    const c = new THREE.Color(color);
    if (this.look && this.buzzSides.includes(side)) {
      c.setRGB(...this.look[1]);
      this.uTone.value.copy(c); this.uRays.value = this.look[2];
      this.burst.position.set(x, y, z); this.burst.scale.setScalar(1.05 + n * 0.05);
      this.burstT = 0;
      n *= 3;
    }
    for (let i = 0; i < n; i++) {
      this._cursor = (this._cursor + 1) % MAX;
      const i3 = this._cursor * 3;
      this.pos[i3] = x;
      this.pos[i3 + 1] = y;
      this.pos[i3 + 2] = z;
      const th = Math.random() * Math.PI * 2;
      const ph = Math.random() * Math.PI * 0.85;
      const sp = 1.4 + Math.random() * 2.8;
      this.vel[i3] = Math.cos(th) * Math.sin(ph) * sp;
      this.vel[i3 + 1] = Math.abs(Math.cos(ph)) * sp * 0.9 + 0.7;
      this.vel[i3 + 2] = Math.sin(th) * Math.sin(ph) * sp * 0.45;
      this.base[i3] = c.r;
      this.base[i3 + 1] = c.g;
      this.base[i3 + 2] = c.b;
      this.col[i3] = c.r;
      this.col[i3 + 1] = c.g;
      this.col[i3 + 2] = c.b;
      this.life[this._cursor] = 0.4 + Math.random() * 0.25;
    }
  }

  /** Điểm bay lên tại vị trí thế giới. */
  floatScore(x, y, z, text, color = '#eaf2ff') {
    this._v.set(x, y, z).project(this.camera);
    if (this._v.z > 1) return; // sau camera
    const px = (this._v.x * 0.5 + 0.5) * window.innerWidth;
    const py = (-this._v.y * 0.5 + 0.5) * window.innerHeight;
    this.hud?.pop(px, py, text, color);
  }

  /**
   * @param {number} dtReal
   */
  update(dtReal) {
    this.uT.value = this.burstT = Math.min(1, this.burstT + dtReal / 0.3);
    this.burst.visible = this.burstT < 1;
    let dirty = false;
    for (let i = 0; i < MAX; i++) {
      if (this.life[i] <= 0) continue;
      dirty = true;
      this.life[i] -= dtReal;
      const i3 = i * 3;
      if (this.life[i] <= 0) {
        this.pos[i3 + 1] = -999;
        this.col[i3] = this.col[i3 + 1] = this.col[i3 + 2] = 0;
        continue;
      }
      this.vel[i3 + 1] -= 7 * dtReal;
      this.pos[i3] += this.vel[i3] * dtReal;
      this.pos[i3 + 1] += this.vel[i3 + 1] * dtReal;
      this.pos[i3 + 2] += this.vel[i3 + 2] * dtReal;
      const f = Math.min(1, this.life[i] / 0.28);
      this.col[i3] = this.base[i3] * f;
      this.col[i3 + 1] = this.base[i3 + 1] * f;
      this.col[i3 + 2] = this.base[i3 + 2] * f;
    }
    if (dirty) for (const b of this.buffers) b.needsUpdate = true;
  }

  dispose() {
    this.scene.remove(this.points, this.burst);
    this.mat.dispose();
  }
}
