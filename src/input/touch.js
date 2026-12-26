/**
 * Điều khiển cảm ứng: joystick ảo + nút (hoặc vuốt). Xuất cùng kiểu ý định với bàn phím.
 * Joystick: giữ = đi, giữ lên/xuống = đi vòng quanh đối thủ; ấn hoặc kéo ra sau = lùi ngay 1 nhịp; kéo trượt nhanh tới = lao vào sát, đã sát thì đẩy ra.
 * Đang kéo lên mà bấm nút đá = đá MẶT.
 */
import { settings, onSettings } from '../core/settings.js';
import { tr } from '../core/lang.js';
import { isTouchDevice, vibrate } from './index.js';
import { MOVES, moveFor, spanOf } from '../combat/config.js';

/** Bốn nút, xếp hai hàng; nút hay dùng nằm hàng dưới, gần ngón cái. */
const PADS = [['che', 3], ['tuyt', 4], ['truoc', 1], ['sau', 2]];
/** Chữ trên nút = đòn sẽ ra nếu bấm ngay lúc này. */
const LABEL = { nhanh: 'TRƯỚC', tat: 'SAU', ap: 'TẠT', dam: 'ĐẤM', dap: 'ĐẠP', dap_sau: 'ĐẠP', che_truoc: 'CHẺ', che_sau: 'CHẺ', tuyt: 'TUÝT', lai: 'LÁI', xoay: '360' };
const labelOf = (...a) => tr(LABEL[moveFor(...a).replace('_mat', '')]);

/**
 * Cần gạt → nhịp bước. LÙI: ấn mũi tên lùi, hay kéo cần sang phía lùi, là lùi ngay 1 nhịp (như bàn phím); giữ thì đi lùi tiếp.
 * TỚI: kéo trượt nhanh hoặc ấn 2 lần liền mới lao vào, giữ hay kéo chậm chỉ là đi. Tính theo quãng ngón tay lướt nên đặt ngón ở đâu cũng được.
 */
const TAP = 300; // ms: ấn tới hai lần trong khoảng này = lao vào
export class Flick {
  constructor(r) { this.r = r; this.fwd = -9e9; }
  start(x, t) { this.pts = [[x, t]]; this.peak = null; this.zone = 0; }
  /** @param x chỗ ngón tay  @param off ngón cách tâm cần bao xa  @param back phía lùi (-1 | 1)  @returns {number} -1 | 1 = bước 1 nhịp về phía đó, 0 = không */
  move(x, off, t, back) {
    const d = Math.sign(off), zone = Math.abs(off) > this.r * 0.3 ? d : 0, into = zone && zone !== this.zone;
    this.zone = zone;
    this.pts = this.pts.filter((p) => t - p[1] <= 140);
    this.pts.push([x, t]);
    const far = (s) => Math.max(...this.pts.map((p) => (x - p[0]) * s));
    if (this.peak) { // mỗi cú kéo 1 nhịp: phải kéo ngược lại một đoạn, dừng tay hoặc nhấc ngón mới bước tiếp được
      const [px, s] = this.peak;
      if ((x - px) * s > 0) this.peak[0] = x;
      if ((this.peak[0] - x) * s >= this.r * 0.3) { this.pts = [[x, t]]; this.peak = null; }
      else if (this.pts.length > 1) return 0;
      else this.peak = null;
    }
    const twice = into && zone !== back && t - this.fwd < TAP;
    if (into && zone !== back) this.fwd = t;
    if (!(into && zone === back) && !twice && (!zone || far(d) < this.r * 0.8)) return 0;
    this.peak = [x, d];
    return d;
  }
}

