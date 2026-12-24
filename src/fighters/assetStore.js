import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
// tên file sau build có mã băm: bộ nhớ đệm của bản cũ không thể trả nhầm file cũ cho code mới
import fighterUrl from '../assets/fighter.glb?url';

const urls = (g) => Object.fromEntries(Object.entries(g).map(([p, u]) => [p.split('/').pop().split('.')[0], u]));
const IMAGES = urls(import.meta.glob('../assets/*.webp', { query: '?url', import: 'default', eager: true }));
const HEADS = urls(import.meta.glob('../assets/head_*.glb', { query: '?url', import: 'default', eager: true }));
const EXTRA = new RegExp(`^(${Object.keys(HEADS).map((k) => k.slice(5)).join('|')})_`); // ảnh của mặt chưa cần tới
const image = async (name) => {
  const t = await new THREE.TextureLoader().loadAsync(IMAGES[name]);
  t.flipY = false; t.anisotropy = 8;
  if (!name.endsWith('_n')) t.colorSpace = THREE.SRGBColorSpace;
  return t;
};

/** Nạp GLB và ảnh bề mặt của nhân vật: võ sĩ và trọng tài dùng chung một bộ xương. */
export class AssetStore {
  /** @param {(p:number)=>void} onProgress */
  async load(onProgress = () => {}) {
    // máy chủ nén file thì không biết trước dung lượng: dùng cỡ file gần đúng
    const images = Promise.all(Object.keys(IMAGES).filter((n) => !EXTRA.test(n)).map(async (n) => [n, await image(n)]));
    const gltf = await new GLTFLoader().loadAsync(fighterUrl, (e) => onProgress(Math.min(1, e.loaded / (e.total || 4.7e6))));
    this.source = gltf.scene;
    this.clips = gltf.animations;
    this.tex = Object.fromEntries(await images);
    this.heads = {};
    return this;
  }
  /** Lưới đầu, tay, tóc của một gương mặt; mặt không có sẵn thì tải lúc cần, tải hỏng thì lần sau thử lại. */
  head(who) {
    return (this.heads[who] ??= (async () => {
      if (!HEADS['head_' + who]) return this.source;
      const [g, skin, hair] = await Promise.all([new GLTFLoader().loadAsync(HEADS['head_' + who]), image(who + '_skin'), image(who + '_hair')]);
      this.tex[who + '_skin'] = skin; this.tex[who + '_hair'] = hair;
      return g.scene;
    })().catch((e) => { delete this.heads[who]; throw e; }));
  }
}
