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

/* ---------------- Va chạm hình cầu ---------------- */

/** Hai hình cầu có giao nhau không. */
export function spheresOverlap(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const dz = (a.z || 0) - (b.z || 0);
  const rr = a.r + b.r;
  return dx * dx + dy * dy + dz * dz <= rr * rr;
}

