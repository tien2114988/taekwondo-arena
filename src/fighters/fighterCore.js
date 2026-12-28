/**
 * Lõi võ sĩ — logic thuần, không đụng Three.js nên test được trực tiếp.
 * Võ sĩ đi tự do trên sàn (x, z), luôn quay mặt về đối thủ theo hướng (fx, fz). Né đòn là né THẬT:
 * bước lùi đưa thân ra ngoài tầm bàn chân, không có khung bất tử.
 * `facing` chỉ là phía trên màn hình (CHUNG luôn bên trái): máy quay xoay theo hai người.
 *
 * state: idle | step | attack | block | hit | down | getup | win | lose | act (dáng nghi thức, xem `act`)
 */
import { CFG, MOVES, RULES, lungeOf, moveFor, reachOf, spanOf } from '../combat/config.js';
import { roomTo, outBy, len } from '../combat/geometry.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ease = (u) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
const spring = (u) => u * u * (3.9 - 3.8 * u + 0.9 * u * u); // nhún rồi lướt: vào bước và dừng bước đều êm, nửa đầu đi nhanh hơn chút để kịp né
const coast = (u) => { u = clamp(u, 0, 1); return u * (1 - u) * (1 - u); }; // đà mang theo từ động tác trước: lúc đầu đúng vận tốc cũ, tới cuối thì không làm lệch đích

export const STEP = 1 / 120; // bước mô phỏng cố định: khung hình tụt cũng không đổi kết quả né/trúng
export const NO_INTENT = Object.freeze({ axis: 0, side: 0, step: 0, block: false, attack: null, head: false });

export class FighterCore {
  constructor(side) {
    this.side = side;
    this.facing = side === 'chung' ? 1 : -1;
    this.daze = 1;  // trúng đòn thì choáng lâu gấp mấy lần; chỉ khác 1 ở chế độ Giải đấu (career/camp.js)
    this.tempo = 1; // >1: khởi động chậm hơn (AI mức Dễ)
    this.auto = false; // người chơi điều khiển: tự đỡ, giữ cần tới thì dừng ở cự ly đá
    this.reset(side === 'chung' ? -CFG.startGap / 2 : CFG.startGap / 2);
  }

  reset(x, z = 0) {
    this.x = x;
    this.z = z;
    this.fx = this.facing;
    this.fz = 0;
    this.axis = 0;        // hướng đi trên màn hình
    this.lat = 0;         // đi vòng: +1 vào sâu trong màn hình, -1 ra phía máy quay
    this.act = null;      // dáng nghi thức khi state = 'act'
    this.mark = null;     // trọng tài dừng trận: vị trí phải đi về
    this.evade = 0;       // mét đã tự lùi liền mà chưa ra đòn
    this.feints = 0;      // số lần nhấc chân doạ liên tiếp
    this.va = this.vl = 0; // đang đi tới / đi ngang nhanh bao nhiêu (m/s)
    this.v0 = 0;          // vận tốc lúc bắt đầu bước hoặc ra đòn (coast)
    this.gas = 1;         // thể lực còn lại
    this.cost = 0;        // cú vừa ra tốn bao nhiêu
    this.ox = this.x; this.oz = this.z;
    this.shoves = [];     // các lần đẩy gần đây (giây)
    this.shovedAt = -9;   // lúc vừa bị đẩy…
    this.shovedNo = 0;    // …và số cú của người đẩy lúc đó: tăng tức là đẩy xong có đá theo
    this.blockHeld = false;
    this.known = {};      // đòn đã nếm gần đây: id → lúc nào
    this.read = false;    // cú vừa chạm người là đòn đã nếm (CFG.read)
    this.guardAt = 0;     // từ lúc này mới đỡ được cú tiếp theo
    this.move = null;     // đòn đang đánh
    this.struck = false;  // đòn này đã chạm (trúng/bị đỡ)
    this.presses = 0;     // đã bấm đòn hoặc kéo cần mấy lần từ lúc ra cú này
    this.checkedDodge = false;
    this.linked = false;  // cú nối sau một cú đá khác
    this.won = 0;         // bài kẹp leo này đã ăn điểm mấy cú
    this.swap = false;    // đã đổi chân trước so với lúc vào hiệp
    this.landing = false; // chân sau vừa đá sẽ đặt xuống phía trước
    this.slid = false;    // cú này đã trượt khỏi người đối thủ
    this.jolt = false;    // đang xoay mà vừa ăn đá vào lưng
    this.counter = false; // đòn này là đón đòn (CFG.counter)
    this.busyAt = -9;     // lần cuối đang ra đòn
    this.streak = 0;      // đã lặp cùng một nút mấy lần liền (CFG.stale)…
    this.kind = '';       // …nút của cú vừa ra…
    this.kindAt = -9;     // …lúc nào
    this.combo = 0;
    this.queued = null;   // cú tiếp theo của liên hoàn
    this.buffered = null;
    this.bufT = 0;
    this.extraRec = 0;
    this.moved = this.lunge = 0; // đã lướt tới bao xa / định lướt bao xa
    this.lo = this.hi = 0;       // lướt ít nhất / nhiều nhất của đòn này (lungeOf)
    this.want0 = 0;              // lúc bấm thì cần lướt bao xa mới tới
    this.far = false;            // đòn này là tầm xa: đuổi theo người lùi, hụt thì hở lâu
    this.glide = 0;              // đuổi theo nên chân tới muộn thêm bao lâu (giây); âm = đối thủ lao vào nên chạm sớm
    this.stepBack = this.scoredSpin = false;
    this.stepDist = this.stepTime = this.stepped = 0;
    this.countedNo = 0;
    this.px = this.pz = 0;
    this.invuln = 0;
    this.stun = 0;
    this.push = 0;        // còn bị đẩy bao nhiêu mét, theo hướng (px, pz)
    this.stepDir = 0;
    this.lastBackStep = this.prevBackStep = { t: -99, x, z }; // hai nhịp lùi gần nhất, để xét có né được cú vừa hụt không
    this.hurtZone = null;
    this.clock = 0;
    this.hits = 0;
    this.out = false;     // bất tỉnh, nằm luôn
    this.attackNo = 0;    // tăng mỗi cú ra đòn (để AI/trọng tài nhận ra cú mới)
    this.to('idle');
  }

