import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { OCTAGON } from '../combat/geometry.js';

/**
 * Nhà thi đấu theo bối cảnh các trận WT (research/shots-notes.md): sàn nâng, thảm bát giác xanh
 * viền đỏ, bảng LED quanh sàn, dãy bàn giám định, khán đài kín người chìm trong tối.
 * Camera luôn nhìn về -Z nên phía +Z không dựng gì.
 */
const STAGE = 12, H = 0.6;                       // sàn nâng (m)
const ROWS = 13, RISE = 0.44, DEPTH = 0.86, SEAT = 0.58;
const FLOOR = -H;

const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.9, ...o });
function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
/** Số giả ngẫu nhiên cố định để khán đài không đổi giữa các lần mở. */
function seeded(s) { return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32); }

export class Arena {
  constructor(scene) {
    this.group = new THREE.Group();
    scene.add(this.group);
    this.time = { value: 0 };
    this.excite = { value: 0.15 };
    this.level = 0.15;
    this.rng = seeded(11);
    this.stage();
    this.lights();
    this.boards();
    this.stands();
    this.roof();
  }

  add(geo, mat, x = 0, y = 0, z = 0, ry = 0) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.y = ry;
    this.group.add(m);
    return m;
  }

  /* ---------------- thảm + sàn nâng ---------------- */
  stage() {
    const S = 2048, k = S / STAGE, q = (v) => (v + STAGE / 2) * k;
    const { half: h, cut: a } = OCTAGON, oct = [[h, h - a], [h - a, h], [-h + a, h], [-h, h - a], [-h, -h + a], [-h + a, -h], [h - a, -h], [h, -h + a]];
    const map = canvasTexture(S, S, (g) => {
      const path = () => { g.beginPath(); oct.forEach(([x, y]) => g.lineTo(q(x), q(y))); g.closePath(); };
      g.fillStyle = '#b5383c'; g.fillRect(0, 0, S, S);
      path(); g.fillStyle = '#2a68b8'; g.fill();
      g.save(); path(); g.clip(); // quầng sáng giữa thảm
      const r = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, h * k); r.addColorStop(0, 'rgba(120,180,255,.28)'); r.addColorStop(1, 'rgba(0,20,60,.18)'); g.fillStyle = r; g.fillRect(0, 0, S, S); g.restore();
      // mép răng cưa của các tấm thảm 1 m
      g.strokeStyle = 'rgba(0,10,40,.28)'; g.lineWidth = 2;
      for (let i = 0; i <= STAGE; i++) for (const flip of [0, 1]) { g.beginPath(); for (let t = 0; t <= S; t += 8) { const w = i * k + ((t / 8) % 4 < 2 ? 2.5 : -2.5); g.lineTo(flip ? t : w, flip ? w : t); } g.stroke(); }
      path(); g.strokeStyle = '#fff'; g.lineWidth = 0.06 * k; g.stroke();
      g.textAlign = 'center'; g.fillStyle = 'rgba(255,255,255,.9)';
      g.font = `800 ${0.62 * k}px "Avenir Next Condensed","Arial Narrow",sans-serif`; g.fillText('TAEKWONDO', S / 2, q(2.75));
      g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 0.04 * k; g.beginPath(); g.arc(S / 2, S / 2, 0.75 * k, 0, 7); g.stroke();
      g.font = `700 ${0.5 * k}px "Apple SD Gothic Neo","Noto Sans KR",sans-serif`; g.fillStyle = 'rgba(255,255,255,.55)'; g.fillText('태권도', S / 2, q(0.18));
    });
    const mat = this.add(new THREE.PlaneGeometry(STAGE, STAGE).rotateX(-Math.PI / 2), std({ map, roughness: 0.82 }), 0, 0.02);
    mat.receiveShadow = true;
    this.add(new THREE.BoxGeometry(STAGE + 0.5, H, STAGE + 0.5), std({ color: 0x1a1740 }), 0, -H / 2);
    const strip = new THREE.MeshBasicMaterial({ color: 0x8f86ff });
    this.add(new THREE.BoxGeometry(STAGE + 0.56, 0.05, STAGE + 0.56), strip, 0, -0.09);
    this.add(new THREE.CircleGeometry(40, 40).rotateX(-Math.PI / 2), std({ color: 0x14122b, roughness: 0.6 }), 0, FLOOR);
  }

  /* ---------------- ánh sáng: đèn trắng truyền hình ---------------- */
  lights() {
    this.group.add(new THREE.HemisphereLight(0xe8ecff, 0x39406a, 1.15));
    const key = new THREE.DirectionalLight(0xfff6ea, 2.6);
    key.position.set(3.5, 10, 7);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow.camera, { near: 1, far: 26, left: -6, right: 6, top: 5, bottom: -5 });
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.02;
    const rim = new THREE.DirectionalLight(0xaab6ff, 1.5);
    rim.position.set(-5, 7, -8);
    this.group.add(key, rim);
  }

  /* ---------------- bảng LED + bàn giám định ---------------- */
  boards() {
    const led = canvasTexture(2048, 128, (g, w, h) => {
      const b = g.createLinearGradient(0, 0, w, 0); b.addColorStop(0, '#2b1f8a'); b.addColorStop(0.5, '#4a35c9'); b.addColorStop(1, '#2b1f8a');
      g.fillStyle = b; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 16; i++) { g.fillStyle = ['#6d5cf0', '#3a2bb0', '#1d1670'][i % 3]; g.beginPath(); g.arc(i * 128 + 64, i % 2 ? 0 : h, 64, 0, 7); g.fill(); }
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.font = '800 74px "Avenir Next Condensed","Arial Narrow",sans-serif';
      ['TAEKWONDO', 'ĐẤU TRƯỜNG', 'TAEKWONDO', '태권도'].forEach((t, i) => g.fillText(t, (i + 0.5) * (w / 4), h / 2 + 4));
    });
    led.wrapS = THREE.RepeatWrapping;
    const mat = new THREE.MeshBasicMaterial({ map: led, color: 0xb9b9c8 });
    const L = 18, geo = new THREE.BoxGeometry(L, 0.95, 0.14);
    this.add(geo, mat, 0, FLOOR + 0.48, -8.6);
    for (const s of [-1, 1]) this.add(geo, mat, s * 9.4, FLOOR + 0.48, 0, -s * Math.PI / 2);
    this.led = led;

    // trước bảng LED: bàn giám định; hai bên: huấn luyện viên; sau bảng: phóng viên
    const cloth = std({ color: 0x241d5c }), top = std({ color: 0xd9dcec, roughness: 0.6 }), screen = new THREE.MeshBasicMaterial({ color: 0x9ecbff });
    const people = [];
    for (const x of [-3.4, 3.4]) {
      this.add(new THREE.BoxGeometry(3, 0.74, 0.7), cloth, x, FLOOR + 0.37, -7.4);
      this.add(new THREE.BoxGeometry(3.06, 0.04, 0.76), top, x, FLOOR + 0.76, -7.4);
      for (const d of [-0.9, 0, 0.9]) { this.add(new THREE.BoxGeometry(0.42, 0.28, 0.03), cloth, x + d, FLOOR + 0.93, -7.3); this.add(new THREE.PlaneGeometry(0.38, 0.24), screen, x + d, FLOOR + 0.93, -7.32, Math.PI); people.push([x + d, FLOOR, -7.95, 0, 0xdfe5f4]); }
    }
    people.push([-6.9, FLOOR, -3.4, Math.PI / 2, 0x2456c4], [6.9, FLOOR, -3.4, -Math.PI / 2, 0xb3263a]);
    for (let i = 0; i < 19; i++) people.push([-8.4 + i * 0.93 + this.rng() * 0.2, FLOOR + 0.25, -9.35, (this.rng() - 0.5) * 0.4, [0x2b2f3a, 0x3d5a4a, 0x40405a, 0x555049][i % 4]]);
    this.crowd(people, 1);
  }

  /* ---------------- khán đài ---------------- */
  stands() {
    const step = new THREE.BoxGeometry(1, 1, 1), blocks = [], seats = [], rails = [];
    const SHIRTS = [0xe9e6df, 0x2f4d8f, 0xa63238, 0x2d2f3a, 0xd9a441, 0x3f7f66, 0x7d8aa5, 0x693c78, 0xc97b52, 0x9fb7d6, 0x1f2430, 0xf2f2f5];
    const bank = (cx, cz, ry, width) => { // mỗi khối một lưới người riêng để khối ngoài khung hình không phải vẽ; cx,cz = giữa mép trước; ry = hướng nhìn ra sân
      const c = Math.cos(ry), s = Math.sin(ry), at = (u, v) => [cx + u * c - v * s, cz - u * s - v * c];
      const people = [];
      for (let r = 0; r < ROWS; r++) {
        const y = FLOOR + 1.5 + r * RISE, back = r * DEPTH + (r > 6 ? 1.1 : 0), [x, z] = at(0, back + DEPTH / 2), yy = y + (r > 6 ? 0.9 : 0);
        blocks.push([x, (yy + FLOOR) / 2, z, width, yy - FLOOR, DEPTH, ry]);
        if (r === 0 || r === 7) { const [a, b] = at(0, back + 0.03); rails.push([a, yy + 0.62, b, width, 0.05, 0.05, ry], [a, yy + 0.32, b, width, 0.03, 0.03, ry]); }
        const n = Math.floor(width / SEAT);
        for (let i = 0; i < n; i++) {
          if (i % 13 === 6) continue; // lối đi
          const [px, pz] = at((i - (n - 1) / 2) * SEAT, back + 0.52);
          seats.push([px, yy + 0.32, pz, 0.46, 0.42, 0.08, ry]);
          if (this.rng() < 0.9) people.push([px, yy, pz, ry + (this.rng() - 0.5) * 0.5, SHIRTS[Math.floor(this.rng() * SHIRTS.length)]]);
        }
      }
      this.crowd(people, 0.16);
    };
    bank(0, -11, 0, 30);
    bank(-12.5, 0, Math.PI / 2, 20);
    bank(12.5, 0, -Math.PI / 2, 20);
    const inst = (geo, mat, list) => {
      const m = new THREE.InstancedMesh(geo, mat, list.length), d = new THREE.Object3D();
      list.forEach(([x, y, z, sx, sy, sz, ry], i) => { d.position.set(x, y, z); d.rotation.y = ry; d.scale.set(sx, sy, sz); d.updateMatrix(); m.setMatrixAt(i, d.matrix); });
      this.group.add(m);
      return m;
    };
    inst(step, std({ color: 0x1d1a3d }), blocks);
    inst(step, std({ color: 0x3b2f8c, roughness: 0.7 }), seats);
    inst(step, std({ color: 0x8d92b8, roughness: 0.4, metalness: 0.5 }), rails);
  }

  /** Người ngồi: một lưới gọn dùng chung, màu áo theo instance, da/tóc chọn trong shader. */
  crowd(list, light) {
    this.person ??= personGeometry();
    const mat = new THREE.MeshLambertMaterial();
    mat.onBeforeCompile = (s) => {
      s.uniforms.uTime = this.time; s.uniforms.uExcite = this.excite;
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float part; attribute float arm; uniform float uTime; uniform float uExcite;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          float h = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233))) * 43758.5453), h2 = fract(h * 57.31);
          float ex = smoothstep(h2, h2 + .25, uExcite - .12), w = uTime * (5. + 4. * h) + h * 40.;
          transformed.y += abs(sin(w)) * .16 * ex * step(.3, position.y);
          transformed.x += sin(uTime * .8 + h * 30.) * .02 * position.y;
          transformed += arm * ex * vec3(sign(position.x) * .16, .8 + .1 * sin(w * 1.7), -.1);`)
        .replace('#include <color_vertex>', `#include <color_vertex>
          float k = fract(sin(dot(instanceMatrix[3].xz, vec2(39.34, 11.13))) * 24634.63);
          vec3 skin = mix(vec3(.72, .46, .33), vec3(.3, .16, .1), smoothstep(.45, 1., k)), hair = k < .12 ? vec3(.5, .34, .16) : k > .9 ? vec3(.4) : vec3(.035, .027, .025);
          if (part > 2.5) vColor.rgb = vec3(.05, .055, .09); else if (part > 1.5) vColor.rgb = hair; else if (part > .5) vColor.rgb = skin;
          vColor.rgb *= ${light.toFixed(2)};`);
    };
    const m = new THREE.InstancedMesh(this.person, mat, list.length), d = new THREE.Object3D(), c = new THREE.Color();
    list.forEach(([x, y, z, ry, shirt], i) => {
      d.position.set(x, y, z); d.rotation.y = ry; d.scale.setScalar(0.94 + this.rng() * 0.14); d.updateMatrix();
      m.setMatrixAt(i, d.matrix); m.setColorAt(i, c.setHex(shirt));
    });
    this.group.add(m);
  }

  /* ---------------- giàn đèn, cờ, màn hình ---------------- */
  roof() {
    const steel = std({ color: 0x2a2c40, roughness: 0.5, metalness: 0.6 }), lamp = new THREE.MeshBasicMaterial({ color: 0xffffff });
    for (const z of [-4, -9.5]) {
      for (const y of [8.2, 8.7]) this.add(new THREE.BoxGeometry(22, 0.08, 0.08), steel, 0, y, z);
      for (let x = -10; x <= 10; x += 1) this.add(new THREE.BoxGeometry(0.05, 0.62, 0.05), steel, x, 8.45, z).rotation.z = x % 2 ? 0.7 : -0.7;
      for (let x = -9; x <= 9; x += 3) this.add(new THREE.CylinderGeometry(0.2, 0.26, 0.3, 12).rotateX(0.5), lamp, x, 8, z);
    }
    const screen = canvasTexture(512, 288, (g, w, h) => {
      g.fillStyle = '#120d3a'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#1f5fe0'; g.fillRect(0, h * 0.62, w / 2, h * 0.38); g.fillStyle = '#d8203a'; g.fillRect(w / 2, h * 0.62, w / 2, h * 0.38);
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '800 88px "Avenir Next Condensed","Arial Narrow",sans-serif'; g.fillText('TAEKWONDO', w / 2, h * 0.42);
      g.font = '800 54px "Avenir Next Condensed","Arial Narrow",sans-serif'; g.fillText('CHUNG', w / 4, h * 0.88); g.fillText('HONG', w * 0.75, h * 0.88);
    });
    for (const s of [-1, 1]) {
      this.add(new THREE.BoxGeometry(4.3, 2.5, 0.15), steel, s * 7.4, 6.4, -11.4, -s * 0.35);
      this.add(new THREE.PlaneGeometry(4.1, 2.3), new THREE.MeshBasicMaterial({ map: screen, color: 0xc8c8d4 }), s * 7.37, 6.4, -11.31, -s * 0.35);
    }
  }

  /** Khán giả ồ lên (0..1). */
  cheer(v) { this.level = Math.max(this.level, v); }

  update(dt) {
    this.time.value += dt;
    this.level = Math.max(0.15, this.level - dt * 0.3);
    this.excite.value += (this.level - this.excite.value) * Math.min(1, dt * 6);
    this.led.offset.x += dt * 0.006;
  }
}

/** Người ngồi nhìn về +Z, gốc ở sàn dưới ghế. `part`: 0 áo, 1 da, 2 tóc, 3 quần. */
function personGeometry() {
  const list = [], up = new THREE.Vector3(0, 1, 0);
  const put = (g, part, arm = () => 0) => {
    const n = g.attributes.position.count, p = g.attributes.position;
    g.setAttribute('part', new THREE.Float32BufferAttribute(new Array(n).fill(part), 1));
    g.setAttribute('arm', new THREE.Float32BufferAttribute([...Array(n)].map((_, i) => arm(p.getX(i), p.getY(i), p.getZ(i))), 1));
    g.deleteAttribute('uv');
    list.push(g.toNonIndexed());
  };
  const limb = (a, b, ra, rb, part, arm) => {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A);
    put(new THREE.CylinderGeometry(rb, ra, d.length(), 5, 1, true).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, d.normalize())).translate(...A.add(B).multiplyScalar(0.5)), part, arm);
  };
  const v = (x, y) => new THREE.Vector2(x, y);
  put(new THREE.LatheGeometry([v(0.14, 0.42), v(0.175, 0.7), v(0.195, 0.86), v(0.15, 0.94), v(0.055, 0.98)], 7).scale(1, 1, 0.66), 0);
  limb([0, 0.95, 0], [0, 1.06, 0.01], 0.048, 0.045, 1);
  put(new THREE.SphereGeometry(0.1, 7, 5).scale(0.84, 1.14, 0.96).translate(0, 1.15, 0.02), 1);
  put(new THREE.SphereGeometry(0.122, 8, 4, 0, Math.PI * 2, 0, 1.7).scale(0.86, 1.08, 0.98).rotateX(-0.42).translate(0, 1.168, 0.01), 2);
  for (const s of [-1, 1]) {
    const hand = (x, y) => (y < 0.7 ? 0.5 : 0); // cẳng tay giơ lên khi reo hò
    limb([s * 0.2, 0.88, 0], [s * 0.235, 0.63, 0.06], 0.062, 0.05, 0, hand);
    limb([s * 0.235, 0.6, 0.06], [s * 0.1, 0.56, 0.27], 0.048, 0.038, 0, (x, y, z) => (z > 0.16 ? 1 : 0.5));
    put(new THREE.SphereGeometry(0.046, 4, 3).translate(s * 0.085, 0.56, 0.3), 1, () => 1);
    limb([s * 0.09, 0.46, 0], [s * 0.11, 0.47, 0.42], 0.09, 0.07, 3);
    limb([s * 0.11, 0.48, 0.42], [s * 0.11, 0.04, 0.4], 0.066, 0.05, 3);
  }
  return mergeGeometries(list);
}
