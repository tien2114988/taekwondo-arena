/**
 * Quốc kỳ khoác vai lúc nhận huy chương: tấm vải lưới điểm (Verlet), mép trên ghim quanh gáy và hai vai, còn lại rũ theo người.
 * `raise()`: hai tay giương hai góc cờ sau lưng. Lúc tay đang đưa lên thì kéo cả tấm vải ra sau cánh tay, nên giương xong tay không chọc qua cờ.
 */
import * as THREE from 'three';

const NX = 23, NY = 14, N = NX * NY, W = 1.5, H = 0.96, STEP = 1 / 90, ROUNDS = 5;
// mép trên đi từ giữa gáy ra vai rồi vòng xuống trước ngực: [cách giữa bao nhiêu mét vải, x, y, z] ở dáng gốc
const YOKE = [[0, 0, 1.55, -0.12], [0.1, 0.095, 1.57, -0.09], [0.22, 0.19, 1.575, -0.01], [0.34, 0.195, 1.51, 0.1], [0.42, 0.195, 1.44, 0.135]];
// khối thân để vải không xuyên qua: [xương đầu, xương cuối, bán kính, lệch ngang]
const BODY = [['Hips', 'Spine2', 0.135, 0.055], ['Hips', 'Spine2', 0.135, -0.055], ['LeftArm', 'RightArm', 0.09], ['Spine2', 'Neck', 0.135, 0.07], ['Spine2', 'Neck', 0.135, -0.07], ['Neck', 'Head', 0.085], ['Head', 'HeadTop_End', 0.115]];
for (const s of ['Left', 'Right']) BODY.push([s + 'Arm', s + 'ForeArm', 0.075], [s + 'ForeArm', s + 'Hand', 0.065], [s + 'UpLeg', s + 'Leg', 0.125], [s + 'Leg', s + 'Foot', 0.095]);

const pairs = [];
for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) for (const [a, b, k] of [[1, 0, 1], [0, 1, 1], [1, 1, 0.35], [-1, 1, 0.35], [2, 0, 0.12], [0, 2, 0.12]]) {
  if (i + a >= 0 && i + a < NX && j + b < NY) pairs.push([j * NX + i, (j + b) * NX + i + a, Math.hypot((a * W) / (NX - 1), (b * H) / (NY - 1)), k / 2]);
}
const LA = Uint16Array.from(pairs, (l) => l[0] * 3), LB = Uint16Array.from(pairs, (l) => l[1] * 3), REST = Float32Array.from(pairs, (l) => l[2]), STIFF = Float32Array.from(pairs, (l) => l[3] * 2);

/** Ảnh cờ phẳng, vẽ từ biểu tượng cờ của máy. Trả về null nếu máy không có biểu tượng cờ (Windows): khi đó chỉ mặc võ phục. */
export function flagImage(flag) {
  const c = Object.assign(document.createElement('canvas'), { width: 384, height: 256 }), x = c.getContext('2d', { willReadFrequently: true });
  if (flag === '🇻🇳') { // vẽ thẳng cho nét, máy nào cũng có
    x.fillStyle = '#da251d'; x.fillRect(0, 0, 384, 256); x.fillStyle = '#ffde00'; x.beginPath();
    for (let i = 0; i < 10; i++) { const r = i % 2 ? 29.3 : 76.8, a = (i * Math.PI) / 5; x.lineTo(192 + r * Math.sin(a), 128 - r * Math.cos(a)); }
    x.fill();
    return c;
  }
  const s = Object.assign(document.createElement('canvas'), { width: 420, height: 420 }), y = s.getContext('2d', { willReadFrequently: true });
  y.font = '256px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif'; y.textAlign = 'center'; y.textBaseline = 'middle'; y.fillText(flag, 210, 210);
  const d = y.getImageData(0, 0, 420, 420).data, cols = [];
  for (let i = 0; i < 420; i++) { let a = -1, b = -1, n = 0; for (let j = 0; j < 420; j++) if (d[(j * 420 + i) * 4 + 3] > 200) { if (a < 0) a = j; b = j; n++; } if (n) cols.push([i, a, b, n / (b - a + 1)]); }
  if (cols.length < 100 || cols.some(([, , , full]) => full < 0.9)) return null; // chữ cái chứ không phải lá cờ
  const mid = cols.slice(4, -4), tall = Math.max(...mid.map(([, a, b]) => b - a));
  if (mid.some(([, a, b]) => b - a < tall * 0.7)) return null; // cờ không phải hình chữ nhật (Nepal)
  mid.forEach(([i, a, b], k) => { const at = Math.floor((k / mid.length) * 384); x.drawImage(s, i, a + 4, 1, b - a - 7, at, 0, Math.ceil(384 / mid.length) + 1, 256); }); // kéo phẳng từng cột: biểu tượng vẽ cờ đang bay
  return c;
}

