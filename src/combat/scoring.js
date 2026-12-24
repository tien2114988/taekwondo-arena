/**
 * Luật Taekwondo WT 06/2026, thể thức "best of three" (Điều 11.1.2, 12, 14.7.1, 15.5, 16):
 * mỗi hiệp tính điểm riêng, thắng 2 hiệp là thắng trận, không có hiệp vàng.
 * CHỈ chứa dữ liệu & hàm thuần để unit-test được.
 */

import { RULES, POINTS } from './config.js';
export { RULES, POINTS };

/** Điểm của một cú trúng; 0 nghĩa là không được công điểm. */
export function scoreFor({ kind, zone, spin = false }) {
  if (kind === 'punch') return zone === 'body' ? POINTS.punch_body : POINTS.punch_head;
  if (spin) return zone === 'head' ? POINTS.spin_head : POINTS.spin_body;
  return zone === 'head' ? POINTS.kick_head : POINTS.kick_body;
}

const both = (f) => ({ chung: f(), hong: f() });

/** Một hiệp đấu. `tech` là điểm theo loại kỹ thuật, dùng để xét ưu thế khi hòa. */
export function createRound(index) {
  return {
    index,                 // 1..3
    time: RULES.roundDuration,
    running: false,
    finished: false,
    scores: both(() => 0),
    gamjeom: both(() => 0),
    downs: both(() => 0),  // số lần bị đá ngã phải đếm
    tech: both(() => ({ spin: 0, head: 0, body: 0, punch: 0, hits: 0, attacks: 0, n: { spin: 0, head: 0, body: 0, punch: 0 } })),
    winner: null,
    reason: null,
  };
}

const createStats = () => ({
  hits: 0, body: 0, head: 0, punches: 0, spins: 0, blocked: 0,
  dodges: 0, perfects: 0, counters: 0, combo: 0, maxCombo: 0,
});

/** @param {boolean} late bán kết trở lên: không dừng hiệp vì chênh điểm */
export function createMatch(late = false) {
  return {
    round: 1,
    late,
    rounds: [],            // các hiệp đã xong
    current: createRound(1),
    phase: 'ready',        // ready | fight | rest | over
    winner: null,
    winReason: null,
    passive: both(() => 0),  // giây chưa ra đòn của từng người
    still: 0,                // giây cả hai cùng không ra đòn
    stats: both(createStats),
    ko: null,                // bên bị knock-out
  };
}

export const opponentOf = (side) => (side === 'chung' ? 'hong' : 'chung');

/** Số hiệp mỗi bên đã thắng. */
export function roundsWon(match) {
  const w = both(() => 0);
  for (const r of match.rounds) w[r.winner]++;
  return w;
}

/** Cộng điểm cho một cú trúng hợp lệ. @param move { kind, zone, spin } */
export function awardHit(match, side, move) {
  const pts = scoreFor(move);
  if (pts <= 0) return 0;
  const r = match.current, k = r.tech[side], st = match.stats[side];
  r.scores[side] += pts;
  k.hits++;
  const how = move.kind === 'punch' ? 'punch' : move.zone;
  if (move.spin) { k.spin += pts; k.n.spin++; }
  k[how] += pts;
  k.n[how]++;
  st.hits++;
  st.combo++;
  st.maxCombo = Math.max(st.maxCombo, st.combo);
  checkRound(match);
  return pts;
}

/**
 * Phạt gam-jeom: đối thủ được 1 điểm. Riêng ra vạch, ngã, né tránh (`passive`) trong 10 giây
 * cuối hiệp thì đối thủ được 2 điểm (Điều 12.3.5.1); các lỗi khác vẫn 1 điểm.
 */
export function awardGamJeom(match, offender, reason = '', passive = true) {
  const other = opponentOf(offender), r = match.current;
  const points = passive && r.time <= RULES.lastSeconds ? RULES.lastSecondsPoints : 1;
  r.gamjeom[offender] += 1;
  r.scores[other] += points;
  match.stats[offender].combo = 0;
  checkRound(match);
  return { offender, creditedTo: other, points, reason };
}

export function resetCombo(match, side) {
  match.stats[side].combo = 0;
}

const NAME = { chung: 'Chung', hong: 'Hong' };

/** 5 gam-jeom trong hiệp → thua hiệp; chênh 15 điểm → dừng hiệp, trừ các trận từ bán kết trở lên. */
export function checkRound(match) {
  const r = match.current;
  if (r.winner) return r.winner;
  for (const s of ['chung', 'hong']) if (r.gamjeom[s] >= RULES.maxGamJeom) return decide(r, opponentOf(s), `${NAME[s]} bị ${RULES.maxGamJeom} gam-jeom`);
  const gap = r.scores.chung - r.scores.hong;
  if (!match.late && Math.abs(gap) >= RULES.pointGap) return decide(r, gap > 0 ? 'chung' : 'hong', `Chênh ${RULES.pointGap} điểm`);
  return null;
}
function decide(r, winner, reason) { r.winner = winner; r.reason = reason; return winner; }

