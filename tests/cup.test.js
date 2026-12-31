import { describe, it, expect } from 'vitest';
import { callOver, late, MAX, draw, open, over, sweep, table, walkover, win } from '../server/cup.js';

const seeded = (s) => () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32);
const cup = (n, fmt, seed = 1) => ({ fmt, p: Array.from({ length: n }, () => ({})), ms: draw(n, fmt, seeded(seed)) });
/** Đấu hết giải; `better(a, b)` = a thắng b. */
function play(c, better) {
  let steps = 0;
  while (!over(c.ms)) {
    const now = c.ms.map((_, i) => i).filter((i) => open(c.ms, i));
    expect(now.length).toBeGreaterThan(0); // không bao giờ kẹt
    const who = now.flatMap((i) => [c.ms[i].a, c.ms[i].b]);
    expect(new Set(who).size).toBe(who.length); // mỗi người một trận một lúc
    for (const i of now) { const { a, b } = c.ms[i]; win(c.ms, i, better(a, b) ? a : b, better(a, b) ? [2, 1] : [1, 2]); }
    sweep(c); steps++;
  }
  return steps;
}

describe('giải của nhóm bạn', () => {
  it('loại trực tiếp: 3–16 người đều ra một nhà vô địch, không ai gặp ghế trống hai lần', () => {
    for (let n = 3; n <= MAX.ko; n++) for (let seed = 1; seed < 6; seed++) {
      const c = cup(n, 'ko', seed);
      expect(c.ms.filter((m) => !m.r).flatMap((m) => [m.a, m.b]).filter((x) => x !== null).sort((x, y) => x - y)).toEqual([...Array(n).keys()]);
      expect(play(c, (a, b) => a < b)).toBeLessThanOrEqual(4);
      const t = table(c);
      expect([t[0].i, t[0].n, t[1].n, t[2].n]).toEqual([0, 1, 2, 3]);
      expect(t.reduce((s, r) => s + r.w, 0)).toBe(n - 1); // vào thẳng thì không tính là thắng
      expect(t.every((r) => r.n)).toBe(true);
    }
  });
  it('vòng tròn: ai cũng gặp nhau đúng một lần, xếp theo điểm', () => {
    for (let n = 3; n <= MAX.league; n++) {
      const c = cup(n, 'league', n), pairs = c.ms.map((m) => [m.a, m.b].sort().join());
      expect([pairs.length, new Set(pairs).size]).toEqual([(n * (n - 1)) / 2, (n * (n - 1)) / 2]);
      expect(play(c, (a, b) => a < b)).toBeLessThanOrEqual(n + (n % 2));
      expect(table(c).map((r) => [r.i, r.n, r.pts])).toEqual(Array.from({ length: n }, (_, i) => [i, i + 1, (n - 1 - i) * 3]));
    }
  });
  it('vòng tròn bằng điểm thì xét đối đầu trước hiệu số hiệp', () => {
    const c = { fmt: 'league', p: [{}, {}, {}, {}], ms: [] }, add = (a, b, w, s) => c.ms.push({ r: 0, a, b, w, s });
    add(0, 1, 0, [2, 1]); add(0, 2, 2, [0, 2]); add(1, 2, 1, [2, 0]); add(0, 3, 0, [2, 1]); add(1, 3, 1, [2, 0]); add(2, 3, 3, [0, 2]);
    expect(table(c).slice(0, 2).map((r) => [r.i, r.pts, r.d])).toEqual([[0, 6, 0], [1, 6, 3]]);
  });
  it('rời giải giữa chừng: đối thủ đi tiếp, giải vẫn kết thúc; rời hết thì vẫn xong', () => {
    for (const fmt of ['ko', 'league']) {
      const c = cup(5, fmt); c.p[0].out = true; sweep(c); play(c, (a, b) => a < b);
      const t = table(c);
      expect(t[0].i).toBe(1); expect(t.find((r) => r.i === 0).w).toBe(0);
      const d = cup(6, fmt); d.p.forEach((p) => { p.out = true; }); sweep(d); expect(over(d.ms)).toBe(true); table(d);
    }
  });
  it('gọi tên không ra: ai có mặt thì thắng; cả hai vắng thì vòng tròn không ai có điểm', () => {
    const c = cup(4, 'league'), k = cup(4, 'ko');
    walkover(c, 0, false, true); expect([c.ms[0].w, c.ms[0].s]).toEqual([c.ms[0].b, [0, 2]]);
    walkover(c, 1, false, false); expect(c.ms[1].w).toBe(-1); expect(table(c).reduce((s, r) => s + r.pts, 0)).toBe(3);
    walkover(k, 0, false, false); expect(k.ms[2].a).toBe(k.ms[0].a);
  });
  it('hết giờ: đã sẵn sàng mà rớt mạng chỉ thua người vừa sẵn sàng vừa có mặt', () => {
    const wins = (ra, rb, inA, inB) => { const c = cup(4, 'ko'), m = Object.assign(c.ms[0], { ra, rb }); callOver(c, 0, inA, inB); return m.w === m.a ? 'a' : 'b'; };
    expect([wins(true, true, false, true), wins(true, true, true, false), wins(false, true, true, false), wins(false, true, true, true)]).toEqual(['b', 'a', 'b', 'b']);
  });
  it('bán kết, chung kết đấu trên sàn tím; vòng tròn thì không có trận nào như vậy', () => {
    const n = (k, fmt) => { const c = cup(k, fmt); return c.ms.filter((m) => late(c, m)).length; };
    expect([n(16, 'ko'), n(8, 'ko'), n(4, 'ko'), n(5, 'league')]).toEqual([3, 3, 3, 0]);
  });
});
