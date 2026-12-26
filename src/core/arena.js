import * as THREE from 'three';
import { MeshBasicNodeMaterial, MeshLambertNodeMaterial, PMREMGenerator, PointsNodeMaterial } from 'three/webgpu';
import { attribute, float, floor, fract, instancedBufferAttribute, mix, normalView, positionGeometry, positionLocal, positionViewDirection, sin, smoothstep, step, uniform, uv, varying, vec2, vec3 } from 'three/tsl';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { OCTAGON } from '../combat/geometry.js';
import BANNERS from '../assets/arena/banners.webp?url';
import FIGURE from '../assets/arena/figure.webp?url';

/**
 * Nhà thi đấu theo bối cảnh các trận WT (research/shots-notes.md): sàn nâng, thảm bát giác tím
 * vạch trắng 60 cm, bảng LED quanh sàn, dãy bàn giám định, khán đài kín bốn phía chìm trong tối.
 * Máy quay đi vòng quanh sàn nên phía nào cũng có người.
 */
const STAGE = 12, H = 0.6;                       // sàn nâng (m)
const ROWS = 13, RISE = 0.44, DEPTH = 0.86, SEAT = 0.58;
const FLOOR = -H;
/** Cửa đường hầm giữa khán đài hai bên (x = ±12,5): nửa bề rộng, chiều cao, chiều sâu, số hàng ghế phải cắt. Màn vào sân (intro.js) đi ra từ đây. */
const GATE = { x: 12.5, w: 1.5, h: 2.75, deep: 5, rows: 6 };
const SIDES = [[0x3f7dff, -1], [0xff3b52, 1]];

const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.9, ...o });
/** Màu của từng kiểu sân (looks.js MATS và `violet` cho các trận lớn), theo VENUES trong view/arena.gd của app, nâng sáng cho hợp ánh sáng bên web. */
const VENUES = {
  violet: { inner: '#8b80e6', band: '#ecebfb', outer: '#3b2a9c', led: '#2a1d84', accent: '#6c54ff', seat: '#2c226e' },
  blue: { inner: '#2350b8', band: '#e6b800', outer: '#163c98', led: '#0d1f9c', accent: '#2f6bff', seat: '#3a4150' },
  ngoc: { inner: '#139b8e', band: '#f7cf45', outer: '#0b6b64', led: '#046a5f', accent: '#19d3b5', seat: '#2c4a45' },
  cam: { inner: '#d95a28', band: '#ffe9c4', outer: '#8f2d1a', led: '#a8340c', accent: '#ff8a3c', seat: '#5a3324' },
  dem: { inner: '#272d43', band: '#22c7ff', outer: '#171c2a', led: '#0b4a78', accent: '#22c7ff', seat: '#2a3040' },
  tuyet: { inner: '#82bfe6', band: '#1f6fb8', outer: '#5896c0', led: '#2a7fc0', accent: '#9fe0ff', seat: '#40586c' },
  kim: { inner: '#1f1b12', band: '#ffc21a', outer: '#7a5207', led: '#7a5200', accent: '#ffc94a', seat: '#4a3a18' },
};
const blend = (a, b, k) => `#${new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString()}`;

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.userData.redraw = () => { draw(c.getContext('2d'), w, h); t.needsUpdate = true; };
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
/** Số giả ngẫu nhiên cố định để khán đài không đổi giữa các lần mở. */
function seeded(s) { return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32); }

export class Arena {
  /** @param {THREE.Scene} scene sàn đấu  @param {THREE.Scene} far mọi thứ quanh sàn (được xoá phông) */
  constructor(scene, far) {
    this.group = new THREE.Group();
    this.stageScene = scene; this.glows = [];
    scene.add(this.group);
    this.time = uniform(0);
    this.excite = uniform(0.15);
    this.level = 0.15;
    this.rng = seeded(11);
    this.v = VENUES[(this.venue = 'blue')];
    this.stage();
    this.lights();
    this.group = new THREE.Group();
    far.add(this.group);
    this.surround();
    this.boards();
    this.stands();
    this.gates();
    this.walls();
    this.roof();
    this.tint();
  }

  /** Thay màu sân. @param {string} n mã trong VENUES */
  dress(n) {
    if (this.venue === n || !VENUES[n]) return;
    this.v = VENUES[(this.venue = n)];
    for (const t of [this.floor, this.led, this.wash]) t.userData.redraw();
    this.tint();
  }
  tint() {
    const { inner, outer, led, seat } = this.v;
    this.skirt.color.set(blend(outer, '#000000', 0.35)); this.desk.color.set(blend(led, '#000000', 0.35)); this.seats.color.set(seat);
    for (const h of this.bounce) h.groundColor.set(blend(inner, '#6a6a80', 0.35)); // sàn hắt màu ngược lên người
  }

