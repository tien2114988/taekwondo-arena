/**
 * AI đối thủ. Dùng đúng cơ chế của người chơi (lùi nhịp, phản đòn, liên hoàn, giả đòn).
 *
 * Công bằng: AI chỉ thấy đòn của người chơi qua "ảnh chụp" trễ `react` giây —
 * không đọc nút bấm, và đòn khởi động nhanh hơn phản xạ thì nó không kịp né.
 */
import { CFG, MOVES, PICK, rangeOf } from '../combat/config.js';

export const AI_PRESETS = {
  easy:   { label: 'Dễ', tempo: 1.35, react: 0.38, dodge: 0.22, block: 0.38, counter: 0.2, attack: 0.5, combo: [0.15, 2], head: 0.12, spin: 0.05, feint: 0, think: [2.0, 3.4], sloppy: 0.2 },
  normal: { label: 'Trung bình', tempo: 1.12, react: 0.26, dodge: 0.4, block: 0.42, counter: 0.45, attack: 0.6, combo: [0.3, 2], head: 0.25, spin: 0.12, feint: 0.05, think: [1.5, 2.7], sloppy: 0.12 },
  hard:   { label: 'Khó', tempo: 1, react: 0.17, dodge: 0.5, block: 0.42, counter: 0.7, attack: 0.7, combo: [0.4, 3], head: 0.35, spin: 0.18, feint: 0.16, think: [1.0, 1.9], sloppy: 0.05 },
};

export class AIController {
  constructor(fighter, difficulty = 'normal', rng = Math.random) {
    this.self = fighter;
    this.rng = rng;
    this.setDifficulty(difficulty);
  }

  setDifficulty(d) {
    if (!AI_PRESETS[d]) return;
    this.difficulty = d;
    this.cfg = AI_PRESETS[d];
    this.reset();
  }

  reset() {
    this.self.tempo = this.cfg.tempo;
    this.time = 0;
    this.seen = [];
    this.handled = -1;    // cú đá đã quyết định cách xử lý
    this.punished = -1;   // cú hụt đã phản
    this.stepAt = 0;
    this.blockTo = 0;
    this.axisTo = 0;
    this.axis = 0;
    this.nextThink = 0.5;
    this.lastAttack = 0;
    this.chain = 0;
    this.chainNo = -1;
    this.feinting = false;
  }

  rand(a, b) { return a + this.rng() * (b - a); }
  chance(p) { return this.rng() < p; }
  pick(list) { // [[id, trọng số]…]
    let r = this.rng() * list.reduce((s, [, w]) => s + w, 0);
    for (const [id, w] of list) if ((r -= w) <= 0) return id;
    return list[0][0];
  }

