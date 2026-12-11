/**
 * Giao diện tiếng Việt: menu chính, chọn độ khó, hướng dẫn, cài đặt,
 * màn hình kết quả + thống kê. CSS có sẵn trong style.css (.screen/.panel/.btn).
 *
 * Menu chỉ phát sự kiện; phần game (pause/chạy) do main.js quyết định.
 */

import { sfx } from '../audio/sfx.js';
import { sumScores, sumGamJeom } from '../combat/scoring.js';

const KBD = (k) => `<span class="kbd">${k}</span>`;

export class Menu {
  /**
   * @param {HTMLElement} root #ui-root
   * @param {{onStart:(mode:{type:'ai'|'2p',difficulty?:string})=>void,
   *          onRestart:()=>void,
   *          onMenu:()=>void}} cb
   */
  constructor(root, cb) {
    this.root = root;
    this.cb = cb;
    this.mode = { type: 'ai', difficulty: 'normal' };

    root.insertAdjacentHTML(
      'beforeend',
      `
      <!-- MENU CHÍNH -->
      <div class="screen" id="menu-main">
        <div class="title">ĐẤU TRƯỜNG TAEKWONDO</div>
        <div class="subtitle">3D · Luật WT rút gọn · 3 hiệp × 60 giây</div>
        <div class="menu">
          <button class="btn primary" data-act="vsai">⚔ CHƠI VS MÁY</button>
          <button class="btn" data-act="2p">👥 2 NGƯỜI CHƠI</button>
          <button class="btn ghost" data-act="help">📖 HƯỚNG DẪN &amp; LUẬT</button>
          <button class="btn ghost" data-act="settings">⚙ CÀI ĐẶT</button>
        </div>
      </div>

      <!-- CHỌN ĐỘ KHÓ -->
      <div class="screen hidden" id="menu-diff">
        <div class="title" style="font-size:clamp(26px,4vw,44px)">CHƠI VS MÁY</div>
        <div class="subtitle">Chọn độ khó của đối thủ (HONG)</div>
        <div class="menu">
          <button class="btn" data-diff="easy">😊 DỄ — phản xạ chậm, đánh hụt nhiều</button>
          <button class="btn primary" data-diff="normal">⚔ TRUNG BÌNH — cân bằng</button>
          <button class="btn" data-diff="hard">🔥 KHÓ — đỡ giỏi, phản đòn nhanh</button>
          <button class="btn ghost" data-act="back">← QUAY LẠI</button>
        </div>
      </div>

      <!-- HƯỚNG DẪN -->
      <div class="screen hidden" id="menu-help">
        <div class="panel">
          <h2>Hướng dẫn điều khiển</h2>
          <h3>Người chơi 1 — CHUNG (giáp xanh)</h3>
          <table>
            <tr><td>${KBD('A')} ${KBD('D')}</td><td>Di chuyển trái / phải</td></tr>
            <tr><td>${KBD('W')}</td><td>Nhảy bước (tiến nhanh)</td></tr>
            <tr><td>${KBD('S')}</td><td>Đỡ (giữ phím)</td></tr>
            <tr><td>${KBD('J')}</td><td>Đấm thẳng (1 điểm)</td></tr>
            <tr><td>${KBD('K')}</td><td>Đá vòng cầu (2 điểm)</td></tr>
            <tr><td>${KBD('K')} + ${KBD('W')}</td><td>Đá vòng cầu lên đầu (3 điểm)</td></tr>
            <tr><td>${KBD('L')}</td><td>Đá tống trước (2 điểm)</td></tr>
            <tr><td>${KBD('I')}</td><td>Đá chẻ (3 điểm — trúng đầu)</td></tr>
            <tr><td>${KBD('U')}</td><td>Đá xoay sau (4 điểm, đầu 5 điểm)</td></tr>
          </table>
          <h3>Người chơi 2 — HONG (giáp đỏ)</h3>
          <table>
            <tr><td>${KBD('←')} ${KBD('→')}</td><td>Di chuyển</td></tr>
            <tr><td>${KBD('↑')}</td><td>Nhảy bước</td></tr>
            <tr><td>${KBD('↓')}</td><td>Đỡ</td></tr>
            <tr><td>${KBD('Numpad1')}…${KBD('Numpad5')}</td><td>Đấm · đá vòng cầu · đá tống · đá chẻ · đá xoay</td></tr>
          </table>
          <h3>Tay cầm (Gamepad)</h3>
          <table>
            <tr><td>Stick trái / D-pad</td><td>Di chuyển</td></tr>
            <tr><td>D-pad lên / xuống</td><td>Nhảy bước / đỡ</td></tr>
            <tr><td>A · B · X · Y · LB · RB</td><td>Các đòn</td></tr>
          </table>
          <h3>Luật WT rút gọn</h3>
          <table>
            <tr><th>Đòn</th><th>Điểm</th></tr>
            <tr><td>Đấm trúng thân</td><td>1</td></tr>
            <tr><td>Đá trúng thân (thông thường)</td><td>2</td></tr>
            <tr><td>Đá trúng đầu</td><td>3</td></tr>
            <tr><td>Đá xoay trúng thân</td><td>4</td></tr>
            <tr><td>Đá xoay trúng đầu</td><td>5</td></tr>
          </table>
          <h3>Hiệp đấu &amp; phạt</h3>
          <table>
            <tr><td>Thi đấu</td><td>3 hiệp × 60 giây, nghỉ 10 giây giữa hiệp</td></tr>
            <tr><td>Ra khỏi sàn (GAM-JEOM)</td><td>Đối thủ +1 điểm, bị đẩy vào trong sân</td></tr>
            <tr><td>Ngã không do đòn / thụ động quá 10 giây</td><td>Đối thủ +1 GAM-JEOM</td></tr>
            <tr><td>Thắng sớm</td><td>Chênh 20 điểm hoặc đối thủ nhận 10 GAM-JEOM</td></tr>
            <tr><td>Hòa sau 3 hiệp</td><td>HIỆP VÀNG — điểm đầu tiên quyết định thắng thua</td></tr>
            <tr><td>Đỡ</td><td>Chặn hết điểm của đòn trúng</td></tr>
          </table>
          <div class="row" style="margin-top:18px">
            <button class="btn ghost" data-act="back">← QUAY LẠI MENU</button>
          </div>
        </div>
      </div>

      <!-- CÀI ĐẶT -->
      <div class="screen hidden" id="menu-settings">
        <div class="panel" style="min-width:min(460px,92vw)">
          <h2>Cài đặt</h2>
          <div class="slider-row">
            <span>Âm lượng</span>
            <input type="range" id="vol" min="0" max="100" step="1" value="80" />
            <span id="vol-val" style="min-width:44px;text-align:right">80%</span>
          </div>
          <div class="row" style="margin-top:6px">
            <button class="btn ghost" data-test="kiap">Thử hô “KIAP”</button>
            <button class="btn ghost" data-test="whistle">Thử còi</button>
            <button class="btn ghost" data-test="kick">Thử tiếng đá</button>
          </div>
          <div class="row" style="margin-top:18px">
            <button class="btn ghost" data-act="back">← QUAY LẠI MENU</button>
          </div>
        </div>
      </div>

      <!-- KẾT QUẢ -->
      <div class="screen hidden" id="menu-result">
        <div class="panel" style="min-width:min(620px,94vw)">
          <h2 id="res-title" style="text-align:center">THẮNG: CHUNG</h2>
          <div id="res-reason" class="subtitle" style="text-align:center;letter-spacing:.14em"></div>
          <div class="stat-grid" id="res-score"></div>
          <h3>Thống kê trận đấu</h3>
          <table id="res-stats"></table>
          <div class="row" style="margin-top:20px;justify-content:center">
            <button class="btn primary" data-act="restart">🔁 CHƠI LẠI</button>
            <button class="btn ghost" data-act="menu">🏠 VỀ MENU</button>
          </div>
        </div>
      </div>`
    );

    this.screens = {
      main: root.querySelector('#menu-main'),
      diff: root.querySelector('#menu-diff'),
      help: root.querySelector('#menu-help'),
      settings: root.querySelector('#menu-settings'),
      result: root.querySelector('#menu-result'),
    };

    this._bind();
    this._bindSettings();
  }

