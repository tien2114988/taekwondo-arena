/**
 * Điều khiển cảm ứng: joystick ảo + nút (hoặc vuốt). Xuất cùng kiểu ý định với bàn phím.
 * Joystick: giữ = đi, giữ lên/xuống = đi vòng quanh đối thủ; kéo trượt nhanh ra sau = lùi 1 nhịp, tới = lao vào sát, đã sát thì đẩy ra.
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

/** Kéo trượt nhanh trên cần gạt = giật 1 nhịp. Tính theo quãng ngón tay lướt, nên đặt ngón ở đâu cũng được; đặt yên hay kéo chậm thì chỉ là đi. */
export class Flick {
  constructor(r) { this.r = r; }
  start(x, t) { this.pts = [[x, t]]; this.peak = null; }
  /** @param x chỗ ngón tay  @param off ngón cách tâm cần bao xa  @returns {number} -1 | 1 = vừa giật về phía đó, 0 = không */
  move(x, off, t) {
    if (this.peak) { // giật xong phải kéo ngược lại một đoạn (hoặc nhấc ngón) mới giật tiếp được
      const [px, d] = this.peak;
      if ((x - px) * d > 0) this.peak[0] = x;
      if ((this.peak[0] - x) * d < this.r * 0.3) return 0;
      this.start(x, t);
    }
    this.pts = this.pts.filter((p) => t - p[1] <= 140);
    this.pts.push([x, t]);
    const d = Math.sign(off), far = Math.max(...this.pts.map((p) => (x - p[0]) * d));
    if (Math.abs(off) < this.r * 0.3 || far < this.r * 0.55) return 0;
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

  show(b) { this.el.classList.toggle('hidden', !b); this.reset(); }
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
    const R = 52, flick = new Flick(R);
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
      if (len > R) { dx *= R / len; dy *= R / len; }
      this.knob.style.transform = `translate(${dx}px, ${dy}px)`;
      const nx = dx / R;
      this.head = dy / R < -0.5;
      this.stick.classList.toggle('head', this.head);
      this.x = Math.abs(nx) > 0.3 ? Math.sign(nx) : 0;
      this.y = Math.abs(dy / R) > 0.45 ? -Math.sign(dy) : 0;
      const d = flick.move(e.clientX, dx, e.timeStamp);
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
    zone.addEventListener('pointerdown', (e) => {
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
      e.target.closest?.('.pad')?.classList.remove('down');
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
