/** Menu tiếng Việt. Chỉ phát sự kiện; main.js quyết định trận đấu. */
import { sfx } from '../audio/sfx.js';
import { roundsWon } from '../combat/scoring.js';
import { MOVES, RULES } from '../combat/config.js';
import { LESSONS } from '../ai/training.js';
import { settings, setSetting } from '../core/settings.js';

const kbd = (s) => s.split(' ').map((k) => `<kbd>${k}</kbd>`).join('');
const row = (...c) => `<tr>${c.map((x) => `<td>${x}</td>`).join('')}</tr>`;
const btn = (act, label, cls = '') => `<button class="btn ${cls}" data-act="${act}">${label}</button>`;
const back = btn('main', 'Quay lại', 'ghost');
const seg = (key, opts) => `<div class="seg" data-set="${key}">${opts.map(([v, l]) => `<button data-v="${v}">${l}</button>`).join('')}</div>`;
const range = (id, min, max, unit) => `<input type="range" id="${id}" min="${min}" max="${max}" aria-label="${id}"><output data-out="${id}" data-unit="${unit}"></output>`;

export class Menu {
  /** @param {HTMLElement} root  @param {{onStart:(mode:object)=>void, onResume:()=>void, onMenu:()=>void}} cb */
  constructor(root, cb) {
    this.cb = cb;
    this.mode = { type: 'ai', difficulty: 'normal' };
    const screen = (id, html, cls = '') => `<section class="screen ${cls} hidden" id="menu-${id}">${html}</section>`;
    root.insertAdjacentHTML('beforeend', [
      screen('main', `<h1>Đấu Trường <br>Taekwondo</h1><p class="tag">Giữ nhịp. Lùi nhịp. Phản đòn.</p>
        <nav>${btn('diff', 'Đấu với máy', 'primary')}${btn('2p', '2 người')}${btn('train', 'Tập luyện')}<div class="pair">${btn('help', 'Hướng dẫn', 'ghost')}${btn('settings', 'Cài đặt', 'ghost')}</div></nav>`, 'home'),
      screen('diff', `<h2>Chọn đối thủ</h2><nav>
        <button class="btn" data-diff="easy">Dễ<small>Ra đòn chậm, hiện vòng nhịp dưới chân</small></button>
        <button class="btn primary" data-diff="normal">Trung bình<small>Biết né và phản đòn khi bạn đá hụt</small></button>
        <button class="btn" data-diff="hard">Khó<small>Liên hoàn 3 cú, giả đòn, dồn ra mép sàn</small></button>${back}</nav>`, 'home'),
      screen('train', `<h2>Tập luyện</h2><nav class="lessons">${LESSONS.map((l, i) => `<button class="btn" data-lesson="${i}"><b>${i + 1}</b><span>${l.title}</span><em></em></button>`).join('')}${back}</nav>`, 'home'),
      screen('help', `<div class="panel" data-allow-scroll><h2>Hướng dẫn</h2>
        <h3>Né và phản đòn</h3><p>Đối thủ đá bao nhiêu cú thì lùi bấy nhiêu nhịp. Lùi khi chân họ vừa vung ra: sớm quá sẽ bị đuổi kịp, muộn quá thì dính đòn. Đá hụt xong họ không đỡ được trong chốc lát, đó là lúc phản đòn.</p>
        <h3>Cảm ứng</h3><table>${row('Toàn màn hình trên iPhone', 'Safari: Chia sẻ → Thêm vào MH chính') + row('Gạt nhanh cần ra sau', 'Lùi 1 nhịp') + row('Gạt nhanh cần tới trước', 'Nhảy bước tới') + row('ĐÁ', 'Đá tạt: gần dùng chân trước, xa dùng chân sau') + row('CẮT', 'Chân trước đạp chặn đối thủ lao vào') + row('XOAY', 'Đá xoay sau, 4 điểm nhưng chậm') + row('Kéo cần lên + nút đòn', 'Đá vào MẶT (sát người: đá chẻ)') + row('Bấm ĐÁ liên tiếp', 'Đá liên hoàn đổi chân, tối đa 3 cú') + row('Giữ ĐỠ + ĐÁ', 'Đấm thẳng') + row('ĐỠ ngay sau khi ra đòn', 'Giả đòn')}</table>
        <h3>Bàn phím</h3><table><tr><th></th><th>Người 1</th><th>Người 2</th></tr>${[['Di chuyển (chạm lùi = lùi 1 nhịp)', 'A D', '← →'], ['Nhảy bước / giữ để đá MẶT', 'W', '↑'], ['Đỡ', 'S', '↓'], ['Đá (đang đỡ: đấm)', 'J', 'Num1 8'], ['Cắt', 'K', 'Num2 9'], ['Xoay', 'L', 'Num3 0']].map(([a, b, c]) => row(a, kbd(b), kbd(c))).join('')}</table><p>Tạm dừng: ${kbd('Esc')}. Tay cầm cũng dùng được.</p>
        <h3>Điểm</h3><table>${row('Đấm giáp', '1') + row('Đá giáp', '2') + row('Đá mặt', '3') + row('Đá xoay giáp', '4') + row('Đá xoay mặt', '6')}</table>
        <h3>Luật</h3><p>Thắng ${RULES.roundsToWin} hiệp trước là thắng trận. Điểm tính riêng từng hiệp. Chênh ${RULES.pointGap} điểm thì dừng hiệp ngay.</p>
        <p>Bị gam-jeom khi ra khỏi vạch, khi cả hai đứng im ${RULES.stillWarn} giây mà nghe "Gong-gyeok" vẫn không đánh, hoặc khi né mãi ${RULES.passiveLimit} giây không ra đòn. Mỗi gam-jeom cho đối thủ 1 điểm, trong ${RULES.lastSeconds} giây cuối hiệp là ${RULES.lastSecondsPoints} điểm. Đủ ${RULES.maxGamJeom} gam-jeom trong một hiệp thì thua hiệp đó.</p>
        <p>Hòa điểm thì xét lần lượt: điểm đòn xoay, điểm đá mặt, đá giáp, đấm, số lần trúng. Bị đá ngã thì trọng tài dừng giờ và đếm tới 8.</p>
        <h3>Tên đòn</h3><table>${Object.values(MOVES).map((m) => row(m.label, m.ko)).join('')}</table>${back}</div>`),
      screen('settings', `<div class="panel" data-allow-scroll><h2>Cài đặt</h2><div class="opts">
        <span>Âm lượng</span><div>${range('vol', 0, 100, '%')}</div>
        <span>Mỗi hiệp</span>${seg('roundSeconds', [[60, '60 giây'], [90, '90 giây'], [120, '2 phút']])}
        <span>Đồ hoạ</span>${seg('quality', [['auto', 'Tự động'], ['low', 'Thấp'], ['medium', 'Vừa'], ['high', 'Cao']])}
        <span>Điều khiển cảm ứng</span>${seg('touchMode', [['buttons', 'Nút'], ['swipe', 'Vuốt']])}
        <span>Cỡ nút</span><div>${range('btnSize', 64, 92, 'px')}</div>
        <span>Độ rõ nút</span><div>${range('btnOpacity', 20, 100, '%')}</div>
        <span>Rung</span>${seg('vibrate', [[true, 'Bật'], [false, 'Tắt']])}</div>${back}</div>`),
      screen('pause', `<h2>Tạm dừng</h2><nav>${btn('resume', 'Tiếp tục', 'primary')}${btn('restart', 'Chơi lại')}${btn('quit', 'Về menu', 'ghost')}</nav>`),
      screen('result', `<div class="panel result" data-allow-scroll><h2 id="res-title"></h2><p id="res-reason"></p><div class="final"><b class="chung"></b><i></i><b class="hong"></b></div><table id="res-stats"></table><div class="pair">${btn('restart', 'Đấu lại', 'primary')}${btn('quit', 'Về menu', 'ghost')}</div></div>`),
      screen('passed', `<h2>Hoàn thành bài tập</h2><nav>${btn('next', 'Bài tiếp theo', 'primary')}${btn('restart', 'Tập lại')}${btn('quit', 'Về menu', 'ghost')}</nav>`),
    ].join(''));
    this.root = root;
    this.screens = Object.fromEntries([...root.querySelectorAll('.screen')].map((e) => [e.id.slice(5), e]));
    root.addEventListener('click', (e) => this.click(e));
    this.bindSettings();
  }

