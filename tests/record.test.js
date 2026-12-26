import { describe as group, it, expect } from 'vitest';
import { CALENDAR, newCareer, enter, played, bout, finish, need, eventNow, migrate } from '../src/career/career.js';
import { stats, foes, tally, scores, medal, jot } from '../src/career/record.js';

const seeded = (s) => () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32);
function season(C, rng, win) {
  const y = C.year;
  while (C.year === y) { if (need(C, eventNow(C).id)[0]) { enter(C, rng); for (let b; (b = bout(C));) { const w = win(b); played(C, w, w ? [2, 0] : [1, 2], rng, w ? '12–3 9–4' : '5–7 8–2 1–9'); } } finish(C, rng); }
}

group('Hồ sơ', () => {
  it('giải nào dự cũng vào sổ, kèm nhánh đấu và điểm từng hiệp của mình', () => {
    const rng = seeded(1), C = newCareer('VN', 'GL', rng);
    season(C, rng, (b) => b.k !== 'f');
    expect(CALENDAR[12]).toBe('qual'); // medal() dựa vào vị trí này
    for (const e of C.log) { expect(e.cup.id).toBe(CALENDAR[e.i]); expect(e.b.length).toBeGreaterThan(0); expect(e.b.at(-1)[2]).toBe(e.i === 12); }
    expect(C.log[0].b.at(-1).slice(2)).toEqual([false, '1–2', '5–7 8–2 1–9']);
    expect(C.log.filter((e) => medal(e)).length).toBe(C.medals.reduce((a, b) => a + b));
  });
  it('thống kê cộng đúng, đối thủ gặp nhiều đứng trước', () => {
    const rng = seeded(3), C = newCareer('VN', 'GL', rng);
    season(C, rng, () => true); season(C, rng, (b) => b.k !== 'f');
    const s = stats(C), f = foes(C), n = C.log.flatMap((e) => e.b).length;
    expect([s.n, s.cups, s.years.map((y) => y.y)]).toEqual([n, C.log.length, [2, 1]]);
    expect(s.years.reduce((a, y) => a + y.w, 0)).toBe(s.w);
    expect(s.streak).toBeGreaterThanOrEqual(C.log.filter((e) => e.y === 1).flatMap((e) => e.b).length);
    expect(f.reduce((a, x) => a + x.w + x.l, 0)).toBe(n);
    expect(f[0].w + f[0].l).toBeGreaterThanOrEqual(f.at(-1).w + f.at(-1).l);
  });
  it('bản lưu không phình mãi: giữ 42 nhánh đấu, 60 cảnh, còn thống kê thì đủ', () => {
    const rng = seeded(5), C = newCareer('VN', 'GL', rng);
    for (let i = 0; i < 6; i++) season(C, rng, () => true);
    expect(C.log.filter((e) => e.cup).length).toBe(42); expect(C.log.at(-1).cup).toBeTruthy(); expect(C.log[0].b.length).toBeGreaterThan(0);
    for (let i = 0; i < 80; i++) jot(C, 'camp', [['me', 'A', 'b']]);
    expect(C.tale.length).toBe(60);
    expect(JSON.stringify(C).length).toBeLessThan(250_000);
  });
  it('bản lưu cũ: còn hạng của mùa này, không có nhánh đấu', () => {
    const C = newCareer('VN', 'GL', seeded(2)); delete C.log; C.hist = [1, 0, 5];
    expect(migrate(C).log.map((e) => [e.i, e.p, e.cup])).toEqual([[0, 1, undefined], [2, 5, undefined]]);
    expect(stats(C)).toMatchObject({ n: 0, cups: 2, best: 0 });
  });
  it('số đòn của mình luôn vào cột chung dù mặc giáp nào', () => {
    const t = (attacks) => ({ attacks, hits: 1, n: { spin: 0, head: 1, body: 0, punch: 0 } }), r = [{ scores: { chung: 3, hong: 9 }, gamjeom: { chung: 0, hong: 2 }, tech: { chung: t(5), hong: t(8) } }], C = {};
    tally(C, r, 'hong'); tally(C, r, 'chung');
    expect([C.tech.chung.attacks, C.tech.hong.attacks, C.tech.gj]).toEqual([13, 13, { chung: 2, hong: 2 }]);
    expect(scores(r, 'hong')).toBe('9–3');
  });
});
