/**
 * Điều khiển cảm ứng: joystick ảo + nút (hoặc vuốt). Xuất cùng kiểu ý định với bàn phím.
 * Joystick: gạt nhanh ra sau = lùi 1 nhịp, gạt nhanh tới = nhảy bước, giữ lên/xuống = đi vòng quanh đối thủ.
 * Đang kéo lên mà bấm nút đá = đá MẶT.
 */
import { settings, onSettings } from '../core/settings.js';
import { vibrate } from './index.js';

/** Nút: [số, chữ thường, chữ khi áp sát, chữ khi nhắm mặt]. */
const BTN = { truoc: [1, 'TRƯỚC', 'TẠT'], sau: [2, 'SAU', 'TẠT'], che: [3, 'ĐẠP', 'ĐẠP', 'CHẺ'], tuyt: [4, 'TUÝT'], dam: [5, 'ĐẤM'], day: [6, 'ÁP SÁT', 'ĐẨY'], lai: [7, 'LÁI'], xoay: [8, '360'], do: [9, 'ĐỠ'] };
const FLICK = 140; // ms từ lúc chạm/đứng giữa tới lúc gạt hết cỡ

export class TouchPad {
  /** @param {HTMLElement} root  @param {'full'|'left'|'right'} area  @param {1|-1} facing */
  constructor(root, area, facing) {
    this.facing = facing;
    this.el = document.createElement('div');
    this.el.className = `touch ${area}`;
    this.el.innerHTML = `
      <div class="zone stick-zone"><div class="stick"><i></i><b>MẶT</b></div></div>
      <div class="zone act-zone"><div class="pads">${Object.entries(BTN).map(([k, [n, v]]) => `<div class="pad ${k}" data-k="${k}" role="button" aria-label="${v}"><small>${n}</small><span>${v}</span></div>`).join('')}</div>
      <div class="swipe-hint">Chạm: vòng cầu trước · vuốt tới: vòng cầu sau (chéo lên: vào mặt) · lên: chẻ · xuống: đạp · chéo xuống trước: tuýt · chéo xuống sau: lái · vòng tròn: 360 · giữ: đỡ · vuốt lùi: lùi</div></div>`;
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
    this.x = 0; this.y = 0; this.head = false; this.step = 0; this.attack = null; this.high = false; this.blocks = new Set(); this.sid = null;
    this.stick.classList.remove('on', 'head');
    this.knob.style.transform = '';
  }
  /** Chữ trên nút đổi theo tình huống: áp sát thì vòng cầu thành tạt, nhắm mặt thì đạp thành chẻ. */
  label(near) {
    const high = this.head, now = (near ? 2 : 0) + (high ? 1 : 0);
    if (now === this.shown) return;
    this.shown = now;
    for (const p of this.el.querySelectorAll('.pad')) { const [, v, close, head] = BTN[p.dataset.k]; p.querySelector('span').textContent = (high && head) || (near && close) || v; }
  }
  /** Gợi ý nút cần bấm trong bài tập. */
  hint(btn, head) {
    for (const p of this.el.querySelectorAll('.pad')) p.classList.toggle('hint', p.dataset.k === btn);
    this.stick.classList.toggle('want-head', !!head);
  }

  bindStick(zone) {
    const R = 52;
    zone.addEventListener('pointerdown', (e) => {
      if (this.sid !== null) return;
      this.sid = e.pointerId;
      zone.setPointerCapture(e.pointerId);
      const r = zone.getBoundingClientRect();
      this.ox = e.clientX; this.oy = e.clientY;
      this.stick.style.left = e.clientX - r.left + 'px';
      this.stick.style.top = e.clientY - r.top + 'px';
      this.stick.classList.add('on');
      this.restAt = e.timeStamp;
      this.flicked = false;
    });
    zone.addEventListener('pointermove', (e) => {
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
      if (Math.abs(nx) < 0.3) { this.restAt = e.timeStamp; this.flicked = false; }
      else if (Math.abs(nx) > 0.55 && !this.flicked) {
        this.flicked = true;
        if (e.timeStamp - this.restAt < FLICK) { this.step = Math.sign(nx); this.buzz(10); }
      }
    });
    const end = (e) => {
      if (e.pointerId !== this.sid) return;
      this.sid = null; this.x = this.y = 0; this.head = false;
      this.stick.classList.remove('on', 'head');
      this.knob.style.transform = '';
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
      if (b.dataset.k === 'do') this.blocks.add(e.pointerId);
      else this.attack = b.dataset.k;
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
      const g = classifySwipe(s.pts, this.facing);
      if (g === 'back') this.step = -this.facing;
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
export function classifySwipe(pts, facing) {
  const len = travel(pts);
  if (len < 14) return 'truoc';
  let turn = 0;
  for (let i = 4; i < pts.length; i += 2) {
    const a = Math.atan2(pts[i - 2][1] - pts[i - 4][1], pts[i - 2][0] - pts[i - 4][0]), b = Math.atan2(pts[i][1] - pts[i - 2][1], pts[i][0] - pts[i - 2][0]);
    turn += Math.atan2(Math.sin(b - a), Math.cos(b - a));
  }
  if (Math.abs(turn) > 4 && len > 90) return 'xoay';
  const [a, b] = [pts[0], pts[pts.length - 1]], fx = (b[0] - a[0]) * facing, up = a[1] - b[1];
  const deg = (Math.atan2(up, fx) * 180) / Math.PI; // 0 = về phía đối thủ, 90 = lên
  if (Math.abs(deg) > 150) return 'back';
  if (deg > 67) return 'che_mat';
  if (deg > 22) return 'sau_mat';
  return deg > -22 ? 'sau' : deg > -67 ? 'tuyt' : deg > -112 ? 'che' : 'lai';
}
