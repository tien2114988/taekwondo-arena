/**
 * Hình học sân đấu + va chạm — thuần, không phụ thuộc WebGL.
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

/** Độ dài véc tơ. Không dùng Math.hypot / ** trong lõi trận: mỗi trình duyệt làm tròn một kiểu, đấu online sẽ lệch nhau. */
export const len = (x, z) => Math.sqrt(x * x + z * z);

/* ---------------- Va chạm hình cầu ---------------- */

/** Hai hình cầu có giao nhau không. */
export function spheresOverlap(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const dz = (a.z || 0) - (b.z || 0);
  const rr = a.r + b.r;
  return dx * dx + dy * dy + dz * dz <= rr * rr;
}


/* ---------------- Vạch sàn ---------------- */
const D = Math.SQRT1_2, SIDES = [[1, 0], [D, D], [0, 1], [-D, D], [-1, 0], [-D, -D], [0, -1], [D, -D]];
/** Khoảng cách tới vạch ngoài: âm = còn trong sân, dương = đã ra ngoài. */
export const outBy = (x, z) => Math.max(...SIDES.map(([a, b]) => a * x + b * z)) - OCTAGON.half;
/** Đi từ (x, z) theo hướng đơn vị (dx, dz) thì bao xa sẽ chạm vạch (0 nếu đã ở ngoài). */
export function roomTo(x, z, dx, dz) {
  let t = Infinity;
  for (const [a, b] of SIDES) { const v = a * dx + b * dz; if (v > 1e-6) t = Math.min(t, (OCTAGON.half - a * x - b * z) / v); }
  return Math.max(0, t);
}
