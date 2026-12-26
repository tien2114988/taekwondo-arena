import { describe as group, it, expect } from 'vitest';
import { newCareer, eventNow, need, enter, played, bout, finish, rankOf, entrants, CALENDAR } from '../src/career/career.js';
import * as S from '../src/career/story.js';
import { LESSONS } from '../src/ai/training.js';

const seeded = (s) => () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32);
const names = { me: 'Tôi', home: 'Nhà', away: 'Ngoại' };
/** Chơi `n` giải, kể hết truyện ngay khi có. `win(foe, id)`, `trial`: có thắng trận đấu tuyển không. */
function play(C, rng, n, win, trial = true) {
  const log = [], tell = () => {
    for (let sc, k = 0; (sc = S.scene(C, names)); k++) {
      expect(k).toBeLessThan(12);
      expect(sc.lines.length).toBeGreaterThan(0);
      for (const l of sc.lines) expect([l.text].flat().join()).not.toMatch(/undefined|\{|%s/);
      log.push(sc.id);
      if (sc.id === 'start') S.pick(C, 1);
      if (sc.end === 'trial') S.tried(C, trial, 'tat'); else S.told(C);
    }
  };
  for (let e = 0; e < n; e++) {
    S.before(C); tell();
    const { id } = eventNow(C), ok = need(C, id)[0];
    log.push(ok ? id : '-' + id);
    if (ok) { enter(C, rng); for (let b; (b = bout(C));) { const w = win(b.foe, id); S.fought(C, b.foe, w, w ? '2–0' : '1–2', b.k, 'tuyt'); played(C, w, w ? [2, 0] : [1, 2], rng); tell(); } }
    const { away } = S.state(C), there = id === 'oly' && entrants(C, 'oly').includes(away);
    S.after(C, finish(C, rng), there); tell();
  }
  return log;
}

group('Cốt truyện', () => {
  it('thắng hết: đường thẳng, có vé, vô địch, không có đêm buồn nào', () => {
    const rng = seeded(1), C = newCareer('VN', 'GL', rng), log = play(C, rng, CALENDAR.length, () => true);
    expect(log.slice(0, 3)).toEqual(['start', 'nat', 'champ']);
    for (const id of ['unbeaten', 'partner', 'ten', 'ticket', 'eve', 'end']) expect(log).toContain(id);
    expect(log.some((x) => /^night|trial|far/.test(x))).toBe(false);
    expect(S.state(C).who).toBe(1);
  });

  it('thua hết: đường vòng, có đêm tập, gặp người không nhớ tên, vẫn có kết mùa', () => {
    const rng = seeded(2), C = newCareer('LA', '', rng), log = play(C, rng, CALENDAR.length, () => false);
    expect(log).toEqual(expect.arrayContaining(['start', 'far', 'night1', 'meet', 'end']));
    expect(log.indexOf('far')).toBeLessThan(log.indexOf('night1'));
    expect(log).not.toContain('night2'); // chưa vào tuyển thì kình địch chưa tập chung
    expect(new Set(log.filter((x) => x.startsWith('night'))).size).toBe(log.filter((x) => x.startsWith('night')).length);
  });

  it('đủ hạng mà thua thì đấu tuyển: thắng mới được dự Cúp khu vực', () => {
    for (const ok of [true, false]) {
      const rng = seeded(3), C = newCareer('VN', 'GL', rng);
      let n = 0;
      const log = play(C, rng, 3, (f, id) => id === 'nat' && ++n <= 3, ok); // GL thắng mấy trận đầu rồi thua
      expect(log).toContain('trial');
      expect(rankOf(C)).toBeGreaterThan(32);
      expect(log).toContain(ok ? 'region' : '-region');
      expect(log).toContain(ok ? 'trialwon' : 'triallost');
    }
  });

  it('chơi nhiều mùa, thắng thua lẫn lộn: không cảnh nào hỏng, bản lưu đọc lại được', () => {
    for (let k = 1; k <= 12; k++) {
      const rng = seeded(k), coin = seeded(k + 99);
      let C = newCareer(['VN', 'KR', 'BR', 'NG'][k % 4], k % 4 ? '' : 'HCM', rng);
      for (let y = 0; y < 3; y++) { play(C, rng, CALENDAR.length, () => coin() < 0.3 + 0.05 * k, coin() < 0.5); C = JSON.parse(JSON.stringify(C)); }
      expect(C.year).toBe(4);
    }
  });

  it('bản lưu cũ chưa có truyện: vào giữa mùa vẫn chơi được', () => {
    const rng = seeded(4), C = newCareer('VN', 'HN', rng);
    for (let i = 0; i < 5; i++) finish(C, rng);
    S.before(C);
    expect(S.scene(C, names)).toBe(null);
    expect(play(C, rng, 9, () => false)).toContain('end');
  });

  it('kình địch nhớ dần tên mình', () => {
    const rng = seeded(5), C = newCareer('VN', 'HN', rng);
    finish(C, rng); enter(C, rng);
    const said = [];
    for (const w of [false, false, true, true, true]) { said.push(S.taunt(C, 'KR', 'sf')); S.fought(C, 'KR', w, '2–1', 'sf', 'tat'); }
    expect(said).toEqual(['', 'Mình gặp nhau rồi thì phải?', 'À, cậu. Vẫn chưa lùi được à?', '{me}. Tôi đợi trận này từ Cúp Rồng Vàng.', '{me}. Tôi đợi trận này từ Cúp Rồng Vàng.']);
    expect(S.state(C).named).toBe(true);
  });

  it('thầy nhắc đúng chuyện vừa xảy ra, bài tập đúng đòn vừa thua', () => {
    const move = (id) => ({ id }), hit = (id, points = 2) => ({ type: 'hit', side: 'hong', move: move(id), points }), end = { win: false, next: 2, gas: 1 };
    const tip = (...es) => { const c = new S.Corner('chung'); es.forEach(([e, t = 50, l]) => c.on(e, t, l)); return [c.tip(end), c.worst()]; };
    expect(tip([hit('tuyt', 4)], [hit('tuyt', 4)])).toEqual(['Người ta xoay là hở lưng. Đá vào lưng.', 'tuyt']);
    expect(tip([hit('dam', 1)], [hit('dam', 1)])[0]).toBe('Bên kia lao vô đấm thì đứng yên mà đạp.');
    expect(tip([{ type: 'whiff', side: 'chung' }, 40], [hit('nhanh'), 39.5], [{ type: 'whiff', side: 'chung' }, 30], [hit('tat'), 29.6])[0]).toBe('Đá hụt thì kéo lùi ngay. Đừng đứng chờ.');
    expect(tip(...Array(3).fill([{ type: 'gamjeom', side: 'chung', foul: 'avoid' }]))).toEqual(['Hai nhịp thôi. Nhịp thứ ba là chạy.', 'foul']);
    expect(tip([{ ...hit('tat'), side: 'chung' }])).toEqual(['Hiệp đó xong rồi. Bảng điểm về không.', '']);
    const C = newCareer('VN', 'HN', seeded(6)), s = S.state(C);
    for (const [id, i] of [['dam', 5], ['nhanh', 0], ['tat', 1], ['tuyt', 9], ['foul', 0], ['', 0]]) { s.hurt = id; expect(S.cure(C)).toBe(i); expect(LESSONS[i]).toBeTruthy(); }
  });
});