  to(state) {
    if (this.landing) { this.swap = !this.swap; this.landing = false; }
    this.state = state; this.t = 0;
  }

  /* ---------------------------------------------- truy vấn */
  /** Pha của đòn: startup | active | recovery | null. */
  get phase() {
    const m = this.move;
    if (this.state !== 'attack' || !m) return null;
    if (this.t < this.startup) return 'startup';
    return this.t < this.startup + m.active ? 'active' : 'recovery';
  }
  /** Đang tung vòng cầu đơn (không tính cú nối liên hoàn): khắc chế đạp. */
  get rounding() { return this.state === 'attack' && this.move.group === 'kick' && !this.linked && this.phase !== 'recovery'; }
  /** Đang lặp bài hoặc bấm dồn: đối thủ đón là ăn chắc. */
  get stale() { return this.streak >= CFG.stale.from || this.presses > 1; }
  get startup() { return this.move ? this.move.startup * this.tempo * this.slow(CFG.tired.startup) * (this.counter ? CFG.counter.speed[this.move.id] ?? 1 : 1) + this.glide : 0; }
  get recovery() { return this.move.recovery * this.slow(CFG.tired.recovery) + this.extraRec + (this.presses > 1 ? CFG.mash : 0); }
  /** Mệt tới đâu: 0 = còn khoẻ, 1 = cạn sạch. Lúc đang ra đòn thì thể lực không đổi nên nhịp đòn cũng không đổi. */
  get weary() { return Math.max(0, 1 - this.gas / CFG.tired.from); }
  slow(k) { return 1 + k * this.weary; }
  spend(v) { this.gas = Math.max(0, this.gas - v); }
  /** Đá hụt và đang hồi: không đỡ được — đây là cửa sổ phản đòn của đối thủ. */
  get exposed() { return this.phase === 'recovery' && !this.struck; }
  /** Đang quay lưng về phía đối thủ. */
  get faceAway() { const b = this.state === 'attack' && this.move.back; return !!b && this.t >= b[0] * this.startup && this.t <= b[1] * this.startup; }
  /** Đá bằng chân nào: true = phải. Vào hiệp CHUNG đứng chân trái trước, HONG chân phải trước. */
  footOf(m) { return (this.side === 'hong') !== this.swap !== (m.leg === 'back'); }
  /** Vòng cầu hụt: rút chân lùi lại được ngay, khỏi đợi hết hồi đòn. */
  get canPull() { return this.exposed && this.move.group === 'kick' && !this.combo && this.t >= this.startup + this.move.active + CFG.pull; }
  get canAct() { return this.state === 'idle' || this.state === 'block'; }
  get canBeHit() { return this.invuln <= 0 && !['down', 'getup', 'win', 'lose'].includes(this.state); }
  /** Lùi thêm được bao xa trước khi gót chân chạm vạch. */
  get roomBehind() { return Math.max(0, roomTo(this.x, this.z, -this.fx, -this.fz) - CFG.foot); }
  /** Có bàn chân nào chạm ra ngoài vạch không. */
  get outside() { const k = CFG.foot; return Math.max(outBy(this.x + this.fx * k, this.z + this.fz * k), outBy(this.x - this.fx * k, this.z - this.fz * k)) > 0; }
  gapTo(o) { return len(o.x - this.x, o.z - this.z); }
  /** Tiến d mét về phía trước (âm = lùi), l mét sang ngang (dương = vào sâu trong màn hình). */
  go(d, l = 0) { const k = l * this.facing; this.x += this.fx * d + this.fz * k; this.z += this.fz * d - this.fx * k; }
  face(o) { const d = this.gapTo(o); if (d > 1e-3) { this.fx = (o.x - this.x) / d; this.fz = (o.z - this.z) / d; } }

