import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';

/**
 * Nạp nhân vật + các clip animation từ Mixamo.
 * - `character.fbx` (With Skin) -> mô hình gốc
 * - `*.fbx` (Without Skin)      -> chỉ chứa skeleton + clip
 *
 * Mỗi clip bị cắt root motion trục X/Z để võ sĩ không bị trôi khỏi chỗ
 * trong lúc ra đòn (Mixamo bản này không có tùy chọn "In Place").
 */

const BASE = `${import.meta.env.BASE_URL}assets/animations/`;

/** Các clip DI CHUYỂN — giữ nguyên root motion vì game tự điều khiển khoảng cách. */
const LOCOMOTION = new Set(['step_forward', 'step_backward']);

/** Danh sách animation theo tên file (không đuôi). */
export const ANIM_FILES = [
  'fighting_idle',
  'roundhouse_kick',
  'front_kick',
  'mma_kick',
  'spinning_back_kick',
  'axe_kick',
  'jab',
  'body_block',
  'head_hit',
  'body_hit',
  'knocked_down',
  'getting_up',
  'step_forward',
  'step_backward',
  'victory',
  'defeated',
];

const loader = new FBXLoader();

function loadFBX(url) {
  return new Promise((resolve, reject) => {
    loader.load(url, resolve, undefined, (err) => reject(new Error(`Không nạp được ${url}: ${err?.message || err}`)));
  });
}

/** Cắt phần dịch chuyển X/Z của xương hông để clip "in place". */
function stripRootMotion(clip, keepRoot) {
  if (keepRoot) return clip;
  const tracks = [];
  for (const track of clip.tracks) {
    if (/\.position$/.test(track.name) && /hips|pelvis/i.test(track.name)) {
      const v = track.values;
      const out = new Float32Array(v.length);
      for (let i = 0; i < v.length; i += 3) {
        out[i] = 0;          // X
        out[i + 1] = v[i + 1]; // Y giữ nguyên (nảy người)
        out[i + 2] = 0;      // Z
      }
      track.values = out;
    }
    tracks.push(track);
  }
  clip.tracks = tracks;
  return clip;
}

/** Gộp prefix xương (Mixamo đặt tên "mixamorig:Hips" tùy file). */
function normalizeTrackNames(clip, boneNames) {
  const aliases = {};
  for (const n of boneNames) {
    const short = n.includes(':') ? n.split(':').pop() : n;
    aliases[short] = n;
    aliases[n] = n;
  }
  for (const track of clip.tracks) {
    const dot = track.name.lastIndexOf('.');
    const bonePath = track.name.slice(0, dot);
    const suffix = track.name.slice(dot);
    const short = bonePath.includes(':') ? bonePath.split(':').pop() : bonePath;
    const target = aliases[short] || aliases[bonePath] || bonePath;
    if (target !== bonePath) track.name = target + suffix;
  }
  return clip;
}

export class AssetStore {
  constructor() {
    this.source = null;        // Object3D gốc (dùng làm mẫu để clone)
    this.clips = new Map();    // tên animation -> AnimationClip
    this.boneNames = [];
    this.loaded = false;
  }

  /**
   * @param {(p:number,label:string)=>void} onProgress
   */
  async load(onProgress = () => {}) {
    const total = ANIM_FILES.length + 1;
    let done = 0;
    const tick = (label) => onProgress(++done / total, label);

    const character = await loadFBX(BASE + 'character.fbx');
    tick('Nhân vật');

    // mô hình Mixamo hay theo cm -> đưa về mét
    character.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(character);
    const height = box.max.y - box.min.y;
    if (height > 10) character.scale.setScalar(1 / 100);
    character.updateMatrixWorld(true);

    // tìm xương
    const boneNames = [];
    character.traverse((o) => {
      if (o.isBone) boneNames.push(o.name);
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
        o.frustumCulled = false;
      }
    });
    this.boneNames = boneNames;
    this.source = character;

    // nạp song song các clip
    const results = await Promise.all(
      ANIM_FILES.map(async (name) => {
        try {
          const fbx = await loadFBX(BASE + name + '.fbx');
          tick(name);
          const clip = fbx.animations?.[0];
          if (!clip) return [name, null];
          clip.name = name;
          normalizeTrackNames(clip, boneNames);
          stripRootMotion(clip, LOCOMOTION.has(name));
          return [name, clip];
        } catch (e) {
          console.warn('[assets]', e.message);
          tick(name);
          return [name, null];
        }
      })
    );

    for (const [name, clip] of results) if (clip) this.clips.set(name, clip);

    this.loaded = true;
    return this;
  }

  has(name) {
    return this.clips.has(name);
  }
}
