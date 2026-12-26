/** Các màn của chế độ Giải đấu: chọn nước và tỉnh thành, mùa giải, nhánh đấu, bục nhận giải, xếp hạng. Luật nằm ở career/career.js. */
import { MEDAL as MEDAL_GOLD, add } from '../core/purse.js';
import { settings, setSetting } from '../core/settings.js';
import { lang, tr } from '../core/lang.js';
import { NATIONS, UNITS, STAGE, newCareer, migrate, season, eventNow, describe, need, points, ranking, rankOf, table, enter, played, bout, finish, who, levelOf, LATE, places, award, entrants, lands, strength } from '../career/career.js';
import * as camp from '../career/camp.js';
import * as story from '../career/story.js';
import { jot, scores, tally } from '../career/record.js';
import { isWoman } from '../fighters/looks.js';
import { btn, head, el } from './parts.js';
import { icon } from './icons.js';
import { emblem, tint } from './emblems.js';
import { esc } from './hud.js';
import { IOC, myUnit } from '../fighters/unit.js';
import { sides } from './bracket.js';
import { RECORD_SCREEN, drawRecord, legs, medalTag } from './record.js';
import { WAIT } from '../core/weighin.js';
import { PRIZE as MEDAL } from './award.js';

const KEY = 'tkd-career', num = (n) => String(Math.round(n * 10) / 10).replace('.', /^(vi|pt|fr|tr)$/.test(lang) ? ',' : '.');
export const sign = (v) => (v > 0 ? '+' : '−') + num(Math.abs(v));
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
  ['career', `${head('<span id="cr-me"></span>', '<button class="btn ghost medals" data-act="record" id="cr-medals"></button><button class="btn ghost" data-act="world" id="cr-rank"></button>')}<div class="hero" id="cr-hero"></div><ol class="road" id="cr-road" data-allow-scroll></ol>`, 'page ev'],
  ['camp', `${head('<span id="cr-for"></span>', '', 'road')}<div class="camp" id="cr-camp"></div>`, 'page ev'],
  ['draw', `${head('<span id="cr-cup"></span>', '', 'career')}<div class="bk" id="cr-bracket"></div><p class="taunt" id="cr-taunt" hidden></p><div class="fixture" id="cr-bout"></div>`, 'page ev'],
  ['prize', `<div class="won" id="cr-prize"></div><div class="podium" id="cr-podium"></div><p class="gain" id="cr-gain"></p>${btn('career', tr('TIẾP TỤC'), 'gold')}`, 'result ev'],
  RECORD_SCREEN,
  ['world', `${head(tr('Xếp hạng'), '<div class="seg" id="cr-tabs"></div>', 'career')}<div class="list world"><ol id="cr-world" data-allow-scroll></ol></div>`, 'page'],
  ['story', `<button class="say" data-act="say"><b id="cr-by"></b><span id="cr-line" aria-live="polite"></span><i>›</i></button><nav id="cr-picks"></nav><nav class="hush">${btn('straight', tr('Vào thẳng giải'), 'primary')}${btn('hush', tr('Bỏ qua'), 'ghost')}</nav>`, 'tale'],
];