  /** Phòng tập ban đêm: tắt khán đài và bảng đèn, chỉ còn một bóng trên trần. */
  night(b) {
    if (b === !!this.dark) return;
    this.dark = b;
    this.group.visible = !b;
    for (const g of this.glows) g.visible = !b;
    for (const [l, k] of [[this.key, 0.5], [this.fill, 0.3], [this.rim, 0.8], [this.bounce[0], 0.35]]) l.intensity = b ? (l.userData.day = l.intensity) * k : l.userData.day;
    this.stageScene.environmentIntensity *= b ? 0.35 : 1 / 0.35;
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
    /** Bát giác đều có khoảng cách tâm–cạnh h. */
    const oct = (g, h) => { const c = h * (Math.SQRT2 - 1); g.beginPath(); for (const [x, y] of [[h, -c], [h, c], [c, h], [-c, h], [-h, c], [-h, -c], [-c, -h], [c, -h]]) g.lineTo(q(x), q(y)); g.closePath(); };
    const word = (g, text, size, y, turn = 0) => { g.save(); g.translate(S / 2, S / 2); g.rotate(turn); g.font = `800 ${size * k}px "Avenir Next Condensed","Arial Narrow",sans-serif`; g.fillText(text, 0, y * k); g.restore(); };
    const map = this.floor = canvasTexture(S, S, (g) => {
      const { inner, band, outer } = this.v, ink = blend(inner, '#ffffff', 0.62), rng = seeded(5);
      g.fillStyle = outer; g.fillRect(0, 0, S, S);
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = blend(outer, '#ffffff', 0.72);
      for (let i = 0; i < 4; i++) word(g, 'TAEKWONDO', 0.62, 5.0, (i * Math.PI) / 2);
      oct(g, OCTAGON.half); g.fillStyle = band; g.fill();            // dải vạch 60 cm, mép ngoài là ranh giới
      oct(g, OCTAGON.half - 0.6); g.fillStyle = inner; g.fill();
      g.fillStyle = ink; word(g, '태권도', 0.62, 0.04); word(g, 'TAEKWONDO', 0.3, 0.72);
      g.strokeStyle = ink; g.lineWidth = 0.04 * k; g.beginPath(); g.arc(S / 2, S / 2, 1.18 * k, 0, 7); g.stroke();
      // mép các tấm thảm 1 m, vết chân mờ
      g.strokeStyle = 'rgba(10,10,50,.1)'; g.lineWidth = 2;
      for (let i = 0; i <= STAGE; i++) for (const f of [0, 1]) { g.beginPath(); g.moveTo(f ? 0 : i * k, f ? i * k : 0); g.lineTo(f ? S : i * k, f ? i * k : S); g.stroke(); }
      for (let i = 0; i < 900; i++) { const a = rng() * 7, r = Math.sqrt(rng()) * 3.6; g.fillStyle = `rgba(${rng() < 0.5 ? '255,255,255' : '14,14,60'},${0.02 + rng() * 0.035})`; g.beginPath(); g.ellipse(q(Math.cos(a) * r), q(Math.sin(a) * r), 4 + rng() * 22, 3 + rng() * 8, rng() * 7, 0, 7); g.fill(); }
    });
    const mat = this.add(new THREE.PlaneGeometry(STAGE, STAGE).rotateX(-Math.PI / 2), std({ map, roughness: 0.62, envMapIntensity: 0.5 }), 0, 0.005);
    mat.receiveShadow = true;
    this.add(new THREE.BoxGeometry(STAGE + 0.5, H, STAGE + 0.5), (this.skirt = std({})), 0, -H / 2);
    // vệt đèn quanh sàn: bên xanh, bên đỏ
    for (const [c, s] of SIDES) {
      const glow = new THREE.MeshBasicMaterial({ color: c }), half = (STAGE + 0.56) / 2;
      this.glows.push(this.add(new THREE.BoxGeometry(0.05, 0.05, half * 2), glow, s * half, -0.06));
      for (const z of [-half, half]) this.glows.push(this.add(new THREE.BoxGeometry(half, 0.05, 0.05), glow, (s * half) / 2, -0.06, z));
    }
  }

  /** Nền nhà và ánh sáng hắt lên khán đài. */
  surround() {
    this.add(new THREE.CircleGeometry(40, 40).rotateX(-Math.PI / 2), std({ color: 0x14112c, roughness: 0.45 }), 0, FLOOR);
    const top = new THREE.DirectionalLight(0xfffaf2, 2.6), front = new THREE.DirectionalLight(0xc9c4ff, 0.9);
    top.position.set(1.6, 12, 3.2); front.position.set(-3, 5, 6);
    this.bounce.push(new THREE.HemisphereLight(0xe4e6ff, 0x6a5fc0, 0.7));
    this.group.add(this.bounce[1], top, front);
    this.house = [this.bounce[1], top, front].map((l) => [l, l.intensity]);
  }

