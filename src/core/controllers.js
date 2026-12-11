/**
 * Bộ điều khiển người chơi: đọc Input (bàn phím + gamepad) → intent cho Fighter.
 *
 * Intent: { worldAxis, block, step, stepDir, attack }
 *   - worldAxis: -1..+1 trục X màn hình (tương đối đối thủ khi nhân)
 *   - attack: id đòn trong MOVES (null nếu không bấm) — caller tự tryAttack
 *
 * Phím:
 *   P1: A/D di chuyển, W nhảy bước, S đỡ, J đấm, K đá vòng cầu,
 *       L đá tống, I đá chẻ, U đá xoay.  K+W (hoặc W+K) = đá vòng cầu đầu.
 *   P2: mũi tên + Numpad1..5.
 *   Gamepad: stick trái, dpad up = bước, dpad down = đỡ,
 *       A/B/X/Y/LB/RB = các đòn; giữ nút đá vòng cầu + dpad up = đá đầu.
 */

export class PlayerController {
  /**
   * @param {import('./input.js').Input} input
   * @param {object} keys bộ phím (P1_KEYS / P2_KEYS)
   * @param {number|null} padIndex index gamepad (null = không dùng)
   */
  constructor(input, keys, padIndex = null) {
    this.input = input;
    this.keys = keys;
    this.padIndex = padIndex;
    this._padPrev = {};
  }

  /** Đọc input một frame → intent. */
  update() {
    const input = this.input;
    const k = this.keys;

    let axis = (input.isDown(k.right) ? 1 : 0) - (input.isDown(k.left) ? 1 : 0);
    let block = input.isDown(k.block);
    let step = input.wasPressed(k.forward);
    let roundhouseHeld = input.isDown(k.roundhouse);

    let attack = null;
    if (input.wasPressed(k.punch)) attack = 'jab';
    if (input.wasPressed(k.frontKick)) attack = 'front_kick';
    if (input.wasPressed(k.axeKick)) attack = 'axe_kick';
    if (input.wasPressed(k.spinKick)) attack = 'spin_kick';
    if (input.wasPressed(k.roundhouse)) {
      // giữ sẵn W rồi bấm K (hoặc bấm K trước) → đá vòng cầu đầu
      attack = input.isDown(k.forward) ? 'roundhouse_head' : 'roundhouse_body';
    }
    // bấm W khi đang giữ K → đá đầu, không nhảy bước
    if (step && roundhouseHeld) {
      attack = 'roundhouse_head';
      step = false;
    }

    // --- gamepad (nếu có) ---
    if (this.padIndex != null) {
      const p = input.padAxis(this.padIndex);
      if (p.x) axis = p.x;
      if (p.block) block = true;
      roundhouseHeld = roundhouseHeld || p.roundhouse;

      const edge = (name) => !!p[name] && !this._padPrev[name];
      const stepPad = edge('step');
      if (edge('punch')) attack = 'jab';
      if (edge('frontKick')) attack = 'front_kick';
      if (edge('axeKick')) attack = 'axe_kick';
      if (edge('spinKick')) attack = 'spin_kick';
      if (edge('roundhouse')) attack = p.step ? 'roundhouse_head' : 'roundhouse_body';
      if (stepPad && p.roundhouse) {
        attack = 'roundhouse_head';
      } else if (stepPad) {
        step = true;
      }

      this._padPrev = {
        step: p.step,
        punch: p.punch,
        roundhouse: p.roundhouse,
        frontKick: p.frontKick,
        axeKick: p.axeKick,
        spinKick: p.spinKick,
      };
    }

    return {
      worldAxis: axis,
      block,
      step,
      stepDir: axis === 0 ? 1 : Math.sign(axis),
      attack,
    };
  }
}
