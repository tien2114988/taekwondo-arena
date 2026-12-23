/** Các màn của chế độ Giải đấu: chọn nước, lịch giải, nhánh đấu, bục nhận giải, xếp hạng thế giới. Luật nằm ở career/career.js. */
import { settings } from '../core/settings.js';
import { NATIONS, STAGE, newCareer, season, eventNow, need, points, ranking, rankOf, enter, played, bout, finish, who, strength, places, award } from '../career/career.js';
import { btn, head, el } from './lobby.js';
import { icon } from './icons.js';
import { esc } from './hud.js';

const KEY = 'tkd-career', num = (n) => String(Math.round(n * 10) / 10).replace('.', ',');
const grade = (g) => (g ? `<i class="grade g${g}">G${g}</i>` : '');
const PRIZE = { 1: 'Huy chương vàng', 2: 'Huy chương bạc', 3: 'Huy chương đồng', 5: 'Hạng 5', 7: 'Hạng 7', 9: 'Hạng 9', 11: 'Hạng 11', 17: 'Hạng 17' };
const flagged = (n) => `<i class="flag">${n.flag}</i><b>${n.name}</b>`; // tên đã lọc từ trước, xem who()

export const CAREER_SCREENS = [
  ['nation', `${head('Chọn quốc gia')}<div class="nations" data-allow-scroll>${Object.values(NATIONS).map((n) => `<button class="btn" data-act="nation" data-code="${n.code}">${flagged(n)}</button>`).join('')}</div>`, 'page'],
  ['renew', `<h2>Đổi quốc gia?</h2><p class="note">Điểm và huy chương sẽ mất hết</p><nav>${btn('career', 'Giữ lại', 'primary')}${btn('renewed', 'Làm lại từ đầu', 'ghost')}</nav>`],
  ['career', `${head('<span id="cr-me"></span>', '<span id="cr-medals" class="medals"></span><button class="btn ghost" data-act="world" id="cr-rank"></button>')}<div class="season"><ol id="cr-list" data-allow-scroll></ol><div class="next" id="cr-next"></div></div>`, 'page'],
  ['draw', `${head('<span id="cr-cup"></span>', '', 'career')}<div class="bracket" id="cr-bracket" data-allow-scroll></div><div class="bar2" id="cr-bout"></div>`, 'page'],
  ['prize', `<h2 id="cr-prize"></h2><div class="podium" id="cr-podium"></div><p class="gain" id="cr-gain"></p>${btn('career', 'Tiếp tục', 'gold')}`, 'result'],
  ['world', `${head('Xếp hạng thế giới', '', 'career')}<div class="list world"><ol id="cr-world" data-allow-scroll></ol></div>`, 'page'],
];

