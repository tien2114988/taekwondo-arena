/**
 * AI đối thủ. Dùng đúng cơ chế của người chơi (lùi nhịp, phản đòn, liên hoàn, giả đòn).
 *
 * Công bằng: AI chỉ thấy đòn của người chơi qua "ảnh chụp" trễ `react` giây —
 * không đọc nút bấm, và đòn khởi động nhanh hơn phản xạ thì nó không kịp né.
 */
import { CFG, RULES, MOVES, PICK, rangeOf } from '../combat/config.js';
import { len, outBy } from '../combat/geometry.js';

export const AI_PRESETS = {
  easy:   { label: 'Dễ', tempo: 1.35, react: 0.28, dodge: 0.3, block: 0.5, counter: 0.3, attack: 0.5, combo: [0.2, 2], head: 0.15, spin: 0.08, feint: 0, think: [1.8, 3.2], sloppy: 0.16, aim: 0 },
  normal: { label: 'Vừa', tempo: 1.1, react: 0.2, dodge: 0.45, block: 0.42, counter: 0.6, attack: 0.65, combo: [0.45, 3], head: 0.3, spin: 0.18, feint: 0.08, think: [1.1, 2.2], sloppy: 0.08, aim: 0.3 },
  hard:   { label: 'Khó', tempo: 1, react: 0.16, dodge: 0.52, block: 0.38, counter: 0.7, attack: 0.72, combo: [0.6, 3], head: 0.4, spin: 0.26, feint: 0.18, think: [0.8, 1.8], sloppy: 0.03, aim: 0.5 },
  elite:  { label: 'Đỉnh cao', tempo: 1, react: 0.12, dodge: 0.66, block: 0.32, counter: 0.95, attack: 0.9, combo: [0.7, 3], head: 0.45, spin: 0.3, feint: 0.22, think: [0.6, 1.3], sloppy: 0.015, aim: 0.95 },
};

const RUNGS = [[800, 'easy'], [1150, 'normal'], [1600, 'hard'], [2000, 'elite']]; // điểm xếp hạng ứng với từng mức
/** Mức máy cùng trình với người có `pts` điểm: pha giữa hai mức gần nhất. */
export function presetFor(pts) {
  let i = RUNGS.length - 2;
  while (i && pts < RUNGS[i][0]) i--;
  const [[p0, a], [p1, b]] = [RUNGS[i], RUNGS[i + 1]], k = Math.min(1, Math.max(0, (pts - p0) / (p1 - p0))), A = AI_PRESETS[a], B = AI_PRESETS[b];
  const mix = (x, y) => (Array.isArray(x) ? x.map((v, j) => mix(v, y[j])) : x + (y - x) * k);
  return Object.fromEntries(Object.keys(A).filter((n) => n !== 'label').map((n) => [n, mix(A[n], B[n])]));
}

export class AIController {
  constructor(fighter, difficulty = 'normal', rng = Math.random) {
    this.self = fighter;
    this.rng = rng;
    this.setDifficulty(difficulty);
  }

