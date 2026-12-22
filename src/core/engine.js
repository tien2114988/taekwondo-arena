import * as THREE from 'three';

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
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0a0818);
    this.scene.fog = new THREE.Fog(0x0a0818, 14, 38);

    this.camera = new THREE.PerspectiveCamera(45, 1, 0.1, 300);
    this.camera.position.set(0, 3.2, 11);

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
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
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
      this.renderer.render(this.scene, this.camera);
    };
    this._raf = requestAnimationFrame(loop);
  }

  stop() {
    this._running = false;
    cancelAnimationFrame(this._raf);
  }
}
