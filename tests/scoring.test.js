import { describe, it, expect } from 'vitest';
import {
  RULES,
  POINTS,
  scoreFor,
  createRound,
  createMatch,
  awardPoints,
  awardGamJeom,
  resetCombo,
  checkEarlyWin,
  endMatch,
  endRound,
  sumScores,
  sumGamJeom,
  trackPassive,
  opponentOf,
} from '../src/combat/scoring.js';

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

  it('đá xoay thân = 4, đá xoay đầu = 5', () => {
    expect(scoreFor({ kind: 'kick', zone: 'body', spin: true })).toBe(4);
    expect(scoreFor({ kind: 'kick', zone: 'head', spin: true })).toBe(5);
  });
});

describe('awardPoints / combo / thắng sớm', () => {
  it('cộng điểm + thống kê đòn', () => {
    const m = createMatch();
    awardPoints(m, 'chung', 2);
    awardPoints(m, 'chung', 3);
    expect(m.current.scores.chung).toBe(5);
    expect(m.stats.chung.hits).toBe(2);
    expect(m.stats.chung.combo).toBe(2);
    expect(m.stats.chung.maxCombo).toBe(2);
  });

  it('resetCombo làm đứt chuỗi nhưng giữ maxCombo', () => {
    const m = createMatch();
    awardPoints(m, 'hong', 2);
    awardPoints(m, 'hong', 2);
    resetCombo(m, 'hong');
    awardPoints(m, 'hong', 1);
    expect(m.stats.hong.combo).toBe(1);
    expect(m.stats.hong.maxCombo).toBe(2);
  });

  it('chênh 20 điểm → thắng sớm', () => {
    const m = createMatch();
    awardPoints(m, 'chung', 20);
    expect(m.phase).toBe('over');
    expect(m.winner).toBe('chung');
    expect(m.winReason).toBe('chênh 20 điểm');
  });

  it('điểm bằng nhau thì chưa hết trận', () => {
    const m = createMatch();
    awardPoints(m, 'chung', 10);
    awardPoints(m, 'hong', 10);
    expect(m.phase).not.toBe('over');
  });
});

describe('gam-jeom', () => {
  it('người vi phạm nhận phạt, đối thủ được +1 điểm', () => {
    const m = createMatch();
    const r = awardGamJeom(m, 'chung', 'Ra khỏi sàn');
    expect(r.creditedTo).toBe('hong');
    expect(m.current.gamjeom.chung).toBe(1);
    expect(m.current.gamjeom.hong).toBe(0);
    expect(m.current.scores.hong).toBe(1);
  });

  it('10 gam-jeom → người vi phạm thua sớm', () => {
    const m = createMatch();
    for (let i = 0; i < RULES.maxGamJeom; i++) awardGamJeom(m, 'chung');
    expect(m.phase).toBe('over');
    expect(m.winner).toBe('hong');
    expect(m.winReason).toBe('Chung nhận 10 gam-jeom');
  });

  it('opponentOf đảo chiều', () => {
    expect(opponentOf('chung')).toBe('hong');
    expect(opponentOf('hong')).toBe('chung');
  });
});

describe('thụ động quá 10 giây', () => {
  it('tích lũy khi không hoạt động và reset khi có hoạt động', () => {
    const m = createMatch();
    m.phase = 'fight';
    for (let i = 0; i < 9; i++) trackPassive(m, 'chung', 1, false);
    expect(m.passive.chung).toBeCloseTo(9, 5);
    trackPassive(m, 'chung', 1, true);
    expect(m.passive.chung).toBe(0);
  });

  it('quá 10 giây → phạt người thụ động, đối thủ được điểm', () => {
    const m = createMatch();
    m.phase = 'fight';
    let fired = false;
    for (let i = 0; i < 11 && !fired; i++) fired = trackPassive(m, 'hong', 1, false);
    expect(fired).toBe(true);
    expect(m.current.gamjeom.hong).toBe(1);
    expect(m.current.scores.chung).toBe(1);
    expect(m.passive.hong).toBe(0);
  });

  it('không phạt khi chưa vào hiệp', () => {
    const m = createMatch();
    m.phase = 'ready';
    for (let i = 0; i < 20; i++) trackPassive(m, 'chung', 1, false);
    expect(m.current.gamjeom.hong).toBe(0);
  });
});

describe('kết thúc hiệp & dòng trận', () => {
  it('hiệp 1 hết → nghỉ, sang hiệp 2', () => {
    const m = createMatch();
    const res = endRound(m);
    expect(res).toBe('continue');
    expect(m.phase).toBe('rest');
    expect(m.round).toBe(2);
    expect(m.current.index).toBe(2);
    expect(m.current.time).toBe(RULES.roundDuration);
  });

  it('hết 3 hiệp mà hơn điểm → thắng, không hiệp vàng', () => {
    const m = createMatch();
    awardPoints(m, 'hong', 2);
    endRound(m); // hiệp 1
    endRound(m); // hiệp 2
    endRound(m); // hiệp 3
    expect(m.phase).toBe('over');
    expect(m.winner).toBe('hong');
    expect(m.winReason).toBe('Tổng điểm 3 hiệp');
  });

  it('hết 3 hiệp hòa → hiệp vàng (golden point)', () => {
    const m = createMatch();
    endRound(m);
    endRound(m);
    const res = endRound(m);
    expect(res).toBe('golden');
    expect(m.round).toBe(4);
    expect(m.current.golden).toBe(true);
    expect(m.phase).toBe('golden');
  });

  it('hiệp vàng: điểm đầu tiên quyết định', () => {
    const m = createMatch();
    m.round = 4;
    m.current = createRound(4);
    m.current.golden = true;
    m.phase = 'golden';
    awardPoints(m, 'chung', 2);
    const res = endRound(m);
    expect(res).toBe('over');
    expect(m.winner).toBe('chung');
    expect(m.winReason).toBe('Hiệp vàng');
  });

  it('hiệp vàng không điểm → hòa', () => {
    const m = createMatch();
    m.round = 4;
    m.current = createRound(4);
    m.current.golden = true;
    m.phase = 'golden';
    endRound(m);
    expect(m.phase).toBe('over');
    expect(m.winner).toBeNull();
  });
});

describe('tổng hợp', () => {
  it('sumScores / sumGamJeom cộng cả hiệp đã xong và hiệp hiện tại', () => {
    const m = createMatch();
    awardPoints(m, 'chung', 2);
    awardGamJeom(m, 'hong'); // hong phạt → chung +1 điểm
    endRound(m);
    awardPoints(m, 'chung', 3);
    awardPoints(m, 'hong', 4);
    awardGamJeom(m, 'chung'); // chung phạt → hong +1 điểm
    expect(sumScores(m)).toEqual({ chung: 6, hong: 5 });
    expect(sumGamJeom(m)).toEqual({ chung: 1, hong: 1 });
  });

  it('endMatch ghi lý do và đóng hiệp hiện tại', () => {
    const m = createMatch();
    endMatch(m, 'hong', 'test');
    expect(m.phase).toBe('over');
    expect(m.winReason).toBe('test');
    expect(m.current.finished).toBe(true);
    expect(m.current.running).toBe(false);
  });

  it('checkEarlyWin không ghi đè trận đã xong', () => {
    const m = createMatch();
    endMatch(m, 'hong', 'x');
    checkEarlyWin(m);
    expect(m.winner).toBe('hong');
    expect(m.winReason).toBe('x');
  });
});
