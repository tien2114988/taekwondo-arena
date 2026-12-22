import * as THREE from 'three';
import { vibrate } from '../input/index.js';
import { settings } from '../core/settings.js';

/**
 * Hiệu ứng chiến đấu:
 *  - hit-stop: đóng băng gameplay một thoáng (timeScale = 0)
 *  - slow-mo: chậm lại khi trúng đầu / knockdown
 *  - rung camera (qua CameraRig)
 *  - hạt tia sáng (THREE.Points, additive)
 *  - điểm bay lên (DOM qua Hud)
 *
 * `timeScale` đọc mỗi frame rồi nhân vào dt trước khi đưa vào Fighter/Combat.
 * Hiệu ứng thời gian chạy theo thời gian THẬT để vẫn tan khi game đóng băng.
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
    this.timeScale = 1;
    this._hitStop = 0;
    this._slow = 0;
    this._slowScale = 0.3;

    // --- hạt tia sáng ---
    this.pos = new Float32Array(MAX * 3);
    this.col = new Float32Array(MAX * 3);
    this.base = new Float32Array(MAX * 3);
    this.vel = new Float32Array(MAX * 3);
    this.life = new Float32Array(MAX);
    for (let i = 0; i < MAX; i++) this.pos[i * 3 + 1] = -999;

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    this.mat = new THREE.PointsMaterial({
      size: 0.075,
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.points = new THREE.Points(geo, this.mat);
    this.points.frustumCulled = false;
    scene.add(this.points);

    this._cursor = 0;
    this._v = new THREE.Vector3();
  }

  reset() { this._hitStop = this._slow = 0; }

  /** Đóng băng gameplay trong `d` giây. */
  hitStop(d = 0.07) {
    this._hitStop = Math.max(this._hitStop, d);
  }

  /** Chạy chậm `d` giây với hệ số `scale`. */
  slowMo(d = 0.4, scale = 0.3) {
    this._slow = Math.max(this._slow, d);
    this._slowScale = scale;
  }

  /** Rung điện thoại — chỉ khi `side` là người đang cầm máy. */
  buzz(side, pattern) {
    if (this.buzzSides.includes(side)) vibrate(pattern, settings.vibrate);
  }

  shake(amount = 0.3) {
    this.rig?.shake(amount);
  }

  /** Bắn tia sáng tại điểm va chạm. */
  sparks(x, y, z, color = 0xffffff, n = 10) {
    const c = new THREE.Color(color);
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
   * Cập nhật theo thời gian THẬT.
   * @param {number} dtReal
   */
  update(dtReal) {
    if (this._hitStop > 0) {
      this._hitStop -= dtReal;
      this.timeScale = 0;
    } else if (this._slow > 0) {
      this._slow -= dtReal;
      this.timeScale = this._slowScale;
    } else {
      this.timeScale = 1;
    }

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
    if (dirty) {
      this.points.geometry.attributes.position.needsUpdate = true;
      this.points.geometry.attributes.color.needsUpdate = true;
    }
  }

  dispose() {
    this.scene.remove(this.points);
    this.points.geometry.dispose();
    this.mat.dispose();
  }
}
