import { describe as group, it, expect } from 'vitest';
import { NATIONS, UNITS, CALENDAR, award, newCareer, migrate, table, who, entrants, enter, played, bout, finish, need, eventNow, draw, places, rankOf, points, strength, levelOf, LATE, ranking, season, lands } from '../src/career/career.js';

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
    const rng = seeded(1), C = newCareer('VN', 'GL', rng);
    expect(rankOf(C)).toBeGreaterThan(32);
    const log = play(C, rng, CALENDAR.length, () => true);
    expect(log[0]).toMatchObject({ name: 'Đại hội toàn quốc', place: 1 });
    expect(log.every((l) => l.ok || l.id === 'qual')).toBe(true); // top 5 rồi thì khỏi đánh vòng loại Olympic
    expect(log.find((l) => l.id === 'oly')).toMatchObject({ place: 1, pts: 200 });
    expect(rankOf(C)).toBe(1);
    expect(C.year).toBe(2);
  });

  it('thua hết thì không có điểm ở G-1 và không đủ điều kiện dự giải lớn', () => {
    const rng = seeded(2), C = newCareer('LA', '', rng), log = play(C, rng, CALENDAR.length, () => false);
    expect(log.filter((l) => l.ok).map((l) => l.id)).toEqual(['nat', 'open1']);
    expect(points(C)).toBe(0);
  });

  it('Olympic: 16 người, thua vòng đầu vẫn được đấu vớt và lấy đồng nếu người thắng mình vào chung kết', () => {
    let bronze = 0;
    for (let s = 1; s <= 60 && !bronze; s++) {
      const rng = seeded(s), C = newCareer('VN', 'GL', rng);
      play(C, rng, CALENDAR.length - 1, () => true);
      expect(eventNow(C).id).toBe('oly');
      const [r] = play(C, rng, 1, (f, id, k) => k !== 'r16');
      expect([3, 11]).toContain(r.place);
      expect(r.podium).toHaveLength(4);
      if (r.place === 3) { expect(r.pts).toBe(72); bronze++; }
    }
    expect(bronze).toBe(1);
  });

  it('mọi nước đều đánh trọn ba mùa được, điểm và hạng luôn hợp lệ', () => {
    for (const [i, c] of Object.keys(NATIONS).entries()) {
      const rng = seeded(i + 1), C = newCareer(c, c === 'VN' ? 'LCH' : '', rng);
      play(C, rng, CALENDAR.length * 3, (f) => rng() < 1 / (1 + 10 ** ((strength(C, f) - 1500) / 400)));
      expect(ranking(C).every((r) => r.pts >= 0 && r.pts < 1000)).toBe(true);
      expect(JSON.parse(JSON.stringify(C))).toEqual(C);
    }
  });

  it('đường lên Olympic đi qua Đại hội toàn quốc, SEA Games, ASIAD; giải mở rộng đủ 32 nước', () => {
    const C = newCareer('VN', 'GL', seeded(7)), names = season(C).map((e) => e.name), i = (n) => names.indexOf(n);
    expect(names[0]).toBe('Đại hội toàn quốc'); expect(names.at(-1)).toBe('Olympic');
    expect(i('SEA Games')).toBeGreaterThan(0); expect(i('ASIAD')).toBeGreaterThan(i('SEA Games'));
    expect(['open1', 'region', 'open2', 'cont', 'games', 'gp1', 'oly'].map((id) => new Set(entrants(C, id)).size)).toEqual([32, 11, 32, 32, 16, 32, 16]);
    expect([lands(C, 'games'), lands(C, 'oly'), lands(C, 'open1')]).toEqual([35, 60, 0]);
  });

  it('sức mạnh các đoàn xếp đúng thứ tự bảng huy chương, 7 đoàn không dự là yếu nhất', () => {
    const str = Object.values(UNITS).map((u) => u.str), out = Object.values(UNITS).filter((u) => u.str === Math.min(...str)).map((u) => u.code);
    expect(str).toEqual([...str].sort((a, b) => b - a));
    expect(out).toEqual(['BN', 'CB', 'ĐB', 'HT', 'NB', 'QT', 'TQ']);
  });

  it('Đại hội toàn quốc: đủ 34 tỉnh thành và 2 ngành, 8 đoàn cuối đấu vòng loại lấy 4 chỗ', () => {
    for (const unit of ['HCM', 'TQ']) {
      const C = newCareer('VN', unit, seeded(3)); enter(C, seeded(4));
      const cup = C.cup, all = [...cup.stages[0].ms, ...cup.main].flatMap((m) => [m.a, m.b]).filter((c) => c[0] !== '?');
      expect(entrants(C, 'nat')).toHaveLength(36);
      expect(new Set(all.map((c) => who(C, c, 'nat').team))).toEqual(new Set(Object.values(UNITS).map((u) => u.name)));
      expect(new Set(all.map((c) => who(C, c, 'nat').name)).size).toBe(36);
      expect(bout(C).k).toBe(unit === 'HCM' ? 'r32' : 'pre');
      played(C, false, [0, 2], seeded(5));
      expect(finish(C, seeded(6)).place).toBe(unit === 'HCM' ? 17 : 33);
      C.year = 2; expect(entrants(C, 'nat').map((c) => who(C, c, 'nat').crest)).toEqual(expect.arrayContaining(['HCM', 'HN', 'DNG', 'GL']));
    }
  });

  it('ASIAD lấy người vào tứ kết châu Á; Chung kết Grand Prix lấy người vào chung kết ba chặng; nhất Grand Slam có vé Olympic', () => {
    const rng = seeded(9), C = newCareer('TH', '', rng), until = (id) => { while (eventNow(C).id !== id) play(C, rng, 1, () => false); };
    const inCup = () => new Set(C.cup.stages[0].ms.flatMap((m) => [m.a, m.b]));
    until('games'); C.qf.push('TH'); const qf = C.qf.filter((c) => NATIONS[c].cont === 'as'); enter(C, rng);
    for (const c of qf) expect(inCup()).toContain(c);
    until('final'); C.gpf.push('TH'); enter(C, rng);
    for (const c of C.gpf) expect(inCup()).toContain(c);
    until('qual'); const top = table(C, 'slam')[0].c; play(C, rng, 1, () => false);
    expect(C.quota).toContain(top);
    expect(new Set(C.quota).size).toBe(15);
  });

  it('bản lưu cũ vẫn chơi tiếp được, giữ điểm và huy chương', () => {
    const C = migrate({ v: 2, me: 'VN', unit: 'HN', seed: 7, year: 2, i: 8, pts: { VN: [12, 30] }, str: { VN: 1250 }, slam: {}, nat: 1, quota: [], cup: { id: 'world', stages: [] }, medals: [1, 0, 0] }, seeded(1));
    expect([points(C), C.medals[0], eventNow(C).id, C.unit, C.cup]).toEqual([27, 1, 'nat', 'HN', null]);
    expect(migrate({ ...C, v: 1, unit: undefined }).unit).toBe('');
    play(C, seeded(2), 30, () => true);
    expect(C.year).toBeGreaterThan(3);
  });

  it('đối thủ mạnh dần theo giải và theo vòng; chung kết giải nhỏ căng hơn vòng ngoài giải lớn', () => {
    const C = newCareer('VN', '', seeded(4)), at = (id, k) => { C.cup = { id }; return levelOf(C, k, 'TH'); };
    for (const id of CALENDAR) { const l = ['r16', 'qf', 'sf', 'f'].map((k) => at(id, k)); expect([...l].sort((a, b) => a - b)).toEqual(l); }
    expect(at('nat', 'r16')).toBeLessThan(at('region', 'r16')); expect(at('region', 'r16')).toBeLessThan(at('games', 'r16')); expect(at('games', 'r16')).toBeLessThan(at('oly', 'r16'));
    expect(at('nat', 'f')).toBeGreaterThan(at('games', 'r16')); expect(at('region', 'f')).toBeGreaterThan(at('gp1', 'r16'));
    expect(LATE).toEqual(['sf', 'br', 'f']);
  });
});
