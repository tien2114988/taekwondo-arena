import * as THREE from 'three';

const { clamp, lerp } = THREE.MathUtils;
const RING = 8;          // máy quay không đi ra ngoài hàng bảng LED quanh sàn
const turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

/**
 * Máy quay truyền hình: thấp ngang tầm người, luôn đứng vuông góc với đường nối hai võ sĩ nên khi họ đi vòng
 * thì máy đi vòng theo; CHUNG luôn ở bên trái khung hình. `shot` = góc máy dựng sẵn (vào sân, nghỉ hiệp).
 */
export class CameraRig {
  constructor(camera) {
    this.camera = camera;
    this.target = new THREE.Vector3(0, 1.05, 0);
    this.yaw = 0;                 // hướng máy đứng so với tâm hai người (0 = phía +Z)
    this.lookOffset = { y: 1.05 };
    this.shot = null;
    this._shake = 0;
    this._fov = 42;
    this._cut = true;
  }

  /** Rung camera (mạnh hơn khi trúng đầu). */
  shake(amount = 0.3) { this._shake = Math.max(this._shake, amount); }
  /** Khung kế tiếp nhảy thẳng tới vị trí mới, không lướt. */
  cut() { this._cut = true; }
  /** @param {null|((t:number)=>{pos:number[], look:number[], fov?:number})} fn góc máy theo thời gian */
  play(fn) { this.shot = fn; this.shotT = 0; this._cut = true; }

  /** @param {THREE.Vector3} a CHUNG  @param {THREE.Vector3} b HONG */
  update(a, b, dt) {
    const cam = this.camera, cut = this._cut;
    this._cut = false;
    let fov = this._fov;
    if (this.shot) {
      const s = this.shot((this.shotT += dt));
      cam.position.set(...s.pos);
      this.target.set(...s.look);
      fov = s.fov || 40;
    } else {
      const dist = Math.hypot(a.x - b.x, a.z - b.z), k = (v) => (cut ? 1 : 1 - Math.exp(-v * dt));
      const want = Math.atan2(-(b.z - a.z), b.x - a.x); // pháp tuyến của đường nối hai người
      this.yaw += turn(this.yaw, want) * k(3.2);
      const mid = this.target, goal = [(a.x + b.x) / 2, this.lookOffset.y, (a.z + b.z) / 2];
      mid.set(lerp(mid.x, goal[0], k(6)), lerp(mid.y, goal[1], k(6)), lerp(mid.z, goal[2], k(6)));
      const far = clamp(3.3 + dist * 0.75, 4.3, 8.2), sx = Math.sin(this.yaw), sz = Math.cos(this.yaw);
      // giao với vòng tròn RING: sát mép thì đứng gần hơn và mở góc rộng hơn
      const p = mid.x * sx + mid.z * sz, max = -p + Math.sqrt(Math.max(0, p * p + RING * RING - mid.x ** 2 - mid.z ** 2)), z = Math.min(far, max);
      cam.position.lerp(_v.set(mid.x + sx * z, this.lookOffset.y + 0.3 + dist * 0.05, mid.z + sz * z), k(7));
      const got = Math.max(3, Math.hypot(cam.position.x - mid.x, cam.position.z - mid.z));
      fov = lerp(this._fov, clamp((2 * Math.atan(Math.tan(0.367) * (far / got)) * 180) / Math.PI, 38, 62), k(5));
      this._fov = fov;
    }
    if (this._shake > 0.001) {
      const s = this._shake;
      cam.position.x += (Math.random() - 0.5) * s * 0.5;
      cam.position.y += (Math.random() - 0.5) * s * 0.5;
      this._shake = Math.max(0, s - 4.5 * dt * (1 + s));
    }
    cam.lookAt(this.target);
    if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); }
  }
}
const _v = new THREE.Vector3();