  /** Quả cầu va chạm ở bàn chân/nắm tay (null ngoài khung va chạm). Rig IK đưa xương tới đúng điểm này. */
  hitbox() {
    if (this.phase !== 'active' || this.struck) return null;
    return { x: this.x + this.fx * this.move.ext, y: this.move.y, z: this.z + this.fz * this.move.ext, r: CFG.strikeR };
  }

  /* ---------------------------------------------- ý định người chơi / AI */
  /** @param {{axis:number, step:number, block:boolean, attack:string|null, head:boolean}} it step = -1 trái / +1 phải; attack = nút (BUTTONS) hoặc id đòn */
  intend(it, opp) {
    this.axis = it.axis || 0;
    this.lat = it.side || 0;
    this.blockHeld = !!it.block;
    if (it.attack) this.buffer({ attack: it.attack, head: it.head });
    else if (it.step) this.buffer({ step: Math.sign(it.step) });

    // cần đang giữ hướng nào thì theo hướng đó ngay: bỏ nhịp ngược còn nhớ, cắt bước nhảy ngược đang dở
    if (this.axis) {
      if (this.buffered?.step === -this.axis) this.buffered = null;
      if (this.state === 'step' && this.stepDir === -this.axis) { this.brake(); this.to('idle'); }
    }
    // nhấc chân rồi rút về (giả đòn): bấm ĐỠ khi đòn mới khởi động
    if (this.state === 'attack' && it.block && this.move.kind === 'kick' && !this.combo && this.t < this.startup * 0.5) {
      this.feints++;
      this.move = null; this.queued = null; this.buffered = null;
      this.brake();
      this.to('idle');
    }
    this.flush(opp);
  }

  buffer(b) {
    this.buffered = b; this.bufT = CFG.buffer;
    if (this.state === 'attack' && b.step !== -this.facing && ++this.presses > 1) this.queued = null; // bấm dồn thì mất nhịp, không nối được liên hoàn
  }
  /** Nút trong bộ đệm → đòn cụ thể, chọn theo cự ly đúng lúc ra đòn. Id đòn (máy, bài tập) giữ nguyên. */
  resolve(b, opp, combo) {
    const shoving = this.move?.id === 'day'; // vừa đẩy: đối thủ đang bật ra, tính cự ly sau khi bật
    return moveFor(b.attack, b.head, shoving ? CFG.minGap + CFG.push.shove : opp ? this.gapTo(opp) : 9, combo && !shoving, this.axis === this.facing) || b.attack;
  }

