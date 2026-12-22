/** Bàn phím + tay cầm → ý định { axis, step, block, attack } cho võ sĩ. */
import { moveFor } from '../combat/config.js';

export const KEYS = {
  p1: { left: ['KeyA'], right: ['KeyD'], up: ['KeyW'], block: ['KeyS'], dam: ['KeyJ'], tat: ['KeyK'], tong: ['KeyL'], cat: ['KeyO'], che: ['KeyI'], xoay: ['KeyU'] },
  // hàng số là phương án cho bàn phím không có Numpad
  p2: { left: ['ArrowLeft'], right: ['ArrowRight'], up: ['ArrowUp'], block: ['ArrowDown'], dam: ['Numpad1', 'Digit6'], tat: ['Numpad2', 'Digit7'], tong: ['Numpad3', 'Digit8'], cat: ['Numpad4', 'Digit9'], che: ['Numpad5', 'Digit0'], xoay: ['Numpad6', 'Minus'] },
};
export const ATTACKS = ['dam', 'tat', 'cat', 'tong', 'che', 'xoay'];
const TAP = 0.22; // giây: thả W trong khoảng này = nhảy bước; bấm D hai lần trong khoảng này = nhảy bước

export class Keyboard {
  constructor() {
    this.down = new Set();
    this.queue = [];
    addEventListener('keydown', (e) => {
      if (e.repeat || e.target.closest?.('input,select')) return;
      if (/^(Arrow|Space)/.test(e.code)) e.preventDefault();
      this.down.add(e.code);
      this.queue.push([e.code, true]);
    });
    addEventListener('keyup', (e) => { this.down.delete(e.code); this.queue.push([e.code, false]); });
    addEventListener('blur', () => this.down.clear());
  }
  /** Lấy các phím vừa bấm/thả từ lần gọi trước (không sót cú chạm nhanh). */
  drain() { const q = this.queue; this.queue = []; return q; }
}

export class PlayerInput {
  constructor(kb, keys, padIndex) { this.kb = kb; this.keys = keys; this.pad = padIndex; this.prev = {}; this.reset(); }
  reset() { this.upAt = -9; this.upUsed = false; this.fwdAt = -9; this.time = 0; }

  /** @param events danh sách phím từ Keyboard.drain()  @param facing hướng nhìn của võ sĩ */
  read(dt, events, facing) {
    this.time += dt;
    const k = this.keys, held = (n) => k[n].some((c) => this.kb.down.has(c));
    const it = { axis: (held('right') ? 1 : 0) - (held('left') ? 1 : 0), step: 0, block: held('block'), attack: null };
    let head = held('up');

    const pad = navigator.getGamepads?.()[this.pad];
    const pressed = [], released = [];
    for (const [code, isDown] of events) for (const n in k) if (k[n].includes(code)) (isDown ? pressed : released).push(n);
    if (pad) {
      const b = (i) => !!pad.buttons[i]?.pressed, x = pad.axes[0] || 0;
      const now = {
        left: x < -0.5 || b(14), right: x > 0.5 || b(15), up: b(12) || (pad.axes[1] || 0) < -0.6, block: b(4) || b(6) || b(13),
        tong: b(0), tat: b(2), dam: b(1), che: b(3), xoay: b(5), cat: b(7),
      };
      for (const n in now) { if (now[n] && !this.prev[n]) pressed.push(n); if (!now[n] && this.prev[n]) released.push(n); }
      this.prev = now;
      if (now.left || now.right) it.axis = (now.right ? 1 : 0) - (now.left ? 1 : 0);
      it.block ||= now.block;
      head ||= now.up;
    }

    for (const n of pressed) {
      const d = n === 'left' ? -1 : n === 'right' ? 1 : 0;
      if (d && d !== facing) it.step = d;               // chạm lùi = lùi 1 nhịp ngay, không chờ
      else if (d) { if (this.time - this.fwdAt < TAP + 0.05) it.step = d; this.fwdAt = this.time; }
      else if (n === 'up') { this.upAt = this.time; this.upUsed = false; }
      else if (ATTACKS.includes(n)) { it.attack = moveFor(n, head, it.axis === facing); if (head) this.upUsed = true; }
    }
    if (released.includes('up') && !this.upUsed && this.time - this.upAt < TAP) it.step = facing;
    return it;
  }
}