export class CareerScreens {
  /** @param {{menu:object, onHome:()=>void, onAward:(a:object)=>void, onStage:(sc:object, cast:object)=>void, onLine:(i:number)=>void, onRush:()=>void}} d onHome: bỏ trận đang có, về cảnh nền; onAward: lễ trao huy chương; onStage, onLine: dựng cảnh truyện, tới câu nào; onRush: khỏi chờ người bước lên cân */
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
      if (act === 'leave') { this.report(false, { chung: this.side === 'hong' ? 2 : 0, hong: this.side === 'hong' ? 0 : 2 }); this.back(); return true; }
    }
    switch (act) {
      case 'career': if (!this.C) this.menu.show('nation'); else if (this.C.me === 'VN' && !this.C.unit) this.menu.show('unit'); else { story.before(this.C); if (this.C.camp && !this.C.cup) this.prep(); else this.tell(() => this.showCareer()); } return true;
      case 'nation': if (data.code === 'VN') { this.C = null; this.menu.show('unit'); } else this.begin(data.code); return true;
      case 'unit': if (this.C) { this.C.unit = data.code; this.save(); this.showCareer(); } else this.begin('VN', data.code); return true;
      case 'renewed': this.menu.show('nation'); return true;
      case 'look': this.showCareer(+data.i); return true;
      case 'road': this.showCareer(); return true;
      case 'record': this.showRecord(data.tab); return true;
      case 'replay': this.showDraw(false, this.C.log[data.i], this.menu.current === 'record' ? 'record' : 'road'); return true;
      case 'tales': setSetting('story', data.v2 === '1'); this.showRecord(); return true;
      case 'enter': if (this.C.cup) this.showDraw(); else { if (!this.C.camp) camp.openCamp(this.C, isWoman(settings.look)); this.prep(); } return true;
      case 'job': this.job(data.job); return true;
      case 'sweat': camp.sweat(this.C); this.prep(); return true;
      case 'straight': this.straight(); return true;
      case 'pass': { const { C } = this, y = C.year; do this.close(); while (C.year === y && !need(C, eventNow(C).id)[0]); this.save(); this.act('career'); return true; } // giải chưa đủ điều kiện thì qua luôn một lượt
      case 'fight': this.fight(); return true;
      case 'bracket': this.back(); return true;
      case 'prize': { const ev = eventNow(this.C), r = this.close(); this.save(); if (r.id !== 'qual') r.gold = add(MEDAL_GOLD[r.place] || 0); this.showPrize(r, ev); return true; }
      case 'world': this.showWorld(data.tab); return true;
      case 'say': if (this.held) this.reveal(); else if (!this.ends()) this.line(this.at + 1); return true;
      case 'scale': this.line(this.at + 1); return true;
      case 'pick': story.pick(this.C, +data.i); this.line(this.at + 2); return true;
      case 'hush': this.hush(); return true;
      case 'told': this.told(); return true;
      case 'lesson': { const i = story.cure(this.C); this.note(this.sc); story.told(this.C); story.state(this.C).up = true; this.save(); this.menu.start({ type: 'train', lesson: i, story: true }); return true; }
      case 'trial': this.note(this.sc); this.fightTrial(); return true;
      case 'yield': this.note(this.sc); story.tried(this.C, false); this.save(); this.tell(); return true;
      default: return false;
    }
  }
  begin(me, unit) { this.C = newCareer(me, unit); this.save(); this.act('career'); }
  /** Khép giải hiện tại (vừa đánh xong hoặc bỏ qua) rồi ghi vào truyện. */
  close() { const { C } = this, { away } = story.state(C), there = eventNow(C).id === 'oly' && !!away && entrants(C, 'oly').includes(away), r = finish(C); story.after(C, r, there); return r; }
  /** Từ trận đấu trở ra. */
  back() { this.onHome(); this.tell(() => (this.C.cup ? this.showDraw() : this.showCareer())); }
  /** Vào nhánh đấu của giải đang tới. */
  join() { this.leaveStage(); enter(this.C); this.save(); this.showDraw(true); }
  /** Không coi truyện, không tập: thể lực bình thường, coi như đủ cân. */
  straight() { const { C } = this, s = story.state(C); if (s.who < 0) story.pick(C, 0); this.skim(); s.queue = []; C.camp = null; this.join(); }

  // ---------- cốt truyện ----------
  /** Kể hết các cảnh đang chờ rồi mới làm tiếp `next`. */
  tell(next = this.next) {
    const { C } = this, s = story.state(C);
    this.next = next;
    const { home, away } = this.load();
    if (!this.sc) { this.next = null; this.leaveStage(); return next(); }
    const off = settings.story === false;
    if (off && this.sc.end !== 'trial') return this.hush(); // không muốn xem truyện: vẫn ghi vào hồ sơ để đọc lại
    this.play({ me: this.unit(C.me, this.who(C.me, 'nat')), home: s.home && [home.name, s.home[0] === '#' ? C.me : s.home, this.unit(s.home, home)], away: s.away && [away.name, s.away, this.unit(s.away, away)] });
    if (off) this.line(this.sc.lines.length - 1);
  }
  /** Lấy cảnh đầu hàng đợi và tên người nói. */
  load() {
    const { C } = this, s = story.state(C), rival = (c, id) => (c ? this.who(c, id) : { short: '' }), me = this.who(C.me, 'nat'), home = rival(s.home, 'nat'), away = rival(s.away, '');
    this.names = { me: me.name, coach: tr('Thầy'), home: home.name, away: away.name };
    this.sc = story.scene(C, { me: me.short, home: home.short, away: away.short });
    return { home, away };
  }
  /** Dựng cảnh `sc` rồi hiện câu đầu. */
  play(cast) {
    this.staged = true;
    this.onStage(this.sc, cast);
    this.menu.screens.story.classList.toggle('ahead', /^(start|camp|snack)$/.test(this.sc.id) && need(this.C, eventNow(this.C).id)[0]); // chưa vào giải thì cho đi thẳng vào giải
    this.menu.show('story');
    this.line(0);
  }
  leaveStage() { clearTimeout(this.held); this.held = 0; if (this.staged) { this.staged = false; this.onHome(); } }
  told() { if (this.sc.id === 'weigh') { this.C.camp.on = true; return this.prep(); } this.note(this.sc); story.told(this.C); this.save(); this.tell(); }
  /** Chép cảnh vào hồ sơ. */
  note({ id, lines }) { const { who } = story.state(this.C); jot(this.C, id, lines.map(({ by, text }) => (by === 'ask' ? ['me', this.names.me, text[Math.max(0, who)]] : [by, this.names[by], text]))); }
  /** Lướt qua các cảnh đang chờ, dừng ở trận đấu tuyển. */
  skim() { const { C } = this, s = story.state(C); while (s.queue.length && s.queue[0] !== 'trial') { this.load(); this.note(this.sc); story.told(C); } }
  /** Bỏ qua hết các cảnh đang chờ; trận đấu tuyển thì vẫn phải chọn đánh hay nhường. */
  hush() {
    const { C, sc } = this, s = story.state(C);
    if (sc.end === 'trial') return this.line(sc.lines.length - 1);
    if (sc.id !== 'weigh') { if (s.who < 0) story.pick(C, 0); this.skim(); this.save(); return this.tell(); }
    this.told();
  }
  /** Hiện câu đang giấu trong lúc người ta bước lên cân. */
  reveal() { clearTimeout(this.held); this.held = 0; this.onRush(); this.menu.screens.story.classList.remove('hold'); }
  /** Câu cuối của cảnh có nút riêng thì phải bấm nút đó. */
  ends() { return this.$('picks').children.length > 0; }
  line(i) {
    const { lines, end } = this.sc, l = lines[i], last = i === lines.length - 1, ask = lines[i + 1]?.by === 'ask';
    if (!l) return this.told();
    this.at = i;
    if (i) this.onLine(i);
    clearTimeout(this.held); this.held = l.kg === undefined ? 0 : setTimeout(() => this.reveal(), WAIT * 1000);
    this.menu.screens.story.classList.toggle('hold', !!this.held);
    this.$('by').textContent = this.names[l.by]; this.$('by').parentElement.className = `say ${l.by}`;
    this.$('line').innerHTML = l.text;
    this.$('picks').innerHTML = ask ? lines[i + 1].text.map((t, k) => `<button class="btn" data-act="pick" data-i="${k}">${t}</button>`).join('')
      : last && end === 'trial' ? btn('trial', tr('VÀO TRẬN'), 'gold') + btn('yield', tr('Nhường suất này'), 'ghost') : last && end === 'lesson' ? btn('lesson', tr('TẬP NGAY'), 'gold') + btn('told', tr('Để sau'), 'ghost') : l.who === 1 && !this.held ? btn('scale', tr('LÊN CÂN'), 'gold') : '';
    this.menu.screens.story.classList.toggle('asks', this.ends());
    (this.$('picks').firstChild || this.$('by').parentElement).focus({ preventScroll: true });
  }
  /** Trận đấu tuyển với kình địch trong nước, ngoài nhánh đấu. */
  fightTrial() {
    const { C } = this, { home } = story.state(C), [chung, hong] = [C.me, home].map((c) => this.card(c, 'nat')), title = tr('Đấu tuyển');
    this.live = this.trial = true; this.side = 'chung';
    this.menu.start({ type: 'ai', career: { trial: true, foe: [this.who(home, 'nat').name, C.me], id: 'nat', title, board: [title.toUpperCase(), ''], side: 'chung', chung, hong, level: strength(C, home) } });
  }

  /** Võ sĩ `c` ở giải đang đánh; mình thì hiện tên người chơi. */
  who(c, id = eventNow(this.C).id) { const w = who(this.C, c, id); return c === this.C.me ? { ...w, name: esc(settings.name || tr('Bạn')), short: esc(settings.name || tr('Bạn')) } : w; }
  /** Tên, đoàn kèm hạng, cờ, cờ dạng chữ cho bảng điểm, chữ trên áo. */
  card(c, id) { const w = this.who(c, id); return [c === this.C.me ? settings.name || tr('Bạn') : w.name, c[0] === '#' || w.crest ? w.team : tr('%s · Hạng %d', w.team, rankOf(this.C, c)), mark(w), w.crest ? '' : w.flag, this.unit(c, w)]; }
  /** Chữ trên áo: giải trong nước là tên đoàn, giải quốc tế là mã nước. */
  unit(c, w) { const u = w.crest || c[0] === '#' ? w.team.toUpperCase() : IOC[c]; return c === this.C.me ? myUnit(u) : u; }

  fight() {
    const { C } = this, { k, foe, side } = bout(C), stage = STAGE[k], [chung, hong] = (side === 'chung' ? [C.me, foe] : [foe, C.me]).map((c) => this.card(c));
    this.live = true;
    this.menu.start({ type: 'ai', career: { foe: [this.who(foe).name, foe[0] === '#' ? C.me : foe], id: C.cup.id, title: `${eventNow(C).name} · ${stage}`, board: [eventNow(C).name.toUpperCase(), stage.toUpperCase()], side, daze: camp.daze(C), chung, hong, level: levelOf(C, foe, C.cup.id), late: LATE.includes(k) } });
    this.side = side;
  }
  /** Trận vừa ngã ngũ: ghi ngay, để tải lại trang không đánh lại được trận đã thua. */
  report(win, rounds, hurt, list = []) {
    if (!this.live) return;
    const { C } = this, s = this.side === 'hong' ? [rounds.hong, rounds.chung] : [rounds.chung, rounds.hong];
    this.live = false;
    if (this.trial) { this.trial = false; story.tried(C, win, hurt); } else { const { foe, k } = bout(C); story.fought(C, foe, win, s.join('–'), k, hurt); played(C, win, s, Math.random, scores(list, this.side)); tally(C, list, this.side); }
    this.save();
  }

  theme(id, ev) { this.menu.screens[id].style.cssText = tint(ev); }

  /** @param {number} [look] xem giải khác trong mùa, mặc định là giải đang tới */
  showCareer(look = this.C.i) {
    const { C } = this, evs = season(C), ev = evs[look], [ok, why] = need(C, ev.id), me = this.who(C.me, 'nat'), here = look === C.i, free = ev.id === 'qual' && why === tr('Đã có vé thẳng tới Đại hội Thế giới'), goal = ev.id === 'nat' && !C.unit ? tr('Có huy chương là lên đội tuyển') : ev.id === 'cont' ? tr('Vào tứ kết là có vé dự %s', describe(C, 'games').name) : GOAL[ev.id], n = entrants(C, ev.id).length, all = lands(C, ev.id);
    this.theme('career', ev);
    this.$('me').innerHTML = `${mark(me)}<span><b>${me.name}</b><small>${me.crest ? `${me.team} · ` : ''}${NATIONS[C.me].name}</small></span>`;
    this.$('medals').innerHTML = `${tr('Hồ sơ')}${C.medals.map((x, i) => `<i class="md m${i + 1}">${x}</i>`).join('')}`;
    this.$('rank').innerHTML = `${icon('trophy')} ${tr('Hạng %d · %s điểm', rankOf(C), num(points(C)))}`;
    const gain = ev.g ? tr('+%s điểm', num(award(ev.g, 1))) : ev.id === 'slam' ? tr('+%d điểm Siêu Cúp', 100) : '', chips = [ev.id === 'nat' && C.unit ? tr('%d đoàn', n) : ev.id === 'nat' ? tr('%d đội', n) : tr('%d nước', all || n), all && tr('%d võ sĩ mỗi hạng cân', n), ev.g ? tr('Hệ số G%d', ev.g) : '', gain && `${icon('trophy')} ${gain}`];
    const old = (C.log || []).findIndex((e) => e.y === C.year && e.i === look && e.cup);
    const state = ev.past ? `<p class="done">${ev.place ? PRIZE[ev.place] : tr('Không dự')}</p>${old >= 0 ? `<button class="btn primary" data-act="replay" data-i="${old}">${tr('Xem nhánh đấu')}</button>` : ''}` : !here ? `<p class="done">${tr('Sắp tới')}</p>`
      : C.cup ? btn('enter', tr('Đấu tiếp'), 'gold') : ok ? btn('enter', C.camp ? tr('TẬP TIẾP') : tr('THAM DỰ'), 'gold') + (C.camp?.week >= camp.WEEKS ? '' : btn('straight', tr('Vào thẳng giải'), 'primary')) + btn('pass', tr('Bỏ qua'), 'ghost') : btn('pass', tr('Giải sau'), 'primary');
    this.$('hero').innerHTML = `${emblem(ev)}<div class="what"><small>${tr('Mùa %d', C.year)}</small><h3>${ev.name}</h3><p class="chips">${chips.filter(Boolean).map((c) => `<span>${c}</span>`).join('')}</p>
      ${goal ? `<p>${goal}</p>` : ''}${why && !ev.past ? `<p class="${ok || free ? 'ok' : 'no'}">${icon(ok || free ? 'check' : 'lock')} ${why}</p>` : ''}</div><div class="go">${state}</div>`;
    this.$('road').innerHTML = evs.map((e, i) => `<li><button data-act="look" data-i="${i}" class="${e.now ? 'now' : e.past ? 'past' : ''} ${i === look ? 'on' : ''}" style="${tint(e)}">${emblem(e)}<b>${e.name}</b>${e.past ? (e.place && e.place <= 3 ? `<i class="md m${e.place}">${e.place}</i>` : `<i class="md">${e.place || '–'}</i>`) : need(C, e.id)[0] ? '' : `<i class="md">${icon('lock')}</i>`}</button></li>`).join('')
      + `<li><button data-act="renew" class="again"><b>${tr('Đánh lại từ đầu')}</b></button></li>`;
    this.menu.show('career');
    const li = this.$('road').children[look], road = this.$('road');
    road.scrollLeft = li.offsetLeft - road.offsetLeft - (road.clientWidth - li.offsetWidth) / 2;
  }

  // ---------- chuẩn bị trước giải ----------
  prep() {
    const { C } = this, c = C.camp, done = c.week >= camp.WEEKS;
    if (done && !c.on) { this.save(); return this.weigh(); }
    story.prep(C); this.save();
    this.tell(() => (done && c.over <= 0 ? this.join() : this.showCamp()));
  }
  /** Cân ký: hai người của giải này và mình, đọc tới tên ai người đó lên cân. */
  weigh() {
    const { C } = this, { max, over } = C.camp, { id } = eventNow(C), all = entrants(C, id).filter((c) => c !== C.me), [foe, next] = [0, 1].map((k) => all[(C.year * 5 + C.i * 3 + k) % all.length]);
    const man = (c) => { const w = this.who(c, id); return [w.name, c[0] === '#' ? C.me : c, this.unit(c, w), w.team]; }, kg = max - 0.1 - ((C.year + C.i * 3) % 8) / 10, a = man(foe), me = man(C.me);
    const call = (m, who) => ({ by: 'judge', who, text: tr('Mời %s, %s lên cân.', m[0], m[3]) }), read = (v, who) => ({ by: 'judge', who, kg: v, text: v > max ? tr('%s kg. Dư %s kg, chưa đạt.', num(v), num(v - max)) : tr('%s kg. Đạt.', num(v)) });
    this.names = { judge: tr('Ban tổ chức') };
    this.sc = { id: 'weigh', set: 'scale', max, lines: [{ by: 'judge', text: tr('Cân hạng dưới %d kg. Đọc tới tên ai thì người đó lên cân.', max) }, call(a, 0), read(kg, 0), call(me, 1), read(max + over, 1)] };
    if (settings.story === false) return this.told();
    this.play({ me: me[2], foe: a, next: man(next) });
  }
  /** Buổi tập của một tuần: tính ngay lúc vào buổi, tập tới cùng mới được cộng thêm. */
  job(id) {
    const { C } = this;
    this.drill = id; this.was = [C.camp.fit, C.camp.over];
    camp.work(C, id); this.save();
    this.menu.start({ type: id === 'spar' ? 'ai' : 'train', camp: id, story: true, lesson: 0, career: id === 'spar' ? this.partner() : undefined });
  }
  /** Bạn tập sparring: kình địch trong nước nếu đã tập chung, không thì một người cùng nước. */
  partner() {
    const { C } = this, s = story.state(C), all = entrants(C, 'nat').filter((c) => c !== C.me), foe = s.in && s.home ? s.home : all[(C.year * 7 + C.i * 3 + C.camp.week) % all.length], [chung, hong] = [C.me, foe].map((c) => this.card(c, 'nat')), title = tr('Sparring');
    return { foe: [this.who(foe, 'nat').name, foe[0] === '#' ? C.me : foe], id: '', title, board: [title.toUpperCase(), ''], side: 'chung', chung, hong, level: strength(C, foe) };
  }
  drilled() { camp.drilled(this.C); this.save(); }
  /** Chữ trên màn xong buổi tập. */
  trained() { const { fit, over } = this.C.camp, [f, o] = this.was; return [tr('XONG BUỔI TẬP'), `${tr('Thể lực %s', sign(fit - f))}  ·  ${tr('%s kg', sign(over - o))}`]; }
  showCamp() {
    const { C } = this, c = C.camp, ev = eventNow(C), left = camp.WEEKS - c.week;
    const meter = (name, value, pct, cls = '') => `<div class="gauge ${cls}"><span>${name}</span><b>${value}</b><i><u style="width:${Math.max(3, Math.min(100, pct))}%"></u></i></div>`;
    const job = (id, name, how, goal) => { const [fit, kg, more] = camp.JOBS[id]; return `<button data-act="job" data-job="${id}"><b>${name}</b><i>${how}</i><span>${tr('Thể lực %s', sign(fit))} · ${tr('%s kg', sign(kg))}</span><small>${goal(fit + more)}</small></button>`; };
    this.theme('camp', ev);
    this.$('for').innerHTML = ev.name;
    this.$('camp').innerHTML = `<h3>${left ? tr('Còn %d tuần', left) : tr('Dư %s kg', num(c.over))}</h3>
      <div class="gauges">${meter(tr('Cân nặng · hạng dưới %d kg', c.max), tr('%s kg', num(c.max + c.over)), 60 + c.over * 13, c.over > 0 ? 'bad' : 'good')}${meter(tr('Thể lực'), c.fit, c.fit)}</div>
      ${left ? `<div class="jobs">${job('run', tr('Chạy bộ'), tr('Áo khoác kín, ra mồ hôi'), (n) => tr('Chạy đủ: thể lực +%d', n))}${job('paddle', tr('Đá vợt'), tr('Thầy cầm vợt'), (n) => tr('Đá đủ: thể lực +%d', n))}${job('spar', tr('Sparring'), tr('Đánh tập, không giáp'), (n) => tr('Thắng: thể lực +%d', n))}</div>` : ''}
      <p>${left ? tr('Thể lực cao thì trúng đòn mau hồi lại') : tr('Còn một lần cân nữa')}</p>
      <nav>${left ? btn('straight', tr('Vào thẳng giải'), 'ghost') : btn('sweat', tr('Chạy ra mồ hôi · thể lực −%d', camp.toll(c)), 'gold') + btn('pass', tr('Rút khỏi giải'), 'ghost')}</nav>`;
    this.menu.show('camp');
  }

  showRecord(tab = this.tab || 'cups') { this.tab = tab; drawRecord(tab, { C: this.C, who: (c, id) => this.who(c, id), mark, prize: PRIZE }); this.menu.show('record'); }

  /** @param {boolean} fresh vừa bốc thăm: tên hiện dần, hạt giống trước rồi tới người bốc thăm  @param {object} [old] giải cũ trong sổ: chỉ xem  @param {string} back nút quay lại đi đâu */
  showDraw(fresh = false, old = null, back = 'career') {
    const { C } = this, cup = old ? old.cup : C.cup, ev = old ? describe(C, cup.id) : eventNow(C), b = old ? null : bout(C), got = (k) => cup.stages.find((s) => s.k === k)?.ms, base = cup.main || cup.stages[0].ms, size = base.length;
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
    this.$('cup').innerHTML = old ? `${ev.name} · ${tr('Mùa %d', old.y)}` : ev.name;
    this.menu.screens.draw.querySelector('header .ico').dataset.act = back;
    const say = b && story.taunt(C, b.foe, b.k).replace('{me}', this.who(C.me).short);
    this.$('taunt').hidden = !say; this.$('taunt').innerHTML = say ? `<b>${this.who(b.foe).short}</b>${say}` : '';
    if (old) this.$('bout').innerHTML = `${legs(old, (c) => this.who(c, cup.id))}${medalTag(old, PRIZE)}`;
    else if (b) { const face = (c, r) => { const w = this.who(c), t = this.card(c)[1]; return `<div class="face ${r}">${mark(w)}<span><b>${w.name}</b><small>${t}</small></span></div>`; }; this.$('bout').innerHTML = `${face(b.side === 'chung' ? C.me : b.foe, 'chung')}<em>${STAGE[b.k]}</em>${face(b.side === 'chung' ? b.foe : C.me, 'hong')}${btn('fight', tr('VÀO TRẬN'), 'gold')}`; }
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
