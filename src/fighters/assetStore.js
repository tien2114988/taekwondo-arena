import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const BASE = `${import.meta.env.BASE_URL}assets/`;

/** Nạp GLB nhân vật: võ sĩ (body + armor) và trọng tài dùng chung một bộ xương. */
export class AssetStore {
  /** @param {(p:number)=>void} onProgress */
  async load(onProgress = () => {}) {
    // máy chủ nén file thì không biết trước dung lượng: dùng cỡ file gần đúng
    const gltf = await new GLTFLoader().loadAsync(BASE + 'fighter.glb', (e) => onProgress(Math.min(1, e.loaded / (e.total || 4e6))));
    this.source = gltf.scene;
    this.clips = gltf.animations;
    return this;
  }
}
