/**
 * Đấu online: hình đi trước trận thật vài nhịp để nút bấm ăn ngay như đánh với máy.
 * Mỗi khung hình: chụp hai võ sĩ, chạy thử tới hiện tại bằng một trọng tài câm, vẽ, rồi trả lại như cũ.
 * Điểm, ngã, lỗi, giờ vẫn chỉ do trận thật quyết định; chỉ tiếng và tia lửa của cú chạm được diễn sớm.
 */
import { Combat } from '../combat/combat.js';
import { NO_INTENT, STEP } from '../fighters/fighterCore.js';

export const quiet = new Proxy({}, { get: () => () => {} });

export class Ahead extends Combat {
  constructor(real) {
    super({ fx: quiet, hud: quiet, sound: quiet });
    this.real = real;
    this.training = true;        // không tính điểm, không đếm giờ
    this.match.phase = 'fight';
    this.clock = 0; this.lastHit = {};
    this.rng = () => 0.999;      // chưa chắc thì đừng cho ngã
  }
  halt() {}
  cue(...a) { this.real.cue(...a); }

  /** Chạy hai võ sĩ tới hiện tại. @param side bên của mình */
  play(net, side) {
    const { real } = this, { chung, hong } = (this.f = real.f), live = real.match.phase === 'fight' && !real.halted && !real.count;
    this.was = [chung.save(), hong.save()];
    net.guess((mine, theirs) => {
      const [a, b] = !live ? [NO_INTENT, NO_INTENT] : side === 'hong' ? [theirs, mine] : [mine, theirs];
      this.update(STEP, { chung: a, hong: b });
    });
  }
  back() { this.f.chung.load(this.was[0]); this.f.hong.load(this.was[1]); }
}
