/**
 * Bàn phím + tay cầm.
 * P1: A/D di chuyển, W nhảy bước, J đấm, K đá vòng cầu, L đá tống,
 *     I đá chẻ, U đá xoay, S đỡ.  K+W = đá vòng cầu đầu.
 * P2: mũi tên di chuyển, Numpad cho đòn.
 */

// A/D là trục ngang (tương đối với đối thủ: tiến/lùi), W = nhảy bước, S = đỡ.
export const P1_KEYS = {
  left: ['KeyA'],
  right: ['KeyD'],
  forward: ['KeyW'], // nhảy bước (step)
  block: ['KeyS'],
  punch: ['KeyJ'],
  roundhouse: ['KeyK'],
  frontKick: ['KeyL'],
  axeKick: ['KeyI'],
  spinKick: ['KeyU'],
};

export const P2_KEYS = {
  left: ['ArrowLeft'],
  right: ['ArrowRight'],
  forward: ['ArrowUp'],
  block: ['ArrowDown'],
  punch: ['Numpad1'],
  roundhouse: ['Numpad2'],
  frontKick: ['Numpad3'],
  axeKick: ['Numpad4'],
  spinKick: ['Numpad5'],
};

// P1: W = nhảy bước; khi giữ K rồi bấm W -> đá vòng cầu đầu
export const P1_STEP = ['KeyW'];

export class Input {
  constructor() {
    this.down = new Set();
    this.pressed = new Set(); // chỉ trong 1 frame
    this._prev = new Set();
    this.gamepads = [null, null];

    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      // chặn cuộn trang khi bấm mũi tên / space
      if (
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)
      )
        e.preventDefault();
      this.down.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.down.delete(e.code));
    window.addEventListener('blur', () => this.down.clear());
    window.addEventListener('gamepadconnected', () => this._pollGamepads());
  }

  /** Gọi đúng 1 lần mỗi frame, TRƯỚC khi đọc input. */
  update() {
    this.pressed.clear();
    for (const c of this.down) if (!this._prev.has(c)) this.pressed.add(c);
    this._prev = new Set(this.down);
    this._pollGamepads();
  }

  _pollGamepads() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    this.gamepads[0] = pads[0] || null;
    this.gamepads[1] = pads[1] || null;
  }

  isDown(codes) {
    return codes.some((c) => this.down.has(c));
  }

  wasPressed(codes) {
    return codes.some((c) => this.pressed.has(c));
  }

  /** Trạng thái analog của gamepad cho người chơi index (0 = P1). */
  padAxis(index) {
    const pad = this.gamepads[index];
    if (!pad) return { x: 0, step: false, actions: {} };
    const dz = 0.35;
    const x = Math.abs(pad.axes[0]) > dz ? pad.axes[0] : 0;
    const btn = (i) => !!(pad.buttons[i] && pad.buttons[i].pressed);
    return {
      x,
      step: btn(12), // d-pad up
      block: btn(13),
      punch: btn(2),
      roundhouse: btn(3),
      frontKick: btn(0),
      axeKick: btn(1),
      spinKick: btn(5),
    };
  }
}