  /** Màn vào sân: tối khán đài (k = 0..1), bóng đổ đi theo người ở chỗ x, bật thảm nét dưới chân họ. */
  entrance(k = 0, x = 0) {
    for (const [l, i] of this.house) l.intensity = i * (1 - 0.72 * k);
    this.key.position.x = 1.6 + x; this.key.target.position.x = x;
    for (const m of this.runway) m.visible = k > 0;
    for (const m of this.doors) m.color.setScalar(k > 0 ? 1 : 0.3); // đang đấu thì cửa hầm dịu xuống, không hút mắt
  }

  /** Đường hầm, khung đèn và lối thảm của hai bên, bậc lên sàn đấu. */
  gates() {
    const { x: X, w, h, deep } = GATE, wall = std({ color: 0x171529, roughness: 0.6 }), rug = std({ color: 0x1b1838, roughness: 0.8 }), far = this.group, dim = (c, k) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), fog: false });
    this.runway = []; this.doors = [];
    for (const [c, s] of SIDES) {
      const glow = dim(c, 1.6), soft = new THREE.MeshBasicMaterial({ fog: false, map: canvasTexture(128, 128, (g, a, b) => { const r = g.createRadialGradient(a / 2, b * 0.6, 4, a / 2, b * 0.6, a * 0.7), t = new THREE.Color(c); r.addColorStop(0, '#ffffff'); r.addColorStop(0.35, `#${t.getHexString()}`); r.addColorStop(1, blend(`#${t.getHexString()}`, '#000000', 0.8)); g.fillStyle = r; g.fillRect(0, 0, a, b); }) }), white = dim(0xffffff, 1.5), parts = new Map(), put = (a, b, d, m, x, y, z) => parts.set(m, [...(parts.get(m) || []), new THREE.BoxGeometry(a, b, d).translate(s * x, FLOOR + y, z)]), join = () => { for (const [m, l] of parts) this.add(mergeGeometries(l), m); parts.clear(); }; // gộp theo vật liệu cho nhẹ máy
      const mid = X + deep / 2;
      this.doors.push(soft);
      for (const z of [-1, 1]) {
        put(deep, h, 0.1, wall, mid, h / 2, z * (w + 0.05));
        put(deep, 0.05, 0.04, glow, mid, 0.12, z * (w - 0.02));
        put(0.22, h + 0.22, 0.2, wall, X - 0.05, (h + 0.22) / 2, z * (w + 0.12)); put(0.05, h, 0.09, glow, X - 0.18, h / 2, z * (w + 0.06)); // khung cửa
      }
      put(deep, 0.1, w * 2, wall, mid, h + 0.02, 0);
      this.add(new THREE.PlaneGeometry(w * 2, h), soft, s * (X + deep - 0.04), FLOOR + h / 2, 0, -s * Math.PI / 2);
      for (let i = 0; i < 5; i++) { const x = X + 0.5 + i; put(0.07, 0.05, w * 2, white, x, h - 0.05, 0); for (const z of [-1, 1]) put(0.07, h, 0.05, glow, x, h / 2, z * (w - 0.03)); } // vòng đèn trong hầm
      put(0.22, 0.62, w * 2 + 0.46, wall, X - 0.05, h + 0.36, 0); put(0.05, 0.05, w * 2 + 0.2, glow, X - 0.18, h + 0.06, 0);
      join();
      const name = new THREE.PlaneGeometry(w * 2 + 0.3, 0.46), t = name.attributes.uv; // chữ trên cửa: một ô của băng LED
      for (let i = 0; i < t.count; i++) t.setX(i, t.getX(i) / 4);
      this.add(name, new THREE.MeshBasicMaterial({ map: this.sign, color: 0xd8d6f0, fog: false }), s * (X - 0.17), FLOOR + h + 0.38, 0, -s * Math.PI / 2);
      // lối thảm: bản mờ theo khán đài luôn có, bản nét có bóng người chỉ bật ở màn vào sân
      const from = STAGE / 2 + 0.25, len = X + deep - from, lane = [[new THREE.PlaneGeometry(len, 2.4).rotateX(-Math.PI / 2), rug, 0, 0.012, 0], ...[-1, 1].map((z) => [new THREE.BoxGeometry(len, 0.03, 0.05), glow, 0, 0.02, z * 1.2])];
      for (const near of [false, true]) {
        if (near) this.stageScene.add((this.group = new THREE.Group()));
        for (const [g, m, , y, z] of lane) this.add(g, m, s * (from + len / 2), FLOOR + y, z).receiveShadow = near;
        if (near) { this.runway.push(this.group); this.group = new THREE.Group(); this.stageScene.add(this.group); this.glows.push(this.group);
          for (let i = 0; i < 3; i++) { put(0.26 * (3 - i), 0.15, 2.4, wall, from + 0.13 * (3 - i), 0.075 + i * 0.15, 0); put(0.02, 0.02, 2.4, glow, from + 0.26 * (3 - i) + 0.005, 0.14 + i * 0.15, 0); }
          join(); }
      }
      this.group = far;
    }
    this.entrance();
  }

  /* ---------------- ánh sáng: đèn trắng truyền hình treo trên cao ---------------- */
  lights() {
    this.bounce = [new THREE.HemisphereLight(0xe4e6ff, 0x6a5fc0, 0.55)];
    this.group.add(this.bounce[0]);
    const key = this.key = new THREE.DirectionalLight(0xfffaf2, 2.5);
    key.position.set(1.6, 12, 3.2);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow.camera, { near: 3, far: 22, left: -8.6, right: 8.6, top: 8.6, bottom: -8.6 });
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.02;
    key.shadow.radius = 3;
    // hai đèn đi theo máy quay: một rọi mặt, một viền sau lưng
    this.fill = new THREE.DirectionalLight(0xfff4e6, 0.95);
    this.rim = new THREE.DirectionalLight(0xb9b4ff, 1.7);
    this.group.add(key, key.target, this.fill, this.rim);
  }

  /** Môi trường phản chiếu: phòng tối, giàn đèn trắng trên trần, tường tím. Cho giáp, mũ, da có độ bóng thật. */
  reflections(renderer, ...scenes) {
    const room = new THREE.Scene(), box = (w, h, d, x, y, z, c, k = 1) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); room.add(m); };
    box(30, 14, 30, 0, 5, 0, 0x1a1638); box(29, 0.1, 29, 0, -1.4, 0, 0x5a4fb8, 0.7);
    for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2; box(6, 0.2, 1.6, Math.cos(a) * 5, 9, Math.sin(a) * 5, 0xffffff, 14); box(1.6, 1.4, 0.2, Math.cos(a + 0.8) * 11, 5, Math.sin(a + 0.8) * 11, 0xfff2dd, 6); }
    const gen = new PMREMGenerator(renderer);
    const env = gen.fromScene(room, 0.03).texture;
    for (const s of scenes) { s.environment = env; s.environmentIntensity = 0.55; }
    gen.dispose();
  }

  /* ---------------- bảng LED + bàn giám định ---------------- */
  boards() {
    const led = canvasTexture(2048, 128, (g, w, h) => {
      const { led, accent } = this.v, b = g.createLinearGradient(0, 0, w, 0); b.addColorStop(0, led); b.addColorStop(0.5, blend(led, accent, 0.3)); b.addColorStop(1, led);
      g.fillStyle = b; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 16; i++) { g.fillStyle = [blend(led, accent, 0.6), blend(led, accent, 0.15), blend(led, '#000000', 0.5)][i % 3]; g.beginPath(); g.arc(i * 128 + 64, i % 2 ? 0 : h, 64, 0, 7); g.fill(); }
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#e9e6ff'; g.font = '800 66px "Avenir Next Condensed","Arial Narrow",sans-serif';
      ['TAEKWONDO', 'TOURNAMENT', 'TAEKWONDO', '태권도'].forEach((t, i) => g.fillText(t, (i + 0.5) * (w / 4), h / 2 + 4));
    });
    led.wrapS = THREE.RepeatWrapping;
    const mat = new THREE.MeshBasicMaterial({ map: led, color: 0x9a98b4 });
    const L = 18, geo = new THREE.BoxGeometry(L, 0.95, 0.14);
    this.add(geo, mat, 0, FLOOR + 0.48, -8.75);
    this.add(geo, mat, 0, FLOOR + 0.48, 8.75, Math.PI);
    const part = L / 2 - GATE.w - 0.3, half = new THREE.BoxGeometry(part, 0.95, 0.14), t = half.attributes.uv; // hai bên chừa lối vào sân
    for (let i = 0; i < t.count; i++) t.setX(i, (t.getX(i) * part) / L);
    for (const s of [-1, 1]) for (const e of [-1, 1]) this.add(half, mat, s * 9.4, FLOOR + 0.48, e * (L - part) / 2, -s * Math.PI / 2);
    this.led = led;
    this.sign = led.clone(); // chữ trên cửa hầm đứng yên

    // trước bảng LED: bàn giám định; hai bên: huấn luyện viên; sau bảng: phóng viên
    const cloth = this.desk = std({}), top = std({ color: 0xd9dcec, roughness: 0.6 }), screen = new THREE.MeshBasicMaterial({ color: 0x9ecbff });
    const people = [];
    for (const x of [-3.4, 3.4]) {
      this.add(new THREE.BoxGeometry(3, 0.74, 0.7), cloth, x, FLOOR + 0.37, -7.4);
      this.add(new THREE.BoxGeometry(3.06, 0.04, 0.76), top, x, FLOOR + 0.76, -7.4);
      for (const d of [-0.9, 0, 0.9]) { this.add(new THREE.BoxGeometry(0.42, 0.28, 0.03), cloth, x + d, FLOOR + 0.93, -7.3); this.add(new THREE.PlaneGeometry(0.38, 0.24), screen, x + d, FLOOR + 0.93, -7.32, Math.PI); people.push([x + d, FLOOR, -7.95, 0, 0xdfe5f4]); }
    }
    people.push([-6.9, FLOOR, -3.4, Math.PI / 2, 0x2456c4], [6.9, FLOOR, -3.4, -Math.PI / 2, 0xb3263a]);
    for (const s of [-1, 1]) for (let i = 0; i < 19; i++) people.push([-8.4 + i * 0.93 + this.rng() * 0.2, FLOOR + 0.25, s * 9.5, (s > 0 ? Math.PI : 0) + (this.rng() - 0.5) * 0.4, [0x2b2f3a, 0x3d5a4a, 0x40405a, 0x555049][i % 4]]);
    this.crowd(people, 0.8);
  }

  /* ---------------- khán đài ---------------- */
  stands() {
    const step = new THREE.BoxGeometry(1, 1, 1), blocks = [], seats = [], rails = [], flashes = [], ribbon = new THREE.MeshBasicMaterial({ map: this.led, color: 0xb9b4e6, fog: false });
    const SHIRTS = [0xe9e6df, 0x2f4d8f, 0xa63238, 0x2d2f3a, 0xd9a441, 0x3f7f66, 0x7d8aa5, 0x693c78, 0xc97b52, 0x9fb7d6, 0x1f2430, 0xf2f2f5];
    const bank = (cx, cz, ry, width, gate = false) => { // mỗi khối một lưới người riêng để khối ngoài khung hình không phải vẽ; cx,cz = giữa mép trước; ry = hướng nhìn ra sân
      const c = Math.cos(ry), s = Math.sin(ry), at = (u, v) => [cx + u * c - v * s, cz - u * s - v * c];
      const people = [], fans = [...Array(5)].map(() => SHIRTS[Math.floor(this.rng() * SHIRTS.length)]); // mỗi khối ghế có một nhóm cổ động mặc cùng màu
      for (let r = 0; r < ROWS; r++) {
        const y = FLOOR + 1.5 + r * RISE, back = r * DEPTH + (r > 6 ? 1.1 : 0), [x, z] = at(0, back + DEPTH / 2), yy = y + (r > 6 ? 0.9 : 0);
        const cut = gate && r < GATE.rows, side = width / 2 - GATE.w - 0.1, spans = cut ? [-1, 1].map((e) => [(e * (width - side)) / 2, side]) : [[0, width]];
        for (const [u, w] of spans) { const [bx, bz] = at(u, back + DEPTH / 2); blocks.push([bx, (yy + FLOOR) / 2, bz, w, yy - FLOOR, DEPTH, ry]); }
        if (cut && yy > FLOOR + GATE.h + 0.1) blocks.push([x, (yy + FLOOR + GATE.h + 0.1) / 2, z, GATE.w * 2 + 0.2, yy - FLOOR - GATE.h - 0.1, DEPTH, ry]);
        if (r === 0 || r === 7) { // mép mỗi tầng: lan can và dải LED
          for (const [u, w] of spans) {
            const [a, b] = at(u, back + 0.03), [lx, lz] = at(u, back - 0.02), strip = new THREE.PlaneGeometry(w, 0.42), t = strip.attributes.uv;
            for (let i = 0; i < t.count; i++) t.setX(i, (t.getX(i) * w) / 8);
            this.add(strip, ribbon, lx, yy - 0.16, lz, ry);
            rails.push([a, yy + 0.62, b, w, 0.05, 0.05, ry], [a, yy + 0.32, b, w, 0.03, 0.03, ry]);
          } }
        const n = Math.floor(width / SEAT);
        for (let i = 0; i < n; i++) {
          if (i % 13 === 6 || (cut && yy < FLOOR + GATE.h + 0.7 && Math.abs((i - (n - 1) / 2) * SEAT) < GATE.w + 0.4)) continue; // lối đi, miệng hầm
          const [px, pz] = at((i - (n - 1) / 2) * SEAT, back + 0.52);
          seats.push([px, yy + 0.32, pz, 0.46, 0.42, 0.08, ry]);
          if (this.rng() < 0.9) people.push([px, yy, pz, ry + (this.rng() - 0.5) * 0.5, this.rng() < 0.45 ? fans[Math.floor(i / 13) % 5] : SHIRTS[Math.floor(this.rng() * SHIRTS.length)]]);
        }
      }
      const split = people.findIndex((p) => p[1] > FLOOR + 1.5 + 3.5 * RISE);
      this.crowd(people.slice(0, split), 0.6);
      this.crowd(people.slice(split), 0.6, true);
      for (const p of people) if (this.rng() < 0.05) flashes.push(p[0], p[1] + 1.1, p[2]);
    };
    bank(0, -11, 0, 30);
    bank(0, 11, Math.PI, 30);
    bank(-GATE.x, 0, Math.PI / 2, 20, true);
    bank(GATE.x, 0, -Math.PI / 2, 20, true);
    const inst = (geo, mat, list) => {
      const m = new THREE.InstancedMesh(geo, mat, list.length), d = new THREE.Object3D();
      list.forEach(([x, y, z, sx, sy, sz, ry], i) => { d.position.set(x, y, z); d.rotation.y = ry; d.scale.set(sx, sy, sz); d.updateMatrix(); m.setMatrixAt(i, d.matrix); });
      this.group.add(m);
      return m;
    };
    inst(step, std({ color: 0x1d1a3d }), blocks);
    inst(step, (this.seats = std({ roughness: 0.7 })), seats);
    this.cameras(flashes);
    inst(step, std({ color: 0x8d92b8, roughness: 0.4, metalness: 0.5 }), rails);
  }

  /** Tường nhà thi đấu hắt sáng từ dưới lên, và hàng quốc kỳ treo phía trên khán đài. */
  walls() {
    const wash = this.wash = canvasTexture(512, 256, (g, w, h) => {
      const { accent, led } = this.v;
      g.fillStyle = '#0a0818'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 4; i++) { const x = (i + 0.5) * (w / 4), b = g.createRadialGradient(x, h, 4, x, h, h * 0.95); b.addColorStop(0, (i % 2 ? accent : blend(accent, led, 0.4)) + 'd9'); b.addColorStop(0.5, led + '47'); b.addColorStop(1, led + '00'); g.fillStyle = b; g.fillRect(0, 0, w, h); }
    });
    wash.wrapS = THREE.RepeatWrapping; wash.repeat.set(8, 1);
    this.add(new THREE.CylinderGeometry(27, 27, 13, 48, 1, true), new THREE.MeshBasicMaterial({ map: wash, side: THREE.BackSide, fog: false }), 0, 12.2);
    const flags = [], tex = new THREE.TextureLoader().load(BANNERS);
    tex.colorSpace = THREE.SRGBColorSpace;
    for (let k = 0; k < 4; k++) for (let i = 0; i < 8; i++) {
      const n = (k * 8 + i * 5) % 16, g = new THREE.PlaneGeometry(2.1, 1.4), t = g.attributes.uv;
      for (let j = 0; j < 4; j++) t.setXY(j, ((n % 8) + t.getX(j)) / 8, ((n < 8 ? 1 : 0) + t.getY(j)) / 2);
      flags.push(g.translate((i - 3.5) * 3.1, 9.7, -21).rotateY((k * Math.PI) / 2));
    }
    this.add(mergeGeometries(flags), new THREE.MeshBasicMaterial({ map: tex, color: 0xa8a8b4, fog: false }));
  }

  /** Đèn máy ảnh chớp lác đác trên khán đài, dày hơn khi khán giả ồ lên. */
  cameras(at) {
    const p = instancedBufferAttribute(new THREE.InstancedBufferAttribute(new Float32Array(at), 3)), n = floor(this.time.mul(11)).mul(0.37);
    const on = step(float(0.9975).sub(this.excite.mul(0.02)), fract(sin(p.xz.add(n).dot(vec2(12.9898, 78.233))).mul(43758.5453)));
    const mat = new PointsNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    mat.positionNode = p;
    mat.sizeNode = on.mul(0.8);
    mat.opacityNode = uv().sub(0.5).length().mul(2).oneMinus().saturate().pow(3);
    const m = new THREE.Sprite(mat); // WebGPU chỉ có chấm 1 điểm ảnh nên đèn chớp là tấm vuông xoay theo máy quay
    m.count = at.length / 3;
    m.frustumCulled = false;
    this.group.add(m);
  }

  /** Người ngồi: một lưới gọn dùng chung, màu áo theo instance, da/tóc chọn trong shader. */
  crowd(list, light, far = false) {
    const person = (this.persons ??= {})[far] ??= personGeometry(far);
    const mat = new MeshLambertNodeMaterial(), info = new Float32Array(list.length * 4), tint = new Float32Array(list.length * 3), c = new THREE.Color(), rnd = (x, z, a, b, c) => { const v = Math.sin(x * a + z * b) * c; return v - Math.floor(v); };
    list.forEach(([x, , z, ry], i) => info.set([rnd(x, z, 12.9898, 78.233, 43758.5453), rnd(x, z, 39.34, 11.13, 24634.63), Math.sin(ry), Math.cos(ry)], i * 4));
    list.forEach((p, i) => c.setHex(p[4]).toArray(tint, i * 3));
    const who = instancedBufferAttribute(new THREE.InstancedBufferAttribute(info, 4)), h = who.x, k = who.y, arm = attribute('arm', 'float'), part = attribute('part', 'float');
    const h2 = fract(h.mul(57.31)), ex = smoothstep(h2, h2.add(0.25), this.excite.sub(0.12)), w = this.time.mul(h.mul(4).add(5)).add(h.mul(40)), p = positionGeometry;
    // nhún, đung đưa, giơ tay: tính theo hướng ngồi của từng người
    const x = sin(this.time.mul(0.8).add(h.mul(30))).mul(0.02).mul(p.y).add(arm.mul(ex).mul(p.x.sign()).mul(0.16)), z = arm.mul(ex).mul(-0.1);
    const y = sin(w).abs().mul(0.16).mul(ex).mul(step(0.3, p.y)).add(arm.mul(ex).mul(sin(w.mul(1.7)).mul(0.1).add(0.8)));
    mat.positionNode = positionLocal.add(vec3(x.mul(who.w).add(z.mul(who.z)), y, z.mul(who.w).sub(x.mul(who.z))));
    const skin = mix(vec3(0.72, 0.46, 0.33), vec3(0.3, 0.16, 0.1), smoothstep(0.45, 1, k)), hair = k.lessThan(0.12).select(vec3(0.5, 0.34, 0.16), k.greaterThan(0.9).select(vec3(0.4), vec3(0.035, 0.027, 0.025)));
    const dim = light > 0.5 ? 1 : mix(1.5, 0.45, smoothstep(0, 7, positionLocal.y));
    mat.colorNode = varying(part.greaterThan(2.5).select(vec3(0.05, 0.055, 0.09), part.greaterThan(1.5).select(hair, part.greaterThan(0.5).select(skin, instancedBufferAttribute(new THREE.InstancedBufferAttribute(tint, 3))))).mul(light).mul(dim).mul(vec3(0.93, 0.9, 1.08)));
    const m = new THREE.InstancedMesh(person, mat, list.length), d = new THREE.Object3D();
    list.forEach(([x, y, z, ry], i) => {
      d.position.set(x, y, z); d.rotation.y = ry; d.scale.setScalar(0.94 + this.rng() * 0.14); d.updateMatrix();
      m.setMatrixAt(i, d.matrix);
    });
    this.group.add(m);
  }

  /* ---------------- giàn đèn, cột sáng, màn hình ---------------- */
  roof() {
    const steel = std({ color: 0x2a2c40, roughness: 0.5, metalness: 0.6 }), lamp = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const beam = new MeshBasicNodeMaterial({ color: new THREE.Color(0.72, 0.7, 1), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
    beam.opacityNode = uv().y.max(0).pow(2.2).mul(0.13).mul(normalView.dot(positionViewDirection).abs().add(1e-4).pow(1.5));
    const cone = new THREE.CylinderGeometry(0.16, 1.5, 7.4, 20, 1, true).translate(0, -3.7, 0);
    for (let k = 0; k < 4; k++) { // khung vuông treo trên sàn
      const a = (k * Math.PI) / 2, g = new THREE.Group();
      g.rotation.y = a;
      this.group.add(g);
      const put = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
      for (const y of [8.2, 8.7]) put(new THREE.BoxGeometry(17, 0.08, 0.08), steel, 0, y, -7.6);
      for (let x = -8; x <= 8; x += 1) put(new THREE.BoxGeometry(0.05, 0.62, 0.05), steel, x, 8.45, -7.6).rotation.z = x % 2 ? 0.7 : -0.7;
      for (const x of [-6, -3.6, -1.2, 1.2, 3.6, 6]) put(new THREE.CylinderGeometry(0.2, 0.26, 0.3, 12).rotateX(0.5), lamp, x, 8, -7.6);
      for (const x of [-4.8, 4.8]) { const b = put(cone, beam, x, 8, -7.6); b.rotation.set(-0.42, 0, x * 0.03); }
      // hai màn hình lớn mỗi phía
      if (k % 2 === 0) for (const s of [-1, 1]) {
        const f = put(new THREE.BoxGeometry(4.3, 2.5, 0.15), steel, s * 7.4, 6.4, -11.4); f.rotation.y = -s * 0.35;
        const p = put(new THREE.PlaneGeometry(4.1, 2.3), (this.screenMat ??= new THREE.MeshBasicMaterial({ color: 0x8a8a96 })), s * 7.37, 6.4, -11.31); p.rotation.y = -s * 0.35;
      }
    }
    this.board = document.createElement('canvas');
    this.board.width = 512; this.board.height = 288;
    this.screenMat.map = new THREE.CanvasTexture(this.board);
    this.screenMat.map.colorSpace = THREE.SRGBColorSpace;
    const pic = new Image();
    pic.onload = () => { this.figure = pic; const v = this.shown; this.shown = ''; this.score(v.split(',')); };
    pic.src = FIGURE;
    this.score(['TAEKWONDO', '']);
  }

  /** Màn hình treo: [tên giải, hiệp], không lặp lại điểm của bảng điểm chính. Chỉ vẽ lại khi nội dung đổi. */
  score(v) {
    if (this.shown === String(v)) return;
    this.shown = String(v);
    const g = this.board.getContext('2d'), { width: w, height: h } = this.board, font = (n) => `800 ${n}px "Avenir Next Condensed","Arial Narrow",sans-serif`;
    const bg = g.createLinearGradient(0, 0, w, 0); bg.addColorStop(0, '#1b49b8'); bg.addColorStop(0.42, '#101a44'); bg.addColorStop(0.58, '#2a1238'); bg.addColorStop(1, '#a81c34');
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    if (this.figure) { g.globalAlpha = 0.5; g.drawImage(this.figure, w / 2 - 131, 0, 262, 262); g.globalAlpha = 1; }
    g.fillStyle = '#1f5fe0'; g.fillRect(0, h - 26, w / 2, 26); g.fillStyle = '#d8203a'; g.fillRect(w / 2, h - 26, w / 2, 26);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#e8edf8'; g.font = font(74); g.fillText(v[0], w / 2, h * 0.36, w - 30);
    g.fillStyle = '#9fb0d6'; g.font = font(46); g.fillText(v[1], w / 2, h * 0.68, w - 30);
    this.screenMat.map.needsUpdate = true;
  }

  /** Khán giả ồ lên (0..1). */
  cheer(v) { this.level = Math.max(this.level, v); }

  /** @param {THREE.Camera} cam */
  update(dt, cam) {
    const a = Math.atan2(cam.position.x, cam.position.z), at = (l, off, y) => l.position.set(Math.sin(a + off) * 6, y, Math.cos(a + off) * 6);
    at(this.fill, 0.5, 5);
    at(this.rim, Math.PI - 0.6, 6);
    this.time.value += dt;
    this.level = Math.max(0.15, this.level - dt * 0.3);
    this.excite.value += (this.level - this.excite.value) * Math.min(1, dt * 6);
    this.led.offset.x += dt * 0.006;
  }
}

/** Người ngồi nhìn về +Z, gốc ở sàn dưới ghế. `part`: 0 áo, 1 da, 2 tóc, 3 quần. */
/** @param {boolean} far bản gọn cho hàng ghế trên cao: ít cạnh, bỏ bàn tay và chân (bị hàng trước che) */
function personGeometry(far) {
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
    put(new THREE.CylinderGeometry(rb, ra, d.length(), far ? 3 : 5, 1, true).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, d.normalize())).translate(...A.add(B).multiplyScalar(0.5)), part, arm);
  };
  const v = (x, y) => new THREE.Vector2(x, y);
  put(new THREE.LatheGeometry([v(0.14, 0.42), v(0.175, 0.7), v(0.195, 0.86), v(0.15, 0.94), v(0.055, 0.98)], far ? 5 : 7).scale(1, 1, 0.66), 0);
  limb([0, 0.95, 0], [0, 1.06, 0.01], 0.048, 0.045, 1);
  put(new THREE.SphereGeometry(0.1, far ? 5 : 7, far ? 4 : 5).scale(0.84, 1.14, 0.96).translate(0, 1.15, 0.02), 1);
  put(new THREE.SphereGeometry(0.122, far ? 6 : 8, far ? 2 : 4, 0, Math.PI * 2, 0, 1.7).scale(0.86, 1.08, 0.98).rotateX(-0.42).translate(0, 1.168, 0.01), 2);
  for (const s of [-1, 1]) {
    const hand = (x, y) => (y < 0.7 ? 0.5 : 0); // cẳng tay giơ lên khi reo hò
    limb([s * 0.2, 0.88, 0], [s * 0.235, 0.63, 0.06], 0.062, 0.05, 0, hand);
    limb([s * 0.235, 0.6, 0.06], [s * 0.1, 0.56, 0.27], 0.048, 0.038, 0, (x, y, z) => (z > 0.16 ? 1 : 0.5));
    if (far) continue;
    put(new THREE.SphereGeometry(0.046, 4, 3).translate(s * 0.085, 0.56, 0.3), 1, () => 1);
    limb([s * 0.09, 0.46, 0], [s * 0.11, 0.47, 0.42], 0.09, 0.07, 3);
    limb([s * 0.11, 0.48, 0.42], [s * 0.11, 0.04, 0.4], 0.066, 0.05, 3);
  }
  return mergeGeometries(list);
}
