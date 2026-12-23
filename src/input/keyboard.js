/** Bàn phím + tay cầm → ý định { axis, side, step, block, attack, head } cho võ sĩ. */
import { BUTTONS } from '../combat/config.js';

/** Phím 1–4 đúng số trên nút: 1 vòng cầu trước, 2 vòng cầu sau, 3 đạp/chẻ, 4 tuýt/lái. Phím tắt chỉ có trên bàn phím: 5 đấm, 6 áp sát/đẩy, 7 xoay 360, 8 đỡ. */
export const KEYS = {
  left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], block: ['Digit8', 'Space'],
  truoc: ['Digit1', 'KeyJ'], sau: ['Digit2', 'KeyK'], che: ['Digit3', 'KeyL'], tuyt: ['Digit4', 'KeyU'], dam: ['Digit5', 'KeyI'], day: ['Digit6', 'KeyO'], xoay: ['Digit7', 'KeyP'],
};
const TAP = 0.27; // giây: bấm hướng tới hai lần trong khoảng này = nhảy bước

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
  constructor(kb) { this.kb = kb; this.prev = {}; this.reset(); }
  reset() { this.fwdAt = -9; this.time = 0; }

  /** @param events danh sách phím từ Keyboard.drain()  @param facing hướng nhìn của võ sĩ */
  read(dt, events, facing) {
    this.time += dt;
    const k = KEYS, held = (n) => k[n].some((c) => this.kb.down.has(c));
    const it = { axis: (held('right') ? 1 : 0) - (held('left') ? 1 : 0), side: (held('up') ? 1 : 0) - (held('down') ? 1 : 0), step: 0, block: held('block'), attack: null, head: false };
    let head = held('up');

    const pad = navigator.getGamepads?.()[0];
    const pressed = [];
    for (const [code, isDown] of events) for (const n in k) if (isDown && k[n].includes(code)) pressed.push(n);
    if (pad) {
      const b = (i) => !!pad.buttons[i]?.pressed, x = pad.axes[0] || 0;
      const now = {
        left: x < -0.5 || b(14), right: x > 0.5 || b(15), up: b(12) || (pad.axes[1] || 0) < -0.6, down: b(13) || (pad.axes[1] || 0) > 0.6, block: b(4) || b(6),
        truoc: b(2), sau: b(0), che: b(3), tuyt: b(1), dam: b(5), day: b(7), xoay: b(10) || b(11),
      };
      for (const n in now) { if (now[n] && !this.prev[n]) pressed.push(n); }
      this.prev = now;
      if (now.left || now.right) it.axis = (now.right ? 1 : 0) - (now.left ? 1 : 0);
      if (now.up || now.down) it.side = (now.up ? 1 : 0) - (now.down ? 1 : 0);
      it.block ||= now.block;
      head ||= now.up;
    }

    for (const n of pressed) {
      const d = n === 'left' ? -1 : n === 'right' ? 1 : 0;
      if (d && d !== facing) it.step = d;               // chạm lùi = lùi 1 nhịp ngay, không chờ
      else if (d) { if (this.time - this.fwdAt < TAP) it.step = d; this.fwdAt = this.time; }
      else if (BUTTONS.includes(n)) { it.attack = n; it.head = head; }
    }
    return it;
  }
}
