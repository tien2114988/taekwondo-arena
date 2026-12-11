/**
 * Hình học sân đấu + va chạm — hoàn toàn thuần, không phụ thuộc WebGL
 * để có thể unit-test bằng Vitest (node env).
 */

/** Bát giác đều nội tiếp ô 8x8m (cắt góc a = 8/(2+√2) ≈ 2.343m). */
export const OCTAGON = (() => {
  const half = 4;
  const a = (2 * half) / (2 + Math.SQRT2);
  const pts = [
    [half, half - a],
    [half - a, half],
    [-half + a, half],
    [-half, half - a],
    [-half, -half + a],
    [-half + a, -half],
    [half - a, -half],
    [half, -half + a],
  ];
  return { half, cut: a, points: pts.map(([x, z]) => ({ x, z })) };
})();

/**
 * Điểm có nằm trong bát giác không.
 * @param {number} x
 * @param {number} z
 * @param {number} inset khoảng cách thu vào trong (m) — dùng cho vạch cảnh giới
 */
export function insideOctagon(x, z, inset = 0) {
  const h = OCTAGON.half - inset;
  const a = OCTAGON.cut;
  if (Math.abs(x) > h || Math.abs(z) > h) return false;
  if (Math.abs(x) + Math.abs(z) > 2 * h - a) return false;
  return true;
}

/** Lấy điểm trên đường biên bát giác gần điểm (x,z) nhất + khoảng cách tới biên. */
export function distanceToBorder(x, z) {
  // khoảng cách tới 4 cạnh thẳng và 4 cạnh chéo
  const h = OCTAGON.half;
  const a = OCTAGON.cut;
  let d = Infinity;
  // các cạnh thẳng: |x| = h với |z| <= h-a ; |z| = h với |x| <= h-a
  if (Math.abs(z) <= h - a) d = Math.min(d, h - Math.abs(x));
  if (Math.abs(x) <= h - a) d = Math.min(d, h - Math.abs(z));
  // các cạnh chéo: x*sx + z*sz = 2h - a  (sx,sz = ±1)
  const s = 2 * h - a;
  for (const sx of [1, -1]) {
    for (const sz of [1, -1]) {
      const proj = (sx * x + sz * z) / Math.SQRT2;
      const lineDist = (s / Math.SQRT2) - proj;
      // chỉ tính khi projection nằm trong đoạn cạnh
      const along = (sx * x - sz * z) / Math.SQRT2;
      const lim = (h - a) / Math.SQRT2 * Math.SQRT2; // bán kính cạnh chéo
      if (Math.abs(along) <= (h - a) / Math.SQRT2 + 0.0001) d = Math.min(d, lineDist);
      void lim;
    }
  }
  return d;
}

/* ---------------- Va chạm hình cầu ---------------- */

export function sphere(x, y, z, r) {
  return { x, y, z, r };
}

/** Hai hình cầu có giao nhau không. */
export function spheresOverlap(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const dz = a.z - b.z;
  const rr = a.r + b.r;
  return dx * dx + dy * dy + dz * dz <= rr * rr;
}

/** Khoảng cách bình phương giữa tâm hai hình cầu. */
export function sqDist(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const dz = a.z - b.z;
  return dx * dx + dy * dy + dz * dz;
}

/**
 * Hai võ sĩ không được chồng lên nhau: đẩy ra nếu khoảng cách < minDist.
 * Hoạt động trên mặt phẳng XZ.
 * @returns {{x:number,z:number,x2:number,z2:number}|null}
 */
export function separate(x1, z1, x2, z2, minDist) {
  let dx = x2 - x1;
  let dz = z2 - z1;
  let d = Math.hypot(dx, dz);
  if (d >= minDist) return null;
  if (d < 1e-6) {
    // 2 điểm trùng nhau: tách thẳng sang 2 bên theo trục X
    const half = minDist / 2;
    return { x: x1 - half, z: z1, x2: x2 + half, z2: z2 };
  }
  const push = (minDist - d) / 2;
  const nx = dx / d;
  const nz = dz / d;
  return {
    x: x1 - nx * push,
    z: z1 - nz * push,
    x2: x2 + nx * push,
    z2: z2 + nz * push,
  };
}

/** Khoảng cách giữa hai điểm trên mặt phẳng XZ. */
export function dist2D(ax, az, bx, bz) {
  return Math.hypot(ax - bx, az - bz);
}
