/**
 * Lõi võ sĩ — logic thuần, không đụng Three.js nên test được trực tiếp.
 * Võ sĩ đứng trên trục X, luôn quay mặt về đối thủ. Né đòn là né THẬT:
 * bước lùi đưa thân ra ngoài tầm bàn chân, không có khung bất tử.
 *
 * state: idle | step | attack | block | hit | down | getup | win | lose
 */
import { CFG, MOVES, moveFor, reachOf } from '../combat/config.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ease = (u) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
const push = (u) => 1 - (1 - u) ** 3 * (1 + 3 * u); // đạp sàn: tăng tốc nhanh nhưng không tức thì, rồi hãm dần

export const NO_INTENT = Object.freeze({ axis: 0, step: 0, block: false, attack: null, head: false });

export class FighterCore {
  constructor(side) {
    this.side = side;
    this.tempo = 1; // >1: khởi động chậm hơn (AI mức Dễ)
    this.reset(side === 'chung' ? -CFG.startGap / 2 : CFG.startGap / 2);
  }

  reset(x) {
    this.x = x;
    this.facing = this.side === 'chung' ? 1 : -1;
    this.axis = 0;        // hướng đi trên màn hình
    this.blockHeld = false;
    this.move = null;     // đòn đang đánh
    this.struck = false;  // đòn này đã chạm (trúng/bị đỡ)
    this.checkedDodge = false;
    this.combo = 0;
    this.queued = null;   // cú tiếp theo của liên hoàn
    this.buffered = null;
    this.bufT = 0;
    this.extraRec = 0;
    this.invuln = 0;
    this.stun = 0;
    this.pushV = 0;
    this.stepDir = 0;
    this.lastBackStep = { t: -99, from: x };
    this.hurtZone = null;
    this.clock = 0;
    this.hits = 0;
    this.attackNo = 0;    // tăng mỗi cú ra đòn (để AI/trọng tài nhận ra cú mới)
    this.to('idle');
  }

  to(state) { this.state = state; this.t = 0; }

  /* ---------------------------------------------- truy vấn */
  /** Pha của đòn: startup | active | recovery | null. */
  get phase() {
    const m = this.move;
    if (this.state !== 'attack' || !m) return null;
    if (this.t < this.startup) return 'startup';
    return this.t < this.startup + m.active ? 'active' : 'recovery';
  }
  get startup() { return this.move ? this.move.startup * this.tempo : 0; }
  get recovery() { return this.move.recovery + this.extraRec; }
  /** Đá hụt và đang hồi: không đỡ được — đây là cửa sổ phản đòn của đối thủ. */
  get exposed() { return this.phase === 'recovery' && !this.struck; }
  get canAct() { return this.state === 'idle' || this.state === 'block'; }
  get canBeHit() { return this.invuln <= 0 && !['down', 'getup', 'win', 'lose'].includes(this.state); }
  /** Lùi thêm được bao xa trước khi chạm mép sàn. */
  get roomBehind() { return this.facing > 0 ? this.x + CFG.edge : CFG.edge - this.x; }

  /** Quả cầu va chạm ở bàn chân/nắm tay (null ngoài khung va chạm). Rig IK đưa xương tới đúng điểm này. */
  hitbox() {
    if (this.phase !== 'active' || this.struck) return null;
    return { x: this.x + this.facing * this.move.ext, y: this.move.y, r: CFG.strikeR };
  }

  /* ---------------------------------------------- ý định người chơi / AI */
  /** @param {{axis:number, step:number, block:boolean, attack:string|null, head:boolean}} it step = -1 trái / +1 phải; attack = nút (da|cat|xoay) hoặc id đòn */
  intend(it, opp) {
    this.axis = it.axis || 0;
    this.blockHeld = !!it.block;
    if (it.attack) this.buffer({ attack: it.attack, head: it.head, block: it.block });
    else if (it.step) this.buffer({ step: Math.sign(it.step) });

    // nhấc chân rồi rút về (giả đòn): bấm ĐỠ khi đòn mới khởi động
    if (this.state === 'attack' && it.block && this.move.id !== 'dam' && !this.combo && this.t < this.startup * 0.5) {
      this.move = null; this.queued = null; this.buffered = null;
      this.to('idle');
    }
    this.flush(opp);
  }

  buffer(b) { this.buffered = b; this.bufT = CFG.buffer; }
  /** Nút trong bộ đệm → đòn cụ thể, chọn theo cự ly đúng lúc ra đòn. Id đòn (máy, bài tập) giữ nguyên. */
  resolve(b, opp, combo) {
    return moveFor(b.attack, b.head, opp ? Math.abs(opp.x - this.x) : 9, b.block, combo) || b.attack;
  }

  flush(opp) {
    const b = this.buffered;
    if (!b) return;
    if (b.attack) {
      const fromStep = this.state === 'step' && this.t >= this.stepTime * CFG.stepCancel;
      if (this.canAct || fromStep) { this.buffered = null; this.start(this.resolve(b, opp, false), 0, opp); }
      else if (this.state === 'attack' && this.canChain(this.resolve(b, opp, true))) { this.queued = this.resolve(b, opp, true); this.buffered = null; }
    } else if (this.canAct) {
      this.buffered = null;
      this.startStep(b.step);
    }
  }

