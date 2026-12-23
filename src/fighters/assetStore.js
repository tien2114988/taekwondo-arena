import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
// tên file sau build có mã băm: bộ nhớ đệm của bản cũ không thể trả nhầm file cũ cho code mới
import fighterUrl from '../assets/fighter.glb?url';

/** Nạp GLB nhân vật: võ sĩ (body + armor) và trọng tài dùng chung một bộ xương. */
export class AssetStore {
  /** @param {(p:number)=>void} onProgress */
  async load(onProgress = () => {}) {
    // máy chủ nén file thì không biết trước dung lượng: dùng cỡ file gần đúng
    const gltf = await new GLTFLoader().loadAsync(fighterUrl, (e) => onProgress(Math.min(1, e.loaded / (e.total || 4e6))));
    this.source = gltf.scene;
    this.clips = gltf.animations;
    return this;
  }
}