export class Flag {
  constructor(scene) {
    const g = (this.geo = new THREE.BufferGeometry()), uv = [], ix = [];
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { uv.push(i / (NX - 1), 1 - j / (NY - 1)); if (i && j) { const a = j * NX + i; ix.push(a, a - NX, a - 1, a - 1, a - NX, a - NX - 1); } }
    this.p = new Float32Array(N * 3); this.q = new Float32Array(N * 3); this.pin = new Float32Array(N); this.to = new Float32Array(N * 3);
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
    this.mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ roughness: 0.62, side: THREE.DoubleSide }));
    Object.assign(this.mesh, { castShadow: true, receiveShadow: true, frustumCulled: false, visible: false });
    this.caps = BODY.map(([a, b, r, off = 0]) => ({ a, b, r: r + 0.012, off, arm: /(ForeArm|Hand)$/.test(b), A: new THREE.Vector3(), D: new THREE.Vector3() }));
    scene.add(this.mesh);
  }

  /** @param {import('../fighters/fighter.js').Fighter} f  @param {THREE.Matrix4} bind dáng gốc → xương ngực  @param {HTMLCanvasElement} img */
  wear(f, bind, img) {
    Object.assign(this, { f, fresh: true, held: 0, lift: false, left: 0, time: Math.random() * 9 });
    const m = this.mesh.material;
    m.map?.dispose(); m.map = Object.assign(new THREE.CanvasTexture(img), { colorSpace: THREE.SRGBColorSpace, anisotropy: 8 }); m.needsUpdate = true;
    this.yoke = Array.from({ length: NX }, (_, i) => {
      const s = (i / (NX - 1) - 0.5) * W, d = Math.abs(s), k = YOKE.findIndex(([e]) => e >= d);
      if (k < 0) return null;
      const b = YOKE[k], a = YOKE[Math.max(0, k - 1)], u = k ? (d - a[0]) / (b[0] - a[0]) : 0, at = (n) => a[n] + (b[n] - a[n]) * u;
      return { d, v: new THREE.Vector3(Math.sign(s) * at(1), at(2), at(3)).applyMatrix4(bind) };
    });
    this.mesh.visible = true;
  }
  off() { this.mesh.visible = false; this.f = null; }
  raise() { this.lift = true; }

  /** Gọi sau khi võ sĩ đã vào dáng của khung hình này. */
  update(dt) {
    if (!this.f) return;
    const { bones } = this.f.rig, { p, q, pin, to } = this;
    this.f.root.updateMatrixWorld(true);
    this.held = Math.min(1, this.held + (this.lift ? dt / 0.45 : 0));
    for (const c of this.caps) { c.A.setFromMatrixPosition(bones[c.a].matrixWorld); c.D.setFromMatrixPosition(bones[c.b].matrixWorld).sub(c.A); c.A.x += c.off; c.l = c.D.lengthSq(); }
    this.back = this.held ? this.f.x * this.f.fx + this.f.z * this.f.fz - 0.2 : null; // đang giương: vải phải nằm sau mặt phẳng này (theo hướng người quay)
    this.solid = this.held && this.held < 1 ? this.caps.filter((c) => !c.arm) : this.caps; // tay đang đưa lên thì cho vải lọt ra sau
    pin.fill(0);
    this.yoke.forEach((y, i) => { if (!y || (this.held && y.d > 0.14)) return; pin[i] = 1; V.copy(y.v).applyMatrix4(bones.Spine2.matrixWorld).toArray(to, i * 3); });
    if (this.held) for (const [i, s] of [[0, 'Right'], [NX - 1, 'Left']]) { pin[i] = this.held ** 2; V.setFromMatrixPosition(bones[s + 'Hand'].matrixWorld).lerp(D.setFromMatrixPosition(bones[s + 'ForeArm'].matrixWorld), -0.3).toArray(to, i * 3); }
    if (this.fresh) { // treo thẳng sau lưng rồi thả cho rũ xong mới hiện
      this.fresh = false;
      for (let k = 0; k < N; k++) { const i = k % NX, y = this.yoke[i], n = i < NX / 2 ? this.yoke.findIndex(Boolean) : this.yoke.findLastIndex(Boolean), o = y ? i : n, j = (k / NX) | 0; p[k * 3] = to[o * 3] + (y ? 0 : (i - n) * 0.012) + (y && Math.abs(y.d - 0.24) < 0.1 ? (i < NX / 2 ? -1 : 1) * 0.16 * Math.min(1, j) : 0); p[k * 3 + 1] = to[o * 3 + 1] - (j * H) / (NY - 1) - Math.abs(i - o) * 0.05; p[k * 3 + 2] = to[o * 3 + 2] + (!y || y.d > 0.3 ? 0.1 : y.d < 0.18 ? -0.09 : 0) * Math.min(1, j); }
      q.set(p);
      for (let n = 0; n < 90; n++) this.step();
    }
    this.left = Math.min(this.left + dt, STEP * 5);
    while (this.left >= STEP) { this.left -= STEP; this.step(); }
    this.geo.attributes.position.needsUpdate = true; this.geo.computeVertexNormals();
  }

  step() {
    const { p, q, pin, to, back, solid: caps, f: { fx, fz } } = this, t = (this.time += STEP), gust = 0.5 + 0.5 * Math.sin(t * 0.9), g = 9.8 * STEP * STEP;
    for (let k = 0, i = 0; k < N; k++, i += 3) {
      if (pin[k] === 1) { for (let e = 0; e < 3; e++) { q[i + e] = p[i + e]; p[i + e] = to[i + e]; } continue; }
      const wind = (Math.sin(t * 2.3 + p[i] * 5 + p[i + 1] * 3) * 0.12 - 0.04) * gust * g;
      for (let e = 0; e < 3; e++) { const v = (p[i + e] - q[i + e]) * 0.985; q[i + e] = p[i + e]; p[i + e] += Math.max(-0.04, Math.min(0.04, v)); }
      p[i + 1] -= g; p[i + 2] += wind;
      if (pin[k]) for (let e = 0; e < 3; e++) p[i + e] += (to[i + e] - p[i + e]) * pin[k];
      else if (back !== null) { const u = (back - p[i] * fx - p[i + 2] * fz) * 0.15; if (u < 0) { p[i] += u * fx; q[i] += u * fx; p[i + 2] += u * fz; q[i + 2] += u * fz; } }
    }
    for (let n = 0; n < ROUNDS; n++) {
      for (let m = 0; m < LA.length; m++) {
        const i = LA[m], j = LB[m], x = p[j] - p[i], y = p[j + 1] - p[i + 1], z = p[j + 2] - p[i + 2], l = Math.sqrt(x * x + y * y + z * z) || 1e-6;
        const ha = 1 - pin[i / 3], hb = 1 - pin[j / 3], s = ha + hb; if (!s) continue;
        const u = (((l - REST[m]) / l) * STIFF[m]) / s, ua = u * ha, ub = u * hb;
        p[i] += x * ua; p[i + 1] += y * ua; p[i + 2] += z * ua; p[j] -= x * ub; p[j + 1] -= y * ub; p[j + 2] -= z * ub;
      }
      if (n % 2) for (const { A, D: d, r, l } of caps) {
        const ax = A.x, ay = A.y, az = A.z, dx = d.x, dy = d.y, dz = d.z, rr = r * r, x0 = Math.min(ax, ax + dx) - r, x1 = Math.max(ax, ax + dx) + r, y0 = Math.min(ay, ay + dy) - r, y1 = Math.max(ay, ay + dy) + r;
        for (let k = 0, i = 0; k < N; k++, i += 3) {
          const px = p[i], py = p[i + 1];
          if (px < x0 || px > x1 || py < y0 || py > y1 || pin[k] === 1) continue;
          const x = px - ax, y = py - ay, z = p[i + 2] - az, u = Math.max(0, Math.min(1, (x * dx + y * dy + z * dz) / l)), ex = x - dx * u, ey = y - dy * u, ez = z - dz * u, e = ex * ex + ey * ey + ez * ez;
          if (e >= rr || !e) continue;
          const m = r / Math.sqrt(e) - 1; p[i] += ex * m; p[i + 1] += ey * m; p[i + 2] += ez * m;
          for (let c = 0; c < 3; c++) q[i + c] += (p[i + c] - q[i + c]) * 0.4; // vải bám vào người, không trượt tuột
        }
      }
    }
  }
}
const V = new THREE.Vector3(), D = new THREE.Vector3();