  /** @param {string|object} d tên mức, hoặc thông số từ presetFor */
  setDifficulty(d) {
    this.cfg = AI_PRESETS[d] || d;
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
    this.lat = 0;
    this.latTo = 0;
    this.nextThink = 1;
    this.lastAttack = 0;
    this.limit = this.rand(1.5, 3);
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
    const me = this.self, c = this.cfg, it = { axis: 0, side: 0, step: 0, block: false, attack: null };
    this.time += dt;
    const now = this.time, dir = me.facing;
    const gap = me.gapTo(opp), tired = me.evade > 1, spent = me.evade + CFG.backStep.dist >= RULES.evadeLimit; // lùi hai nhịp rồi thì không lùi nữa kẻo bị phạt

    // --- mắt nhìn: trễ `react` giây ---
    this.seen.push({ at: now, x: opp.x, z: opp.z, no: opp.attackNo, move: opp.move, phase: opp.phase, exposed: opp.exposed, t: opp.t, startup: opp.startup });
    while (this.seen.length > 1 && this.seen[1].at <= now - c.react) this.seen.shift();
    const s = this.seen[0].at <= now - c.react ? this.seen[0] : null;

    if (me.state === 'attack') return this.duringAttack(it, now);
    if (me.state === 'hit' || (me.struck && this.lastLanded !== me.attackNo)) { // vừa có điểm → tách ra lấy lại nhịp
      this.lastLanded = me.attackNo;
      this.nextThink = Math.max(now + 0.25, Math.min(now + this.rand(...c.think) * 0.8, this.lastAttack + this.limit + 0.6)); // đừng để quá luật 5 giây
      if (me.roomBehind > 1.8 && !tired) this.move(-dir, now + this.rand(0.2, 0.5));
    }

    // --- 1. thấy đối thủ ra đòn → né nhịp / đỡ / liều ---
    if (s && s.phase === 'startup' && s.no !== this.handled) {
      this.handled = s.no;
      if (gap < rangeOf(s.move) + 0.2) {
        const contact = s.at + s.startup - s.t; // ước lượng lúc đòn chạm
        const r = this.rng();
        if (r < c.dodge && me.roomBehind > 1.15 && !spent) this.stepAt = Math.max(now + 0.001, contact - 0.16 + this.rand(-c.sloppy, 0.06));
        else if (r < c.dodge + c.block || r < c.dodge) this.blockTo = contact + 0.28;
      }
    }
    if (this.stepAt && now >= this.stepAt) {
      this.stepAt = 0;
      if (!spent) { this.nextThink = now + 0.35; it.step = -dir; return it; }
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
      const must = now - this.lastAttack >= this.limit; // không để bị phạt thụ động
      this.nextThink = now + (must ? this.rand(0.1, 0.35) : Math.min(this.rand(...c.think), Math.max(0.3, this.lastAttack + this.limit - now)));
      if (me.gas < 0.4 && !must) { // hết hơi: giữ khoảng cách mà thở
        this.nextThink = now + this.rand(0.3, 0.6);
        if (gap < 2 && me.roomBehind > 1.5 && !tired) this.move(-dir, now + 0.3); else this.circle(now + 0.5, this.openSide());
        return it;
      }
      const cornered = me.roomBehind < 1.1, pressing = opp.roomBehind < 1.4;
      const [p, q] = this.seen, drift = q ? len(q.x - p.x, q.z - p.z) / (q.at - p.at) : 0;
      if (drift > 0.5 && !must && this.chance(c.aim)) { this.nextThink = now + 0.08; return it; } // đối thủ đang di chuyển thì đá dễ sượt: chờ họ đứng lại
      const id = gap < CFG.clinch ? this.chooseClose(opp) : this.chooseAttack(gap);
      if (id && this.chance(must ? 0.9 : gap < CFG.clinch ? 0.7 : c.attack + (cornered || pressing || opp.gas < 0.3 ? 0.15 : 0))) return this.attack(it, id, now);
      if (gap > 2.3 || must) { // áp sát
        if (this.chance(0.35)) it.step = dir;
        this.move(dir, now + this.rand(0.25, 0.55));
      } else if (cornered) this.circle(now + 0.7, this.openSide()); // lưng sát vạch: đi vòng ra
      else { // thăm dò: ra vào nhịp chân
        const r = this.rng();
        if (r < 0.15 && me.roomBehind > 1.9 && !tired) it.step = -dir;
        else if (r < 0.5) this.circle(now + this.rand(0.4, 1.1), this.chance(0.5) ? 1 : -1);
        else this.move(r < 0.75 ? dir : r < 0.9 && me.roomBehind > 1.5 && !tired ? -dir : 0, now + this.rand(0.15, 0.4));
      }
    }
    if (now < this.axisTo) it.axis = this.axis;
    if (now < this.latTo) it.side = this.lat;
    if (me.roomBehind < 1) { it.side = this.openSide(); if (it.axis === -dir) it.axis = 0; }
    if (it.axis === dir && gap < 1.15) it.axis = 0;
    return it;
  }

