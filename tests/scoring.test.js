import { describe, it, expect } from 'vitest';
import { RULES, POINTS, scoreFor, createRound, createMatch, awardHit, awardGamJeom, resetCombo, endRound, roundsWon, superiority, trackPassive, opponentOf } from '../src/combat/scoring.js';

const HIT = { punch: { kind: 'punch', zone: 'body' }, body: { kind: 'kick', zone: 'body' }, head: { kind: 'kick', zone: 'head' }, spinBody: { kind: 'kick', zone: 'body', spin: true }, spinHead: { kind: 'kick', zone: 'head', spin: true } };
const hits = (m, side, ...ks) => ks.forEach((k) => awardHit(m, side, HIT[k]));
const fight = () => Object.assign(createMatch(), { phase: 'fight' });

describe('scoreFor — bảng điểm WT', () => {
  it('đấm thân = 1, đấm đầu = 0 (không hợp lệ)', () => {
    expect(scoreFor({ kind: 'punch', zone: 'body' })).toBe(POINTS.punch_body);
    expect(scoreFor({ kind: 'punch', zone: 'body' })).toBe(1);
    expect(scoreFor({ kind: 'punch', zone: 'head' })).toBe(0);
  });

  it('đá thân = 2, đá đầu = 3', () => {
    expect(scoreFor({ kind: 'kick', zone: 'body' })).toBe(2);
    expect(scoreFor({ kind: 'kick', zone: 'head' })).toBe(3);
  });

  it('đá xoay thân = 4, đá xoay đầu = 6 (luật 2026)', () => {
    expect(scoreFor({ kind: 'kick', zone: 'body', spin: true })).toBe(4);
    expect(scoreFor({ kind: 'kick', zone: 'head', spin: true })).toBe(6);
  });
});

describe('điểm trong hiệp', () => {
  it('cộng điểm + thống kê, combo đứt thì giữ maxCombo', () => {
    const m = createMatch();
    hits(m, 'chung', 'body', 'head');
    expect(m.current.scores.chung).toBe(5);
    expect(m.stats.chung.maxCombo).toBe(2);
    resetCombo(m, 'chung');
    hits(m, 'chung', 'punch');
    expect(m.stats.chung).toMatchObject({ hits: 3, combo: 1, maxCombo: 2 });
  });
  it('đấm vào mặt không được điểm và không tính là trúng', () => {
    const m = createMatch();
    expect(awardHit(m, 'hong', { kind: 'punch', zone: 'head' })).toBe(0);
    expect(m.current.tech.hong.hits).toBe(0);
  });
  it('chênh 15 điểm → thắng hiệp ngay, chênh 14 thì chưa', () => {
    const m = createMatch();
    hits(m, 'chung', 'spinHead', 'spinHead', 'body');
    expect(m.current.winner).toBeNull();
    hits(m, 'chung', 'punch');
    expect(m.current.winner).toBe('chung');
    expect(endRound(m)).toBe('continue');
    expect(m.rounds[0].reason).toBe('Chênh 15 điểm');
  });
});

describe('gam-jeom', () => {
  it('người vi phạm nhận phạt, đối thủ được +1 điểm', () => {
    const m = createMatch(), r = awardGamJeom(m, 'chung', 'Ra khỏi vạch');
    expect(r).toMatchObject({ creditedTo: 'hong', points: 1 });
    expect(m.current.gamjeom).toEqual({ chung: 1, hong: 0 });
    expect(m.current.scores.hong).toBe(1);
  });
  it('trong 10 giây cuối hiệp đối thủ được 2 điểm', () => {
    const m = createMatch();
    m.current.time = 8;
    awardGamJeom(m, 'chung');
    expect(m.current.scores.hong).toBe(2);
    expect(m.current.gamjeom.chung).toBe(1);
  });
  it('5 gam-jeom trong hiệp → thua hiệp dù đang dẫn điểm', () => {
    const m = createMatch();
    hits(m, 'chung', 'spinHead', 'spinHead');
    for (let i = 0; i < 5; i++) awardGamJeom(m, 'chung');
    endRound(m);
    expect(m.rounds[0]).toMatchObject({ winner: 'hong', reason: 'Chung bị 5 gam-jeom' });
  });
  it('gam-jeom không cộng dồn sang hiệp sau', () => {
    const m = createMatch();
    for (let i = 0; i < 4; i++) awardGamJeom(m, 'chung');
    endRound(m);
    awardGamJeom(m, 'chung');
    expect(m.current.winner).toBeNull();
    expect(m.current.gamjeom.chung).toBe(1);
  });
  it('opponentOf đảo chiều', () => expect([opponentOf('chung'), opponentOf('hong')]).toEqual(['hong', 'chung']));
});

