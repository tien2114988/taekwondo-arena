import { describe as group, it, expect } from 'vitest';
import { newCareer, enter, finish } from '../src/career/career.js';
import * as camp from '../src/career/camp.js';
import * as S from '../src/career/story.js';
import { PADDLE, Training } from '../src/ai/training.js';
import { MOVES } from '../src/combat/config.js';
import { FighterCore } from '../src/fighters/fighterCore.js';

const start = (roll = 0.5, women = false) => { const C = newCareer('VN', 'HN', () => 0.5); camp.openCamp(C, women, () => roll); return C; };

group('Chuẩn bị trước giải', () => {
  it('ba tuần tập, đủ cân thì khoẻ hơn lúc không chuẩn bị', () => {
    const C = start(); // dư 2,1 ký
    expect(C.camp).toMatchObject({ max: 68, over: 2.1, fit: 50 });
    for (const id of ['run', 'run', 'paddle']) camp.work(C, id);
    camp.drilled(C); camp.drilled(C); // tập lại lần nữa không cộng thêm
    expect(C.camp).toMatchObject({ week: camp.WEEKS, over: -0.7, fit: 74 });
    expect(camp.daze(C)).toBeLessThan(1);
    expect(start(0.5, true).camp.max).toBe(57);
  });
  it('cách nào cũng có giá: không có một công thức nhất cho mọi lần', () => {
    const best = (roll) => {
      const jobs = Object.keys(camp.JOBS), all = jobs.flatMap((a) => jobs.flatMap((b) => jobs.map((c) => [a, b, c].sort().join())));
      return [...new Set(all)].map((k) => { const C = start(roll); for (const id of k.split(',')) { camp.work(C, id); camp.drilled(C); } if (C.camp.over > 0) camp.sweat(C); expect(C.camp.fit).toBeGreaterThanOrEqual(20); return [C.camp.fit, k]; }).sort((a, b) => b[0] - a[0])[0][1];
    };
    expect(new Set([0, 0.25, 0.5, 0.75, 0.999].map(best)).size).toBeGreaterThan(2);
  });
  it('không chuẩn bị thì chịu đòn y như cũ, xong giải thì hết', () => {
    const C = start();
    camp.sweat(C); // dư ký mà không tập buổi nào
    expect(camp.daze(C)).toBeGreaterThan(1);
    finish(C, () => 0.5);
    expect(C.camp).toBe(null);
    expect(camp.daze(C)).toBe(1);
    const hurt = (daze) => { const f = new FighterCore('chung'); f.daze = daze; f.receiveHit(MOVES.tat, new FighterCore('hong')); return f.stun; };
    expect(hurt(0.8)).toBeCloseTo(hurt(1) * 0.8);
  });
  it('truyện: mở màn một lần, dư ký, rồi thua vì vắt mồ hôi', () => {
    const C = start(0.999), s = S.state(C);
    S.prep(C); S.prep(C);
    expect(s.queue).toEqual(['camp']);
    expect(S.scene(C, {}).lines[0].text).toContain('68');
    S.told(C);
    for (let i = 0; i < 3; i++) camp.work(C, 'paddle');
    S.prep(C); S.prep(C);
    expect(s.queue).toEqual(['over']);
    S.told(C); camp.sweat(C); S.prep(C);
    expect(s.queue).toEqual([]);
    enter(C, () => 0.5);
    S.fought(C, '#HCM', false, '0–2', 'r16', 'tat');
    expect(s.queue).toEqual(['dry']);
  });
  it('đá vợt: đúng tầm mới tính, chậm hay sai tầm thì không, đủ số lần là xong', () => {
    let done = 0;
    const hud = { lesson() {}, callout() {}, toast() {} }, t = new Training({ hud, onDone: () => done++ }), me = new FighterCore('chung'), hong = new FighterCore('hong'), hit = (zone, kind = 'kick') => t.onEvent({ type: 'hit', side: 'chung', points: 2, move: { zone, kind } });
    t.start(0, hong, [PADDLE]);
    const wait = (want) => { for (let i = 0; t.out !== want && i < 999; i++) t.update(1 / 60, me); };
    hit('body'); expect(t.ok).toBe(0); // vợt chưa đưa ra
    wait(true); hit(t.high ? 'body' : 'head'); expect(t.ok).toBe(0);
    wait(true); wait(false); expect(t.ok).toBe(0); // để vợt rút về
    for (let i = 0; i < PADDLE.need; i++) { wait(true); hit(t.high ? 'head' : 'body'); }
    expect([t.ok, done]).toEqual([PADDLE.need, 1]);
  });
});
