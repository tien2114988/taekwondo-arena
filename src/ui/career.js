/** Các màn của chế độ Giải đấu: chọn nước và tỉnh thành, mùa giải, nhánh đấu, bục nhận giải, xếp hạng. Luật nằm ở career/career.js. */
import { MEDAL as MEDAL_GOLD, add } from '../core/purse.js';
import { settings } from '../core/settings.js';
import { lang, tr } from '../core/lang.js';
import { NATIONS, UNITS, STAGE, newCareer, migrate, season, eventNow, describe, need, points, ranking, rankOf, table, enter, played, bout, finish, who, strength, LATE, places, award, entrants, lands } from '../career/career.js';
import { btn, head, el } from './parts.js';
import { icon } from './icons.js';
import { emblem, tint } from './emblems.js';
import { esc } from './hud.js';
import { IOC, myUnit } from '../fighters/unit.js';
import { sides } from './bracket.js';
import { PRIZE as MEDAL } from './award.js';

const KEY = 'tkd-career', num = (n) => String(Math.round(n * 10) / 10).replace('.', /^(vi|pt|fr|tr)$/.test(lang) ? ',' : '.');
const PRIZE = { ...MEDAL, 5: tr('Hạng 5'), 7: tr('Hạng 7'), 9: tr('Hạng 9'), 11: tr('Hạng 11'), 17: tr('Hạng 17'), 33: tr('Dừng ở vòng loại') };
const crest = (u) => `<i class="crest" style="--h:${(UNITS[u].i * 47) % 360}">${u}</i>`;
const mark = (w) => (w.crest ? crest(w.crest) : `<i class="flag">${w.flag}</i>`);
const GROUPS = { sea: tr('Đông Nam Á'), as: tr('Châu Á'), eu: tr('Châu Âu'), am: tr('Châu Mỹ'), af: tr('Châu Phi'), oc: tr('Châu Đại Dương') };
const GOAL = {
  nat: tr('Vào tứ kết là lên đội tuyển'), gp1: tr('Vào chung kết là có vé dự Masters Final'), chal: tr('Vào chung kết là có vé Siêu Cúp'),
  slam: tr('Nhất bảng Siêu Cúp có vé thẳng tới Đại hội Thế giới'), qual: tr('Vào chung kết là có vé Đại hội Thế giới'),
};
GOAL.gp2 = GOAL.gp3 = GOAL.gp1;

export const CAREER_SCREENS = [
  ['nation', `${head(tr('Chọn quốc gia'))}<div class="picks" data-allow-scroll>${Object.entries(GROUPS).map(([r, l]) => `<h3>${l}</h3><div>${Object.values(NATIONS).filter((n) => n.region === r).map((n) => `<button data-act="nation" data-code="${n.code}"><i class="flag">${n.flag}</i><b>${n.name}</b></button>`).join('')}</div>`).join('')}</div>`, 'page'],
  ['unit', `${head(tr('Bạn đấu cho đoàn nào?'), '', 'renewed')}<div class="picks units" data-allow-scroll><div>${Object.values(UNITS).map((u) => `<button data-act="unit" data-code="${u.code}">${crest(u.code)}<b>${u.name}</b><em>${'★'.repeat(u.str >= 1150 ? 3 : u.str >= 970 ? 2 : 1)}</em></button>`).join('')}</div></div>`, 'page'],
  ['renew', `<h2>${tr('LÀM LẠI TỪ ĐẦU?')}</h2><p class="note">${tr('Điểm và huy chương sẽ mất hết')}</p><nav>${btn('career', tr('Giữ lại'), 'primary')}${btn('renewed', tr('Làm lại'), 'ghost')}</nav>`],
  ['career', `${head('<span id="cr-me"></span>', '<span id="cr-medals" class="medals"></span><button class="btn ghost" data-act="world" id="cr-rank"></button>')}<div class="hero" id="cr-hero"></div><ol class="road" id="cr-road" data-allow-scroll></ol>`, 'page ev'],
  ['draw', `${head('<span id="cr-cup"></span>', '', 'career')}<div class="bk" id="cr-bracket"></div><div class="fixture" id="cr-bout"></div>`, 'page ev'],
  ['prize', `<div class="won" id="cr-prize"></div><div class="podium" id="cr-podium"></div><p class="gain" id="cr-gain"></p>${btn('career', tr('TIẾP TỤC'), 'gold')}`, 'result ev'],
  ['world', `${head(tr('Xếp hạng'), '<div class="seg" id="cr-tabs"></div>', 'career')}<div class="list world"><ol id="cr-world" data-allow-scroll></ol></div>`, 'page'],
];