  flush(opp) {
    const b = this.buffered;
    if (!b) return;
    if (b.attack) {
      const fromStep = this.state === 'step' && this.t >= this.stepTime * CFG.stepCancel;
      if (this.canAct || fromStep) {
        const id = this.resolve(b, opp, false), gap = opp ? this.gapTo(opp) : 0;
        this.buffered = null;
        if (id === 'day' && gap > CFG.clinch) this.startStep(this.facing, Math.min(CFG.closeIn, gap - CFG.minGap)); // còn xa: lao vào áp sát
        else this.start(id, 0, opp);
      }
      else if (this.state === 'attack' && this.canChain(this.resolve(b, opp, true))) { this.queued = this.resolve(b, opp, true); this.buffered = null; }
    } else if (this.canAct || (b.step === -this.facing && this.canPull) || (this.stepBack && b.step === this.stepDir && this.state === 'step' && this.t >= this.stepTime * CFG.stepAgain)) {
      const gap = this.auto && b.step === this.facing && opp ? this.gapTo(opp) : 9;
      if (gap >= CFG.clinch) { this.buffered = null; this.startStep(b.step, gap - CFG.dash.dist < CFG.holdGap ? gap - CFG.minGap : 0); } // kéo TỚI: nhảy bước, gần rồi thì vào sát hẳn
      else if (this.canPush(opp)) { this.buffered = null; this.start('day', 0, opp); } // đã sát, kéo thêm lần nữa: đẩy ra để có chỗ đá
    }
  }

  /** Liên hoàn (dubal dangsung): vòng cầu nối tiếp bằng vòng cầu chân kia; đẩy xong nối được bất cứ cú đá nào. */
  canChain(id) {
    if (this.queued || this.presses > 1 || this.combo >= CFG.comboMax - 1 || this.phase === 'recovery') return false;
    return this.move.id === 'day' ? MOVES[id].kind === 'kick' : /^(tat|nhanh)/.test(this.move.id) && /^tat/.test(id);
  }

  start(id, combo, opp) {
    const lunging = this.state === 'step' && !this.stepBack;
    if (combo && this.move.leg === 'back') this.landing = true; // nối cú sau: chân vừa đá đặt luôn xuống phía trước
    const link = combo && MOVES[id].kind === 'kick' && this.move?.kind === 'kick' ? (this.struck ? CFG.link : CFG.linkMiss) : null;
    this.move = MOVES[id];
    this.attackNo++;
    this.spend(this.cost = CFG.gas[this.move.kind !== 'kick' ? this.move.kind : this.move.spin ? 'spin' : this.move.group === 'dap' ? 'dap' : this.move.zone === 'head' ? 'head' : 'kick']);
    this.combo = combo;
    this.linked = !!link;
    if (link) this.spend(this.cost *= CFG.gas.link * combo); else this.won = 0;
    this.slid = this.jolt = false;
    this.counter = (!lunging || (id === 'dam' && (opp?.linked || opp?.stale))) && this.clock - this.busyAt > CFG.counter.ready && opp?.state === 'attack' && opp.t > 0.04 && opp.move.kind !== 'push' && opp.phase !== 'recovery' && !(this.move.group === 'dap' && opp.rounding); // đạp không đón được vòng cầu
    if (!combo) {
      const kind = this.move.group + this.move.leg;
      this.streak = kind === this.kind && this.clock - this.kindAt < CFG.stale.time ? this.streak + !this.counter : 0; // đón đúng nhịp thì không phải là lặp bài
      this.kind = kind;
      this.kindAt = this.clock;
    }
    if (this.move.kind !== 'push') this.evade = 0;
    this.struck = false;
    this.presses = 0;
    this.checkedDodge = false;
    this.extraRec = 0;
    this.moved = this.lunge = this.glide = 0;
    const m = this.move, fwd = this.axis === this.facing, span = link || spanOf(m, fwd);
    [this.lo, this.hi] = lungeOf(m, span);
    this.far = !combo && (!!m.chase || (fwd && !!m.long));
    this.glide = link?.late || 0;
    this.want0 = opp ? this.wants(opp) : 0;
    this.brake();
    this.to('attack');
  }

  /** Đổi động tác giữa chừng: giữ lại đà đang có, tối đa bằng tốc độ đi. */
  brake() { this.v0 = this.va = clamp(this.va, -CFG.walk, CFG.walk); }

  /** Phải lướt bao xa thì bàn chân nằm gọn trên người đối thủ. */
  wants(opp) { return this.gapTo(opp) + this.moved - Math.max(CFG.minGap, reachOf(this.move) - CFG.overshoot); }

  startStep(dir, dist = 0) {
    const back = dir !== this.facing;
    const s = back ? CFG.backStep : CFG.dash, left = back && this.state === 'step' ? this.stepDist - this.stepped : 0; // nối nhịp: phần chưa đi của nhịp trước dồn sang
    this.stepDir = dir;
    this.stepBack = back;
    this.stepDist = (dist || (back ? -s.dist : s.dist)) + left;
    this.stepTime = Math.max(s.time, dist / CFG.closeSpeed);
    this.stepped = 0;
    this.spend(CFG.gas.step);
    this.brake();
    if (back) this.prevBackStep = this.lastBackStep;
    if (back) this.lastBackStep = { t: this.clock, x: this.x, z: this.z };
    this.to('step');
  }

