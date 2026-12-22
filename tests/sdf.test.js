import { describe, it, expect } from 'vitest';
import { polygonize, sph, sub, cross, dot } from '../scripts/sdf.mjs';

describe('surface nets', () => {
  const m = polygonize(sph([0, 0, 0], 1), [[-1.3, -1.3, -1.3], [1.3, 1.3, 1.3]], 0.15);
  it('đỉnh nằm trên mặt cầu, lưới kín', () => {
    for (const p of m.v) expect(Math.hypot(...p)).toBeCloseTo(1, 2);
    const edges = new Map();
    for (const f of m.f) for (let i = 0; i < 3; i++) { const k = [f[i], f[(i + 1) % 3]].sort((a, b) => a - b).join(); edges.set(k, (edges.get(k) || 0) + 1); }
    expect([...edges.values()].every((n) => n === 2)).toBe(true);
  });
  it('mặt quay ra ngoài', () => {
    for (const [a, b, c] of m.f) expect(dot(cross(sub(m.v[b], m.v[a]), sub(m.v[c], m.v[a])), m.v[a])).toBeGreaterThan(0);
  });
});