export class CareerScreens {
  /** @param {{menu:object, onHome:()=>void}} d onHome: bỏ trận đang có, về cảnh nền */
  constructor(d) {
    Object.assign(this, d);
    this.live = false; // đang trong một trận chưa ngã ngũ
    this.$ = (s) => document.getElementById('cr-' + s);
    try { const c = JSON.parse(localStorage.getItem(KEY)); if (c?.v === 1 && NATIONS[c.me]) this.C = c; } catch { /* chưa có hoặc hỏng thì chọn nước lại */ }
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
      case 'career': if (this.C) this.showCareer(); else this.menu.show('nation'); return true;
      case 'nation': this.C = newCareer(data.code); this.save(); this.showCareer(); return true;
      case 'renewed': this.menu.show('nation'); return true;
      case 'enter': if (!this.C.cup) { enter(this.C); this.save(); this.showDraw(true); } else this.showDraw(); return true;
      case 'pass': finish(this.C); this.save(); this.showCareer(); return true;
      case 'fight': this.fight(); return true;
      case 'bracket': this.onHome(); this.showDraw(); return true;
      case 'prize': { const r = finish(this.C); this.save(); this.showPrize(r); return true; }
      case 'world': this.showWorld(); return true;
      default: return false;
    }
  }

  fight() {
    const { C } = this, { k, foe } = bout(C), me = NATIONS[C.me], f = who(C, foe), stage = STAGE[k];
    this.live = true;
    this.menu.start({ type: 'ai', career: { title: `${eventNow(C).name} · ${stage}`, stage: stage.toUpperCase(), me: [settings.name || me.name, me.name, me.flag], foe: [f.name, 'Giáp đỏ', f.flag], level: strength(C, foe) } });
  }
  /** Trận vừa ngã ngũ: ghi ngay, để tải lại trang không đánh lại được trận đã thua. */
  report(win, rounds) { if (!this.live) return; this.live = false; played(this.C, win, [rounds.chung, rounds.hong]); this.save(); }

  showCareer() {
    const { C } = this, ev = eventNow(C), [ok, why] = need(C, ev.id);
    this.$('me').innerHTML = flagged(NATIONS[C.me]);
    this.$('medals').innerHTML = C.medals.map((n, i) => `<i class="md m${i + 1}">${n}</i>`).join('');
    this.$('rank').innerHTML = `Hạng ${rankOf(C)} · ${icon('trophy')} ${num(points(C))}`;
    this.$('list').innerHTML = season(C).map((e) => `<li class="${e.now ? 'me' : e.past ? 'past' : ''}">${e.past ? icon('check') : !need(C, e.id)[0] ? icon('lock') : icon('medal')}<b>${e.name}</b>${grade(e.g)}</li>`).join('');
    this.$('next').innerHTML = `<small>Năm ${C.year}</small><h3>${ev.name}</h3><p>${ev.g ? `${grade(ev.g)} Vô địch +${award(ev.g, 1)}` : ev.id === 'nat' ? 'Chọn người vào đội tuyển' : 'Lấy suất dự Olympic'}</p>${why ? `<p class="${ok ? 'ok' : 'no'}">${icon(ok ? 'check' : 'lock')} ${why}</p>` : ''}
      ${C.cup ? btn('enter', 'Đấu tiếp', 'gold') : ok ? btn('enter', 'Tham dự', 'gold') + btn('pass', 'Bỏ qua', 'ghost') : btn('pass', 'Giải sau', 'primary')}
      <button class="link" data-act="renew">Đổi quốc gia</button>`;
    this.menu.show('career');
    this.$('list').querySelector('.me').scrollIntoView({ block: 'nearest' });
  }

  /** Giải trong nước thì ai cũng cùng một nước nên mình hiện bằng tên người chơi. */
  who(c, id) { const n = who(this.C, c); return id === 'nat' && c === this.C.me && settings.name ? { ...n, name: esc(settings.name) } : n; }

  /** @param {boolean} fresh vừa bốc thăm: tên hiện dần, hạt giống trước rồi tới người bốc thăm */
  showDraw(fresh = false) {
    const { C } = this, { cup } = C, ev = eventNow(C), b = bout(C), first = cup.stages[0].ms;
    let lot = cup.seeds.length;
    const row = (c, m, cls = '') => {
      if (!c) return `<span class="slot off">${c === null ? 'Miễn' : ''}</span>`;
      const n = this.who(c, cup.id), seed = cup.seeds.indexOf(c), [s1, s2] = m.s.split('–');
      const delay = fresh && m.k0 ? ` style="--d:${((seed < 0 ? lot++ : seed) * 0.09).toFixed(2)}s"` : '';
      return `<span class="slot ${c === C.me ? 'me' : ''} ${m.w && m.w !== c ? 'out' : ''} ${delay ? 'lot' : ''} ${cls}"${delay}>${flagged(n)}${seed < 0 ? '' : `<small>${seed + 1}</small>`}<u>${m.s ? (c === m.a ? s1 : s2) : ''}</u></span>`;
    };
    const match = (m, k0) => `<div class="mt ${m.a && m.b && !m.w && (m.a === C.me || m.b === C.me) ? 'mine' : ''}">${row(m.a, { ...m, k0 })}${row(m.b, { ...m, k0 })}</div>`;
    const col = (k, ms, k0) => `<section><h4>${STAGE[k]}</h4><div>${ms.map((m) => match(m, k0)).join('')}</div></section>`;
    const main = { 16: ['r32', 'r16', 'qf', 'sf', 'f'], 8: ['r16', 'qf', 'sf', 'f'], 4: ['qf', 'sf', 'f'], 2: ['sf', 'f'] }[first.length].slice(0, cup.stop === 2 ? -1 : undefined);
    const got = (k, n) => cup.stages.find((s) => s.k === k)?.ms || Array.from({ length: n }, () => ({ s: '' }));
    const box = this.$('bracket');
    box.classList.toggle('fresh', fresh); box.style.setProperty('--end', `${first.length * 0.18 + 0.4}s`);
    this.$('cup').innerHTML = `${ev.name} ${grade(ev.g)}`;
    box.innerHTML = `<div class="cols">${main.map((k, i) => col(k, got(k, first.length >> i), !i)).join('')}</div>${cup.id === 'oly' ? `<div class="cols extra">${col('rep', got('rep', 2))}${col('br', got('br', 2))}</div>` : ''}`;
    if (b) { const f = who(C, b.foe); this.$('bout').innerHTML = `<p>${STAGE[b.k]} gặp ${flagged(f)}</p>${btn('fight', 'Vào trận', 'gold')}`; }
    else this.$('bout').innerHTML = `<p>${this.standing(cup)}</p>${btn('prize', 'Nhận kết quả', 'gold')}`;
    this.menu.show('draw');
    const mine = box.querySelector('.mine') || [...box.querySelectorAll('.me')].at(-1);
    if (mine) { const a = mine.getBoundingClientRect(), o = box.getBoundingClientRect(); box.scrollBy(a.left - o.left - (o.width - a.width) / 2, a.top - o.top - (o.height - a.height) / 2); }
  }
  standing(cup) { const p = places(cup)[this.C.me]; return cup.id === 'qual' ? (p === 1 ? 'Giành suất Olympic' : 'Chưa có suất Olympic') : PRIZE[p]; }

  showPrize(r) {
    const { C } = this, medal = r.place <= 3, qual = r.id === 'qual';
    this.menu.screens.prize.classList.toggle('win', qual ? r.quota : medal);
    this.$('prize').textContent = qual ? (r.quota ? 'Có suất Olympic' : 'Lỡ suất Olympic') : PRIZE[r.place];
    // bục: hạng 2 – 1 – 3 – 3
    this.$('podium').replaceChildren(...(qual ? [] : [1, 0, 2, 3]).filter((i) => r.podium[i]).map((i) => {
      const c = r.podium[i], p = Math.min(3, i + 1), s = el('div', `step p${p} ${c === C.me ? 'me' : ''}`);
      s.innerHTML = `${i ? '' : `<i class="crown">${icon('crown')}</i>`}${flagged(this.who(c, r.id))}<u>${p}</u>`;
      return s;
    }));
    this.$('gain').innerHTML = r.g ? `<b>+${num(r.pts)}</b> điểm${r.rank !== r.before ? ` · Hạng ${r.before} → <b>${r.rank}</b>` : ''}` : '';
    this.menu.show('prize');
  }

  showWorld() {
    const { C } = this;
    this.$('world').innerHTML = ranking(C).map((r, i) => `<li class="${r.c === C.me ? 'me' : ''}"><i class="no">${i + 1}</i>${flagged(NATIONS[r.c])}<span class="pts">${icon('trophy')}${num(r.pts)}</span></li>`).join('');
    this.menu.show('world');
    this.$('world').querySelector('.me').scrollIntoView({ block: 'center' });
  }
}