/** Hòa điểm trong hiệp → xét ưu thế theo đúng thứ tự Điều 15.5. */
export function superiority(r, rng = Math.random) {
  const steps = [
    ['điểm đòn xoay', (s) => r.tech[s].spin],
    ['điểm đá mặt', (s) => r.tech[s].head],
    ['điểm đá giáp', (s) => r.tech[s].body],
    ['điểm đấm', (s) => r.tech[s].punch],
    ['điểm từ gam-jeom', (s) => r.gamjeom[opponentOf(s)]],
    ['số lần trúng', (s) => r.tech[s].hits],
    ['trọng tài chấm: chủ động hơn', (s) => r.tech[s].attacks],
  ];
  for (const [why, f] of steps) {
    const d = f('chung') - f('hong');
    if (d) return { winner: d > 0 ? 'chung' : 'hong', why };
  }
  return { winner: rng() < 0.5 ? 'chung' : 'hong', why: 'trọng tài chấm' };
}

/** Kết thúc hiệp (hết giờ hoặc đã phân định). @returns {'continue'|'over'} */
export function endRound(match, rng) {
  const r = match.current, { chung, hong } = r.scores;
  r.running = false;
  r.finished = true;
  if (!checkRound(match)) {
    if (chung !== hong) decide(r, chung > hong ? 'chung' : 'hong', 'Hơn điểm');
    else { const s = superiority(r, rng); decide(r, s.winner, `Hòa điểm, hơn ${s.why}`); }
  }
  match.rounds.push(r);
  const w = roundsWon(match);
  if (w[r.winner] >= RULES.roundsToWin) {
    match.phase = 'over';
    match.winner = r.winner;
    match.winReason = `Thắng ${w[r.winner]}–${w[opponentOf(r.winner)]} hiệp`;
    return 'over';
  }
  match.round += 1;
  match.current = createRound(match.round);
  match.phase = 'rest';
  match.passive = both(() => 0);
  match.still = 0;
  return 'continue';
}

/** Knock-out: thua cả trận ngay, tỉ số đang thế nào cũng mặc. */
export function knockOut(match, loser) {
  const r = match.current;
  r.running = false;
  r.finished = true;
  decide(r, opponentOf(loser), 'Knock-out');
  match.rounds.push(r);
  match.phase = 'over';
  match.winner = r.winner;
  match.winReason = 'Knock-out';
  match.ko = loser;
}

/**
 * Né tránh trận đấu (Điều 14, giải thích iii). Cả hai cùng không ra đòn 3 giây → trọng tài hô
 * "Gong-gyeok"; vẫn vậy tới đủ 5 giây thì phạt người lùi, hoặc cả hai nếu không ai lùi.
 * Một người 5 giây không ra đòn (`passiveLimit`) cũng bị phạt, dù người kia vẫn đang đánh.
 * Chỉ báo lỗi; trọng tài (combat.js) dừng trận rồi mới phạt.
 * @param x vị trí so với đối thủ: { chung, hong } — số càng nhỏ là càng lùi
 * @returns {null|'gonggyeok'|{side:string, reason:string}[]}
 */
export function trackPassive(match, dt, attacking, x) {
  if (match.phase !== 'fight') return null;
  const out = [];
  for (const s of ['chung', 'hong']) {
    match.passive[s] = attacking[s] ? 0 : match.passive[s] + dt;
  }
  const before = match.still;
  match.still = attacking.chung || attacking.hong ? 0 : before + dt;
  const warn = RULES.stillWarn, end = warn + RULES.stillLimit;
  if (before < warn && match.still >= warn) { match.stillX = { ...x }; return 'gonggyeok'; }
  if (match.still >= end) {
    const back = ['chung', 'hong'].filter((s) => x[s] < match.stillX[s] - 0.3);
    match.still = 0;
    match.passive = both(() => 0);
    for (const s of back.length === 1 ? back : ['chung', 'hong']) out.push({ side: s, reason: 'Né tránh, không ra đòn' });
  }
  for (const s of ['chung', 'hong']) {
    if (match.passive[s] < RULES.passiveLimit) continue;
    match.passive[s] = 0;
    out.push({ side: s, reason: `${RULES.passiveLimit} giây không ra đòn` });
  }
  return out.length ? out : null;
}