  move(axis, until) { this.axis = axis; this.axisTo = until; }
  circle(until, side) { this.lat = side; this.latTo = until; }
  /** Đi vòng phía nào thì lưng cách vạch xa hơn. */
  openSide() {
    const f = this.self, k = f.facing * 0.8, room = (s) => -outBy(f.x + f.fz * k * s, f.z - f.fx * k * s);
    return room(1) > room(-1) ? 1 : -1;
  }

  attack(it, id, now) {
    it.attack = id;
    if (id !== 'day') this.lastAttack = now; // đẩy không tính là ra đòn
    this.limit = this.rand(1.5, 2.8);
    this.axisTo = 0;
    this.nextThink = now + (id === 'day' ? 0.3 : this.rand(...this.cfg.think) + 0.3); // lao vào sát rồi thì ra tay ngay
    this.feinting = this.self.feints < RULES.feintLimit - 2 && this.chance(this.cfg.feint); // doạ nhiều quá thì bị phạt
    this.chain = !this.feinting && /^(tat|nhanh)/.test(id) && this.self.gas > 0.4 && this.chance(this.cfg.combo[0])
      ? 1 + Math.floor(this.rng() * (this.cfg.combo[1] - 1)) : 0;
    this.chainNo = -1;
    return it;
  }

  duringAttack(it, now) {
    const me = this.self;
    this.nextThink = Math.max(this.nextThink, now + 0.12);
    if (me.move.id === 'day') { // đẩy xong đá theo
      if (me.phase === 'active' && me.attackNo !== this.chainNo) { this.chainNo = me.attackNo; if (this.chance(0.6)) { it.attack = 'sau'; it.head = this.chance(this.cfg.head); this.lastAttack = now; } }
      return it;
    }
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

  /** Đang áp sát: đẩy ra, đấm hoặc tạt. Không đẩy lúc đối thủ đang đá, không đẩy hai lần liền (lỗi). */
  chooseClose(opp) {
    const me = this.self, L = [['dam', 1], ['ap', 1], ['ap_mat', 2 * this.cfg.head]];
    if (opp.canAct && !me.shoves.some((t) => me.clock - t < RULES.pushAgain + 0.3) && opp.roomBehind > 1.2) L.push(['day', 1.4]);
    return this.pick(L);
  }

  chooseAttack(gap) {
    const c = this.cfg, L = [];
    const add = (id, w, slack = 0.15) => { if (gap <= rangeOf(MOVES[id]) - slack) L.push([id, w]); };
    if (gap < 1.4) add('dam', 0.7, 0);
    if (gap < 1.7) L.push(['day', 1]); // lao vào áp sát
    const near = gap < PICK.front; // cùng cách chọn chân với người chơi
    add(near ? 'nhanh' : 'tat', 2); add(near ? 'dap' : 'dap_sau', 1);
    add(near ? 'nhanh_mat' : 'tat_mat', 2.6 * c.head); add(near ? 'che_truoc' : 'che_sau', 1.2 * c.head);
    add('tuyt', 1.6 * c.spin); add('lai', 1.1 * c.spin); add('xoay', 0.9 * c.spin, 0.4); add('xoay_mat', 0.6 * c.spin, 0.4);
    return L.length ? this.pick(L) : null;
  }

  chooseCounter(gap) {
    const c = this.cfg, L = [];
    const add = (id, w) => { if (gap <= rangeOf(MOVES[id]) - 0.05) L.push([id, w]); };
    if (gap < 1.4) add('dam', 0.6);
    const near = gap < PICK.front;
    add(near ? 'nhanh' : 'tat', 2); add(near ? 'dap' : 'dap_sau', 0.6); add(near ? 'nhanh_mat' : 'tat_mat', 3 * c.head); add('tuyt', 2 * c.spin); add('lai', c.spin);
    return L.length ? this.pick(L) : null;
  }
}
