import { describe, it, expect } from 'vitest';
import {
  defaultHurtboxes,
  hurtboxWorld,
  hitboxWorld,
  testHit,
  contactPoint,
} from '../src/combat/hitbox.js';
import { MOVES, BONES, isActiveFrame } from '../src/combat/moves.js';

describe('hurtbox mặc định', () => {
  it('gồm 1 đầu + 2 thân, đầu cao ~1.62m', () => {
    const hbs = defaultHurtboxes();
    expect(hbs).toHaveLength(3);
    expect(hbs[0].zone).toBe('head');
    expect(hbs[0].local.y).toBeCloseTo(1.62, 5);
    expect(hbs.filter((h) => h.zone === 'body')).toHaveLength(2);
  });

  it('cao hơn thì hurtbox cao hơn', () => {
    const a = defaultHurtboxes(1.8);
    const b = defaultHurtboxes(2.0);
    expect(b[0].local.y).toBeGreaterThan(a[0].local.y);
  });
});

describe('hurtboxWorld / hitboxWorld', () => {
  it('rot = 0 → giữ nguyên tọa độ', () => {
    const [head] = defaultHurtboxes();
    const w = hurtboxWorld(head, { x: 2, y: 0, z: -1, rot: 0 });
    expect(w.x).toBeCloseTo(2, 5);
    expect(w.y).toBeCloseTo(1.62, 5);
    expect(w.z).toBeCloseTo(-1 + 0.05, 5);
    expect(w.zone).toBe('head');
  });

  it('xoay 90° quanh Y làm lệch trục X/Z', () => {
    const [head] = defaultHurtboxes();
    const w = hurtboxWorld(head, { x: 0, y: 0, z: 0, rot: Math.PI / 2 });
    expect(w.x).toBeCloseTo(0.05, 5);
    expect(w.z).toBeCloseTo(0, 5);
  });

  it('offset hitbox cũng xoay theo hướng võ sĩ', () => {
    const bone = { x: 1, y: 1, z: 0 };
    const straight = hitboxWorld(bone, 0, [0.1, 0, 0], 0.2);
    expect(straight.x).toBeCloseTo(1.1, 5);
    const turned = hitboxWorld(bone, Math.PI / 2, [0.1, 0, 0], 0.2);
    expect(turned.x).toBeCloseTo(1, 5);
    expect(turned.z).toBeCloseTo(-0.1, 5);
    expect(turned.r).toBe(0.2);
  });
});

describe('testHit — ưu tiên đầu', () => {
  const hurt = defaultHurtboxes().map((hb) => hurtboxWorld(hb, { x: 0, y: 0, z: 0, rot: 0 }));

  it('trúng cả đầu và thân → tính là đầu', () => {
    const hb = { x: 0, y: 1.5, z: 0, r: 0.5 };
    expect(testHit(hb, hurt)).toEqual({ hit: true, zone: 'head' });
  });

  it('chỉ trúng thân → body', () => {
    const hb = { x: 0, y: 1.1, z: 0, r: 0.3 };
    expect(testHit(hb, hurt)).toEqual({ hit: true, zone: 'body' });
  });

  it('ngoài tầm → không trúng', () => {
    const hb = { x: 3, y: 1.2, z: 0, r: 0.26 };
    expect(testHit(hb, hurt).hit).toBe(false);
  });
});

describe('contactPoint', () => {
  it('lấy trung tâm vùng chạm', () => {
    const hurt = defaultHurtboxes().map((hb) => hurtboxWorld(hb, { x: 0, y: 0, z: 0, rot: 0 }));
    const hb = { x: 0, y: 1.4, z: 0.1, r: 0.3 };
    const c = contactPoint(hb, hurt);
    expect(c.y).toBeCloseTo((1.4 + 1.62) / 2, 5);
  });

  it('không trúng → trả về tâm hitbox', () => {
    const hurt = defaultHurtboxes().map((hb) => hurtboxWorld(hb, { x: 0, y: 0, z: 0, rot: 0 }));
    const hb = { x: 9, y: 1, z: 0, r: 0.2 };
    expect(contactPoint(hb, hurt)).toEqual({ x: 9, y: 1, z: 0 });
  });
});

describe('bảng đòn — dữ liệu hợp lệ', () => {
  const ids = ['jab', 'front_kick', 'roundhouse_body', 'roundhouse_head', 'axe_kick', 'spin_kick'];

  it('đủ 6 đòn tấn công + 1 đòn đỡ', () => {
    for (const id of ids) expect(MOVES[id], id).toBeTruthy();
    expect(MOVES.body_block.isBlock).toBe(true);
  });

  it('mỗi đòn có zone/animWindow/active/duration/range đúng kiểu', () => {
    for (const id of ids) {
      const m = MOVES[id];
      expect(['head', 'body']).toContain(m.zone);
      expect(m.animWindow[0]).toBeGreaterThanOrEqual(0);
      expect(m.animWindow[1]).toBeLessThanOrEqual(1);
      expect(m.animWindow[0]).toBeLessThan(m.animWindow[1]);
      expect(m.active[0]).toBeGreaterThanOrEqual(0);
      expect(m.active[1]).toBeLessThanOrEqual(1);
      expect(m.duration).toBeGreaterThan(0);
      expect(m.range).toBeGreaterThan(1);
      expect(m.radius).toBeGreaterThan(0);
      expect(typeof m.bone, id).toBe('string'); // có xương hitbox
    }
  });

  it('đấm không nhắm đầu (luật WT: đấm đầu không được điểm)', () => {
    expect(MOVES.jab.zone).toBe('body');
  });

  it('đòn xoay được đánh dấu spin', () => {
    expect(MOVES.spin_kick.spin).toBe(true);
    expect(MOVES.roundhouse_body.spin).toBe(false);
  });

  it('isActiveFrame theo khung hoạt động', () => {
    expect(isActiveFrame(MOVES.jab, 0.4)).toBe(true);
    expect(isActiveFrame(MOVES.jab, 0.9)).toBe(false);
    expect(isActiveFrame(MOVES.spin_kick, 0.48)).toBe(true);
    expect(isActiveFrame(MOVES.spin_kick, 0.2)).toBe(false);
  });
});
