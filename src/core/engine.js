import * as THREE from 'three';
import { NodeMaterial, QuadMesh, WebGPURenderer } from 'three/webgpu';
import { float, screenUV, texture, uniform, vec2, vec3, vec4 } from 'three/tsl';

const MAX_PX = 3e6; // số điểm ảnh tối đa mỗi khung ở mức Tự động: màn hình to, nét cũng không phải vẽ hết
/** Xoá phông: 24 mẫu rải theo góc vàng trong vòng tròn nhoè, lấy ở mức thu nhỏ vừa khít khoảng cách giữa các mẫu nên không lộ hạt. */
const TAPS = [...Array(24)].map((_, i) => [Math.cos(i * 2.39996) * Math.sqrt((i + 0.5) / 24), Math.sin(i * 2.39996) * Math.sqrt((i + 0.5) / 24)]);
const bokeh = (map, r, level) => {
  let sum = vec3(0), n = float(0);
  for (const [x, y] of TAPS) { const c = texture(map, screenUV.add(vec2(x, y).mul(r))).level(level).rgb.min(6), w = c.dot(vec3(0.5)).add(1); sum = sum.add(c.mul(w)); n = n.add(w); } // điểm sáng nặng hơn để thành đốm tròn
  return vec4(sum.div(n), 1);
};

/** Khung hình lệch nhịp vài phần nghìn giây thì coi như đúng nhịp màn hình: mỗi khung chạy số bước bằng nhau nên người không rung. */
export const steady = (raw) => [1 / 60, 1 / 120, 1 / 30].find((p) => Math.abs(raw - p) < p * 0.12) ?? raw;

/**
 * Engine — sở hữu renderer, scene, camera và vòng lặp game.
 * Tách riêng khỏi logic gameplay để dễ test và tái sử dụng.
 */
export class Engine {
  constructor(canvas) {
    this.canvas = canvas;
    this.idle = () => false; // main.js: màn hình đang bị menu che kín, khỏi vẽ
    // máy không có WebGPU thì three.js tự chuyển sang WebGL 2; thêm ?webgl vào địa chỉ để ép
    this.renderer = new WebGPURenderer({ canvas, antialias: true, powerPreference: 'high-performance', forceWebGL: /[?&]webgl\b/.test(location.search) });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1;

    this.scene = new THREE.Scene();
    /** Khán đài, bảng LED, giàn đèn: cảnh riêng, vẽ trước rồi xoá phông như ống kính tele. */
    this.farScene = new THREE.Scene();
    this.farScene.fog = new THREE.Fog(0x0a0818, 14, 38);

    this.camera = new THREE.PerspectiveCamera(45, 1, 0.1, 300);
    this.camera.position.set(0, 3.2, 11);

    this.renderer.setClearColor(0x0a0818);
    this.renderer.info.autoReset = false;
    const rt = (samples) => new THREE.RenderTarget(4, 4, { type: THREE.HalfFloatType, samples });
    this.farRT = rt(4); this.blurRT = rt(0); this.blurRT.texture.generateMipmaps = false;
    this.farRT.texture.generateMipmaps = true; this.farRT.texture.minFilter = THREE.LinearMipmapLinearFilter;
    this.coc = uniform(new THREE.Vector2()); this.mip = uniform(0);
    const m = new NodeMaterial(); m.fragmentNode = bokeh(this.farRT.texture, this.coc, this.mip);
    this.blur = new QuadMesh(m);
    this.scene.backgroundNode = texture(this.blurRT.texture, screenUV);
    this.focus = 6;                       // khoảng cách lấy nét (m)

    this.timer = new THREE.Timer();
    this.updaters = new Set();
    this._running = false;
    this._raf = 0;
    this._elapsed = 0;
    this.fps = 60;
    this.cap = 120;                       // người chơi chọn 30, 60 hoặc 120 (theo màn hình)
    this._last = 0;

    this.setQuality('auto');

    this._resize = this._resize.bind(this);
    window.addEventListener('resize', this._resize);
    this._resize();
  }

  /** Xin quyền dùng card đồ hoạ; phải xong mới vẽ được. */
  init() { return this.renderer.init(); }

  /** @param {'auto'|'low'|'medium'|'high'} q */
  setQuality(q) {
    if (q === this.quality) return;
    this.quality = q;
    this._level = q === 'low' ? 0 : q === 'medium' ? 1 : 2;
    this._scale = 1;
    this._watch = { t: 0, n: 0, slow: 0, steps: 0, was: 0 };
    this._applyLevel();
    this._resize();
  }