  /** Liên hoàn (dubal dangsung): đá tạt nối tiếp bằng đá tạt chân kia. */
  canChain(id) {
    return !this.queued && this.combo < CFG.comboMax - 1 && this.phase !== 'recovery' &&
      /^(tat|nhanh)/.test(this.move.id) && /^tat/.test(id);
  }

  start(id, combo, opp) {
    this.move = MOVES[id];
    this.attackNo++;
    this.combo = combo;
    this.struck = false;
    this.checkedDodge = false;
    this.extraRec = 0;
    this.moved = 0;
    this.lunge = 0;
    this.x0 = this.x;
    this.contactGap = opp ? Math.abs(opp.x - this.x) : 9;
    this.to('attack');
  }

  startStep(dir) {
    const back = dir !== this.facing;
    const s = back ? CFG.backStep : CFG.dash;
    this.stepDir = dir;
    this.stepBack = back;
    this.stepTime = s.time;
    this.stepFrom = this.x;
    // tới mép sàn thì hết chỗ lùi
    this.stepDist = back ? Math.min(s.dist, Math.max(0, this.roomBehind)) : s.dist;
    if (back) this.lastBackStep = { t: this.clock, from: this.x };
    this.to('step');
  }

  /* ---------------------------------------------- mỗi frame */
  update(dt, opp) {
    if (dt <= 0) return;
    this.clock += dt;
    this.t += dt;
    this.invuln = Math.max(0, this.invuln - dt);
    if (this.buffered && (this.bufT -= dt) <= 0) this.buffered = null;
    this.facing = opp.x >= this.x ? 1 : -1;

    if (this.pushV) { // bị đẩy lùi, không văng khỏi sàn
      const d = this.pushV * dt * 9;
      this.x = clamp(this.x + d, -Math.max(CFG.edge, Math.abs(this.x)), Math.max(CFG.edge, Math.abs(this.x)));
      this.pushV -= d;
      if (Math.abs(this.pushV) < 0.005) this.pushV = 0;
    }

    switch (this.state) {
      case 'idle':
      case 'block': {
        const want = this.blockHeld ? 'block' : 'idle';
        if (want !== this.state) this.to(want);
        const adv = this.axis * this.facing;
        const sp = this.blockHeld ? CFG.walkBlock : adv >= 0 ? CFG.walk : CFG.walkBack;
        this.x += this.axis * sp * dt;
        break;
      }
      case 'step': {
        const u = Math.min(1, this.t / this.stepTime);
        this.x = this.stepFrom + this.stepDir * this.stepDist * push(u);
        if (u >= 1) this.to('idle');
        break;
      }
      case 'attack': this.updateAttack(dt, opp); break;
      case 'hit': if (this.t >= this.stun) this.to('idle'); break;
      case 'down': if (this.t >= CFG.downTime) this.to('getup'); break;
      case 'getup': if (this.t >= CFG.getupTime) { this.invuln = 0.5; this.to('idle'); } break;
      default: break;
    }
    this.flush(opp);
  }

  updateAttack(dt, opp) {
    const m = this.move, st = this.startup;
    if (this.t < st || this.t - dt < st) {
      // lướt tới, bám mục tiêu cho tới lúc "commit" → lùi sớm quá sẽ bị đuổi kịp
      // (chỉ "lùi 1 nhịp" mới thoát; đi bộ lùi thì vẫn bị bám tới cùng)
      if (this.t <= st * CFG.commit || opp.state !== 'step') {
        const want = Math.abs(opp.x - this.x0) - Math.max(CFG.minGap, reachOf(m) - CFG.overshoot);
        this.lunge = clamp(want, m.leg === 'hand' ? 0 : -Math.min(CFG.hopBack, Math.max(0, this.roomBehind)), m.lunge);
      }
      const d = this.lunge * ease(this.t / st) - this.moved;
      this.moved += d;
      this.x += this.facing * d;
    }
    if (!this.struck) {
      const u = (t) => ease((t - st - m.active * 0.5) / 0.16), room = Math.abs(opp.x - this.x) - CFG.minGap;
      this.x += this.facing * Math.min(Math.max(0, room), CFG.carry * (u(this.t) - u(this.t - dt)));
    }
    if (this.queued && this.t >= st + m.active + CFG.comboGap) {
      const id = this.queued;
      this.queued = null;
      this.start(id, this.combo + 1, opp);
    } else if (this.t >= st + m.active + this.recovery) {
      this.move = null;
      this.combo = 0;
      this.to('idle');
    }
  }

  /* ---------------------------------------------- bị trúng */
  /** @returns {'blocked'|'hit'|'down'} */
  receiveHit(move, fromDir) {
    this.buffered = null;
    this.queued = null;
    if (this.state === 'block') {
      this.pushV = fromDir * CFG.push.block;
      this.invuln = CFG.stun.block;
      this.t = 0; // rung lại tư thế đỡ
      return 'blocked';
    }
    this.move = null;
    this.combo = 0;
    this.hits++;
    this.hurtZone = move.zone;
    this.pushV = fromDir * CFG.push[move.zone];
    this.invuln = CFG.invuln;
    if (move.spin && move.zone === 'head') { this.to('down'); return 'down'; }
    this.stun = CFG.stun[move.zone];
    this.to('hit');
    return 'hit';
  }

  celebrate(win) { this.move = null; this.queued = null; this.to(win ? 'win' : 'lose'); }
}
