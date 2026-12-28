/**
 * AI đối thủ. Dùng đúng cơ chế của người chơi (lùi nhịp, phản đòn, liên hoàn, giả đòn).
 *
 * Công bằng: AI chỉ thấy đòn của người chơi qua "ảnh chụp" trễ `react` giây —
 * không đọc nút bấm, và đòn khởi động nhanh hơn phản xạ thì nó không kịp né.
 */
import { CFG, RULES, MOVES, spanOf } from '../combat/config.js';
import { len, outBy } from '../combat/geometry.js';

/** `read`: nhìn ra đòn tầm xa hay tầm gần để chọn cách tránh; `punish`: đỡ xong thì đá trả; `sloppy`: ước lượng cự ly và nhịp lệch bao nhiêu. */
export const AI_PRESETS = {
  easy:   { label: 'Dễ', tempo: 1.25, react: 0.28, read: 0.25, dodge: 0.3, block: 0.5, counter: 0.3, punish: 0, attack: 0.5, combo: [0.2, 2], head: 0.15, spin: 0.08, feint: 0, think: [1.6, 2.85], sloppy: 0.16, aim: 0 },
  normal: { label: 'Vừa', tempo: 1.05, react: 0.2, read: 0.65, dodge: 0.45, block: 0.42, counter: 0.6, punish: 0.15, attack: 0.65, combo: [0.45, 3], head: 0.3, spin: 0.18, feint: 0.08, think: [0.95, 1.9], sloppy: 0.08, aim: 0.3 },
  hard:   { label: 'Khó', tempo: 1, react: 0.16, read: 0.88, dodge: 0.52, block: 0.38, counter: 0.7, punish: 0.5, attack: 0.72, combo: [0.6, 3], head: 0.4, spin: 0.26, feint: 0.18, think: [0.7, 1.6], sloppy: 0.03, aim: 0.5 },
  elite:  { label: 'Đỉnh cao', tempo: 1, react: 0.12, read: 0.97, dodge: 0.66, block: 0.32, counter: 0.95, punish: 0.9, attack: 0.9, combo: [0.7, 3], head: 0.45, spin: 0.3, feint: 0.22, think: [0.52, 1.15], sloppy: 0.015, aim: 0.95 },
  master: { tempo: 1, react: 0.1, read: 1, dodge: 0.64, block: 0.36, counter: 1, punish: 1, attack: 0.97, combo: [0.85, 3], head: 0.5, spin: 0.32, feint: 0.22, think: [0.32, 0.8], sloppy: 0.01, aim: 1 }, // chỉ gặp ở các giải lớn nhất, không có trong Đấu máy
};