  _applyLevel() {
    const shadow = this._level > 0;
    if (this.renderer.shadowMap.enabled !== shadow) {
      this.renderer.shadowMap.enabled = shadow;
      this.scene?.traverse((o) => { if (o.material) o.material.needsUpdate = true; });
    }
  }

  /**
   * Mỗi giây xem lại: hơn 1/8 số khung bị chậm thì bớt độ phân giải một nấc (không khựng vì khỏi dịch lại shader),
   * hết nấc mới tắt bóng. Bớt ba nấc mà không nhanh hơn thì máy đang bị khoá tốc độ (tiết kiệm pin): trả lại độ nét.
   */
  _autoQuality(raw) {
    const w = this._watch;
    if (this.quality !== 'auto' || w.off || document.hidden || raw > 0.25) return;
    w.t += raw; w.n++;
    if (raw > (this.cap === 30 ? 1 / 26 : 1 / 52)) w.slow++;
    if (w.t < 1) return;
    const avg = w.t / w.n, bad = w.slow > w.n / 8;
    w.t = w.n = w.slow = 0;
    if (!bad) { w.steps = 0; return; }
    if (!w.steps) { w.was = avg; w.from = this._scale; }
    else if (w.steps === 3) { if (avg > w.was * 0.95) { w.off = true; this._scale = w.from; return this._resize(); } w.steps = 0; w.was = avg; w.from = this._scale; }
    w.steps++;
    if (this._scale > 0.5) { this._scale *= 0.85; this._resize(); }
    else if (this._level) { this._level = 0; this._scale = 1; this._applyLevel(); this._resize(); }
  }

  _resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    let ratio = this.ratio || Math.min(window.devicePixelRatio, [0.85, 1.25, 2][this._level]); // `ratio`: máy quay phim đặt riêng
    if (this.quality === 'auto') ratio = Math.min(ratio, Math.sqrt(MAX_PX / (w * h))) * this._scale;
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(w, h, false);
    this._dirty = true;
    const px = this.renderer.getPixelRatio() * (this._level ? 0.5 : 0.6);
    for (const t of [this.farRT, this.blurRT]) t.setSize(Math.ceil(w * px), Math.ceil(h * px));
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  /** Vẽ khán đài ở nửa độ phân giải → làm nhoè theo độ sâu ảnh trường → làm nền cho sàn và người. */
  render() {
    const { renderer: r, camera: cam } = this, D = 15;
    r.info.reset();
    const coc = (0.026 * Math.max(0, D - this.focus)) / (D * this.focus * 2 * Math.tan((cam.fov * Math.PI) / 360));
    this.coc.value.set(coc / cam.aspect, coc);
    this.mip.value = Math.max(0, Math.log2((coc * this.farRT.height) / 3.2));
    r.setRenderTarget(this.farRT);
    r.render(this.farScene, cam);
    r.setRenderTarget(this.blurRT);
    this.blur.render(r);
    r.setRenderTarget(null);
    r.render(this.scene, cam);
  }

  /** Đăng ký một hàm được gọi mỗi frame với (dt, elapsed). */
  onUpdate(fn) {
    this.updaters.add(fn);
    return () => this.updaters.delete(fn);
  }

  start() {
    if (this._running) return;
    this._running = true;
    this.timer.connect(document);
    const loop = (now) => {
      if (!this._running) return;
      this._raf = requestAnimationFrame(loop);
      if (now - this._last < 1000 / this.cap - 6) return; // màn hình nhanh hơn hẳn mức đã chọn thì bỏ bớt khung; dư 6 ms để màn 90 Hz không tụt còn 45
      this._last = now;
      this.timer.update(now); // giờ của màn hình, đều hơn giờ lúc code chạy tới đây
      // clamp dt để không nhảy vị trí khi tab bị ẩn
      const raw = this.timer.getDelta();
      if (this.idle() && !this._dirty) return;
      this._dirty = false;
      const dt = Math.max(0, Math.min(steady(raw), 1 / 20));
      this._autoQuality(raw);
      this._elapsed += dt;
      if (raw > 0) this.fps += (1 / raw - this.fps) * 0.05;
      for (const fn of this.updaters) fn(dt, this._elapsed);
      this.render();
    };
    this._raf = requestAnimationFrame(loop);
  }

  stop() {
    this._running = false;
    cancelAnimationFrame(this._raf);
  }
}
