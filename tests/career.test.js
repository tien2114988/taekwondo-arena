import { describe as group, it, expect } from 'vitest';
import { NATIONS, YEARS, award, newCareer, enter, played, bout, finish, need, eventNow, draw, places, rankOf, points, strength, ranking } from '../src/career/career.js';

const seeded = (s) => () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32);
/** Đánh `n` giải; `win(foe)` quyết định thắng thua. */
function play(C, rng, n, win) {
  const log = [];
  for (let e = 0; e < n; e++) {
    const { id } = eventNow(C), ok = need(C, id)[0];
    if (ok) { enter(C, rng); for (let b; (b = bout(C));) { const w = win(b.foe, id, b.k); played(C, w, w ? [2, 0] : [1, 2], rng); } }
    log.push({ ...finish(C, rng), ok });
  }
  return log;
}

group('Giải đấu', () => {
  it('điểm theo hạng đúng bảng của WT', () => {
    expect([1, 2, 3, 5, 9, 17].map((p) => award(1, p))).toEqual([10, 6, 3.6, 2.16, 1.51, 1.06]);
    expect([1, 2, 3, 5, 9, 17].map((p) => award(14, p))).toEqual([140, 84, 50.4, 30.24, 21.17, 14.82]);
    expect([1, 2, 3, 5, 7, 9, 11].map((p) => award(20, p))).toEqual([200, 120, 72, 43.2, 30.24, 21.17, 14.82]);
  });

  it('bốc thăm: đủ người, hạt giống 1 và 2 khác nhánh, thiếu người thì hạt giống cao được miễn', () => {
    const codes = Object.keys(NATIONS).slice(0, 11), cup = draw('region', codes, seeded(5)), ms = cup.stages[0].ms, half = (c) => ms.findIndex((m) => m.a === c || m.b === c) >> 2;
    expect(ms.flatMap((m) => [m.a, m.b]).filter(Boolean).sort()).toEqual([...codes].sort());
    expect(half(codes[0])).not.toBe(half(codes[1]));
    expect(ms.filter((m) => m.w).map((m) => m.w).sort()).toEqual(codes.slice(0, 5).sort());
  });

  it('thắng hết: đi từ giải quốc gia tới huy chương vàng Olympic', () => {
    const rng = seeded(1), C = newCareer('VN', rng);
    expect(rankOf(C)).toBeGreaterThan(40);
    const log = play(C, rng, YEARS.flat().length, () => true);
    expect(log.find((l) => l.id === 'oly')).toMatchObject({ place: 1, pts: 200 });
    expect(rankOf(C)).toBe(1);
    expect(C.year).toBe(5);
  });

  it('thua hết thì không có điểm ở G-1 và không đủ điều kiện dự giải lớn', () => {
    const rng = seeded(2), C = newCareer('LA', rng), log = play(C, rng, YEARS.flat().length, () => false);
    expect(log.filter((l) => l.ok).map((l) => l.id)).toEqual(['nat', 'open1', 'nat', 'nat', 'nat']);
    expect(points(C)).toBe(0);
  });

  it('Olympic: 16 người, thua vòng đầu vẫn được đấu vớt và lấy đồng nếu người thắng mình vào chung kết', () => {
    let bronze = 0;
    for (let s = 1; s <= 60 && !bronze; s++) {
      const rng = seeded(s), C = newCareer('VN', rng);
      play(C, rng, 18, () => true);
      expect(eventNow(C).id).toBe('oly');
      const [r] = play(C, rng, 1, (f, id, k) => k !== 'r16');
      expect([3, 11]).toContain(r.place);
      expect(r.podium).toHaveLength(4);
      if (r.place === 3) { expect(r.pts).toBe(72); bronze++; }
    }
    expect(bronze).toBe(1);
  });

  it('mọi nước đều đánh trọn hai kỳ Olympic được, điểm và hạng luôn hợp lệ', () => {
    for (const [i, c] of Object.keys(NATIONS).entries()) {
      const rng = seeded(i + 1), C = newCareer(c, rng);
      play(C, rng, YEARS.flat().length * 2, (f) => rng() < 1 / (1 + 10 ** ((strength(C, f) - 1500) / 400)));
      expect(ranking(C).every((r) => r.pts >= 0 && r.pts < 700)).toBe(true);
      expect(JSON.parse(JSON.stringify(C))).toEqual(C);
    }
  });
});
