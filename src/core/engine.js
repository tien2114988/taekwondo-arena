import * as THREE from 'three';

const quad = (fragmentShader, uniforms) => new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms, vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'varying vec2 u; uniform sampler2D map; ' + fragmentShader }));

/**
 * Engine — sở hữu renderer, scene, camera và vòng lặp game.
 * Tách riêng khỏi logic gameplay để dễ test và tái sử dụng.
 */
export class Engine {
  constructor(canvas) {
    this.canvas = canvas;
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
    this._applyLevel();
  }

  _applyLevel() {
    const [ratio, shadow] = [[0.85, false], [1.25, true], [2, true]][this._level];
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, ratio));
    if (this.renderer.shadowMap.enabled !== shadow) {
      this.renderer.shadowMap.enabled = shadow;
      this.scene?.traverse((o) => { if (o.material) o.material.needsUpdate = true; });
    }
    this._slowT = 0;
  }

  /** Tự hạ chất lượng khi máy không giữ nổi ~48fps liên tục 2 giây. */
  _autoQuality(raw) {
    if (this.quality !== 'auto' || this._level === 0 || document.hidden || raw > 0.25) return;
    this._slowT = raw > 1 / 48 ? this._slowT + raw : Math.max(0, this._slowT - raw * 2);
    if (this._slowT > 2) { this._level--; this._applyLevel(); this._resize(); }
  }

  _resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h, false);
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
    const loop = () => {
      if (!this._running) return;
      this._raf = requestAnimationFrame(loop);
      this.timer.update();
      // clamp dt để không nhảy vị trí khi tab bị ẩn
      const raw = this.timer.getDelta();
      const dt = Math.min(raw, 1 / 20);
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
