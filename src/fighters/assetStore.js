import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
// tên file sau build có mã băm: bộ nhớ đệm của bản cũ không thể trả nhầm file cũ cho code mới
import fighterUrl from '../assets/fighter.glb?url';

const IMAGES = import.meta.glob('../assets/*.webp', { query: '?url', import: 'default', eager: true });

/** Nạp GLB và ảnh bề mặt của nhân vật: võ sĩ và trọng tài dùng chung một bộ xương. */
export class AssetStore {
  /** @param {(p:number)=>void} onProgress */
  async load(onProgress = () => {}) {
    // máy chủ nén file thì không biết trước dung lượng: dùng cỡ file gần đúng
    const images = Promise.all(Object.entries(IMAGES).map(async ([path, url]) => {
      const t = await new THREE.TextureLoader().loadAsync(url);
      t.flipY = false; t.anisotropy = 8;
      if (!path.endsWith('_n.webp')) t.colorSpace = THREE.SRGBColorSpace;
      return [path.split('/').pop().replace('.webp', ''), t];
    }));
    const gltf = await new GLTFLoader().loadAsync(fighterUrl, (e) => onProgress(Math.min(1, e.loaded / (e.total || 4.7e6))));
    this.source = gltf.scene;
    this.clips = gltf.animations;
    this.tex = Object.fromEntries(await images);
    return this;
  }
}
