/** HUD kiểu đồ hoạ truyền hình: bảng điểm giữa mép trên, bảng tên, thống kê giữa hiệp; thêm thông báo, chữ nổi, khung bài tập. */
import { roundsWon } from '../combat/scoring.js';
import { RULES } from '../combat/config.js';
import { tr } from '../core/lang.js';
import { badge } from './icons.js';

const SIDES = ['chung', 'hong'];
export const esc = (s) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`); // tên người chơi tự đặt
const row = (s) => `<div class="sb-side ${s}"><b class="sb-name" data-name="${s}"></b><span class="sb-sub"><i></i><i></i><em data-gj="${s}"></em><b data-unit="${s}"></b></span><b class="sb-pts" data-pts="${s}">0</b><span class="sb-tag" data-tag="${s}"></span><span class="sb-gas" role="meter" aria-label="${tr('Thể lực')}" aria-valuemin="0" aria-valuemax="100"><u data-gas="${s}"></u></span></div>`;
/** Dòng thống kê hai bên, thanh dài theo tỉ lệ. */
const bar = (label, a, b, text = (v) => v) => { const t = a + b || 1; return `<div class="st"><b>${text(a)}</b><span>${label}<i><u style="width:${(a / t) * 100}%"></u><u style="width:${(b / t) * 100}%"></u></i></span><b>${text(b)}</b></div>`; };
/** Thông số một hiệp hoặc cả trận từ `tech` (xem createRound). */
export function techRows(k, gj) {
  const c = k.chung, h = k.hong, pct = (x) => Math.round((x.hits / Math.max(1, x.attacks)) * 100);
  return bar(tr('Ra đòn'), c.attacks, h.attacks) + bar(tr('Trúng đích'), pct(c), pct(h), (v) => v + '%') + bar(tr('Đá giáp'), c.n.body, h.n.body) + bar(tr('Đá mặt'), c.n.head, h.n.head)
    + bar(tr('Đòn xoay'), c.n.spin, h.n.spin) + bar(tr('Đấm'), c.n.punch, h.n.punch) + bar('Gam-jeom', gj.chung, gj.hong);
}

export class Hud {
  /** @param {HTMLElement} root  @param {{onPause:()=>void, onSkip:()=>void}} cb */
  constructor(root, cb) {
    this.root = root;
    root.insertAdjacentHTML('beforeend', `
      <div id="hud" class="hidden">
        <div class="scoreboard">${row('chung')}<div class="sb-mid"><small data-round></small><b data-time>1:30</b></div>${row('hong')}</div>
        <div class="versus" hidden></div><div class="athlete" hidden></div><div class="rstats" hidden></div>
        <button class="skip" hidden>${tr('Bỏ qua')}</button>
        <div class="warn chung" data-warn="chung"></div><div class="warn hong" data-warn="hong"></div>
        <div class="lesson" hidden></div>
        <button class="pause" aria-label="${tr('Tạm dừng')}"><i></i><i></i></button>
        <div class="callout chung" data-call="chung"></div><div class="callout hong" data-call="hong"></div>
        <div class="cue"></div><div class="toast" role="status"></div>
        <div id="announce" role="status"></div>
      </div>`);
    const $ = (s) => root.querySelector(s), pair = (a) => Object.fromEntries(SIDES.map((s) => [s, $(`[data-${a}="${s}"]`)]));
    this.el = { hud: $('#hud'), board: $('.scoreboard'), versus: $('.versus'), athlete: $('.athlete'), rstats: $('.rstats'), skip: $('.skip'), announce: $('#announce'), lesson: $('.lesson'), cue: $('.cue'), toast: $('.toast'), time: $('[data-time]'), round: $('[data-round]'), pts: pair('pts'), gj: pair('gj'), tag: pair('tag'), gas: pair('gas'), warn: pair('warn'), call: pair('call'), name: pair('name'), unit: pair('unit') };
    $('.pause').addEventListener('click', () => cb.onPause());
    this.el.skip.addEventListener('click', () => cb.onSkip());
    this.timers = {};
  }

  set(el, text) { if (el.textContent !== text) el.textContent = text; }

  sync(match) {
    const over = match.phase === 'over' || match.phase === 'rest', r = over ? match.rounds.at(-1) : match.current, s = r.scores, g = r.gamjeom;
    const won = roundsWon(match);
    for (const k of SIDES) {
      if (this.el.pts[k].textContent !== String(s[k])) {
        this.el.pts[k].textContent = s[k];
        this.replay(this.el.pts[k], 'bump');
      }
      this.set(this.el.gj[k], g[k] ? `Gam-jeom ${g[k]}` : '');
      this.el.board.querySelectorAll(`.${k} .sb-sub i`).forEach((e, i) => e.classList.toggle('won', i < won[k]));
    }
    const t = r.time, last = t > 0 && t < 10;
    this.set(this.el.time, last ? (Math.floor(t * 10) / 10).toFixed(1) : `${Math.floor(Math.ceil(t) / 60)}:${String(Math.ceil(t) % 60).padStart(2, '0')}`);
    this.el.time.classList.toggle('last', t <= 10);
    this.el.time.classList.toggle('stopped', match.phase === 'fight' && !r.running); // giờ đang dừng
    this.set(this.el.round, tr('HIỆP %d', r.index));
  }

  /** Thanh thể lực dưới tên: vàng là bắt đầu chậm, đỏ là sắp cạn. */
  stamina(f) {
    for (const s of SIDES) {
      const v = Math.round(f[s].gas * 100), e = this.el.gas[s];
      if (e.v === v) continue;
      e.v = v;
      e.style.transform = `scaleX(${v / 100})`;
      e.className = v < 25 ? 'out' : v < 50 ? 'low' : '';
      e.parentElement.setAttribute('aria-valuenow', v);
    }
  }

  replay(el, cls) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
  flash(key, el, ms) { el.classList.add('show'); clearTimeout(this.timers[key]); this.timers[key] = setTimeout(() => el.classList.remove('show'), ms); }

  announce(text, sub = '', ms = 1400) {
    const el = this.el.announce;
    el.textContent = text;
    if (sub) { const s = document.createElement('small'); s.textContent = sub; el.append(s); }
    this.flash('ann', el, ms);
  }
  clear() {
    for (const k in this.timers) clearTimeout(this.timers[k]);
    this.el.hud.querySelectorAll('.show').forEach((e) => e.classList.remove('show'));
    for (const s of SIDES) this.set(this.el.warn[s], '');
    this.root.querySelectorAll('.pop').forEach((e) => e.remove());
    this.versus(null); this.athlete(null); this.roundStats(null);
  }

  /** Nút "Bỏ qua" cho cảnh sau trận (cảnh này mỗi máy tự diễn nên đấu online cũng bỏ qua được). */
  canSkip(b) { this.el.skip.hidden = !b; }
  /** Đang dẫn người mới: thay nút tạm dừng bằng nút bỏ qua. */
  guide(b) { this.el.hud.classList.toggle('guide', b); this.canSkip(b); this.set(this.el.skip, b ? tr('BỎ QUA  ›') : tr('Bỏ qua')); }
  callout(text, s) { this.el.call[s].textContent = text; this.replay(this.el.call[s], 'go'); }
  toast(text) { this.el.toast.textContent = text; this.flash('toast', this.el.toast, 2200); }
  /** Thẻ cạnh điểm: vừa ăn điểm bằng đòn gì. */
  tag(s, text, pts) { this.el.tag[s].textContent = `${text} +${pts}`; this.flash('tag' + s, this.el.tag[s], 1800); }
  /** Nhắc khi sắp bị phạt né tránh. */
  passive(s, left, evading = false) { this.set(this.el.warn[s], evading ? tr('ĐỪNG LÙI NỮA!') : left <= 3 && left > 0 ? tr('RA ĐÒN! %d', Math.ceil(left)) : ''); }

  /** Bảng giới thiệu cặp đấu lúc toàn cảnh. @param {null|{title:string, chung:string[], hong:string[]}} n mỗi bên: tên, dòng phụ, cờ (nếu có) */
  versus(n) {
    this.el.versus.hidden = !n;
    this.el.board.classList.toggle('off', !!n);
    this.el.skip.hidden = !n || this.noSkip;
    if (n) this.el.versus.innerHTML = `<h3>${n.title}</h3><div class="duel">${SIDES.map((s) => `<div class="card ${s}">${n[s][2] ? `<i class="badge flag">${n[s][2]}</i>` : badge(n[s][0]).outerHTML}<b>${esc(n[s][0])}</b><span>${n[s][1]}</span></div>`).join('<em class="vs">VS</em>')}</div>`;
  }
  athlete(n, s) {
    this.el.athlete.hidden = !n;
    if (!n) return;
    this.el.versus.hidden = true;
    this.el.athlete.className = 'athlete ' + s;
    this.el.athlete.innerHTML = `<b>${esc(n[s][0])}</b><span>${n[s][1]}</span>`;
  }
  /** Thầy nhắc giữa hiệp, nằm dưới bảng thống kê. */
  corner(text) { this.tipText = text; }
  /** Thống kê lúc nghỉ giữa hiệp. */
  roundStats(r, w, secs) {
    const el = this.el.rstats;
    el.hidden = !r;
    this.el.board.classList.toggle('off', !!r);
    this.el.skip.hidden = !r || this.noSkip;
    clearInterval(this.timers.rest);
    if (!r) return;
    let left = secs;
    el.innerHTML = `<h3>${tr('%s thắng hiệp %d', esc(this.el.name[r.winner].textContent), r.index)}<small>${r.reason}</small></h3><div class="rs-score"><b class="chung">${r.scores.chung}</b><span>${tr('Tỉ số hiệp %d – %d', w.chung, w.hong)}<em></em></span><b class="hong">${r.scores.hong}</b></div>${techRows(r.tech, r.gamjeom)}`;
    if (this.tipText) el.insertAdjacentHTML('beforeend', `<p class="corner"><b>${tr('Thầy')}</b>${this.tipText}</p>`);
    this.tipText = '';
    const tick = () => { el.querySelector('em').textContent = tr('Hiệp %d sau %d giây', r.index + 1, Math.max(0, left--)); };
    tick();
    this.timers.rest = setInterval(tick, 1000);
  }

  lesson(l) {
    this.el.lesson.hidden = !l;
    this.el.board.hidden = !!l;
    this.el.cue.textContent = l?.cue || '';
    if (l) {
      this.el.lesson.innerHTML = `<h2>${l.n ? tr('Bài %d: %s', l.n, l.title) : l.title}</h2><p>${l.text}</p><div class="dots" aria-label="${l.ok}/${l.need}">${'<i class="on"></i>'.repeat(l.ok)}${'<i></i>'.repeat(l.need - l.ok)}</div>`;
      if (l.cue) this.replay(this.el.cue, 'go');
    }
    this.onLesson?.(l);
  }

  pop(px, py, text, color) {
    const d = document.createElement('div');
    d.className = 'pop';
    d.textContent = text;
    d.style.cssText = `left:${px}px;top:${py}px;color:${color}`;
    d.addEventListener('animationend', () => d.remove());
    this.root.appendChild(d);
  }

  /** Đấu online: `side` là người cầm máy này, luôn hiện bên trái màn hình. */
  online(b) { this.noSkip = b; }
  /** Bảng điểm rộng cố định: tên dài thì chữ nhỏ lại, quá dài thì cắt bằng dấu ba chấm. `me` là bên của mình, `units` là đơn vị [CHUNG, HONG]. */
  names(a, b, me, units) {
    for (const [s, n, u] of [['chung', a, units[0]], ['hong', b, units[1]]]) {
      this.el.unit[s].textContent = u;
      const e = this.el.name[s];
      e.textContent = n; e.style.fontSize = '';
      for (let z = 96; z >= 72 && e.scrollWidth > e.clientWidth; z -= 4) e.style.fontSize = z + '%';
      e.parentElement.classList.toggle('me', s === me);
    }
  }
  show(b) { this.el.hud.classList.toggle('hidden', !b); if (!b) this.clear(); }
}
