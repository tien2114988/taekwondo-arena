/** HUD kiểu bảng điểm truyền hình + thông báo, chữ nổi, khung bài tập. */
import { roundsWon } from '../combat/scoring.js';
import { RULES } from '../combat/config.js';

const SIDES = ['chung', 'hong'];
const side = (s, name) => `
  <div class="sb-side ${s}"><span class="sb-name" data-name="${s}">${name}</span><span class="sb-info"><span class="sb-won" data-won="${s}" aria-label="Hiệp thắng">${'<i></i>'.repeat(RULES.roundsToWin)}</span><span class="sb-gj" data-gj="${s}"></span></span><b class="sb-pts" data-pts="${s}">0</b></div>`;

export class Hud {
  /** @param {HTMLElement} root  @param {{onPause:()=>void, onSkip:()=>void}} cb */
  constructor(root, cb) {
    this.root = root;
    root.insertAdjacentHTML('beforeend', `
      <div id="hud" class="hidden">
        <div class="scoreboard">${side('chung', 'CHUNG')}<div class="sb-clock"><b data-time>1:30</b><span data-round>HIỆP 1</span></div>${side('hong', 'HONG')}</div>
        <div class="warn chung" data-warn="chung"></div><div class="warn hong" data-warn="hong"></div>
        <div class="lesson" hidden></div>
        <button class="pause" aria-label="Tạm dừng"><i></i><i></i></button>
        <div class="callout chung" data-call="chung"></div><div class="callout hong" data-call="hong"></div>
        <div class="cue"></div><div class="toast" role="status"></div>
        <div id="announce" role="status"></div>
      </div>`);
    const $ = (s) => root.querySelector(s), pair = (a) => Object.fromEntries(SIDES.map((s) => [s, $(`[data-${a}="${s}"]`)]));
    this.el = { hud: $('#hud'), board: $('.scoreboard'), announce: $('#announce'), lesson: $('.lesson'), cue: $('.cue'), toast: $('.toast'), time: $('[data-time]'), round: $('[data-round]'), pts: pair('pts'), gj: pair('gj'), won: pair('won'), warn: pair('warn'), call: pair('call'), name: pair('name') };
    $('.pause').addEventListener('click', () => cb.onPause());
    this.el.announce.addEventListener('click', () => cb.onSkip());
    this.timers = {};
  }

  set(el, text) { if (el.textContent !== text) el.textContent = text; }

  sync(match) {
    const r = match.phase === 'over' ? match.rounds.at(-1) : match.current, s = r.scores, g = r.gamjeom, w = roundsWon(match);
    for (const k of SIDES) {
      if (this.el.pts[k].textContent !== String(s[k])) {
        this.el.pts[k].textContent = s[k];
        this.replay(this.el.pts[k], 'bump');
      }
      this.set(this.el.gj[k], g[k] ? `GJ ${g[k]}` : '');
      this.el.won[k].childNodes.forEach((e, i) => e.classList.toggle('on', i < w[k]));
    }
    const t = Math.ceil(r.time);
    this.set(this.el.time, `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`);
    this.el.time.classList.toggle('last', t <= 10);
    this.set(this.el.round, `HIỆP ${r.index}`);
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
  }

  callout(text, s) { this.el.call[s].textContent = text; this.replay(this.el.call[s], 'go'); }
  toast(text) { this.el.toast.textContent = text; this.flash('toast', this.el.toast, 2200); }
  /** Nhắc ra đòn khi sắp bị phạt thụ động. */
  passive(s, left) { this.set(this.el.warn[s], left <= 4 && left > 0 ? `RA ĐÒN! ${Math.ceil(left)}` : ''); }

  lesson(l) {
    this.el.lesson.hidden = !l;
    this.el.board.hidden = !!l;
    this.el.cue.textContent = l?.cue || '';
    if (l) {
      this.el.lesson.innerHTML = `<h2>Bài ${l.n}: ${l.title}</h2><p>${l.text}</p><div class="dots" aria-label="${l.ok}/${l.need}">${'<i class="on"></i>'.repeat(l.ok)}${'<i></i>'.repeat(l.need - l.ok)}</div>`;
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

  names(a, b) { this.el.name.chung.textContent = a; this.el.name.hong.textContent = b; }
  show(b) { this.el.hud.classList.toggle('hidden', !b); if (!b) this.clear(); }
}
