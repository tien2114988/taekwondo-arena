import { describe, it, expect } from 'vitest';
import {
  OCTAGON,
  insideOctagon,
  distanceToBorder,
  spheresOverlap,
  separate,
  dist2D,
  sqDist,
} from '../src/combat/geometry.js';

describe('bát giác WT 8x8', () => {
  it('tâm sân nằm trong', () => {
    expect(insideOctagon(0, 0)).toBe(true);
  });

  it('gần mép thẳng còn trong, vượt ra là ngoài', () => {
    expect(insideOctagon(3.9, 0)).toBe(true);
    expect(insideOctagon(4.1, 0)).toBe(false);
    expect(insideOctagon(0, -3.9)).toBe(true);
    expect(insideOctagon(0, -4.1)).toBe(false);
  });

  it('cắt góc chéo: trong góc vẫn tính, ngoài góc thì không', () => {
    // |x|+|z| <= 2*4 - cut ≈ 5.657
    expect(insideOctagon(3.9, 1.6)).toBe(true);
    expect(insideOctagon(3.5, 3.5)).toBe(false);
  });

  it('inset thu vạch cảnh giới vào trong', () => {
    expect(insideOctagon(3.9, 0, 0.18)).toBe(false);
    expect(insideOctagon(3.5, 0, 0.18)).toBe(true);
  });

  it('8 đỉnh bát giác đúng hình dạng', () => {
    expect(OCTAGON.points).toHaveLength(8);
    expect(OCTAGON.half).toBe(4);
    for (const p of OCTAGON.points) {
      expect(Math.abs(p.x)).toBeLessThanOrEqual(4.0001);
      expect(Math.abs(p.z)).toBeLessThanOrEqual(4.0001);
    }
  });
});

describe('distanceToBorder', () => {
  it('tâm sân cách biên 4m', () => {
    expect(distanceToBorder(0, 0)).toBeCloseTo(4, 5);
  });

  it('gần mép thì nhỏ dần, ra ngoài thì âm', () => {
    expect(distanceToBorder(3, 0)).toBeCloseTo(1, 5);
    expect(distanceToBorder(4.5, 0)).toBeCloseTo(-0.5, 5);
  });
});

describe('hình cầu va chạm', () => {
  it('hai cầu giao nhau', () => {
    const a = { x: 0, y: 0, z: 0, r: 0.3 };
    const b = { x: 0.4, y: 0, z: 0, r: 0.3 };
    expect(spheresOverlap(a, b)).toBe(true);
  });

  it('hai cầu tách nhau', () => {
    const a = { x: 0, y: 0, z: 0, r: 0.3 };
    const b = { x: 1, y: 0, z: 0, r: 0.3 };
    expect(spheresOverlap(a, b)).toBe(false);
  });

  it('khoảng cách bình phương', () => {
    expect(sqDist({ x: 0, y: 0, z: 0 }, { x: 3, y: 4, z: 0 })).toBe(25);
    expect(dist2D(0, 0, 3, 4)).toBe(5);
  });
});

describe('separate — không cho võ sĩ chồng lên nhau', () => {
  it('đẩy ra khi quá gần', () => {
    const r = separate(0, 0, 0.2, 0, 0.85);
    expect(r).not.toBeNull();
    const d = Math.hypot(r.x2 - r.x, r.z2 - r.z);
    expect(d).toBeCloseTo(0.85, 5);
    // giữ nguyên tâm của cặp võ sĩ
    expect(r.x + r.x2).toBeCloseTo(0.2, 5);
  });

  it('không làm gì khi đã đủ khoảng cách', () => {
    expect(separate(0, 0, 3, 0, 0.85)).toBeNull();
  });

  it('2 điểm trùng nhau vẫn tách được', () => {
    const r = separate(1, 1, 1, 1, 0.85);
    expect(r).not.toBeNull();
    expect(Math.hypot(r.x2 - r.x, r.z2 - r.z)).toBeCloseTo(0.85, 5);
  });
});
