import * as THREE from 'three';

/**
 * Sân đấu Taekwondo chuẩn WT: bát giác đều cạnh ~3.3m (cắt góc ô8x8m),
 * có viền, sàn nâng, đèn sân khấu, khán đài và bảng điểm điện tử.
 */

/** Cạnh bát giác đều nội tiếp hình vuông 8x8m (cắt góc a = 8/(2+√2)). */
export const OCTAGON = (() => {
  const half = 4; // nửa cạnh ô vuông 8m
  const a = (2 * half) / (2 + Math.SQRT2); // ≈ 2.343m
  const pts = [
    [half, half - a],
    [half - a, half],
    [-half + a, half],
    [-half, half - a],
    [-half, -half + a],
    [-half + a, -half],
    [half - a, -half],
    [half, -half + a],
  ];
  return { half, cut: a, points: pts.map(([x, z]) => new THREE.Vector2(x, z)) };
})();

/** Kiểm tra điểm có nằm trong bát giác (dùng cho phạt ra khỏi sàn). */
export function insideOctagon(x, z, inset = 0) {
  const h = OCTAGON.half - inset;
  const a = OCTAGON.cut;
  if (Math.abs(x) > h || Math.abs(z) > h) return false;
  // vùng bị cắt ở 4 góc: |x| + |z| <= 2h - a  ... với ô 8x8 -> |x|+|z| <= 8 - a
  if (Math.abs(x) + Math.abs(z) > 2 * h - a) return false;
  return true;
}

function makeCanvasTexture(size, draw) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function octagonShape(inset = 0) {
  const h = OCTAGON.half - inset;
  const a = OCTAGON.cut;
  const s = new THREE.Shape();
  const v = [
    [h, h - a],
    [h - a, h],
    [-h + a, h],
    [-h, h - a],
    [-h, -h + a],
    [-h + a, -h],
    [h - a, -h],
    [h, -h + a],
  ];
  s.moveTo(v[0][0], v[0][1]);
  for (let i = 1; i < v.length; i++) s.lineTo(v[i][0], v[i][1]);
  s.closePath();
  return s;
}

export class Arena {
  constructor(scene) {
    this.group = new THREE.Group();
    scene.add(this.group);
    this._buildFloor();
    this._buildBoundary();
    this._buildPlatform();
    this._buildLights();
    this._buildStands();
    this._buildCrowd();
    this.scoreboard = this._buildScoreboard();
  }

  /* ---------------- Sàn thi đấu ---------------- */
  _buildFloor() {
    const tex = makeCanvasTexture(1024, (ctx, S) => {
      // nền xanh đặc trưng sàn WT
      const g = ctx.createLinearGradient(0, 0, S, S);
      g.addColorStop(0, '#123a6b');
      g.addColorStop(0.5, '#0f2f5c');
      g.addColorStop(1, '#0c2549');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, S, S);

      // vân chống trượt
      ctx.globalAlpha = 0.06;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      for (let i = 0; i < S; i += 8) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(0, i);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // logo giữa sân (đọc theo chiều ngang, camera nhìn dọc trục Z)
      ctx.save();
      ctx.translate(S / 2, S / 2);
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(255,255,255,0.10)';
      ctx.font = 'bold 96px system-ui, sans-serif';
      ctx.fillText('TAEKWONDO', 0, -6);
      ctx.font = 'bold 46px system-ui, sans-serif';
      ctx.fillStyle = 'rgba(255,255,255,0.07)';
      ctx.fillText('WT ARENA', 0, 54);
      ctx.restore();
    });
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;