  /** @returns intent cùng kiểu với người chơi */
  update(dt, opp) {
    const me = this.self, c = this.cfg, it = { axis: 0, step: 0, block: false, attack: null };
    this.time += dt;
    const now = this.time, dir = me.facing;
    const gap = Math.abs(opp.x - me.x);

    // --- mắt nhìn: trễ `react` giây ---
    this.seen.push({ at: now, no: opp.attackNo, move: opp.move, phase: opp.phase, exposed: opp.exposed, t: opp.t, startup: opp.startup });
    while (this.seen.length > 1 && this.seen[1].at <= now - c.react) this.seen.shift();
    const s = this.seen[0].at <= now - c.react ? this.seen[0] : null;

    if (me.state === 'attack') return this.duringAttack(it, now);
    if (me.state === 'hit' || (me.struck && this.lastLanded !== me.attackNo)) { // vừa có điểm → tách ra lấy lại nhịp
      this.lastLanded = me.attackNo;
      if (now - this.lastAttack < 4) this.nextThink = Math.max(this.nextThink, now + this.rand(...c.think) * 0.8);
      if (me.roomBehind > 1.8) this.move(-dir, now + this.rand(0.2, 0.5));
    }

    // --- 1. thấy đối thủ ra đòn → né nhịp / đỡ / liều ---
    if (s && s.phase === 'startup' && s.no !== this.handled) {
      this.handled = s.no;
      if (gap < rangeOf(s.move) + 0.2) {
        const contact = s.at + s.startup - s.t; // ước lượng lúc đòn chạm
        const r = this.rng();
        if (r < c.dodge && me.roomBehind > 0.7) this.stepAt = Math.max(now + 0.001, contact - 0.16 + this.rand(-c.sloppy, 0.06));
        else if (r < c.dodge + c.block || (r < c.dodge && me.roomBehind <= 0.7)) this.blockTo = contact + 0.28;
      }
    }
    if (this.stepAt && now >= this.stepAt) {
      this.stepAt = 0;
      this.nextThink = now + 0.35;
      it.step = -dir;
      return it;
    }

    // --- 2. thấy đối thủ đá hụt → phản đòn ---
    if (s && s.exposed && s.no !== this.punished) {
      this.punished = s.no;
      if (this.chance(c.counter)) {
        const id = this.chooseCounter(gap);
        if (id) { this.blockTo = 0; return this.attack(it, id, now); }
      }
    }
    if (now < this.blockTo) { it.block = true; return it; }

    // --- 3. chủ động ---
    if (now >= this.nextThink && me.canAct) {
      this.nextThink = now + this.rand(...c.think);
      const cornered = me.roomBehind < 1.1, pressing = opp.roomBehind < 1.4;
      const must = now - this.lastAttack > 4.5; // không để bị phạt thụ động
      const id = this.chooseAttack(gap);
      if (id && (must || this.chance(c.attack + (cornered || pressing ? 0.15 : 0)))) return this.attack(it, id, now);
      if (gap > 2.3 || must) { // áp sát
        if (this.chance(0.35)) it.step = dir;
        this.move(dir, now + this.rand(0.25, 0.55));
      } else if (cornered) this.move(dir, now + 0.4);
      else { // thăm dò: ra vào nhịp chân
        const r = this.rng();
        if (r < 0.2 && me.roomBehind > 1.6) it.step = -dir;
        else this.move(r < 0.6 ? dir : r < 0.85 && me.roomBehind > 1.5 ? -dir : 0, now + this.rand(0.15, 0.4));
      }
    }
    if (now < this.axisTo) it.axis = this.axis;
    if (it.axis === dir && gap < 1.15) it.axis = 0;
    return it;
  }

  move(axis, until) { this.axis = axis; this.axisTo = until; }

  attack(it, id, now) {
    it.attack = id;
    this.lastAttack = now;
    this.axisTo = 0;
    this.nextThink = now + this.rand(...this.cfg.think) + 0.3;
    this.feinting = this.chance(this.cfg.feint);
    this.chain = !this.feinting && /^(tat|nhanh)/.test(id) && this.chance(this.cfg.combo[0])
      ? 1 + Math.floor(this.rng() * (this.cfg.combo[1] - 1)) : 0;
    this.chainNo = -1;
    return it;
  }

  duringAttack(it, now) {
    const me = this.self;
    this.nextThink = Math.max(this.nextThink, now + 0.12);
    if (this.feinting && me.t > me.startup * 0.3) { // nhấc chân rồi rút về để dụ lùi
      this.feinting = false;
      this.nextThink = now + 0.25;
      it.block = true;
    } else if (this.chain > 0 && me.attackNo !== this.chainNo && me.phase === 'active') {
      this.chain--;
      this.chainNo = me.attackNo;
      it.attack = this.chance(this.cfg.head) ? 'tat_mat' : 'tat';
    }
    return it;
  }

  chooseAttack(gap) {
    const c = this.cfg, L = [];
    const add = (id, w, slack = 0.15) => { if (gap <= rangeOf(MOVES[id]) - slack) L.push([id, w]); };
    if (gap < 1.4) add('dam', 0.7, 0);
    const near = gap < PICK.front; // cùng cách chọn chân với người chơi
    add(near ? 'nhanh' : 'tat', 2); add('cat', 1);
    add(near ? 'nhanh_mat' : 'tat_mat', 2.6 * c.head); if (gap < PICK.che + 0.2) add('che', 1.4 * c.head); add('moc', 0.8 * c.head);
    add('xoay', 1.5 * c.spin); add('xoay_mat', 0.8 * c.spin);
    return L.length ? this.pick(L) : null;
  }

  chooseCounter(gap) {
    const c = this.cfg, L = [];
    const add = (id, w) => { if (gap <= rangeOf(MOVES[id]) - 0.05) L.push([id, w]); };
    if (gap < 1.4) add('dam', 0.6);
    const near = gap < PICK.front;
    add(near ? 'nhanh' : 'tat', 2); add('cat', 0.6); add(near ? 'nhanh_mat' : 'tat_mat', 3 * c.head); add('xoay', 2 * c.spin);
    return L.length ? this.pick(L) : null;
  }
}
