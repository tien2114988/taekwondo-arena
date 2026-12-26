/** Bậc hạng online, tính thẳng từ điểm máy chủ gửi nên không cần lưu gì thêm. Người mới có 1000 điểm. App: core/rank.gd. */
import { tr } from '../core/lang.js';

const TIERS = [[880, tr('Đồng')], [1000, tr('Bạc')], [1120, tr('Vàng')], [1240, tr('Bạch kim')], [1360, tr('Kim cương')], [1480, tr('Cao thủ')]], STEP = 40;
export const RANKED = TIERS.map(([from, name]) => ({ from, name }));
const ROMAN = ['', 'I', 'II', 'III'];
/**
 * @returns {{t:number, n:number, name:string, from:number, next:number}} bậc 0–5; nấc: số vạch 1–3 (III là thấp nhất nên có 1 vạch), 0 ở bậc cao nhất; `next`: điểm để lên nấc kế, 0 = hết
 */
export function rankFor(pts) {
  const t = Math.max(0, TIERS.findLastIndex(([from]) => pts >= from)), [base, name] = TIERS[t];
  if (t === TIERS.length - 1) return { t, n: 0, name, from: base, next: 0 };
  const n = Math.min(3, Math.max(1, Math.floor((pts - base) / STEP) + 1));
  return { t, n, name: `${name} ${ROMAN[4 - n]}`, from: t || pts >= base ? base + (n - 1) * STEP : 0, next: base + n * STEP };
}
/** Trận vừa rồi đổi nấc không: 1 lên, -1 xuống, 0 không. */
export const moved = (before, after) => { const [a, b] = [before, after].map((p) => { const r = rankFor(p); return r.t * 4 + r.n + (r.n ? 0 : 1); }); return Math.sign(b - a); };
