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
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x05070d);
    this.scene.fog = new THREE.Fog(0x05070d, 26, 70);

    this.camera = new THREE.PerspectiveCamera(45, 1, 0.1, 300);
    this.camera.position.set(0, 3.2, 11);

    this.timer = new THREE.Timer();
    this.updaters = new Set();
    this._running = false;
    this._raf = 0;
    this._elapsed = 0;
    this.fps = 60;

    this._resize = this._resize.bind(this);
    window.addEventListener('resize', this._resize);
    this._resize();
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
      const dt = Math.min(this.timer.getDelta(), 1 / 20);
      this._elapsed += dt;
      if (dt > 0) this.fps += ((1 / dt) - this.fps) * 0.05;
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
