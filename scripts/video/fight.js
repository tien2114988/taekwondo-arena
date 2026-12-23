/** Bài đấu dàn dựng: [phách, võ sĩ C/H, việc]. Đòn được bấm sớm đúng bằng thời gian khởi động để chân chạm ngay phách đó. */
import { MOVES } from '/src/combat/config.js';

export const B = 60 / 128;
export const FIGHT = [
  // thăm dò rồi ăn miếng trả miếng ở cự ly đá
  [1.4, 'C', 'nhanh'], [2.5, 'H', 'tat'], [3.6, 'C', 'tat'], [4.7, 'H', 'nhanh'], [4.65, 'H', '+tat'],
  [6.7, 'C', 'tat'], [6.65, 'C', '+tat'], [7.5, 'C', '+tat_mat'], [9.4, 'H', 'tat_mat'],
  // né một nhịp rồi trả đòn, hai bên đều né
  [10.8, 'H', 'tat', 'ne'], [12, 'C', 'tat'], [13.4, 'C', 'tat_mat', 'ne'], [14.7, 'H', 'tat_mat'],
  [16, 'C', 'tat'], [16.05, 'H', 'tat'],
  // áp sát: đấm, đẩy, kẹp rồi leo
  [16.9, 'H', '>'], [18.1, 'H', 'dam'], [18.9, 'C', 'dam'], [19.5, 'C', '>'], [20.6, 'C', 'day'], [20.6, 'C', '+tat'],
  [22.2, 'H', '>'], [23.7, 'H', 'ap_mat'], [24.5, 'C', '>'], [25.9, 'C', 'ap_mat'],
  // đòn xoay qua lại
  [27.5, 'H', 'tuyt', 'ne'], [29, 'C', 'tuyt'], [30.8, 'H', 'xoay'], [32.4, 'C', 'lai', 'do'], [33.6, 'H', 'tat'],
  // dồn dập
  [34.7, 'C', 'nhanh'], [35.7, 'H', 'nhanh'], [36.7, 'C', 'dap'], [37.8, 'H', 'tat'], [37.75, 'H', '+tat'], [39.8, 'C', 'tat'], [39.75, 'C', '+tat'],
  [42.5, 'H', 'che_sau'], [44.4, 'C', 'xoay'], [46, 'H', 'tuyt'],
  // né liền hai cú rồi hạ gục
  [47.5, 'H', 'tat', 'ne'], [49.5, 'H', 'nhanh_mat', 'ne'], [51.1, 'C', 'xoay_mat'],
];
export const FIGHT_BEATS = 56;

/** → [giây, hàm(võ sĩ, đối thủ, đỡ)][] */
export function cues() {
  const list = [];
  for (const [b, who, id, reply] of FIGHT) {
    const t = b * B, foe = who === 'C' ? 'H' : 'C';
    if (id[0] === '+') list.push([t, (f) => f[who].buffer({ attack: id.slice(1) })]);
    else if (id === '>') list.push([t, (f) => f[who].buffer({ attack: 'day' })]); // còn xa: lao vào áp sát
    else list.push([t - MOVES[id].startup - 0.02, (f) => f[who].buffer({ attack: id })]);
    if (reply === 'ne') list.push([t - 0.13, (f) => f[foe].buffer({ step: -f[foe].facing })]);
    if (reply === 'do') { list.push([t - 0.42, (f) => f.block(foe, true)]); list.push([t + 0.16, (f) => f.block(foe, false)]); }
  }
  return list.sort((a, b) => a[0] - b[0]);
}
