import * as THREE from 'three';

const MAX_PX = 3e6; // số điểm ảnh tối đa mỗi khung ở mức Tự động: màn hình to, nét cũng không phải vẽ hết
const quad = (fragmentShader, uniforms) => new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms, vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'varying vec2 u; uniform sampler2D map; ' + fragmentShader }));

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
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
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
    const rt = (samples) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples });
    this.farRT = rt(4); this.blurRT = rt(0); this.blurRT.texture.generateMipmaps = false;
    this.flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    // 24 mẫu rải theo góc vàng trong vòng tròn nhoè, điểm sáng nặng hơn để thành đốm tròn
    this.blur = quad(`uniform vec2 r; void main() { vec3 s = vec3(0.); float n = 0.;
      for (int i = 0; i < 24; i++) { float a = float(i) * 2.39996, d = sqrt((float(i) + .5) / 24.); vec3 c = min(texture2D(map, u + vec2(cos(a), sin(a)) * d * r).rgb, 6.); float w = 1. + dot(c, vec3(.5)); s += c * w; n += w; }
      gl_FragColor = vec4(s / n, 1.); }`, { map: { value: this.farRT.texture }, r: { value: new THREE.Vector2() } });
    this.back = quad(`void main() { gl_FragColor = vec4(texture2D(map, u).rgb, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`, { map: { value: this.blurRT.texture } });
    this.focus = 6;                       // khoảng cách lấy nét (m)

    this.timer = new THREE.Timer();
    this.updaters = new Set();
    this._running = false;
    this._raf = 0;
    this._elapsed = 0;
    this.fps = 60;

    this.setQuality('auto');

    this._resize = this._resize.bind(this);
    window.addEventListener('resize', this._resize);
    this._resize();
  }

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
    if (raw > 1 / 52) w.slow++;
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

  /** Vẽ khán đài ở nửa độ phân giải → làm nhoè theo độ sâu ảnh trường → vẽ sàn và người lên trên. */
  render() {
    const { renderer: r, scene, camera: cam } = this, D = 15;
    r.info.reset();
    const coc = (0.026 * Math.max(0, D - this.focus)) / (D * this.focus * 2 * Math.tan((cam.fov * Math.PI) / 360));
    this.blur.material.uniforms.r.value.set(coc / cam.aspect, coc);
    r.setRenderTarget(this.farRT);
    r.render(this.farScene, cam);
    r.setRenderTarget(this.blurRT);
    r.render(this.blur, this.flat);
    r.setRenderTarget(null);
    r.render(this.back, this.flat);
    r.autoClearColor = false;
    r.render(scene, cam);
    r.autoClearColor = true;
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
