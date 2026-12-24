/**
 * Hai người y tế vào sân sau cú knock-out: chạy vào với cáng, quỳ xem người ngã, đỡ lên cáng rồi khiêng ra.
 * Chỉ là hình ảnh; trận đã xong từ lúc ngã nên hai máy đấu online không cần khớp nhau đoạn này.
 *
 * Hệ toạ độ quanh người nằm: a = dọc thân về phía đầu (cũng là lối ra), b = về phía máy quay, gốc ở giữa thân.
 */
import * as THREE from 'three';
import { Official } from './referee.js';
import { stand } from '../fighters/poses.js';

const EDGE = 6.1, GRIP = 1.24, BED = 0.62; // mép sàn nâng, đầu cáng cách giữa cáng, cáng đặt cách người nằm
const LOW = 0.16, HIGH = 0.76, WIDTH = 0.29; // cáng nằm dưới sàn / khiêng ngang hông; đòn cáng cách giữa cáng
/** Mốc giờ (giây từ lúc ngã). */
const T = { run: 0.9, down: 2.7, go: 3.1, kneel: 4.2, lift: 5.4, back: 6.4, squat: 7.3, up: 7.7, out: 8.2, end: 11.4 };
export const MEDIC_TIME = T.end;

const DIR = new THREE.Vector3(), FLAT = new THREE.Vector3(), GRAB = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), TILT = new THREE.Quaternion(), YAW = new THREE.Quaternion();
const smooth = (t, a, b) => THREE.MathUtils.smoothstep(t, a, b), mix = THREE.MathUtils.lerp;
/** Dáng đứng có sửa: hạ hông, chụm hoặc quỳ gối, chúi người. */
const bent = (hF, hB, { y = 0.985, z = 0, lean = 0.03, chest = lean, feet = null } = {}) => { const p = stand(hF, hB, 0, 0, 0.17); p[1] = y; p[2] = z; p[4] = lean; p[7] = chest; if (feet) { p.splice(9, 9, ...feet); p.splice(18, 9, -feet[0], ...feet.slice(1, 3), -feet[3], ...feet.slice(4, 6), -feet[6], ...feet.slice(7)); } return p; };
const KNEES = [0.15, 0.09, -0.3, 0.05, -0.75, -0.7, 0.35, -0.2, 1], WIDE = [0.24, 0.09, 0, 0.4, -0.5, 1, 0.6, 0, 1];
const POSE = {
  front: bent([0.27, -0.45, 0.16], [-0.27, -0.45, 0.16]),    // khiêng, cáng ở trước mặt
  rear: bent([0.27, -0.46, -0.12], [-0.27, -0.46, -0.12]),   // khiêng, cáng ở sau lưng
  squat: bent([0.27, -0.42, 0.24], [-0.27, -0.42, 0.24], { y: 0.42, z: -0.12, lean: 0.8, chest: 0.85, feet: WIDE }),
  squatRear: bent([0.27, -0.5, -0.1], [-0.27, -0.5, -0.1], { y: 0.36, z: -0.1, lean: 0.55, chest: 0.5, feet: WIDE }),
  free: bent([0.27, -0.37, 0.08], [-0.27, -0.37, 0.08]),
  check: bent([0.16, -0.3, 0.42], [-0.06, -0.26, 0.44], { y: 0.5, lean: 0.35, chest: 0.6, feet: KNEES }),
  check2: bent([0.08, -0.22, 0.46], [-0.2, -0.33, 0.36], { y: 0.5, lean: 0.3, chest: 0.5, feet: KNEES }),
  hold: bent([0.22, -0.26, 0.46], [-0.22, -0.26, 0.46], { y: 0.6, z: 0.02, lean: 0.45, chest: 0.65, feet: WIDE }),
};

export class Medics {
  constructor(scene, store) {
    this.people = ['hong', 'chung'].map((who, i) => {
      const o = new Official(scene, store, ['suit'], who, { roughness: 0.86, wrinkle: 0.06, color: 0x3fc4b8 });
      this.gear(o);
      o.model.getObjectByName('hair_' + who).material.color.setHex(i ? 0x6b4a35 : 0x9a9a9a);
      return o;
    });
    scene.add(this.bed = stretcher());
    this.show(false);
  }