const SLOW = 0.28; // thu chân lâu hơn chừng này thì đối thủ kịp đá trả
const RUNGS = [[800, 'easy'], [1150, 'normal'], [1600, 'hard'], [2000, 'elite'], [2400, 'master']]; // điểm xếp hạng ứng với từng mức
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
    this.wiseTo = 0;      // còn nhớ là họ đang lặp bài tới lúc này
    this.stopIt = null;   // các đòn chặn được đòn họ đang lặp
    this.tasted = null;   // lần nếm lại đòn cũ đã xét (me.known lúc đó)
    this.guarded = 0;     // lần đỡ gần nhất đã xét đá trả (theo guardAt)
    this.stopped = 0;     // lần gần nhất đòn của mình bị đỡ (theo guardAt của họ)
    this.stepAt = 0;
    this.rushAt = -9;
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
    this.pulled = -1;     // cú hụt đã xét có lùi lại không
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
    this.seen.push({ at: now, x: opp.x, z: opp.z, no: opp.attackNo, move: opp.move, phase: opp.phase, exposed: opp.exposed, t: opp.t, startup: opp.startup, far: opp.far, linked: opp.linked, stale: opp.stale, foot: opp.move && opp.footOf(opp.move), rush: opp.state === 'step' && !opp.stepBack });
    while (this.seen.length > 1 && this.seen[1].at <= now - c.react) this.seen.shift();
    const s = this.seen[0].at <= now - c.react ? this.seen[0] : null;

    if (me.state === 'attack') return this.duringAttack(it, now, opp);
    if (me.state === 'hit' || (me.struck && this.lastLanded !== me.attackNo)) { // vừa có điểm → tách ra lấy lại nhịp
      this.lastLanded = me.attackNo;
      this.nextThink = Math.max(now + 0.25, Math.min(now + this.rand(...c.think) * 0.8, this.lastAttack + this.limit + 0.6)); // đừng để quá luật 5 giây
      if (me.roomBehind > 1.8 && !tired) this.move(-dir, now + this.rand(0.2, 0.5));
    }

    // --- 1. thấy đối thủ ra đòn → né nhịp / đỡ / liều ---
    if (s && s.phase === 'startup' && s.no !== this.handled) {
      this.handled = s.no;
      if (gap < spanOf(s.move, s.far).far + (s.far ? CFG.chase.dist : 0) + 0.2) {
        const ans = me.canAct && this.chance(c.read * (now < this.wiseTo || s.stale ? 1 : c.counter * 0.5)) && this.chooseAnswer(s, gap);
        if (ans) return this.attack(it, ans, now);
        const contact = s.at + s.startup - s.t; // ước lượng lúc đòn chạm
        const r = this.rng(), bare = me.clock + contact - now < me.guardAt; // vừa đỡ xong, cú tới này tay chưa kịp về
        if (s.far && r < c.dodge + c.block && this.chance(c.read)) this.escape(it, contact - now, spent, dir); // đòn xa: áp vào hoặc lùi hẳn 2 nhịp
        else if (bare && this.chance(c.read)) { if (me.roomBehind > 1.15 && !spent) this.stepAt = Math.max(now + 0.001, contact - 0.2); else it.step = dir; } // lùi ra, hết chỗ thì áp vào
        else if (now < this.wiseTo && !this.stopIt && !s.far && this.chance(c.read)) this.blockTo = contact + 0.28; // đang chờ đúng cú này
        else if (r < c.dodge && me.roomBehind > 1.15 && !spent) this.stepAt = Math.max(now + 0.001, contact - 0.16 + this.rand(-c.sloppy, 0.06));
        else if (r < c.dodge + c.block || r < c.dodge) this.blockTo = contact + 0.28;
      }
    }
    if (it.step) return it;
    if (this.stepAt && now >= this.stepAt) {
      this.stepAt = 0;
      if (!spent) { this.nextThink = now + 0.35; it.step = -dir; return it; }
    }
    // vừa nếm lại đúng một đòn: họ đang lặp bài. Thủ sẵn chờ cú sau, hoặc đạp, chẻ ngay lúc họ nhích vào
    if (me.read && me.known !== this.tasted && me.canAct) {
      this.tasted = me.known;
      if (this.chance(c.read)) {
        this.wiseTo = now + CFG.read.time;
        const [id] = Object.entries(me.known).reduce((a, b) => (b[1] > a[1] ? b : a));
        this.stopIt = /^dam/.test(id); // đạp, chẻ chỉ chặn được đấm; họ lặp cú đá thì đón bằng đòn khắc chế, hoặc đỡ rồi trả
        if (this.stopIt && gap < 1.6 && this.chance(0.5)) return this.attack(it, this.pick([['dap', 2], ['che_truoc', 2 * c.head]]), now);
        this.blockTo = now + 0.7;
      }
    }
    // đối thủ đang lao vào: đá chân trước chặn lại (đạp thì thua vòng cầu), họ đã tới gần thì chỉ còn đạp hoặc chẻ là kịp
    if (s?.rush && me.canAct && gap < 2.3 && this.rushAt < now - 0.6) {
      this.rushAt = now;
      const wise = now < this.wiseTo; // đang biết họ lặp bài: không đạp thì cũng thủ sẵn
      if ((!wise || this.stopIt) && this.chance(c.read * (wise ? 0.85 : 0.7))) return this.attack(it, this.pick(gap > 1.3 ? [['nhanh', 1], ['nhanh_mat', c.head]] : [['dap', 2], ['che_truoc', c.head]]), now);
      if (wise) this.blockTo = now + 0.6;
    }

    // --- 2. thấy đối thủ đá hụt → phản đòn ---
    if (s && s.exposed && s.no !== this.punished) {
      this.punished = s.no;
      if (this.chance(c.counter)) {
        const id = this.chooseCounter(gap);
        if (id) { this.blockTo = 0; return this.attack(it, id, now); }
      }
    }
    // vừa đỡ được, họ đang thu chân: đá trả
    if (s && s.phase === 'recovery' && me.guardAt !== this.guarded && me.guardAt > me.clock && me.canAct) {
      this.guarded = me.guardAt;
      const id = this.chance(me.read ? (1 + c.read) / 2 : c.punish) && this.chooseCounter(gap, me.read);
      if (id) { this.blockTo = 0; return this.attack(it, id, now); }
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
      const id = gap < CFG.clinch ? this.chooseClose(opp) : this.chooseAttack(gap, opp);
      if (id && this.chance(must ? 0.9 : gap < CFG.clinch ? 0.7 : c.attack + (cornered || pressing || opp.gas < 0.3 ? 0.15 : 0))) return this.attack(it, id, now);
      if (gap > 2.3 || must) { // áp sát
        if (this.chance(0.35)) it.step = dir;
        this.move(dir, now + this.rand(0.25, 0.55));
      } else if (cornered) this.circle(now + 0.7, this.openSide()); // lưng sát vạch: đi vòng ra
      else { // thăm dò: ra vào nhịp chân
        const r = this.rng();
        if (gap < 1.5 && me.roomBehind > 1.6 && !tired && this.chance(c.read * 0.6)) this.move(-dir, now + this.rand(0.25, 0.45)); // đứng ngoài tầm chân trước của họ
        else if (r < 0.15 && me.roomBehind > 1.9 && !tired) it.step = -dir;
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

  /** Tránh đòn tầm xa. Còn đủ giờ và đủ chỗ thì lùi liền 2 nhịp, không thì đỡ hoặc áp vào cho họ dư chân. */
  escape(it, left, spent, dir) {
    const me = this.self;
    this.nextThink = this.time + 0.3;
    if (left > 0.2 && !spent && me.evade < 0.2 && me.roomBehind > 1.9 && this.chance(0.7)) { it.step = -dir; this.stepAt = this.time + 0.03; } // cú kéo thứ hai được nhớ tới lúc nối nhịp
    else if (left > 0.05 && (me.clock < me.guardAt || this.chance(0.4))) it.step = dir;
    else this.blockTo = this.time + left + 0.28;
  }

  /** @param {string} id thêm dấu + ở cuối = giữ cần tới, ra bản tầm xa */
  attack(it, id, now) {
    if (id.endsWith('+')) { id = id.slice(0, -1); it.axis = this.self.facing; }
    it.attack = id;
    if (id !== 'day') this.lastAttack = now; // đẩy không tính là ra đòn
    this.limit = this.rand(1.5, 2.8);
    this.axisTo = 0;
    this.nextThink = now + (id === 'day' ? 0.3 : this.rand(...this.cfg.think) + 0.3); // lao vào sát rồi thì ra tay ngay
    this.feinting = this.self.feints < RULES.feintLimit - 2 && this.chance(this.cfg.feint); // doạ nhiều quá thì bị phạt
    this.chain = !this.feinting && /^(tat|nhanh)/.test(id) && this.self.gas > 0.6 && this.chance(this.cfg.combo[0])
      ? 1 + Math.floor(this.rng() * (this.cfg.combo[1] - 1)) : 0;
    this.chainNo = -1;
    return it;
  }

  duringAttack(it, now, opp) {
    const me = this.self;
    if (me.canPull && me.attackNo !== this.pulled) { // vòng cầu hụt: lùi lại ngay kẻo ăn đòn trả
      this.pulled = me.attackNo;
      if (me.roomBehind > 1.15 && me.evade < 0.5 && this.chance(this.cfg.read * 0.5)) { it.step = -me.facing; return it; }
    }
    this.nextThink = Math.max(this.nextThink, now + 0.12);
    if (me.move.id === 'day') { // đẩy xong đá theo
      if (me.phase === 'active' && me.attackNo !== this.chainNo) { this.chainNo = me.attackNo; if (this.chance(0.6)) { it.attack = 'sau'; it.head = this.chance(this.cfg.head); this.lastAttack = now; } }
      return it;
    }
    if (opp.guardAt > opp.clock && opp.guardAt !== this.stopped) { // bị đỡ: tay họ chưa kịp về, nối ngay cú khác thay vì đứng chờ ăn đòn trả
      this.stopped = opp.guardAt;
      if (me.move.kind !== 'punch' && me.gas > 0.3 && this.chance(this.cfg.punish)) this.chain = Math.max(this.chain, 1);
    }
    if (this.feinting && me.t > me.startup * 0.3) { // nhấc chân rồi rút về để dụ lùi
      this.feinting = false;
      this.nextThink = now + 0.25;
      it.block = true;
    } else if (this.chain > 0 && me.gas > 0.45 && me.attackNo !== this.chainNo && (me.phase === 'active' || me.phase === 'recovery')) {
      this.chain--;
      this.chainNo = me.attackNo;
      it.attack = this.chance(this.cfg.head * 0.4) ? 'tat_mat' : 'tat'; // leo lên mặt hiếm khi ăn
    }
    return it;
  }

  /** Đang áp sát: đẩy ra, đấm hoặc tạt. Không đẩy lúc đối thủ đang đá, không đẩy hai lần liền (lỗi). */
  chooseClose(opp) {
    const me = this.self, L = [['dam', 1], ['ap', 1], ['ap_mat', 2 * this.cfg.head]];
    if (opp.canAct && !me.shoves.some((t) => me.clock - t < RULES.pushAgain + 0.3) && opp.roomBehind > 1.2) L.push(['day', 1.4]);
    return this.pick(L);
  }

  /** Các cú đá đang vừa tầm (ước lượng lệch `sloppy`): đứng gần thì chân trước, đứng xa thì chân sau, 360, tuýt và lái tầm xa. */
  inReach(gap, list, slack) {
    const g = gap + this.rand(-1, 1) * this.cfg.sloppy;
    return list.filter(([id, w]) => { const far = id.endsWith('+'), r = spanOf(MOVES[far ? id.slice(0, -1) : id], far); return w > 0 && g >= r.near + 0.04 && g <= r.far - slack; });
  }

  chooseAttack(gap, opp) {
    const c = this.cfg, stale = (id) => opp.clock - (opp.known[id.replace('+', '')] ?? -9) < CFG.read.time; // họ vừa nếm đòn này rồi: ra nữa dễ bị bắt bài
    const set = opp.canAct && opp.clock >= opp.guardAt; // họ đang thủ sẵn: đòn thu chân chậm mà bị đỡ là ăn đá trả
    const same = (id) => { const m = MOVES[id.replace('+', '')], me = this.self; return me.streak + 1 >= CFG.stale.from && me.kind === m.group + m.leg; }; // ra nữa là thành lặp bài
    const wise = ([id, w]) => [id, w * (stale(id) || same(id) ? 1 - 0.9 * c.read : 1) * (set && MOVES[id.replace('+', '')].recovery > SLOW ? 1 - 0.85 * c.punish : 1)];
    const L = this.inReach(gap, [['nhanh', 2], ['tat', 2], ['dap', 0.6], ['dap_sau', 0.6], ['nhanh_mat', 2.6 * c.head], ['tat_mat', 2.6 * c.head], ['che_truoc', 1.2 * c.head], ['che_sau', 1.2 * c.head],
      ['tuyt', 1.2 * c.spin], ['tuyt+', 1.6 * c.spin], ['lai', 0.8 * c.spin], ['lai+', 1.1 * c.spin], ['xoay', 0.9 * c.spin], ['xoay_mat', 0.6 * c.spin]].map(wise), 0.12);
    if (gap < 1.4) L.push(['dam', 0.4]);
    if (gap < 1.7) L.push(['day', 0.6]); // lao vào áp sát
    return L.length ? this.pick(L) : null;
  }

  /** Thấy họ đang ra đòn `s` thì đón bằng đòn khắc chế nó (CFG.counter.slip, CFG.clash), nếu vừa tầm. */
  chooseAnswer(s, gap) {
    const c = this.cfg, me = this.self, g = s.linked ? 'turn' : s.move.group, spin = 2 * c.spin, che = 2 * c.head;
    const good = (id) => s.move.id !== 'tuyt' || me.footOf(MOVES[id]) === s.foot; // tuýt: chẻ cùng chân mới ăn
    const L = g === 'heel' ? [['nhanh', 2], ['tat', 2], ['dap', 1.5], ['dap_sau', 1.5], ['che_truoc', good('che_truoc') ? che : 0], ['che_sau', good('che_sau') ? che : 0]]
      : g === 'turn' ? [['dap', 2], ['dap_sau', 2], ['che_truoc', che], ['che_sau', che], ['tuyt', spin], ['tuyt+', spin], ['lai+', spin], ['dam', 2]]
        : g === 'kick' ? [['tuyt', spin], ['tuyt+', spin], ['lai', spin], ['lai+', spin], ['che_truoc', che], ['che_sau', che]]
          : g === 'dap' ? [['nhanh', 4], ['tat', 1], ['nhanh_mat', che], ['tat_mat', che]] : [];
    const R = this.inReach(gap, L, 0.05);
    return R.length ? this.pick(R) : null;
  }

  /** Đối thủ vừa đá hụt, còn đang trôi tới: đòn nào chạm nhanh mà vừa tầm. `quick`: biết trước họ ra gì nên chỉ chọn cú nhanh nhất. */
  chooseCounter(gap, quick) {
    const c = this.cfg, L = this.inReach(gap, quick ? [['ap', 4], ['nhanh', 2], ['tat', 2], ['nhanh_mat', 3 * c.head], ['tat_mat', 2 * c.head], ['nhanh+', 1]] : [['nhanh', 2], ['tat', 2], ['dap', 0.6], ['dap_sau', 0.6], ['nhanh_mat', 3 * c.head], ['tat_mat', 2 * c.head], ['tuyt', 2 * c.spin], ['tuyt+', 1.5 * c.spin], ['lai', c.spin]], 0.05);
    if (gap < 1.2 && !(quick && L.length)) L.push(['dam', 0.6]);
    return L.length ? this.pick(L) : null;
  }
}
