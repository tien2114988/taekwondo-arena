import * as THREE from 'three';

const POWER = { punch: 0.5, push: 0.8, kick: 1.3, spin: 2 }; // rad/giây
const FOOT = 0.3, STIFF = 60, DAMP = 3.5; // bao lắc quanh mặt đế

/** Bao đá đứng: thay chỗ đối thủ ở chế độ Đá bao. Chỉ là hình ảnh, va chạm vẫn tính theo võ sĩ đang ẩn. Hai vạch trắng là tầm bụng và tầm mặt. */
export class Bag {
  constructor(scene) {
    this.root = new THREE.Group();
    this.top = new THREE.Group();
    this.top.position.y = FOOT;
    this.root.add(this.top);
    const mat = (color, roughness) => new THREE.MeshStandardMaterial({ color, roughness });
    const red = mat(0xb01c2a, 0.42), black = mat(0x14171f, 0.6), white = mat(0xe9edf5, 0.5);
    /** Khối trụ: bán kính trên, dưới, từ độ cao y0 tới y1. */
    const tube = (to, r1, r0, y0, y1, m) => {
      const o = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, y1 - y0, 40), m);
      o.position.y = (y0 + y1) / 2 - (to === this.top ? FOOT : 0);
      o.castShadow = o.receiveShadow = true;
      to.add(o);
      return o;
    };
    tube(this.root, 0.3, 0.36, 0, FOOT, black);
    tube(this.top, 0.17, 0.21, FOOT, 1.8, red);
    tube(this.top, 0.19, 0.19, 1.2, 1.34, white);
    tube(this.top, 0.18, 0.18, 1.59, 1.7, white);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.17, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2), red);
    cap.position.y = 1.8 - FOOT; cap.scale.y = 0.5; cap.castShadow = true;
    this.top.add(cap);
    scene.add(this.root);
    this.show(false);
  }

  /** @param {{x:number, z:number}} [at] chỗ đặt bao */
  show(b, at) {
    this.root.visible = b;
    this.x = this.z = this.vx = this.vz = 0; // độ nghiêng và tốc độ lắc
    if (at) this.root.position.set(at.x, 0, at.z);
  }

  /** @param {object} [move] đòn vừa trúng, không có = cú đẩy  @param {{fx:number, fz:number}} from người đá */
  hit(move, from) {
    const v = POWER[!move ? 'push' : move.spin ? 'spin' : move.kind];
    this.vx += from.fx * v; this.vz += from.fz * v;
  }

  update(dt) {
    if (!this.root.visible) return;
    for (let left = Math.min(dt, 0.1); left > 0; left -= 1 / 120) {
      const h = Math.min(left, 1 / 120);
      this.vx -= (this.x * STIFF + this.vx * DAMP) * h; this.vz -= (this.z * STIFF + this.vz * DAMP) * h;
      this.x += this.vx * h; this.z += this.vz * h;
    }
    this.top.rotation.set(this.z, 0, -this.x);
  }
}