export class TouchPad {
  /** @param {HTMLElement} root */
  constructor(root) {
    this.el = document.createElement('div');
    this.el.className = isTouchDevice() ? 'touch' : 'touch keys'; // máy tính: chỉ hiện lúc tập, kèm phím phải bấm
    this.el.innerHTML = `
      <div class="zone stick-zone"><div class="stick"><i></i><b>${tr('MẶT')}<kbd>W</kbd></b><em>${tr('TỚI')}<kbd>D</kbd></em><u>${tr('LÙI')}<kbd>A</kbd></u></div></div>
      <div class="zone act-zone"><div class="pads">${PADS.map(([k, n]) => `<div class="pad ${k}" data-k="${k}" role="button" aria-label="${labelOf(k)}"><small>${n}</small><span>${labelOf(k)}</span></div>`).join('')}</div>
      <button class="go" type="button">${tr('CHẠY')}<kbd>1</kbd></button>
      <div class="swipe-hint">${tr('Chạm: vòng cầu trước · vuốt tới: vòng cầu sau (chéo lên: vào mặt) · lên: chẻ · xuống: đạp · chéo xuống trước: tuýt · chéo xuống sau: lái · vòng tròn: 360 · vuốt lùi: lùi')}</div></div>`;
    root.appendChild(this.el);
    this.stick = this.el.querySelector('.stick');
    this.knob = this.stick.querySelector('i');
    this.bindStick(this.el.querySelector('.stick-zone'));
    this.bindActions(this.el.querySelector('.act-zone'));
    onSettings((s) => {
      this.el.style.setProperty('--btn', s.btnSize + 'px');
      this.el.style.setProperty('--op', s.btnOpacity / 100);
      this.el.classList.toggle('swipe', s.touchMode === 'swipe');
    });
    this.show(false);
    this.reset();
  }

  /** @param {boolean} run buổi chạy bộ: thay cần gạt và bốn nút bằng một nút CHẠY */
  show(b, run = false) { this.el.classList.toggle('hidden', !b); this.el.classList.toggle('run', run); this.reset(); }
  reset() {
    this.toward ??= 1; this.x = 0; this.y = 0; this.head = false; this.step = 0; this.attack = null; this.high = false; this.blocks = new Set(); this.sid = null;
    this.stick.classList.remove('on', 'head');
    this.knob.style.transform = '';
  }
  /** Chữ trên nút đổi theo cự ly và cần gạt; nút sáng lên khi đối thủ đang đứng vừa tầm của đúng đòn đó. */
  label(gap, { head, axis }) {
    for (const p of this.el.querySelectorAll('.pad')) {
      const v = labelOf(p.dataset.k, head, gap, false, axis * this.toward > 0), s = p.querySelector('span');
      const fwd = axis * this.toward > 0, m = MOVES[moveFor(p.dataset.k, head, gap, false, fwd)], r = spanOf(m, fwd);
      p.classList.toggle('good', gap >= r.near && gap <= r.far);
      if (s.textContent !== v) { s.textContent = v; p.classList.toggle('alt', v !== labelOf(p.dataset.k)); }
    }
  }
  /** Gợi ý nút cần bấm trong bài tập. */
  hint(btn, head, fwd, back) {
    for (const p of this.el.querySelectorAll('.pad')) p.classList.toggle('hint', p.dataset.k === btn);
    this.stick.classList.toggle('want-head', !!head);
    this.stick.classList.toggle('want-fwd', !!fwd);
    this.stick.classList.toggle('want-back', !!back);
  }

  bindStick(zone) {
    const R = 52, REACH = 32, flick = new Flick(REACH); // REACH: ngón chỉ cần đi bấy nhiêu là hết cần
    zone.addEventListener('pointerdown', (e) => {
      if (this.sid !== null) return;
      this.sid = e.pointerId;
      zone.setPointerCapture(e.pointerId);
      const r = zone.getBoundingClientRect(), s = this.stick.getBoundingClientRect(), cx = s.left + s.width / 2, cy = s.top + s.height / 2;
      const arrow = Math.hypot(e.clientX - cx, e.clientY - cy) < R + 34; // chạm vào chính cần gạt: đi theo mũi tên đó; chạm chỗ khác thì cần hiện ngay dưới ngón
      this.ox = arrow ? cx : e.clientX; this.oy = arrow ? cy : e.clientY;
      this.stick.style.left = this.ox - r.left + 'px';
      this.stick.style.top = this.oy - r.top + 'px';
      this.stick.classList.add('on');
      flick.start(e.clientX, e.timeStamp);
      if (arrow) move(e);
    });
    const move = (e) => {
      if (e.pointerId !== this.sid) return;
      let dx = e.clientX - this.ox, dy = e.clientY - this.oy;
      const len = Math.hypot(dx, dy);
      if (len > REACH) { // gốc cần đi theo ngón: đổi hướng là ăn ngay, không phải kéo ngược cả đoạn dài
        const k = 1 - REACH / len;
        this.ox += dx * k; this.oy += dy * k; dx -= dx * k; dy -= dy * k;
      }
      const nx = dx / REACH, ny = dy / REACH;
      this.knob.style.transform = `translate(${nx * R}px, ${ny * R}px)`;
      this.head = ny < -0.5;
      this.stick.classList.toggle('head', this.head);
      this.x = Math.abs(nx) > 0.3 ? Math.sign(nx) : 0;
      this.y = Math.abs(ny) > 0.45 ? -Math.sign(dy) : 0;
      const d = flick.move(e.clientX, dx, e.timeStamp, -this.toward);
      if (d) { this.step = d; this.buzz(10); }
    };
    zone.addEventListener('pointermove', move);
    const end = (e) => {
      if (e.pointerId !== this.sid) return;
      this.sid = null; this.x = this.y = 0; this.head = false;
      this.stick.classList.remove('on', 'head');
      this.knob.style.transform = this.stick.style.left = this.stick.style.top = '';
    };
    zone.addEventListener('pointerup', end);
    zone.addEventListener('pointercancel', end);
  }