    const shape = octagonShape(0);
    const geo = new THREE.ShapeGeometry(shape, 12);
    // ShapeGeometry tạo trên mặt XY -> xoay sang XZ
    geo.rotateX(-Math.PI / 2);
    // uv về [0..1] để texture phủ kín
    geo.computeBoundingBox();
    const bb = geo.boundingBox;
    const size = bb.max.x - bb.min.x;
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      uv.setXY(i, (pos.getX(i) - bb.min.x) / size, (bb.max.z - pos.getZ(i)) / size);
    }
    uv.needsUpdate = true;

    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.85,
      metalness: 0.02,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    mesh.position.y = 0.02;
    this.group.add(mesh);
    this.floor = mesh;
  }

  /* ---------------- Viền trắng + dải đỏ quanh sân ---------------- */
  _buildBoundary() {
    const h = OCTAGON.half;
    const a = OCTAGON.cut;

    // viền trắng mảnh ngay mép bát giác
    const pts = [
      [h, h - a],
      [h - a, h],
      [-h + a, h],
      [-h, h - a],
      [-h, -h + a],
      [-h + a, -h],
      [h - a, -h],
      [h, -h + a],
    ].map(([x, z]) => new THREE.Vector3(x, 0.03, z));
    pts.push(pts[0].clone());

    const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
    const line = new THREE.Line(
      lineGeo,
      new THREE.LineBasicMaterial({ color: 0xffffff, linewidth: 2 })
    );
    this.group.add(line);

    // dải cảnh giới đỏ (vạch phạt) cách mép trong 0.5m
    const shape = octagonShape(0);
    const outer = new THREE.ShapeGeometry(shape);
    outer.rotateX(-Math.PI / 2);
    const innerShape = octagonShape(0.5);
    const inner = new THREE.ShapeGeometry(innerShape);
    inner.rotateX(-Math.PI / 2);

    const ring = new THREE.ShapeGeometry(makeHoleShape(0, 0.5));
    ring.rotateX(-Math.PI / 2);
    const redMat = new THREE.MeshStandardMaterial({
      color: 0xd43b3b,
      roughness: 0.9,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
    });
    const red = new THREE.Mesh(ring, redMat);
    red.position.y = 0.025;
    red.receiveShadow = true;
    this.group.add(red);

    // ống viền quanh mép (đèn LED trắng)
    const tubeGeo = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.0),
      160,
      0.05,
      8,
      true
    );
    const tube = new THREE.Mesh(
      tubeGeo,
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0x88aaff,
        emissiveIntensity: 1.4,
        roughness: 0.4,
      })
    );
    this.group.add(tube);
    this.borderTube = tube;
  }

  /* ---------------- Sân nâng + bậc ---------------- */
  _buildPlatform() {
    const shape = octagonShape(-0.9); //_platform rộng hơn 1.8m mỗi phía
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.45, bevelEnabled: false });
    geo.rotateX(Math.PI / 2); // extrude dọc Z -> xoay về Y âm
    const mat = new THREE.MeshStandardMaterial({ color: 0x141a26, roughness: 0.75, metalness: 0.25 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = 0;
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    this.group.add(mesh);

    // sàn ngầm lớn
    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(60, 48),
      new THREE.MeshStandardMaterial({ color: 0x070a11, roughness: 1 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.46;
    ground.receiveShadow = true;
    this.group.add(ground);
  }

  /* ---------------- Đèn sân khấu ---------------- */
  _buildLights() {
    const amb = new THREE.AmbientLight(0x4a5a78, 0.55);
    this.group.add(amb);

    const hemi = new THREE.HemisphereLight(0x9fc4ff, 0x1a1a22, 0.7);
    this.group.add(hemi);

    // đèn chính trên cao
    const key = new THREE.DirectionalLight(0xffffff, 2.1);
    key.position.set(6, 14, 8);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 45;
    const d = 9;
    Object.assign(key.shadow.camera, { left: -d, right: d, top: d, bottom: -d });
    key.shadow.bias = -0.0006;
    this.group.add(key);

    const fill = new THREE.DirectionalLight(0x88aaff, 0.9);
    fill.position.set(-8, 8, -6);
    this.group.add(fill);

    // spotlights màu quanh sân
    const colors = [0x3fa9ff, 0xff4d6d, 0xffd166, 0x7af0c0];
    this.spots = [];
    for (let i = 0; i < 4; i++) {
      const ang = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const s = new THREE.SpotLight(colors[i], 120, 45, Math.PI / 7, 0.55, 1.4);
      s.position.set(Math.cos(ang) * 12, 12, Math.sin(ang) * 12);
      s.target.position.set(Math.cos(ang) * 1.5, 0, Math.sin(ang) * 1.5);
      this.group.add(s, s.target);
      this.spots.push(s);

      // mô hình trụ đèn trên cao
      const lamp = new THREE.Mesh(
        new THREE.CylinderGeometry(0.35, 0.5, 0.6, 12),
        new THREE.MeshStandardMaterial({
          color: 0x11131a,
          emissive: colors[i],
          emissiveIntensity: 1.6,
        })
      );
      lamp.position.copy(s.position);
      this.group.add(lamp);
    }
  }

  /* ---------------- Khán đài ---------------- */
  _buildStands() {
    const standMat = new THREE.MeshStandardMaterial({ color: 0x1b2130, roughness: 0.95 });
    const railMat = new THREE.MeshStandardMaterial({ color: 0x2b3345, roughness: 0.5, metalness: 0.6 });

    // 4 dãy khán đài quanh sân
    const sides = [
      { rot: 0, z: 1 },
      { rot: Math.PI, z: 1 },
      { rot: Math.PI / 2, z: 1 },
      { rot: -Math.PI / 2, z: 1 },
    ];
    for (const s of sides) {
      const g = new THREE.Group();
      for (let tier = 0; tier < 5; tier++) {
        const w = 16;
        const step = new THREE.Mesh(new THREE.BoxGeometry(w, 0.55, 1.15), standMat);
        step.position.set(0, -0.2 + tier * 0.6, 7.6 + tier * 1.15);
        step.receiveShadow = true;
        g.add(step);

        const rail = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, 0.08), railMat);
        rail.position.set(0, 0.12 + tier * 0.6, 7.05 + tier * 1.15);
        g.add(rail);
      }
      g.rotation.y = s.rot;
      this.group.add(g);
    }
  }

  /* ---------------- Khán giả (hạt rẻ tiền nhưng đông) ---------------- */
  _buildCrowd() {
    const count = 700;
    const geo = new THREE.CapsuleGeometry(0.16, 0.3, 3, 6);
    const mat = new THREE.MeshStandardMaterial({ roughness: 1 });
    const inst = new THREE.InstancedMesh(geo, mat, count);
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    const palette = [0x2c3e66, 0x66402c, 0x3a6650, 0x663a5a, 0x555b6b, 0x7a6a45];
    let i = 0;
    while (i < count) {
      const side = Math.floor(Math.random() * 4);
      const ang = side * (Math.PI / 2);
      const tier = Math.floor(Math.random() * 5);
      const along = (Math.random() - 0.5) * 15;
      const dist = 7.6 + tier * 1.15;
      const lx = along;
      const lz = dist;
      const x = Math.cos(ang) * lz + Math.sin(ang) * lx;
      const z = -Math.sin(ang) * lz + Math.cos(ang) * lx;
      dummy.position.set(x, 0.4 + tier * 0.6, z);
      dummy.rotation.y = Math.atan2(-x, -z);
      dummy.scale.setScalar(0.85 + Math.random() * 0.35);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
      color.setHex(palette[Math.floor(Math.random() * palette.length)]);
      color.offsetHSL(0, 0, (Math.random() - 0.5) * 0.18);
      inst.setColorAt(i, color);
      i++;
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    this.group.add(inst);
    this.crowd = inst;
    this._crowdBase = inst.instanceMatrix.array.slice();
  }

  /* ---------------- Bảng điểm điện tử ---------------- */
  _buildScoreboard() {
    const W = 1024;
    const H = 384;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;

    const mat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
    const board = new THREE.Mesh(new THREE.PlaneGeometry(7.5, 2.81), mat);
    board.position.set(0, 5.6, -13.5);
    this.group.add(board);

    // khung
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(7.9, 3.2, 0.25),
      new THREE.MeshStandardMaterial({ color: 0x0a0d14, roughness: 0.6, metalness: 0.4 })
    );
    frame.position.copy(board.position);
    frame.position.z -= 0.15;
    this.group.add(frame);

    const state = { chung: 0, hong: 0, round: 1, time: 60, golden: false, gjeomChung: 0, gjeomHong: 0 };

    const draw = () => {
      ctx.fillStyle = '#05070d';
      ctx.fillRect(0, 0, W, H);

      // viền led
      ctx.strokeStyle = '#3fa9ff';
      ctx.lineWidth = 6;
      ctx.strokeRect(8, 8, W - 16, H - 16);

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      // tên võ sĩ
      ctx.font = 'bold 54px system-ui, sans-serif';
      ctx.fillStyle = '#4da3ff';
      ctx.fillText('CHUNG', 190, 74);
      ctx.fillStyle = '#ff5f7e';
      ctx.fillText('HONG', W - 190, 74);

      // điểm
      ctx.font = 'bold 150px ui-monospace, monospace';
      ctx.fillStyle = '#eaf2ff';
      ctx.fillText(String(state.chung), 190, 210);
      ctx.fillText(String(state.hong), W - 190, 210);

      // đồng hồ
      ctx.font = 'bold 118px ui-monospace, monospace';
      ctx.fillStyle = state.time <= 10 ? '#ff5f7e' : '#ffd166';
      const mm = String(Math.floor(state.time / 60)).padStart(2, '0');
      const ss = String(Math.floor(state.time % 60)).padStart(2, '0');
      ctx.fillText(`${mm}:${ss}`, W / 2, 176);

      // hiệp
      ctx.font = 'bold 40px system-ui, sans-serif';
      ctx.fillStyle = '#9fb4d8';
      ctx.fillText(
        state.golden ? 'HIỆP VÀNG' : `HIỆP ${state.round}/3`,
        W / 2,
        292
      );

      // gam-jeom
      ctx.font = 'bold 34px system-ui, sans-serif';
      ctx.fillStyle = '#7af0c0';
      ctx.fillText(`GJ ${state.gjeomChung}`, 190, 320);
      ctx.fillText(`GJ ${state.gjeomHong}`, W - 190, 320);

      tex.needsUpdate = true;
    };

    draw();
    return {
      mesh: board,
      set(next) {
        Object.assign(state, next);
        draw();
      },
      get: () => ({ ...state }),
      draw,
    };
  }

  /** Gọi mỗi frame cho các hiệu ứng môi trường. */
  update(dt, t) {
    if (this.spots) {
      for (let i = 0; i < this.spots.length; i++) {
        this.spots[i].intensity = 110 + Math.sin(t * 2 + i) * 25;
      }
    }
    if (this.borderTube) {
      this.borderTube.material.emissiveIntensity = 1.2 + Math.sin(t * 3) * 0.35;
    }
  }
}

/** Tạo hình vành khuyên bát giác (dùng cho dải đỏ cảnh giới). */
function makeHoleShape(outerInset, innerInset) {
  const shape = octagonShape(outerInset);
  const holePath = new THREE.Path();
  const h = OCTAGON.half - innerInset;
  const a = OCTAGON.cut;
  const v = [
    [h, h - a],
    [h - a, h],
    [-h + a, h],
    [-h, h - a],
    [-h, -h + a],
    [-h + a, -h],
    [h - a, -h],
    [h, -h + a],
  ];
  holePath.moveTo(v[0][0], v[0][1]);
  for (let i = 1; i < v.length; i++) holePath.lineTo(v[i][0], v[i][1]);
  holePath.closePath();
  shape.holes.push(holePath);
  return shape;
}
