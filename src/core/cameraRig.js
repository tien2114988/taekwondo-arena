import * as THREE from 'three';

/**
 * Camera side 2.5D: luôn đặt ở giữa hai võ sĩ, hướng ra từ trục ngang,
 * tự zoom theo khoảng cách giữa hai võ sĩ và có rung camera khi trúng đầu.
 */
export class CameraRig {
  constructor(camera) {
    this.camera = camera;
    this.target = new THREE.Vector3(0, 1.1, 0);
    this.desiredPos = new THREE.Vector3(0, 3.0, 11);
    this._shake = 0;
    this._shakeDecay = 4.5;
    this._baseOffset = new THREE.Vector3(0, 1.75, 6.2);
    this._lookOffset = new THREE.Vector3(0, 0.1, 0);
    this._fovBase = 42;
    this._curFov = 42;
    this.enabled = true;
  }

  /** Gây rung camera (mạnh hơn cho trúng đầu). */
  shake(amount = 0.3) {
    this._shake = Math.max(this._shake, amount);
  }

  /**
   * @param {THREE.Vector3} a vị trí võ sĩ 1
   * @param {THREE.Vector3} b vị trí võ sĩ 2
   * @param {number} dt
   */
  update(a, b, dt) {
    if (!this.enabled) return;
    const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
    mid.y = (a.y + b.y) * 0.5;

    const dx = a.x - b.x;
    const dz = a.z - b.z;
    const dist = Math.hypot(dx, dz);

    // zoom: càng xa càng lùi, có giới hạn để không thấy hết khán đài
    const zoom = THREE.MathUtils.clamp(5.9 + dist * 0.62, 5.9, 12.5);

    this.target.lerp(mid.add(this._lookOffset), 1 - Math.pow(0.0015, dt));
    this.desiredPos.set(
      this.target.x,
      this.target.y + this._baseOffset.y + dist * 0.05,
      this.target.z + zoom
    );

    const k = 1 - Math.pow(0.002, dt);
    this.camera.position.lerp(this.desiredPos, k);

    // rung camera
    if (this._shake > 0.001) {
      const s = this._shake;
      this.camera.position.x += (Math.random() - 0.5) * s * 0.5;
      this.camera.position.y += (Math.random() - 0.5) * s * 0.5;
      this._shake = Math.max(0, this._shake - this._shakeDecay * dt * (1 + s));
    }

    this.camera.lookAt(this.target);

    const fovTarget = this._fovBase + Math.max(0, dist - 6) * 0.55;
    this._curFov += (fovTarget - this._curFov) * Math.min(1, dt * 3);
    if (Math.abs(this.camera.fov - this._curFov) > 0.01) {
      this.camera.fov = this._curFov;
      this.camera.updateProjectionMatrix();
    }
  }

  /** Lấy vị trí chiếu pixel của một điểm thế giới (dùng cho số điểm bay lên). */
  project(v3, out = { x: 0, y: 0 }) {
    const v = v3.clone().project(this.camera);
    out.x = (v.x * 0.5 + 0.5) * window.innerWidth;
    out.y = (-v.y * 0.5 + 0.5) * window.innerHeight;
    return out;
  }
}
