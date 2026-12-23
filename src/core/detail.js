/** Ảnh lặp nhỏ cho chi tiết bề mặt nhìn gần (sớ vải, lỗ chân lông), sinh lúc tải nên khỏi tốn thêm file. */
import * as THREE from 'three';

const N = 256;
/** Từ độ cao h(x, y) (lặp lại theo cạnh N) ra ảnh hướng bề mặt có mipmap: nhìn xa tự phẳng dần. */
function relief(h, depth) {
  const H = new Float32Array(N * N), px = new Uint8Array(N * N * 4), at = (x, y) => H[((y + N) % N) * N + ((x + N) % N)];
  for (let i = 0; i < N * N; i++) H[i] = h(i % N, Math.floor(i / N));
  for (let i = 0; i < N * N; i++) {
    const x = i % N, y = Math.floor(i / N), a = (at(x - 1, y) - at(x + 1, y)) * depth, b = (at(x, y - 1) - at(x, y + 1)) * depth, l = Math.hypot(a, b, 1);
    px.set([(a / l * 0.5 + 0.5) * 255, (b / l * 0.5 + 0.5) * 255, (0.5 / l + 0.5) * 255, H[i] * 255], i * 4);
  }
  const t = new THREE.DataTexture(px, N, N);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

/** Vải võ phục thi đấu: ô quả trám nổi. */
export const weave = relief((x, y) => {
  const k = (Math.PI * 2 * 16) / N, u = Math.abs(Math.sin(((x + y) * k) / 2)), v = Math.abs(Math.sin(((x - y) * k) / 2));
  return Math.min(1, Math.min(u, v) * 1.5) * 0.8 + 0.2 * Math.abs(Math.sin(x * k * 2) * Math.sin(y * k * 2));
}, 1.6);

/** Da: ô lưới Voronoi, rãnh giữa các ô là nếp da, giữa ô hơi gồ. */
export const pores = (() => {
  const C = 26, r = (i, j, k) => { const s = Math.sin(((i + C) % C) * 127.1 + ((j + C) % C) * 311.7 + k * 74.7) * 43758.5453; return s - Math.floor(s); };
  return relief((x, y) => {
    const u = (x / N) * C, v = (y / N) * C, i = Math.floor(u), j = Math.floor(v);
    let a = 9, b = 9;
    for (let p = -1; p <= 1; p++) for (let q = -1; q <= 1; q++) { const d = Math.hypot(i + p + r(i + p, j + q, 0) - u, j + q + r(i + p, j + q, 1) - v); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
    return Math.min(1, (b - a) * 2.2);
  }, 1.1);
})();