  /**
   * Việc người chơi khỏi phải bấm. Buông cần thì tự đỡ cú đang tới; đang định đẩy mà đối thủ ra đòn thì rút tay về, khỏi bị phạt.
   */
  assist(opp) {
    const kicking = opp.state === 'attack' && opp.move.kind !== 'push' && opp.phase !== 'recovery';
    if (this.state === 'attack' && this.move.id === 'day' && this.phase === 'startup' && kicking) { this.move = null; this.brake(); this.to('idle'); }
    if (!this.axis && !this.lat && kicking) this.blockHeld = true;
  }

  /** Chỉ đẩy lúc đúng luật: đối thủ không đang tung đòn, cú đẩy trước đã qua lâu. Sát vạch vẫn đẩy được, nhưng phải đá theo kẻo bị phạt. */
  canPush(opp) {
    return opp.canBeHit && !(opp.state === 'attack' && opp.phase !== 'recovery') && this.clock - (this.shoves.at(-1) ?? -9) > RULES.pushAgain;
  }

  walkSpeed(adv) { return (this.blockHeld ? CFG.walkBlock : adv >= 0 ? CFG.walk : CFG.walkBack) * (1 - CFG.tired.walk * this.weary); }

  /* ---------------------------------------------- mỗi frame */
  update(dt, opp) {
    if (dt <= 0) return;
    this.ox = this.x; this.oz = this.z; // chỗ đứng bước trước, để hình đoán phần lẻ (xem Fighter.render)
    this.clock += dt;
    this.t += dt;
    this.invuln = Math.max(0, this.invuln - dt);
    if (this.buffered && !(this.buffered.step && (this.state === 'step' || this.axis === this.buffered.step)) && (this.bufT -= dt) <= 0) this.buffered = null; // đang giật 1 nhịp mà kéo nhịp nữa, hoặc còn giữ cần, thì nhớ tới khi làm được
    // đòn đã tung thì bay thẳng theo hướng đã nhắm, không bẻ theo đối thủ nữa
    if (this.phase !== 'active' && !(this.phase === 'startup' && this.t > this.startup * CFG.commit)) this.face(opp);

    if (this.state === 'attack') this.busyAt = this.clock;
    if (this.state === 'attack' || this.state === 'step') { // đang đi vòng thì trôi thêm chút rồi mới đứng
      this.vl -= clamp(this.vl, -CFG.accel * dt, CFG.accel * dt);
      this.go(0, this.vl * dt);
    } else if (!this.canAct) this.va = this.vl = 0;
    if (this.state !== 'attack' && this.state !== 'step') this.gas = Math.min(1, this.gas + (this.va || this.vl ? CFG.gas.move : CFG.gas.rest) * dt);
    if (this.push) {
      const d = this.push * dt * 9;
      this.x += this.px * d;
      this.z += this.pz * d;
      this.push = this.push - d < 0.005 ? 0 : this.push - d;
    }
    if (this.state !== 'step' && this.axis !== -this.facing) this.evade = Math.max(0, this.evade - RULES.evadeFade * dt);

    if (this.auto) this.assist(opp);

    switch (this.state) {
      case 'idle':
      case 'block': {
        const want = this.blockHeld && (this.clock >= this.guardAt || (this.state === 'block' && this.t < CFG.stun.block)) ? 'block' : 'idle';
        if (want !== this.state) this.to(want);
        const gap = this.gapTo(opp), adv = this.auto && this.axis === this.facing && gap >= CFG.clinch && gap < CFG.holdGap ? 0 : this.axis * this.facing;
        const sp = this.walkSpeed(adv);
        if (this.mark) this.toMark(dt);
        else {
          const k = this.axis && this.lat ? Math.SQRT1_2 : 1, most = CFG.accel * dt; // đi chéo không nhanh hơn đi thẳng
          this.va += clamp(adv * sp * k - this.va, -most, most);
          this.vl += clamp(this.lat * (this.blockHeld ? sp : CFG.walkSide * (1 - CFG.tired.walk * this.weary)) * k - this.vl, -most, most);
          this.go(this.va * dt, this.vl * dt);
          this.retreat(-this.va * dt);
        }
        break;
      }
      case 'step': {
        const u = Math.min(1, this.t / this.stepTime), s = this.stepBack ? -1 : 1, keep = u > 0.5 && this.axis === this.stepDir ? this.walkSpeed(s) * dt : 0;
        let d = this.stepDist * spring(u) + this.v0 * this.stepTime * coast(u) - this.stepped;
        if (keep && d * s < keep) d = keep * s; // còn giữ cần thì cuối bước đi tiếp luôn, không dừng lại rồi mới đi
        this.va = d / dt;
        this.stepped += d;
        this.go(d);
        this.retreat(-d);
        if (u >= 1) this.to('idle');
        break;
      }
      case 'attack': this.updateAttack(dt, opp); break;
      case 'hit': if (this.t >= this.stun) this.to('idle'); break;
      case 'down': if (this.t >= CFG.downTime && !this.out) this.to('getup'); break;
      case 'getup': if (this.t >= CFG.getupTime) { this.invuln = 0.5; this.to('idle'); } break;
      default: break;
    }
    this.flush(opp);
  }

