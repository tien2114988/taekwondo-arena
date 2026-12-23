/**
 * Các bài đấu dàn dựng. Vừa trúng đòn thì khựng lại, nên muốn trả miếng ngay thì phải tung chân TRƯỚC khi dính đòn:
 * mỗi "pha" là vài đòn chồng lên nhau, pha sau bắt đầu ngay khi hết khựng.
 */
import { CFG, MOVES } from '/src/combat/config.js';

export const B = 60 / 128;
/** Pha: [phách tính từ đầu pha, võ sĩ C/H, đòn, đáp][]; '+tat' = đòn nối, tự tính giờ. → [phách, võ sĩ, đòn, đáp][] */
function build(phases) {
  const out = [], hit = { C: -9, H: -9 }, busy = { C: 0, H: 0 }; // hit = phách chạm của đòn gần nhất, busy = phách hết bận
  for (const phase of phases) {
    const who0 = phase[0][1], m0 = MOVES[phase[0][2]], start = phase[0][2] === '>' ? busy[who0] : busy[who0] + (m0.startup + 0.05) / B;
    for (const [d, who, id, reply] of phase) {
      const foe = who === 'C' ? 'H' : 'C', m = MOVES[id.replace('+', '')], chain = id[0] === '+';
      const t = chain ? hit[who] + (0.12 + m.startup) / B : start + d;
      out.push([chain ? hit[who] - 0.02 / B : t, who, id, reply]);
      if (id === '>') { busy[who] = Math.max(busy[who], t + 0.45 / B); continue; }
      hit[who] = t;
      busy[who] = Math.max(busy[who], t + (m.active + m.recovery) / B);
      if (reply !== 'ne') busy[foe] = Math.max(busy[foe], t + CFG.stun[m.zone] / B);
    }
  }
  return out;
}

/** Trận chính. */
export const MAIN = build([
  [[0, 'C', 'nhanh'], [0.45, 'H', 'tat'], [0, 'C', '+tat'], [0, 'H', '+tat']],
  [[0, 'H', 'nhanh'], [0.6, 'C', 'tuyt']],
  [[0, 'C', 'tat_mat', 'ne'], [1, 'H', 'tuyt']],
  [[0, 'C', 'tat'], [0.5, 'H', 'tat'], [0, 'C', '+tat'], [0, 'H', '+tat'], [0, 'C', '+tat']],
  [[0, 'H', 'xoay'], [0.85, 'C', 'xoay']],
  [[0, 'C', 'lai', 'ne'], [1, 'H', 'tat_mat']],
  [[0, 'C', 'che_sau']],
  [[0, 'H', 'nhanh'], [0.5, 'C', 'tat'], [0, 'H', '+tat'], [0, 'C', '+tat_mat']],
  [[0, 'H', 'tat', 'ne'], [1, 'C', 'tuyt']],
  [[0, 'H', 'xoay']],
  [[0, 'C', '>'], [0.9, 'C', 'dam'], [1.15, 'H', 'dam']],
  [[0, 'H', 'ap_mat']],
  [[0, 'C', 'day'], [0, 'C', '+tat']],
  [[0, 'H', 'tat'], [0.5, 'C', 'tat'], [0, 'H', '+tat'], [0, 'C', '+tat']],
  [[0, 'H', 'tuyt'], [0.7, 'C', 'tuyt']],
  [[0, 'H', 'nhanh_mat', 'ne'], [0.95, 'C', 'nhanh'], [1.4, 'H', 'tat'], [0, 'C', '+tat'], [0, 'H', '+tat']],
  [[0, 'C', 'xoay'], [0.65, 'H', 'che_sau']],
  [[0, 'C', 'dap']],
  [[0, 'H', 'tat'], [0.5, 'C', 'tat'], [0, 'H', '+tat'], [0, 'C', '+tat']],
  [[0, 'H', 'lai', 'ne'], [1.25, 'C', 'xoay_mat']],
]);
/** Trận xếp hạng xem qua điện thoại. */
export const RANKED = build([
  [[0, 'C', 'tat'], [0.5, 'H', 'tat'], [0, 'C', '+tat'], [0, 'H', '+tat']],
  [[0, 'H', 'nhanh'], [0.85, 'C', 'xoay']],
  [[0, 'H', 'tuyt'], [0.4, 'C', 'nhanh'], [0, 'C', '+tat']],
  [[0, 'H', 'tat_mat', 'ne'], [1.25, 'C', 'xoay_mat']],
]);
/** Hai điện thoại đấu với nhau. */
export const DUEL = build([
  [[0, 'C', 'nhanh'], [0.5, 'H', 'tat'], [0, 'C', '+tat'], [0, 'H', '+tat']],
  [[0, 'C', 'xoay'], [0.7, 'H', 'tuyt']],
  [[0, 'H', 'tat', 'ne'], [1, 'C', 'tuyt']],
  [[0, 'H', 'nhanh'], [0.6, 'C', 'che_sau'], [0, 'H', '+tat']],
  [[0, 'C', 'tat'], [0.5, 'H', 'tat'], [0, 'C', '+tat'], [0, 'H', '+tat'], [0, 'C', '+tat']],
  [[0, 'H', 'xoay'], [0.85, 'C', 'xoay']],
  [[0, 'H', 'tat_mat', 'ne'], [1.3, 'C', 'xoay_mat']],
]);

/** → [giây, hàm(võ sĩ, đối thủ, đỡ)][] */
export function cues(fight) {
  const list = [];
  for (const [b, who, id, reply] of fight) {
    const t = b * B, foe = who === 'C' ? 'H' : 'C';
    if (id[0] === '+') list.push([t, (f) => f[who].buffer({ attack: id.slice(1) })]);
    else if (id === '>') list.push([t, (f) => f[who].buffer({ attack: 'day' })]); // còn xa: lao vào áp sát
    else list.push([t - MOVES[id].startup - 0.02, (f) => f[who].buffer({ attack: id })]);
    if (reply === 'ne') list.push([t - 0.13, (f) => f[foe].buffer({ step: -f[foe].facing })]);
    if (reply === 'do') { list.push([t - 0.42, (f) => f.block(foe, true)]); list.push([t + 0.16, (f) => f.block(foe, false)]); }
  }
  return list.sort((a, b) => a[0] - b[0]);
}
