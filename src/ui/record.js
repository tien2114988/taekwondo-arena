/** Trang Hồ sơ của chế độ Giải đấu: giải đã dự (bấm là xem lại nhánh đấu), thành tích, đối thủ đã gặp, cốt truyện đã qua. Luật ở career/record.js. App: ui/record.gd. */
import { tr } from '../core/lang.js';
import { settings } from '../core/settings.js';
import { STAGE, describe, CALENDAR, rankOf } from '../career/career.js';
import { stats, foes, medal } from '../career/record.js';
import { emblem, tint } from './emblems.js';
import { icon } from './icons.js';
import { techRows } from './hud.js';

const TABS = [['cups', tr('Giải đã dự')], ['stats', tr('Thành tích')], ['foes', tr('Đối thủ')], ['tale', tr('Cốt truyện')]];
export const RECORD_SCREEN = ['record', `<header><button class="ico" data-act="road" aria-label="${tr('Quay lại')}">${icon('back')}</button><h2>${tr('Hồ sơ')}</h2><div class="seg" id="rc-tabs">${TABS.map(([t, l]) => `<button data-act="record" data-tab="${t}">${l}</button>`).join('')}</div></header><div class="record" id="rc-body" data-allow-scroll></div>`, 'page'];

const none = (t) => `<p class="note">${t}</p>`;
const wl = (w, l) => tr('%d thắng · %d thua', w, l);
export const medalTag = (e, prize) => (medal(e) ? `<i class="md m${e.p}">${e.p}</i>` : `<em>${e.i === 12 ? (e.p === 1 ? tr('Có vé Thế giới') : tr('Lỡ vé Thế giới')) : prize[e.p]}</em>`);

/** @param {{C:object, who:(c:string, id:string)=>object, mark:(w:object)=>string, prize:object}} d */
const DRAW = {
  cups({ C, prize }) {
    let y = 0;
    return (C.log || []).map((e, n) => ({ e, n })).reverse().map(({ e, n }) => {
      const ev = describe(C, CALENDAR[e.i]), won = e.b.filter((b) => b[2]).length, top = e.y === y ? '' : `<h3>${tr('Mùa %d', y = e.y)}</h3>`;
      return `${top}<button class="row" data-act="replay" data-i="${n}" style="${tint(ev)}" ${e.cup ? '' : 'disabled'}>${emblem(ev)}<b>${ev.name}<small>${[e.b.length && wl(won, e.b.length - won), e.pts && tr('+%d điểm', Math.round(e.pts)), e.r && tr('Hạng %d thế giới', e.r)].filter(Boolean).join(' · ')}</small></b>${medalTag(e, prize)}${e.cup ? `<u>${tr('Xem nhánh đấu')} ›</u>` : ''}</button>`;
    }).join('') || none(tr('Chưa dự giải nào'));
  },
  stats({ C }) {
    const s = stats(C), pct = (w, n) => (n ? `${Math.round((w / n) * 100)}%` : '–'), box = (v, l) => `<div><b>${v}</b><span>${l}</span></div>`;
    return `<div class="boxes">${box(`${s.w}–${s.n - s.w}`, tr('Thắng – thua'))}${box(pct(s.w, s.n), tr('Tỉ lệ thắng'))}${box(s.streak, tr('Chuỗi thắng dài nhất'))}${box(C.medals[0], tr('Lần vô địch'))}${box(s.cups, tr('Giải đã dự'))}${box(`${s.rw}–${s.rl}`, tr('Hiệp thắng – thua'))}${box(rankOf(C), tr('Hạng thế giới'))}${box(s.best || '–', tr('Hạng cao nhất'))}</div>
      ${C.tech ? `<h3>${tr('Bạn so với các đối thủ')}</h3><div class="sheet">${techRows(C.tech, C.tech.gj)}</div>` : ''}
      ${s.years.length ? `<h3>${tr('Từng mùa')}</h3><div class="sheet"><table><tr><th>${tr('Mùa')}</th><th>${tr('Giải')}</th><th>${tr('Thắng – thua')}</th>${[1, 2, 3].map((m) => `<th><i class="md m${m}">${m}</i></th>`).join('')}<th>${tr('Hạng thế giới')}</th></tr>${s.years.map((y) => `<tr><td>${y.y}</td><td>${y.cups}</td><td>${y.w}–${y.n - y.w}</td>${y.medals.map((m) => `<td>${m || '–'}</td>`).join('')}<td>${y.r || '–'}</td></tr>`).join('')}</table></div>` : ''}`;
  },
  foes({ C, who, mark }) {
    return foes(C).map((f) => { const id = CALENDAR[f.last.i], w = who(f.c, f.c[0] === '#' ? 'nat' : id); return `<div class="row">${mark(w)}<b>${w.name}<small>${w.team}</small></b><small>${tr('Gần nhất')}: ${describe(C, id).name} · ${STAGE[f.last.k]} · ${f.last.s}</small><em class="${f.w > f.l ? 'up' : f.w < f.l ? 'down' : ''}">${wl(f.w, f.l)}</em></div>`; }).join('') || none(tr('Chưa gặp ai'));
  },
  tale({ C }) {
    const on = settings.story !== false, seg = `<div class="tales"><span>${tr('Xem cảnh truyện khi chơi')}</span><div class="seg">${[[1, tr('Bật')], [0, tr('Tắt')]].map(([v, l]) => `<button data-act="tales" data-v2="${v}" aria-pressed="${!!v === on}">${l}</button>`).join('')}</div></div>`;
    return seg + ((C.tale || []).map((t) => `<details><summary>${emblem(describe(C, CALENDAR[t.i]))}<b>${tr('Mùa %d', t.y)} · ${describe(C, CALENDAR[t.i]).name}</b><small>${t.l[0]?.[2] || ''}</small></summary>${t.l.map(([by, name, text]) => `<p class="${by}"><b>${name}</b>${text}</p>`).join('')}</details>`).reverse().join('') || none(tr('Chưa có cảnh nào')));
  },
};
export function drawRecord(tab, d) {
  for (const b of document.getElementById('rc-tabs').children) b.setAttribute('aria-pressed', b.dataset.tab === tab);
  const body = document.getElementById('rc-body');
  body.className = `record ${tab}`; body.innerHTML = DRAW[tab](d); body.scrollTop = 0;
}
/** Dải các trận của mình, nằm dưới nhánh đấu khi xem lại. */
export const legs = (e, who) => `<div class="legs" data-allow-scroll>${e.b.map(([k, c, win, s, d]) => `<div class="${win ? 'up' : 'down'}"><small>${STAGE[k]}</small><b>${who(c).short}</b><span>${s}</span>${d ? `<i>${d.replaceAll(' ', ' · ')}</i>` : ''}</div>`).join('')}</div>`;