  updateAttack(dt, opp) {
    const m = this.move, want = this.wants(opp), foot = this.gapTo(opp) - m.ext;
    if (this.t < this.startup && this.t < (this.startup - this.glide) * CFG.commit || opp.state === 'hit') this.lunge = clamp(want, Math.max(m.group === 'dap' && opp.rounding ? 0 : this.lo, -this.roomBehind), this.hi); // còn chỉnh được cự ly; đang bị đá vòng cầu thì đạp không kịp bật lùi lấy chỗ
    if (this.far && this.t < this.startup) { // họ lùi: đuổi theo đúng quãng họ vừa lùi, có giới hạn; `lead`: nhắm trước vài bước vì họ còn đang chạy
      const lead = Math.max(0, (opp.x - opp.ox) * this.fx + (opp.z - opp.oz) * this.fz) * CFG.chase.lead, base = clamp(this.want0, this.lo, this.hi);
      if (want + lead > this.lunge && want > this.want0) {
        this.lunge = Math.max(this.lunge, Math.min(want, this.hi + CFG.chase.dist, base + want - this.want0) + lead);
        this.glide = Math.max(this.glide, (this.lunge - base) / CFG.chase.speed);
      }
    }
    // chân trước duỗi gần hết mà đối thủ đang lao vào (nhảy bước hoặc đấm) thì họ tự chạy vào chân; đạp mà họ đã vào sát thì bật lùi lấy chỗ đã
    const rushing = (opp.state === 'step' && !opp.stepBack) || (opp.phase === 'startup' && opp.move.kind === 'punch');
    if (m.stop && !this.combo && this.t < this.startup && this.t > this.startup * (m.meet ?? CFG.meet) && rushing && (m.id !== 'dap' || foot >= CFG.full.near) && foot <= (m.zone === 'head' ? CFG.strikeR + CFG.hurt.head.r : CFG.full.far)) {
      this.glide += this.t - this.startup;
      this.lunge = this.moved;
    }
    const st = this.startup, x = this.x, z = this.z, u0 = (this.t - dt) / st, e0 = ease(u0);
    if (e0 < 1) { // đi phần đường CÒN LẠI: đổi đích giữa chừng thì chỉ nhanh chậm dần, không nhảy chỗ
      const was = this.v0 * st * coast(u0);
      let d = (this.lunge - this.moved + was) * (ease(this.t / st) - e0) / (1 - e0) + this.v0 * st * coast(this.t / st) - was;
      if (this.far && this.glide > 0) d = Math.max(0, d); // đang đuổi thì không giật lùi
      this.moved += d;
      this.go(d);
    }
    this.landing = m.leg === 'back' && this.t > st + m.active + m.recovery * 0.55;
    if (this.t >= st) this.feints = 0; // đá thật rồi thì không còn là doạ
    if (!this.struck) {
      const u = (t) => ease((t - st - m.active * 0.5) / 0.16), room = this.gapTo(opp) - CFG.minGap;
      this.go(Math.min(Math.max(0, room), CFG.carry * (u(this.t) - u(this.t - dt))));
    }
    this.va = ((this.x - x) * this.fx + (this.z - z) * this.fz) / dt;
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
  /**
   * Đang đá mà bị trúng thì chân vẫn đi tiếp: hai người cùng ghi điểm được, như thi đấu thật.
   * Chỉ cú đạp, cú đẩy và cú làm ngã mới dừng được đòn của đối thủ.
   * @param {boolean} falls trúng cú này có ngã không (trọng tài tính, xem downChance)
   * @param {boolean} trips đang xoay mà bị đạp: có ngã không
   * @param {boolean} light cú sượt: không chặn được đòn đang ra
   * @returns {'blocked'|'hit'|'trade'|'down'|'fall'|'shoved'} fall = đang xoay thì bị đạp ngã
   */
  receiveHit(move, from, falls = false, trips = false, light = false) {
    this.px = from.fx; this.pz = from.fz;
    const caught = this.exposed;
    const kicking = this.state === 'attack' && this.phase !== 'recovery', knock = move.spin && move.zone === 'head' && !light, dap = move.group === 'dap' && !(kicking && this.move.kind === 'kick' && !this.move.spin && this.t > this.startup - CFG.both); // chân mình cũng sắp chạm: cả hai cùng trúng
    if (move.kind === 'push') { // đẩy: tay đang đỡ cũng vẫn bật ra
      this.push = CFG.push.shove;
      this.buffered = this.queued = this.move = null;
      this.combo = 0;
      this.hurtZone = 'body';
      this.hits++;
      this.stun = CFG.stun.shove;
      this.to('hit');
      return 'shoved';
    }
    this.read = !from.combo && this.clock - (this.known[move.id] ?? -9) < CFG.read.time;
    this.known = { ...this.known, [move.id]: this.clock };
    if (this.state === 'block' && this.clock >= this.guardAt) {
      this.guardAt = this.clock + (this.read ? CFG.read.gap : CFG.guardGap);
      this.buffered = null;
      this.push = CFG.push.block;
      this.invuln = CFG.stun.block;
      this.t = 0; // rung lại tư thế đỡ
      return 'blocked';
    }
    const fall = kicking && this.move.spin && dap && trips;
    this.scoredSpin = fall && this.struck;
    this.hits++;
    this.hurtZone = move.zone;
    this.invuln = CFG.invuln;
    const outreached = kicking && !light && (this.move.kind === 'punch' ? move.kind === 'kick' : move.kind === 'punch' ? from.counter && this.move.group === 'kick' && (this.linked || this.stale) : this.move.group === 'dap' && move.group === 'kick' && move.leg === 'front' && !from.linked); // bị chặn đứng: đang đấm mà ăn đá, đang đá liên hoàn hay lặp bài mà bị đón bằng cú đấm, đang đạp mà ăn vòng cầu chân trước
    if (kicking && !falls && !knock && !dap && !outreached) { this.push = CFG.push.trade; return 'trade'; }
    this.push = CFG.push[dap ? 'dap' : move.zone];
    this.buffered = null;
    this.queued = null;
    this.move = null;
    this.combo = 0;
    if (fall || falls) { this.to('down'); return fall ? 'fall' : 'down'; }
    this.stun = (CFG.stun[move.kind === 'punch' ? 'punch' : move.zone] + (caught ? CFG.counter.stun : 0)) * this.daze;
    this.to('hit');
    return 'hit';
  }

  /** Tự lùi mà không ra đòn thì bị tính là né tránh. */
  retreat(d) { this.evade = Math.max(0, this.evade + d); }

  /** Trọng tài dừng trận: bỏ đòn đang bấm, đi về vị trí. */
  toMark(dt) {
    const dx = this.mark.x - this.x, dz = this.mark.z - this.z, d = len(dx, dz);
    this.va = d ? Math.min(this.va + 5 * dt, CFG.markSpeed, d * 4 + 0.1) : 0; // lấy đà rồi hãm lại như đi bộ
    const k = Math.min(1, (this.va * dt) / (d || 1));
    this.x += dx * k;
    this.z += dz * k;
  }
  get onMark() { return !this.mark || (this.canAct && len(this.mark.x - this.x, this.mark.z - this.z) < 0.02); }

  /** Chụp lại / trả về toàn bộ trạng thái, để đấu online diễn thử trước vài nhịp rồi quay lại (xem net/ahead.js). */
  save() { const s = {}; for (const k of FIELDS) s[k] = this[k]; return s; }
  load(s) { for (const k of FIELDS) this[k] = s[k]; }

  celebrate(win) { this.move = null; this.queued = null; this.to(win ? 'win' : 'lose'); }
}

export const FIELDS = Object.keys(new FighterCore('chung'));
