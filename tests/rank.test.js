import { describe as group, it, expect } from 'vitest';
import { START, FLOOR } from '../server/rules.js';
import { RANKED, rankFor, moved } from '../src/net/rank.js';

group('Bậc hạng online', () => {
  it('người mới ở Bạc III; mỗi nấc 40 điểm, nấc liền nhau không hở', () => {
    expect(rankFor(START)).toMatchObject({ t: 1, n: 1, name: 'Bạc III', from: 1000, next: 1040 });
    for (let p = FLOOR; p < 1700; p++) { const r = rankFor(p); expect(p).toBeGreaterThanOrEqual(r.from); if (r.next) expect(p).toBeLessThan(r.next); if (r.next === p + 1) expect(rankFor(p + 1).name).not.toBe(r.name); }
    expect(rankFor(999).name).toBe('Đồng I'); expect(rankFor(FLOOR)).toMatchObject({ t: 0, n: 1 }); expect(rankFor(1480)).toMatchObject({ t: 5, n: 0, next: 0 });
    expect(RANKED).toHaveLength(6);
  });
  it('báo lên hạng, xuống hạng khi đổi nấc', () => { expect([moved(1030, 1046), moved(1000, 990), moved(1000, 1016), moved(1470, 1486), moved(1486, 1470), moved(300, 290)]).toEqual([1, -1, 0, 1, -1, 0]); });
});
