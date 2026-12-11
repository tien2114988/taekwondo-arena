/**
 * Luật Taekwondo (WT) rút gọn — CHỈ chứa dữ liệu & hàm thuần,
 * không phụ thuộc Three.js để có thể unit-test bằng Vitest.
 */

export const RULES = {
  rounds: 3,
  roundDuration: 60,   // giây
  restDuration: 10,    // giây nghỉ giữa hiệp
  earlyWinPoints: 20,  // chênh 20 điểm -> thắng sớm
  maxGamJeom: 10,      // đối thủ nhận 10 gam-jeom -> thua sớm
  passiveLimit: 10,    // né tránh/thụ động quá 10s -> gam-jeom
  goldenPoint: true,   // hòa sau 3 hiệp -> hiệp vàng
};

/** Điểm cộng theo (đòn, vùng trúng). */
export const POINTS = {
  punch_body: 1,
  punch_head: 0,     // đấm không hợp lệ lên đầu
  kick_body: 2,
  kick_head: 3,
  spin_body: 4,
  spin_head: 5,
};

/**
 * Tính điểm cho một cú trúng.
 * @param {{spin?:boolean, kind:'punch'|'kick', zone:'body'|'head'}} info
 * @returns {number} 0 nghĩa là không được công điểm
 */
export function scoreFor({ kind, zone, spin = false }) {
  if (kind === 'punch') return zone === 'body' ? POINTS.punch_body : POINTS.punch_head;
  if (spin) return zone === 'head' ? POINTS.spin_head : POINTS.spin_body;
  return zone === 'head' ? POINTS.kick_head : POINTS.kick_body;
}

/** Một hiệp đấu. */
export function createRound(index) {
  return {
    index,                 // 1..3
    time: RULES.roundDuration,
    running: false,
    finished: false,
    scores: { chung: 0, hong: 0 },
    gamjeom: { chung: 0, hong: 0 },
    golden: false,
  };
}

export function createMatch() {
  return {
    round: 1,
    rounds: [],
    current: createRound(1),
    phase: 'ready',        // ready | fight | rest | golden | over
    winner: null,          // 'chung' | 'hong' | null (hòa)
    winReason: null,
    passive: { chung: 0, hong: 0 },  // giây thụ động tích lũy
    stats: {
      chung: { hits: 0, kicks: 0, punches: 0, spinKicks: 0, headHits: 0, maxCombo: 0, combo: 0 },
      hong: { hits: 0, kicks: 0, punches: 0, spinKicks: 0, headHits: 0, maxCombo: 0, combo: 0 },
    },
  };
}

export const opponentOf = (side) => (side === 'chung' ? 'hong' : 'chung');

/** Cộng điểm + kiểm tra thắng sớm. */
export function awardPoints(match, side, pts) {
  if (pts <= 0) return match;
  const s = match.current.scores;
  s[side] += pts;
  const st = match.stats[side];
  st.hits += 1;
  st.combo += 1;
  st.maxCombo = Math.max(st.maxCombo, st.combo);
  checkEarlyWin(match);
  return match;
}

/**
 * Phạt gam-jeom: người vi phạm NHẬN phạt, đối thủ được +1 điểm (luật WT).
 * `match.current.gamjeom[side]` = số gam-jeom mà `side` đã nhận.
 */
export function awardGamJeom(match, offender, reason = '') {
  const other = opponentOf(offender);
  match.current.gamjeom[offender] += 1;
  match.current.scores[other] += 1;
  match.stats[offender].combo = 0;
  checkEarlyWin(match);
  return { match, creditedTo: other, reason };
}

export function resetCombo(match, side) {
  match.stats[side].combo = 0;
}