  show(b) { for (const o of this.people) o.root.visible = b; this.bed.visible = b; }

  /** Khẩu trang, dấu cộng xanh trước ngực và sau lưng: gắn vào xương lúc nhân vật còn ở dáng gốc. */
  gear({ rig, model }) {
    const put = (bone, mesh, y, z, x = 0) => { mesh.position.set(x, y, z); model.add(mesh); model.updateMatrixWorld(true); rig.bones[bone].attach(mesh); };
    const cloth = new THREE.MeshStandardMaterial({ color: 0xdfeef5, roughness: 0.9, side: THREE.DoubleSide });
    put('Head', new THREE.Mesh(new THREE.SphereGeometry(0.076, 18, 10, 0, Math.PI, 0.9, 1.35).scale(0.92, 1, 1.12), cloth), 1.633, 0.052);
    for (const s of [1, -1]) {
      const g = new THREE.Group(), white = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 }), green = new THREE.MeshStandardMaterial({ color: 0x0b8f4d, roughness: 0.7 });
      const k = s > 0 ? 0.045 : 0.11, box = (w, h, d, m) => g.add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m));
      box(k * 2.3, k * 2.3, 0.006, white); box(k * 1.7, k * 0.56, 0.012, green); box(k * 0.56, k * 1.7, 0.012, green);
      put('Spine2', g, s > 0 ? 1.36 : 1.32, s > 0 ? 0.118 : -0.116, s > 0 ? 0.075 : 0);
    }
  }

  /** @param {object} f người bất tỉnh  @param {object} win người thắng  @param {THREE.Vector3} cam vị trí máy quay */
  start(f, win, cam) {
    Object.assign(this, { f, win, t: 0 });
    this.place(cam);
    this.said = 0;
    for (const o of this.people) { o.pose = POSE.front.slice(); o.last = null; }
  }

  /** Lấy chỗ người nằm làm gốc; họ còn bị cú đá đẩy lùi một đoạn nên lúc người y tế xuất phát thì lấy lại. */
  place(cam) {
    const { f } = this, ux = -f.fx, uz = -f.fz, cx = f.x, cz = f.z, s = cam ? Math.sign((cam.x - cx) * -uz + (cam.z - cz) * ux) || 1 : this.s;
    Object.assign(this, { s, u: [ux, uz], n: [-uz * s, ux * s], c: [cx, cz] });
    const room = (p, d) => (Math.abs(d) < 1e-3 ? 99 : (EDGE - Math.sign(d) * p) / Math.abs(d));
    this.far = Math.min(room(cx, ux), room(cz, uz)) + 1.4 + GRIP; // xuất phát dưới sàn, bước lên bục
  }
  get on() { return !!this.f; }
  stop() { this.f = null; this.show(false); }

  at(a, b) { return [this.c[0] + this.u[0] * a + this.n[0] * b, this.c[1] + this.u[1] * a + this.n[1] * b]; }
  yaw(a, b) { return Math.atan2(this.u[0] * a + this.n[0] * b, this.u[1] * a + this.n[1] * b); }

  /** Góc máy: ngang tầm hông, từ phía máy quay đang đứng, lia theo cáng lúc khiêng ra. */
  shot() {
    const f = this;
    return () => { const a = mix(0, 1.6, smooth(f.t, T.out, T.end)), [x, z] = f.at(a * 0.7 - 0.5, 4.9), [lx, lz] = f.at(a, 0.2); return { pos: [x, 1.55, z], look: [lx, 0.72, lz], fov: 40 }; };
  }

  /** Chạy sau khi hai võ sĩ đã đặt xong hình khung này. */
  update(dt) {
    if (!this.f) return;
    const t = (this.t += dt), run = t < T.down ? mix(this.far, 0, Math.min(1, (t - T.run) / (T.down - T.run))) : mix(0, this.far, Math.max(0, (t - T.out) / (T.end - T.out)) ** 1.15);
    if (t < T.run) this.place();
    this.show(t > T.run);
    const high = 1 - smooth(t, T.down, T.go - 0.05) + smooth(t, T.up, T.out), lift = smooth(t, T.lift + 0.15, T.back - 0.15);
    // mỗi đầu cáng cao theo chỗ người khiêng đang đứng: người đi trước đã xuống bậc thì cáng dốc theo
    const end = (e) => this.ground(...this.at(run + e * GRIP, BED)) + mix(LOW, HIGH, high), head = end(1), foot = end(-1), y = (head + foot) / 2, [x, z] = this.at(run, BED);
    const slope = (head - foot) / (2 * GRIP), dir = DIR.set(this.u[0], slope, this.u[1]).normalize(), tilt = TILT.setFromUnitVectors(FLAT.set(this.u[0], 0, this.u[1]), dir);
    this.bed.position.set(x, y, z);
    this.bed.quaternion.copy(tilt).multiply(YAW.setFromAxisAngle(UP, this.yaw(1, 0)));
    { // người nằm: được nhấc qua cáng, rồi đi theo cáng
      const r = this.f.root.position, on = t > T.back - 0.15 ? run : 0;
      r.x += this.u[0] * on + this.n[0] * BED * lift;
      r.z += this.u[1] * on + this.n[1] * BED * lift;
      r.y += lift < 1 ? LOW * lift + 0.2 * Math.sin(Math.PI * lift) : y;
      if (lift === 1) this.f.root.quaternion.premultiply(tilt);
      this.people.forEach((o, i) => this.move(o, i ? -1 : 1, t, run, dt, { x, y, z, slope, back: r.y + 0.13, b: BED * lift }));
    }
    // người thắng đứng nghiêm chờ, cúi chào lúc cáng đi ra
    const w = this.win;
    if (this.said === 0 && t > 1.6 && w.onMark) { w.perform('attention'); this.said = 1; }
    if (this.said === 1 && t > T.out + 0.3) { w.perform('bow'); this.said = 2; }
    if (this.said === 2 && t > T.out + 1.6) { w.perform('attention'); this.said = 3; }
  }

  /** Sàn đấu cao hơn nền nhà 0,6 m: ra tới mép thì bước xuống. */
  ground(x, z) { return -0.6 * smooth(Math.max(Math.abs(x), Math.abs(z)), EDGE, EDGE + 0.9); }

  /** Một người y tế: e = +1 đứng đầu cáng phía đầu người nằm, -1 phía chân. */
  move(o, e, t, run, dt, bed) {
    const side = e > 0 ? 0.46 : -0.12; // chỗ quỳ: ngang vai / ngang hông
    let a, b, face, want;
    /** Đi qua các điểm, đều bước. */
    const along = (pts, k) => { const n = pts.length - 1, i = Math.min(n - 1, Math.floor(k * n)), u = k * n - i; a = mix(pts[i][0], pts[i + 1][0], u); b = mix(pts[i][1], pts[i + 1][1], u); face = this.yaw(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); };
    if (t < T.go) { a = run + e * (GRIP + 0.12); b = BED; face = this.yaw(-1, 0); want = t < T.down ? (e > 0 ? POSE.front : POSE.rear) : e > 0 ? POSE.squat : POSE.squatRear; }
    else if (t < T.kneel) { along([[e * 1.36, BED], [e * 1.42, -0.2], [side, -0.5]], (t - T.go) / (T.kneel - T.go)); want = POSE.free; }
    else if (t < T.back) { a = side; b = mix(-0.5, 0, smooth(t, T.lift + 0.15, T.back - 0.15)); face = this.yaw(0, 1); want = t < T.lift ? (e > 0 ? POSE.check : POSE.check2) : POSE.hold; }
    else if (t < T.squat) { along([[side, 0], [e * 1.42, 0.05], [e * 1.36, BED]], (t - T.back) / (T.squat - T.back)); want = POSE.free; }
    else { a = run + e * (GRIP + 0.12); b = BED; face = this.yaw(1, 0); want = t < T.up ? (e > 0 ? POSE.squatRear : POSE.squat) : e > 0 ? POSE.rear : POSE.front; }
    const [x, z] = this.at(a, b), p = o.pose, k = 1 - Math.exp(-9 * dt);
    for (let i = 0; i < p.length; i++) p[i] += (want[i] - p[i]) * k;
    const last = o.last || { x, z, yaw: face }, dx = x - last.x, dz = z - last.z, d = Math.hypot(dx, dz), turn = face - last.yaw;
    o.v = (o.v || 0) + ((dt > 0 ? d / dt : 0) - (o.v || 0)) * k;
    o.root.position.y = this.ground(x, z);
    o.at = o.last = { x, z, yaw: last.yaw + Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-10 * dt)) };
    o.t += dt;
    // tay nắm đúng cán cáng; lúc sơ cứu thì đặt lên người nằm; lúc nhấc thì luồn dưới lưng
    const onBed = Math.max(1 - smooth(t, T.go - 0.25, T.go), smooth(t, T.squat, T.squat + 0.3)), onBody = smooth(t, T.kneel - 0.1, T.kneel + 0.25) * (1 - smooth(t, T.back - 0.2, T.back)), up = smooth(t, T.lift - 0.3, T.lift);
    o.grip = onBed + onBody <= 0 ? null : (q) => {
      for (const [j, h] of [[27, 1], [30, -1]]) { // tay trái ở +X của người khiêng
        const cs = Math.cos(o.at.yaw), sn = Math.sin(o.at.yaw), g = GRAB;
        if (onBed > 0) { // cán bên tay này: bên nào của cáng tuỳ người đó đang quay mặt hướng nào
          const s = h * Math.sign(cs * this.n[0] - sn * this.n[1]), [gx, gz] = this.at(run + e * (GRIP + 0.02), BED + s * WIDTH);
          g.set(gx, bed.y + bed.slope * e * GRIP + 0.05, gz);
        } else {
          const s = h * Math.sign(cs * this.u[0] - sn * this.u[1]), [gx, gz] = this.at(side + s * 0.17, bed.b - mix(0.03, 0.2, up));
          g.set(gx, bed.back + mix(0.17, -0.02, up), gz);
        }
        g.sub(o.root.position); // về hệ của người khiêng
        o.rig.hand(g.set(g.x * cs - g.z * sn, g.y, g.x * sn + g.z * cs));
        const k = Math.max(onBed, onBody); q[j] = mix(q[j], g.x, k); q[j + 1] = mix(q[j + 1], g.y, k); q[j + 2] = mix(q[j + 2], g.z, k);
      }
    };
    o.show(p, d ? dx / d : Math.sin(face), d ? dz / d : Math.cos(face), o.v);
    o.root.position.y = this.ground(x, z);
  }
}

/** Cáng: hai đòn nhôm, tấm vải cam, dây đai. Dài theo trục Z. */
function stretcher() {
  const g = new THREE.Group(), pole = new THREE.MeshStandardMaterial({ color: 0xc9ced6, roughness: 0.35, metalness: 0.7 }), cloth = new THREE.MeshStandardMaterial({ color: 0xf07a1c, roughness: 0.85 }), dark = new THREE.MeshStandardMaterial({ color: 0x20242c, roughness: 0.8 });
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); };
  for (const s of [-1, 1]) {
    add(new THREE.CylinderGeometry(0.017, 0.017, GRIP * 2 + 0.2, 10).rotateX(Math.PI / 2), pole, s * WIDTH, 0, 0);
    for (const e of [-1, 1]) { add(new THREE.CylinderGeometry(0.023, 0.023, 0.17, 10).rotateX(Math.PI / 2), dark, s * WIDTH, 0, e * (GRIP + 0.02)); add(new THREE.BoxGeometry(0.03, 0.15, 0.03), dark, s * WIDTH, -0.08, e * 0.8); }
  }
  add(new THREE.BoxGeometry(WIDTH * 2 - 0.02, 0.018, 2.02), cloth, 0, -0.005, 0);
  return g;
}