  bindActions(zone) {
    const swipes = new Map();
    const go = this.el.querySelector('.go');
    zone.addEventListener('pointerdown', (e) => {
      if (this.el.classList.contains('run')) { // chạm đâu ở nửa phải cũng tính, không cần nhìn nút
        go.classList.add('down'); this.buzz(8); this.attack = 'sau';
        return;
      }
      if (settings.touchMode === 'swipe') {
        zone.setPointerCapture(e.pointerId);
        const s = { pts: [[e.clientX, e.clientY]], t: e.timeStamp };
        s.hold = setTimeout(() => { if (travel(s.pts) < 14) { s.held = true; this.blocks.add(e.pointerId); } }, 160);
        swipes.set(e.pointerId, s);
        return;
      }
      const b = e.target.closest('.pad');
      if (!b) return;
      b.setPointerCapture(e.pointerId);
      b.classList.add('down');
      this.buzz(8);
      this.attack = b.dataset.k;
    });
    zone.addEventListener('pointermove', (e) => { swipes.get(e.pointerId)?.pts.push([e.clientX, e.clientY]); });
    const end = (e) => {
      e.target.closest?.('.pad')?.classList.remove('down'); go.classList.remove('down');
      this.blocks.delete(e.pointerId);
      const s = swipes.get(e.pointerId);
      if (!s) return;
      swipes.delete(e.pointerId);
      clearTimeout(s.hold);
      if (s.held || e.type === 'pointercancel') return;
      const g = classifySwipe(s.pts.map(([x, y]) => [x * this.toward, y])); // đứng bên phải thì lùi là vuốt sang phải
      if (g === 'back') this.step = -this.toward;
      else if (g) { this.attack = g.replace('_mat', ''); this.high = g.endsWith('_mat'); }
      this.buzz(8);
    };
    zone.addEventListener('pointerup', end);
    zone.addEventListener('pointercancel', end);
  }

  buzz(p) { vibrate(p, settings.vibrate); }

  read() {
    const it = { axis: this.x, side: this.y, step: this.step, block: this.blocks.size > 0, attack: this.attack, head: this.head || this.high };
    this.step = 0; this.attack = null; this.high = false;
    return it;
  }
}

const travel = (p) => { let d = 0; for (let i = 1; i < p.length; i++) d += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return d; };

/** Nhận dạng cử chỉ → nút đòn (đuôi _mat = nhắm mặt), hoặc 'back' (lùi 1 nhịp). */
export function classifySwipe(pts) {
  const len = travel(pts);
  if (len < 14) return 'truoc';
  let turn = 0;
  for (let i = 4; i < pts.length; i += 2) {
    const a = Math.atan2(pts[i - 2][1] - pts[i - 4][1], pts[i - 2][0] - pts[i - 4][0]), b = Math.atan2(pts[i][1] - pts[i - 2][1], pts[i][0] - pts[i - 2][0]);
    turn += Math.atan2(Math.sin(b - a), Math.cos(b - a));
  }
  if (Math.abs(turn) > 4 && len > 90) return 'xoay';
  const [a, b] = [pts[0], pts[pts.length - 1]], fx = b[0] - a[0], up = a[1] - b[1];
  const deg = (Math.atan2(up, fx) * 180) / Math.PI; // 0 = về phía đối thủ, 90 = lên
  if (Math.abs(deg) > 150) return 'back';
  if (deg > 67) return 'che_mat';
  if (deg > 22) return 'sau_mat';
  return deg > -22 ? 'sau' : deg > -67 ? 'tuyt' : deg > -112 ? 'che' : 'lai';
}