export class CareerScreens {
  /** @param {{menu:object, onHome:()=>void, onAward:(a:object)=>void}} d onHome: bỏ trận đang có, về cảnh nền; onAward: lễ trao huy chương */
  constructor(d) {
    Object.assign(this, d);
    this.live = false; // đang trong một trận chưa ngã ngũ
    this.$ = (s) => document.getElementById('cr-' + s);
    try { const c = JSON.parse(localStorage.getItem(KEY)); if (NATIONS[c?.me]) this.C = migrate(c); } catch { /* chưa có hoặc hỏng thì chọn nước lại */ }
  }
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.C)); } catch { /* chế độ ẩn danh */ } }

  /** @returns {boolean} nút này có thuộc chế độ Giải đấu không */
  act(act, data = {}) {
    if (this.live) { // bỏ giữa chừng là thua, nên hỏi lại
      if (act === 'quit') { this.menu.show('leave'); return true; }
      if (act === 'stay') { this.menu.show('pause'); return true; }
      if (act === 'leave') { this.report(false, { chung: 0, hong: 2 }); this.onHome(); this.showDraw(); return true; }
    }
    switch (act) {
      case 'career': if (!this.C) this.menu.show('nation'); else if (this.C.me === 'VN' && !this.C.unit) this.menu.show('unit'); else this.showCareer(); return true;
      case 'nation': if (data.code === 'VN') { this.C = null; this.menu.show('unit'); } else this.begin(data.code); return true;
      case 'unit': if (this.C) { this.C.unit = data.code; this.save(); this.showCareer(); } else this.begin('VN', data.code); return true;
      case 'renewed': this.menu.show('nation'); return true;
      case 'look': this.showCareer(+data.i); return true;
      case 'enter': if (!this.C.cup) { enter(this.C); this.save(); this.showDraw(true); } else this.showDraw(); return true;
      case 'pass': { const { C } = this, y = C.year; do finish(C); while (C.year === y && !need(C, eventNow(C).id)[0]); this.save(); this.showCareer(); return true; } // giải chưa đủ điều kiện thì qua luôn một lượt
      case 'fight': this.fight(); return true;
      case 'bracket': this.onHome(); this.showDraw(); return true;
      case 'prize': { const ev = eventNow(this.C), r = finish(this.C); this.save(); if (r.id !== 'qual') r.gold = add(MEDAL_GOLD[r.place] || 0); this.showPrize(r, ev); return true; }
      case 'world': this.showWorld(data.tab); return true;
      default: return false;
    }
  }
  begin(me, unit) { this.C = newCareer(me, unit); this.save(); this.showCareer(); }

  /** Võ sĩ `c` ở giải đang đánh; mình thì hiện tên người chơi. */
  who(c, id = eventNow(this.C).id) { const w = who(this.C, c, id); return c === this.C.me ? { ...w, name: esc(settings.name || tr('Bạn')), short: esc(settings.name || tr('Bạn')) } : w; }
  /** Tên, đoàn kèm hạng, cờ, cờ dạng chữ cho bảng điểm, chữ trên áo. */
  card(c) { const w = this.who(c); return [c === this.C.me ? settings.name || tr('Bạn') : w.name, c[0] === '#' || w.crest ? w.team : tr('%s · Hạng %d', w.team, rankOf(this.C, c)), mark(w), w.crest ? '' : w.flag, this.unit(c, w)]; }
  /** Chữ trên áo: giải trong nước là tên đoàn, giải quốc tế là mã nước. */
  unit(c, w) { const u = w.crest || c[0] === '#' ? w.team.toUpperCase() : IOC[c]; return c === this.C.me ? myUnit(u) : u; }

  fight() {
    const { C } = this, { k, foe, side } = bout(C), stage = STAGE[k], [chung, hong] = (side === 'chung' ? [C.me, foe] : [foe, C.me]).map((c) => this.card(c));
    this.live = true;
    this.menu.start({ type: 'ai', career: { foe: [this.who(foe).name, foe[0] === '#' ? C.me : foe], id: C.cup.id, title: `${eventNow(C).name} · ${stage}`, board: [eventNow(C).name.toUpperCase(), stage.toUpperCase()], side, chung, hong, level: levelOf(C, foe, C.cup.id), late: LATE.includes(k) } });
    this.side = side;
  }
  /** Trận vừa ngã ngũ: ghi ngay, để tải lại trang không đánh lại được trận đã thua. */
  report(win, rounds) { if (!this.live) return; this.live = false; played(this.C, win, this.side === 'hong' ? [rounds.hong, rounds.chung] : [rounds.chung, rounds.hong]); this.save(); }

  theme(id, ev) { this.menu.screens[id].style.cssText = tint(ev); }

  /** @param {number} [look] xem giải khác trong mùa, mặc định là giải đang tới */
  showCareer(look = this.C.i) {
    const { C } = this, evs = season(C), ev = evs[look], [ok, why] = need(C, ev.id), me = this.who(C.me, 'nat'), here = look === C.i, free = ev.id === 'qual' && why === tr('Đã có vé thẳng tới Đại hội Thế giới'), goal = ev.id === 'nat' && !C.unit ? tr('Có huy chương là lên đội tuyển') : ev.id === 'cont' ? tr('Vào tứ kết là có vé dự %s', describe(C, 'games').name) : GOAL[ev.id], n = entrants(C, ev.id).length, all = lands(C, ev.id);
    this.theme('career', ev);
    this.$('me').innerHTML = `${mark(me)}<span><b>${me.name}</b><small>${me.crest ? `${me.team} · ` : ''}${NATIONS[C.me].name}</small></span>`;
    this.$('medals').innerHTML = C.medals.map((x, i) => `<i class="md m${i + 1}">${x}</i>`).join('');
    this.$('rank').innerHTML = `${icon('trophy')} ${tr('Hạng %d · %s điểm', rankOf(C), num(points(C)))}`;
    const gain = ev.g ? tr('+%s điểm', num(award(ev.g, 1))) : ev.id === 'slam' ? tr('+%d điểm Siêu Cúp', 100) : '', chips = [ev.id === 'nat' && C.unit ? tr('%d đoàn', n) : ev.id === 'nat' ? tr('%d đội', n) : tr('%d nước', all || n), all && tr('%d võ sĩ mỗi hạng cân', n), ev.g ? tr('Hệ số G%d', ev.g) : '', gain && `${icon('trophy')} ${gain}`];
    const state = ev.past ? `<p class="done">${ev.place ? PRIZE[ev.place] : tr('Không dự')}</p>` : !here ? `<p class="done">${tr('Sắp tới')}</p>`
      : C.cup ? btn('enter', tr('Đấu tiếp'), 'gold') : ok ? btn('enter', tr('THAM DỰ'), 'gold') + btn('pass', tr('Bỏ qua'), 'ghost') : btn('pass', tr('Giải sau'), 'primary');
    this.$('hero').innerHTML = `${emblem(ev)}<div class="what"><small>${tr('Mùa %d', C.year)}</small><h3>${ev.name}</h3><p class="chips">${chips.filter(Boolean).map((c) => `<span>${c}</span>`).join('')}</p>
      ${goal ? `<p>${goal}</p>` : ''}${why && !ev.past ? `<p class="${ok || free ? 'ok' : 'no'}">${icon(ok || free ? 'check' : 'lock')} ${why}</p>` : ''}</div><div class="go">${state}</div>`;
    this.$('road').innerHTML = evs.map((e, i) => `<li><button data-act="look" data-i="${i}" class="${e.now ? 'now' : e.past ? 'past' : ''} ${i === look ? 'on' : ''}" style="${tint(e)}">${emblem(e)}<b>${e.name}</b>${e.past ? (e.place && e.place <= 3 ? `<i class="md m${e.place}">${e.place}</i>` : `<i class="md">${e.place || '–'}</i>`) : need(C, e.id)[0] ? '' : `<i class="md">${icon('lock')}</i>`}</button></li>`).join('')
      + `<li><button data-act="renew" class="again"><b>${tr('Đánh lại từ đầu')}</b></button></li>`;
    this.menu.show('career');
    const li = this.$('road').children[look], road = this.$('road');
    road.scrollLeft = li.offsetLeft - road.offsetLeft - (road.clientWidth - li.offsetWidth) / 2;
  }

  /** @param {boolean} fresh vừa bốc thăm: tên hiện dần, hạt giống trước rồi tới người bốc thăm */
  showDraw(fresh = false) {
    const { C } = this, { cup } = C, ev = eventNow(C), b = bout(C), got = (k) => cup.stages.find((s) => s.k === k)?.ms, base = cup.main || cup.stages[0].ms, size = base.length;
    const main = ['r32', 'r16', 'qf', 'sf', 'f'].slice({ 16: 0, 8: 1, 4: 2, 2: 3 }[size]), blank = { s: '' };
    let lot = cup.seeds.length;
    this.theme('draw', ev);
    /** Một dòng tên. `full`: cột ngoài cùng, ghi đủ tên. */
    const slot = (c, m, full) => {
      if (!c || c[0] === '?') return `<span class="slot tbd">${c ? tr('Vòng loại') : ''}</span>`;
      const w = this.who(c, cup.id), seed = cup.seeds.indexOf(c), [s1, s2] = m.s.split('–');
      return `<span class="slot ${c === C.me ? 'me' : ''} ${m.w ? (m.w === c ? 'win' : 'out') : ''}"${full && fresh ? ` style="--d:${((seed < 0 ? lot++ : seed) * 0.08).toFixed(2)}s"` : ''}>${mark(w)}${full && seed >= 0 ? `<i>${seed + 1}</i>` : ''}<b>${full && size < 16 ? w.name : w.short}</b><u>${m.s ? (c === m.a ? s1 : s2) : ''}</u></span>`;
    };
    const mine = (m) => (m.a === C.me || m.b === C.me ? (m.a && m.b && !m.w ? 'mine' : m.w === C.me ? 'lit' : '') : '');
    const match = (m, full, duo) => `<div class="mt ${duo ? 'duo' : ''} ${mine(m)}">${m.a === null || m.b === null ? slot(m.a || m.b, m, full) : slot(m.a, m, full) + slot(m.b, m, full)}</div>`;
    const cell = (m, full, duo) => `<div class="cell ${mine(m)}">${match(m, full, duo)}</div>`;
    const big = size === 16 ? 1 : 0, [left, right] = sides(main.slice(0, -1).map((k, i) => ({ name: STAGE[k], ms: got(k) || (i ? Array(size >> i).fill(blank) : base), cls: k === 'r32' ? 'flags' : i === big ? 'wide' : '' })), (m, i) => cell(m, i === big, main[i] === 'r32'));
    const sf = got('sf'), top = cup.stop === 2 ? { a: sf?.[0].w, b: sf?.[1].w, w: '', s: '' } : got('f')?.[0] || blank;
    const extra = (k) => `<div><h4>${STAGE[k]}</h4>${(got(k) || [blank, blank]).map((m) => match(m, false)).join('')}</div>`;
    const box = this.$('bracket');
    box.className = `bk n${size * 2} ${fresh ? 'fresh' : ''} ${cup.id === 'oly' ? 'rep' : ''}`; box.style.setProperty('--end', `${size * 0.16 + 0.4}s`);
    box.innerHTML = `${left}<div class="mid">${emblem(ev)}<h4>${cup.stop === 2 ? tr('Vé Thế giới') : tr('Chung kết')}</h4>${match(top, false)}</div>${right}${cup.id === 'oly' ? `<div class="bronze">${extra('rep')}${extra('br')}</div>` : ''}`;
    this.$('cup').innerHTML = ev.name;
    if (b) { const face = (c, r) => { const w = this.who(c), t = this.card(c)[1]; return `<div class="face ${r}">${mark(w)}<span><b>${w.name}</b><small>${t}</small></span></div>`; }; this.$('bout').innerHTML = `${face(b.side === 'chung' ? C.me : b.foe, 'chung')}<em>${STAGE[b.k]}</em>${face(b.side === 'chung' ? b.foe : C.me, 'hong')}${btn('fight', tr('VÀO TRẬN'), 'gold')}`; }
    else this.$('bout').innerHTML = `<p>${this.standing(cup)}</p>${btn('prize', tr('NHẬN KẾT QUẢ'), 'gold')}`;
    this.menu.show('draw');
  }
  standing(cup) { const p = places(cup)[this.C.me]; return cup.id === 'qual' ? (p === 1 ? tr('Giành vé Thế giới') : tr('Chưa có vé Thế giới')) : PRIZE[p]; }

  showPrize(r, ev) {
    const { C } = this, medal = r.place <= 3, qual = r.id === 'qual';
    const pts = r.slam ? tr('+%d điểm Siêu Cúp', r.slam) : r.g ? tr('+%s điểm', num(r.pts)) : '', gain = [pts, r.rank === r.before || r.id === 'nat' ? '' : tr('Hạng %d → %d', r.before, r.rank), r.gold && tr('+%d xu', r.gold)].filter(Boolean).join(' · ');
    if (medal && !qual) return this.onAward({ ev, sub: ev.name, place: r.place, gain, act: 'career', label: tr('TIẾP TỤC'), rows: r.podium.slice(0, 4).map((c, i) => { const w = this.who(c, r.id); return { place: Math.min(3, i + 1), name: w.name, mark: mark(w), flag: ev.id === 'nat' || w.crest ? '' : w.flag, note: w.team, me: c === C.me, code: c[0] === '#' ? C.me : c, unit: this.unit(c, w) }; }) });
    this.theme('prize', ev);
    this.menu.screens.prize.classList.toggle('win', !!r.quota);
    this.$('prize').innerHTML = `${emblem(ev)}<div><small>${ev.name}</small><h2>${qual ? (r.quota ? tr('Có vé Thế giới') : tr('Lỡ vé Thế giới')) : PRIZE[r.place]}</h2></div>`;
    // bục: hạng 2 – 1 – 3 – 3
    this.$('podium').replaceChildren(...(qual ? [] : [1, 0, 2, 3]).filter((i) => r.podium[i]).map((i) => {
      const c = r.podium[i], p = Math.min(3, i + 1), s = el('div', `step p${p} ${c === C.me ? 'me' : ''}`), w = this.who(c, r.id);
      s.innerHTML = `${mark(w)}<b>${w.name}</b><small>${w.team}</small><u>${p}</u>`;
      return s;
    }));
    this.$('gain').innerHTML = gain;
    this.menu.show('prize');
  }

  /** @param {'rank'|'tour'|'slam'} tab bảng thế giới, mùa Masters, mùa Siêu Cúp */
  showWorld(tab = 'rank') {
    const { C } = this, rows = tab === 'rank' ? ranking(C) : table(C, tab), ticket = { rank: () => false, tour: (c) => C.gpf.includes(c), slam: (c, i) => !i }[tab];
    this.$('tabs').innerHTML = [['rank', tr('Thế giới')], ['tour', 'Masters'], ['slam', tr('Siêu Cúp')]].map(([t, l]) => `<button data-act="world" data-tab="${t}" aria-pressed="${t === tab}">${l}</button>`).join('');
    this.$('world').innerHTML = rows.map((r, i) => { const w = this.who(r.c, ''); return `<li class="${r.c === C.me ? 'me' : ''}"><i class="no">${i + 1}</i>${mark(w)}<b>${w.name}<small>${w.team}</small></b>${ticket(r.c, i) ? `<em>${icon('check')} ${tr('Có vé')}</em>` : ''}<span class="pts">${icon('trophy')}${num(r.pts)}</span></li>`; }).join('') || `<p class="note">${tab === 'tour' ? tr('Mùa này chưa đánh chặng nào') : tr('Chưa có giải Siêu Cúp nào')}</p>`;
    this.menu.show('world');
    this.$('world').querySelector('.me')?.scrollIntoView({ block: 'center' });
  }
}