  show(name) {
    for (const k in this.screens) this.screens[k].classList.toggle('hidden', k !== name);
    if (name === 'train') this.root.querySelectorAll('[data-lesson]').forEach((b, i) => { b.querySelector('em').textContent = settings.lessons.includes(i) ? 'Đạt' : ''; });
    if (name) this.screens[name].querySelector('.primary, .btn')?.focus({ preventScroll: true });
  }
  start(mode) { this.mode = mode; this.show(null); this.cb.onStart(mode); }

  click(e) {
    const b = e.target.closest('button');
    if (!b || !b.closest('.screen')) return;
    sfx.click();
    const { act, diff, lesson } = b.dataset;
    if (diff) return this.start({ type: 'ai', difficulty: diff });
    if (lesson) return this.start({ type: 'train', lesson: +lesson });
    if (b.dataset.v !== undefined) {
      const key = b.parentElement.dataset.set;
      setSetting(key, JSON.parse(/^[\d]|^(true|false)$/.test(b.dataset.v) ? b.dataset.v : `"${b.dataset.v}"`));
      return this.syncSettings();
    }
    if (act === '2p') return this.start({ type: '2p' });
    if (act === 'restart') return this.start(this.mode);
    if (act === 'next') return this.start({ type: 'train', lesson: this.mode.lesson + 1 });
    if (act === 'resume') { this.show(null); return this.cb.onResume(); }
    if (act === 'quit') { this.show('main'); return this.cb.onMenu(); }
    if (act) this.show(act);
  }

