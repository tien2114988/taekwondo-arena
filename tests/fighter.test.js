import { describe, it, expect } from 'vitest';
import { Fighter } from '../src/fighters/fighter.js';
import { STANCE, BLOCK } from '../src/fighters/poses.js';

describe('chuyển động tác', () => {
  /** Chỉ phần dáng, không cần mô hình 3D. */
  const body = () => { const f = Object.create(Fighter.prototype); Object.assign(f, { state: 'idle', hits: 0, attackNo: 0, fx: 1, fz: 0, mirHome: false, feet: { reset() {} } }); f.rest(0, 0); return f; };
  it('vừa về thế thủ là vẽ được ngay, kể cả khi không đổi động tác', () => {
    const f = body();
    for (let i = 0; i < 5; i++) f.blend(STANCE.slice(), 1 / 60);
    f.pose.forEach((v, i) => expect(v).toBeCloseTo(STANCE[i], 6));
  });
  it('dáng đích nhảy phắt thì người đuổi theo dần rồi tới đúng chỗ', () => {
    const gap = STANCE.map((v, i) => Math.abs(BLOCK[i] - v)), top = gap.indexOf(Math.max(...gap)), f = body(), at = () => f.pose[top]; // khớp lệch nhiều nhất
    f.blend(STANCE.slice(), 1 / 60); f.blend(STANCE.slice(), 1 / 60);
    const from = at(), whole = gap[top];
    f.blend(BLOCK.slice(), 1 / 60);
    expect(Math.abs(at() - from)).toBeLessThan(whole * 0.35 + 1e-9);
    for (let i = 0; i < 60; i++) f.blend(BLOCK.slice(), 1 / 60);
    f.pose.forEach((v, i) => expect(v).toBeCloseTo(BLOCK[i], 2));
  });
});
