/** Hạng online trên màn hình: huy hiệu kèm điểm, thanh tới nấc kế, hồ sơ online, bảng các bậc. Luật chia bậc ở net/rank.js. App: ui/ranks.gd. */
import { tr } from '../core/lang.js';
import { RANKED, rankFor } from '../net/rank.js';
import { rankMark } from './emblems.js';

/** Huy hiệu của số điểm này; chưa biết điểm thì trống. */
export const rankIcon = (pts) => { if (typeof pts !== 'number') return ''; const { t, n } = rankFor(pts); return rankMark(t, n); };
/** Thanh điểm tới nấc kế tiếp. */
export function ladder(pts) {
  const r = rankFor(pts), up = r.next ? rankFor(r.next).name : '';
  return `<div class="ladder"><i><u style="width:${r.next ? Math.max(4, ((pts - r.from) / (r.next - r.from)) * 100) : 100}%"></u></i><small>${r.next ? tr('Còn %d điểm lên %s', r.next - pts, up) : tr('Bậc cao nhất')}</small></div>`;
}
const box = (v, l) => `<div><b>${v}</b><span>${l}</span></div>`;
const streak = (n) => (n > 0 ? tr('%d thắng', n) : n < 0 ? tr('%d thua', -n) : '–');
/** Thẻ hạng và các con số của một người. */
export function profile(p) {
  const n = p.win + p.loss, r = rankFor(p.pts);
  return `<div class="rankcard">${rankIcon(p.pts)}<div><h3>${r.name}</h3><p>${tr('%d điểm', p.pts)}${p.rank ? ` · ${tr('Hạng %d', p.rank)}` : ''}</p>${ladder(p.pts)}</div></div>
    <div class="boxes">${box(`${p.win}–${p.loss}`, tr('Thắng – thua'))}${box(n ? `${Math.round((p.win / n) * 100)}%` : '–', tr('Tỉ lệ thắng'))}${box(streak(p.run), tr('Đang liền'))}${box(p.best, tr('Chuỗi thắng dài nhất'))}${box(p.peak, tr('Điểm cao nhất'))}${box(`<span class="mini">${rankIcon(p.peak)}</span>`, rankFor(p.peak).name)}</div>`;
}
const day = (at) => { const d = new Date(at); return `${d.getDate()}/${d.getMonth() + 1}`; };
/** Các trận gần đây. `name`: hàm thoát html cho tên người chơi. */
export const history = (games, name) => `<h3>${tr('Trận gần đây')}</h3>${games.map((g) => `<div class="row ${g.win ? 'won1' : 'lost1'}"><em class="${g.win ? 'up' : 'down'}">${g.win ? tr('Thắng') : tr('Thua')}</em><span class="mini">${rankIcon(g.fp)}</span><b>${name(g.foe) || '–'}<small>${g.fp}</small></b><small>${g.s ? g.s.join('–') : tr('Bỏ trận')}</small><em class="${g.delta > 0 ? 'up' : 'down'}">${g.delta > 0 ? '+' : ''}${g.delta}</em><small>${day(g.at)}</small></div>`).join('') || `<p class="note">${tr('Chưa đấu trận xếp hạng nào')}</p>`}`;
/** Sáu bậc và mức điểm; bậc đang đứng thì sáng lên. */
export const tiers = (pts) => `<div class="tiers">${RANKED.map(({ from, name }, t) => `<div class="${rankFor(pts ?? 0).t === t && pts !== undefined ? 'on' : ''}">${rankMark(t, t < 5 ? 3 : 0)}<b>${name}</b><small>${t ? tr('Từ %d điểm', from) : tr('Dưới %d điểm', RANKED[1].from)}</small></div>`).join('')}</div><p class="note">${tr('Mỗi bậc có ba nấc III, II, I, mỗi nấc 40 điểm. Thắng người mạnh hơn được nhiều điểm hơn.')}</p>`;