  bindSettings() {
    for (const id of ['vol', 'btnSize', 'btnOpacity']) {
      this.root.querySelector('#' + id).addEventListener('input', (e) => {
        if (id === 'vol') sfx.setVolume(e.target.value / 100); else setSetting(id, +e.target.value);
        this.syncSettings();
      });
    }
    this.syncSettings();
  }
  syncSettings() {
    const vals = { vol: Math.round(sfx.volume * 100), btnSize: settings.btnSize, btnOpacity: settings.btnOpacity };
    for (const id in vals) { this.root.querySelector('#' + id).value = vals[id]; const o = this.root.querySelector(`[data-out="${id}"]`); o.textContent = vals[id] + o.dataset.unit; }
    this.root.querySelectorAll('.seg button').forEach((b) => b.setAttribute('aria-pressed', String(settings[b.parentElement.dataset.set]) === b.dataset.v));
  }

  passed(i) { this.show('passed'); this.screens.passed.querySelector('[data-act="next"]').hidden = i + 1 >= LESSONS.length; }

  result(match) {
    const t = roundsWon(match), g = (s) => match.rounds.reduce((n, x) => n + x.gamjeom[s], 0), r = this.screens.result, st = match.stats, ai = this.mode.type === 'ai';
    r.querySelector('#res-title').textContent = ai ? (match.winner === 'chung' ? 'Bạn thắng' : 'Bạn thua') : match.winner === 'chung' ? 'CHUNG thắng' : 'HONG thắng';
    r.querySelector('#res-reason').textContent = match.rounds.at(-1).reason;
    r.querySelector('.final .chung').textContent = t.chung;
    r.querySelector('.final .hong').textContent = t.hong;
    const line = (l, k) => row(st.chung[k], l, st.hong[k]);
    r.querySelector('#res-stats').innerHTML = match.rounds.map((x) => row(x.scores.chung, `Hiệp ${x.index}`, x.scores.hong)).join('') + line('Trúng giáp', 'body') + line('Trúng mặt', 'head') + line('Né đòn', 'dodges') + line('Né hoàn hảo', 'perfects') + line('Phản đòn', 'counters') + line('Đỡ được', 'blocked') + line('Chuỗi dài nhất', 'maxCombo') + row(g('chung'), 'Gam-jeom', g('hong'));
    this.show('result');
  }
}