  _show(name) {
    for (const k of Object.keys(this.screens)) {
      this.screens[k].classList.toggle('hidden', k !== name);
    }
    sfx.ensure();
  }

  hideAll() {
    for (const k of Object.keys(this.screens)) this.screens[k].classList.add('hidden');
  }

  showMain() {
    this._show('main');
  }

  _bind() {
    this.root.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      sfx.ensure();
      sfx.click();

      const act = b.dataset.act;
      const diff = b.dataset.diff;
      const test = b.dataset.test;

      if (diff) {
        this.mode = { type: 'ai', difficulty: diff };
        this.cb.onStart(this.mode);
        return;
      }
      if (test) {
        if (test === 'kiap') sfx.kiap();
        else if (test === 'whistle') sfx.whistle();
        else sfx.kick();
        return;
      }
      switch (act) {
        case 'vsai':
          this._show('diff');
          break;
        case '2p':
          this.mode = { type: '2p' };
          this.cb.onStart(this.mode);
          break;
        case 'help':
          this._show('help');
          break;
        case 'settings':
          this._show('settings');
          break;
        case 'back':
          this._show('main');
          break;
        case 'restart':
          this.cb.onRestart();
          break;
        case 'menu':
          this.cb.onMenu();
          break;
        default:
          break;
      }
    });
  }

  _bindSettings() {
    const vol = this.root.querySelector('#vol');
    const val = this.root.querySelector('#vol-val');
    vol.value = Math.round(sfx.volume * 100);
    val.textContent = vol.value + '%';
    vol.addEventListener('input', () => {
      sfx.ensure();
      sfx.setVolume(vol.value / 100);
      val.textContent = vol.value + '%';
    });
  }

  /**
   * Màn hình kết quả + thống kê.
   * @param {object} match object match của Combat
   * @param {{difficulty?:string, type?:string}} [mode]
   */
  showResult(match, mode = this.mode) {
    const total = sumScores(match);
    const gj = sumGamJeom(match);
    const name = (s) => (s === 'chung' ? 'CHUNG' : 'HONG');

    const title =
      match.winner === null || match.winner === undefined
        ? 'HÒA'
        : 'THẮNG: ' + name(match.winner) + (mode.type === 'ai' && match.winner === 'hong' ? ' (MÁY)' : '');
    this.screens.result.querySelector('#res-title').textContent = title;
    this.screens.result.querySelector('#res-reason').textContent = match.winReason || '';

    const cell = (v, k) =>
      `<div class="stat"><div class="v">${v}</div><div class="k">${k}</div></div>`;
    this.screens.result.querySelector('#res-score').innerHTML =
      `<div class="stat" style="border-color:rgba(77,163,255,.5)"><div class="v" style="color:var(--chung)">${total.chung}</div><div class="k">CHUNG — tổng điểm</div></div>` +
      cell(gj.chung, 'CHUNG — gam-jeom') +
      `<div class="stat" style="border-color:rgba(255,95,126,.5)"><div class="v" style="color:var(--hong)">${total.hong}</div><div class="k">HONG — tổng điểm</div></div>` +
      cell(gj.hong, 'HONG — gam-jeom');

    const s = match.stats;
    const rows = [
      ['Trúng đòn', s.chung.hits, s.hong.hits],
      ['Đòn đá', s.chung.kicks, s.hong.kicks],
      ['Đòn đấm', s.chung.punches, s.hong.punches],
      ['Đá xoay', s.chung.spinKicks, s.hong.spinKicks],
      ['Trúng đầu', s.chung.headHits, s.hong.headHits],
      ['Combo dài nhất', s.chung.maxCombo, s.hong.maxCombo],
      ['GAM-JEOM nhận', gj.chung, gj.hong],
    ];
    this.screens.result.querySelector('#res-stats').innerHTML =
      `<tr><th>Chỉ số</th><th style="color:var(--chung)">CHUNG</th><th style="color:var(--hong)">HONG</th></tr>` +
      rows.map(([k, a, b]) => `<tr><td>${k}</td><td>${a}</td><td>${b}</td></tr>`).join('');

    this._show('result');
  }
}

export default Menu;