describe('né tránh trận đấu', () => {
  const none = { chung: false, hong: false }, at = { chung: 0, hong: 0 };
  /** Chạy `s` giây, trả về mọi sự kiện khác null. */
  const run = (m, s, att = none, x = at) => { const out = []; for (let i = 0; i < Math.round(s * 10); i++) { const r = trackPassive(m, 0.1, att, x); if (r) out.push(r); } return out; };
  it('đứng im 3 giây → hô Gong-gyeok, đủ 5 giây → phạt cả hai', () => {
    const m = fight();
    expect(run(m, 3.1)).toEqual(['gonggyeok']);
    expect(run(m, 3)[0].map((o) => o.side)).toEqual(['chung', 'hong']);
  });
  it('sau Gong-gyeok ai lùi thì chỉ người đó bị phạt', () => {
    const m = fight();
    run(m, 3.1);
    expect(run(m, 3, none, { chung: 0, hong: -1 })[0]).toMatchObject([{ side: 'hong' }]);
  });
  it('có người ra đòn thì đếm lại từ đầu', () => {
    const m = fight();
    run(m, 4.5);
    run(m, 0.1, { chung: true, hong: true });
    expect(run(m, 2.8)).toEqual([]);
  });
  it('một người 5 giây không ra đòn thì bị phạt dù đối thủ vẫn đánh', () => {
    const m = fight();
    expect(run(m, 5.1, { chung: true, hong: false })).toMatchObject([[{ side: 'hong' }]]);
  });
  it('không phạt khi chưa vào hiệp', () => { const m = createMatch(); expect(run(m, 20)).toEqual([]); });
});

describe('thắng 2/3 hiệp', () => {
  it('hết hiệp 1 → nghỉ, điểm hiệp sau tính lại từ 0', () => {
    const m = createMatch();
    hits(m, 'chung', 'body');
    expect(endRound(m)).toBe('continue');
    expect(m).toMatchObject({ phase: 'rest', round: 2 });
    expect(m.current).toMatchObject({ scores: { chung: 0, hong: 0 }, time: RULES.roundDuration });
    expect(roundsWon(m)).toEqual({ chung: 1, hong: 0 });
  });
  it('thắng 2 hiệp là thắng trận, không cần tổng điểm cao hơn', () => {
    const m = createMatch();
    hits(m, 'hong', 'spinHead', 'spinHead'); endRound(m);
    hits(m, 'chung', 'punch'); endRound(m);
    hits(m, 'chung', 'punch');
    expect(endRound(m)).toBe('over');
    expect(m).toMatchObject({ winner: 'chung', phase: 'over', winReason: 'Thắng 2–1 hiệp' });
  });
  it('bán kết trở lên: chênh bao nhiêu cũng đánh hết giờ', () => {
    const m = createMatch(0);
    hits(m, 'hong', ...Array(6).fill('head'));
    expect([m.current.scores.hong, m.current.winner]).toEqual([18, null]);
    expect(endRound(m)).toBe('continue');
    expect(m.rounds[0].winner).toBe('hong');
  });
  it('giải của nhóm bạn: chủ giải chọn chênh 12 điểm là dừng hiệp', () => {
    const m = createMatch(12);
    hits(m, 'hong', ...Array(3).fill('head')); expect(m.current.winner).toBe(null);
    hits(m, 'hong', 'head'); expect([m.current.winner, m.current.reason]).toEqual(['hong', 'Chênh 12 điểm']);
  });
  it('thắng 2–0 thì không đấu hiệp 3', () => {
    const m = createMatch();
    hits(m, 'hong', 'body'); endRound(m);
    hits(m, 'hong', 'body');
    expect(endRound(m)).toBe('over');
    expect(m.rounds).toHaveLength(2);
  });
});

describe('hòa điểm → xét ưu thế (Điều 15.5)', () => {
  const tie = (chung, hong, rng) => { const m = createMatch(); hits(m, 'chung', ...chung); hits(m, 'hong', ...hong); expect(m.current.scores.chung).toBe(m.current.scores.hong); return superiority(m.current, rng).winner; };
  it('điểm đòn xoay xét trước', () => expect(tie(['spinBody'], ['head', 'punch'])).toBe('chung'));
  it('rồi tới đá mặt', () => expect(tie(['body', 'punch'], ['head'])).toBe('hong'));
  it('rồi tới đá giáp', () => expect(tie(['body'], ['punch', 'punch'])).toBe('chung'));
  it('điểm đấm hơn điểm từ gam-jeom', () => {
    const m = createMatch();
    hits(m, 'hong', 'punch');
    awardGamJeom(m, 'hong');
    endRound(m);
    expect(m.rounds[0].winner).toBe('hong');
  });
  it('bằng hết thì người chủ động hơn', () => {
    const r = createRound(1);
    r.tech.hong.attacks = 3;
    expect(superiority(r).winner).toBe('hong');
    r.tech.chung.attacks = 3;
    expect(superiority(r, () => 0.1).winner).toBe('chung');
  });
});