/** Kiểm tra thắng sớm theo chênh 20 điểm hoặc 10 gam-jeom. */
export function checkEarlyWin(match) {
  if (match.phase === 'over') return match;
  const { chung, hong } = match.current.scores;
  const gc = match.current.gamjeom.chung;
  const gh = match.current.gamjeom.hong;

  if (chung - hong >= RULES.earlyWinPoints) return endMatch(match, 'chung', 'chênh 20 điểm');
  if (hong - chung >= RULES.earlyWinPoints) return endMatch(match, 'hong', 'chênh 20 điểm');
  // 10 gam-jeom do ĐỐI THỦ gây ra -> võ sĩ nhận gam-jeom thua
  if (gc >= RULES.maxGamJeom) return endMatch(match, 'hong', 'Chung nhận 10 gam-jeom');
  if (gh >= RULES.maxGamJeom) return endMatch(match, 'chung', 'Hong nhận 10 gam-jeom');
  return match;
}

export function endMatch(match, winner, reason) {
  match.phase = 'over';
  match.winner = winner;
  match.winReason = reason;
  match.current.running = false;
  match.current.finished = true;
  return match;
}

/**
 * Kết thúc một hiệp.
 * @returns {'continue'|'golden'|'over'}
 */
export function endRound(match) {
  const r = match.current;
  r.running = false;
  r.finished = true;
  match.rounds.push({ ...r, scores: { ...r.scores }, gamjeom: { ...r.gamjeom } });

  if (match.phase === 'over') return 'over';

  if (r.golden) {
    // hiệp vàng: điểm ghi được quyết định thắng thua
    if (r.scores.chung > r.scores.hong) endMatch(match, 'chung', 'Hiệp vàng');
    else if (r.scores.hong > r.scores.chung) endMatch(match, 'hong', 'Hiệp vàng');
    else endMatch(match, null, 'Hòa');
    return 'over';
  }

  if (match.round >= RULES.rounds) {
    const total = sumScores(match);
    if (total.chung > total.hong) return endMatch(match, 'chung', 'Tổng điểm 3 hiệp') && 'over';
    if (total.hong > total.chung) return endMatch(match, 'hong', 'Tổng điểm 3 hiệp') && 'over';
    // hòa -> hiệp vàng
    match.round += 1;
    match.current = createRound(match.round);
    match.current.golden = true;
    match.phase = 'golden';
    match.passive = { chung: 0, hong: 0 };
    return 'golden';
  }

  match.round += 1;
  match.current = createRound(match.round);
  match.phase = 'rest';
  match.passive = { chung: 0, hong: 0 };
  return 'continue';
}

/** Tổng điểm lũy kế qua các hiệp đã kết thúc + hiệp hiện tại. */
export function sumScores(match) {
  const acc = { chung: 0, hong: 0 };
  for (const r of match.rounds) {
    acc.chung += r.scores.chung;
    acc.hong += r.scores.hong;
  }
  acc.chung += match.current.scores.chung;
  acc.hong += match.current.scores.hong;
  return acc;
}

export function sumGamJeom(match) {
  const acc = { chung: 0, hong: 0 };
  for (const r of match.rounds) {
    acc.chung += r.gamjeom.chung;
    acc.hong += r.gamjeom.hong;
  }
  acc.chung += match.current.gamjeom.chung;
  acc.hong += match.current.gamjeom.hong;
  return acc;
}

/**
 * Tích lũy thời gian thụ động; trả về true nếu vừa bị phạt gam-jeom.
 * @param {number} dt giây
 */
export function trackPassive(match, side, dt, active = false) {
  if (match.phase !== 'fight' && match.phase !== 'golden') return false;
  match.passive[side] = active ? 0 : match.passive[side] + dt;
  if (match.passive[side] >= RULES.passiveLimit) {
    match.passive[side] = 0;
    awardGamJeom(match, side, 'Thụ động quá 10 giây');
    return true;
  }
  return false;
}

/** Thắng hiệp: tổng điểm cao hơn. Trả về null nếu hòa. */
export function roundWinner(match) {
  const t = sumScores(match);
  if (t.chung > t.hong) return 'chung';
  if (t.hong > t.chung) return 'hong';
  return null;
}
