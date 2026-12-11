/**
 * HUD tối giản cho M4: bảng điểm + đồng hồ hiệp + thông báo + điểm bay lên.
 * M6 sẽ mở rộng thêm menu, hướng dẫn, màn hình kết quả (CSS đã có sẵn).
 */

const NAMES = { chung: 'CHUNG', hong: 'HONG' };

export class Hud {
  /** @param {HTMLElement} root #ui-root */
  constructor(root) {
    this.root = root;
    root.insertAdjacentHTML(
      'beforeend',
      `
      <div id="hud">
        <div class="scorebar">
          <div class="score-side chung">
            <span class="name">${NAMES.chung}</span>
            <span class="pts" data-pts="chung">0</span>
            <span class="gj" data-gj="chung">GAM-JEOM 0</span>
          </div>
          <div class="clock">
            <span class="time" data-time>60</span>
            <span class="round" data-round>HIỆP 1</span>
          </div>
          <div class="score-side hong">
            <span class="name">${NAMES.hong}</span>
            <span class="pts" data-pts="hong">0</span>
            <span class="gj" data-gj="hong">GAM-JEOM 0</span>
          </div>
        </div>
      </div>
      <div id="announce"></div>
      <div id="controls-hint">
        CHUNG: A/D di chuyển · W nhảy bước · S đỡ · J đấm · K đá vòng cầu · L đá tống · I đá chẻ · U đá xoay · K+W đá đầu
        &nbsp;|&nbsp; HONG: mũi tên + Numpad1-5
      </div>`
    );

    this.el = {
      hud: root.querySelector('#hud'),
      announce: root.querySelector('#announce'),
      pts: { chung: root.querySelector('[data-pts="chung"]'), hong: root.querySelector('[data-pts="hong"]') },
      gj: { chung: root.querySelector('[data-gj="chung"]'), hong: root.querySelector('[data-gj="hong"]') },
      time: root.querySelector('[data-time]'),
      round: root.querySelector('[data-round]'),
    };
    this._annTimer = 0;
    this._lastKey = '';
  }

  /** Đồng bộ điểm/giờ/hiệp từ match mỗi frame. */
  sync(match) {
    const s = match.current.scores;
    const g = match.current.gamjeom;
    if (this.el.pts.chung.textContent !== String(s.chung)) this.el.pts.chung.textContent = s.chung;
    if (this.el.pts.hong.textContent !== String(s.hong)) this.el.pts.hong.textContent = s.hong;
    this.el.gj.chung.textContent = 'GAM-JEOM ' + g.chung;
    this.el.gj.hong.textContent = 'GAM-JEOM ' + g.hong;
    const t = Math.max(0, Math.ceil(match.current.time));
    if (this.el.time.textContent !== String(t)) this.el.time.textContent = t;
    const label = match.current.golden ? 'HIỆP VÀNG' : 'HIỆP ' + match.round;
    if (this.el.round.textContent !== label) this.el.round.textContent = label;
  }

  /**
   * Thông báo giữa sân.
   * @param {string} text
   * @param {string} [sub]
   * @param {number} [ms] thời gian hiển thị
   */
  announce(text, sub = '', ms = 1400) {
    clearTimeout(this._annTimer);
    const el = this.el.announce;
    el.innerHTML = sub ? `${text}<small>${sub}</small>` : text;
    el.classList.add('show');
    this._annTimer = setTimeout(() => el.classList.remove('show'), ms);
  }

  /** Điểm bay lên tại tọa độ màn hình (px). */
  pop(px, py, text, color = '#eaf2ff') {
    const d = document.createElement('div');
    d.className = 'pop';
    d.textContent = text;
    d.style.left = px + 'px';
    d.style.top = py + 'px';
    d.style.color = color;
    d.addEventListener('animationend', () => d.remove());
    this.root.appendChild(d);
  }

  show(b) {
    this.el.hud.classList.toggle('hidden', !b);
    const hint = document.getElementById('controls-hint');
    if (hint) hint.classList.toggle('hidden', !b);
  }
}
