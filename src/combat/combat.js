import { tr } from '../core/lang.js';
import { CFG, RULES, reachOf } from './config.js';
import { createMatch, awardHit, awardGamJeom, endRound, knockOut, trackPassive, scoreFor, downChance, koChance, hurt, recover, resetCombo, roundsWon, opponentOf } from './scoring.js';
import { spheresOverlap, len } from './geometry.js';
import { NO_INTENT } from '../fighters/fighterCore.js';
import { sfx } from '../audio/sfx.js';

const NAME = { chung: 'CHUNG', hong: 'HONG' };
const COUNT = ['HANA', 'DUL', 'SET', 'NET', 'DASEOT', 'YEOSEOT', 'ILGOP', 'YEODEOL'];

/**
 * Trọng tài: chạy hai võ sĩ, xét va chạm / né / phản đòn, tính điểm, quản hiệp đấu.
 *
 * match.phase: (intro →) ready → fight → rest → ready → … → over
 * Trong lúc fight, trận có thể tạm dừng: `halted` (Kal-yeo, phạt) hoặc `count` (đếm khi ngã).
 * Chế độ tập (`training`): không đồng hồ, không điểm, chỉ phát sự kiện.
 */
export class Combat {
  /** @param {{fx:object, hud:object, onEvent?:(e:object)=>void}} deps */
  constructor({ fx, hud, onEvent = () => {}, sound = sfx }) {
    this.fx = fx;
    this.sfx = sound;
    this.cued = {};        // cú đá nào đã kêu / toé lửa rồi (đấu online thì diễn sớm, xem Ahead)
    this.hud = hud;
    this.onEvent = onEvent;
    this.match = createMatch();
    this.phaseT = 0;
    this.rng = Math.random; // đấu online thay bằng số do máy chủ phát, hai máy như nhau
  }

  /** Trận mới. `gap`: chênh bấy nhiêu điểm thì dừng hiệp, 0 = không dừng, bỏ trống = theo luật chung. `intro`: chờ màn vào sân xong mới gọi enterReady(). */
  reset(fighters, { training = false, intro = false, gap } = {}) {
    this.training = training;
    this.match = createMatch(gap);
    this.f = fighters;
    this.halted = null;
    this.clinchT = 0;
    this.clock = 0;
    this.count = null;
    this.overDone = false;
    this.overT = 0;
    this.lastHit = { side: null, at: -9 };
    this.place();
    if (training) this.match.phase = 'fight';
    else if (intro) this.match.phase = 'intro';
    else this.enterReady();
  }

  place() {
    this.cued = {};
    this.f.chung.reset(-CFG.startGap / 2);
    this.f.hong.reset(CFG.startGap / 2);
  }

  /** @param {boolean} placed hai người đã đứng sẵn ở vạch (vừa chào xong) */
  enterReady(placed = false) {
    const m = this.match;
    m.phase = 'ready';
    if (!placed) this.place();
    m.current.running = false;
    this.phaseT = 1.5;
    this.count = this.halted = null;
    this.hud.announce('JOON-BI', tr('Hiệp %d · Sẵn sàng', m.round), 1400);
    this.onEvent({ type: 'ready' });
  }

  /** Bỏ qua phần nghỉ giữa hiệp. */
  skipRest() { if (this.match.phase === 'rest') this.phaseT = 0; }

  /** @param {{chung:object, hong:object}} intents */
  update(dt, intents) {
    if (dt <= 0) return;
    const m = this.match, { chung, hong } = this.f;
    const live = m.phase === 'fight' && !this.halted && !this.count;
    this.clock += dt;

    chung.intend(live ? intents.chung : NO_INTENT, hong);
    hong.intend(live ? intents.hong : NO_INTENT, chung);
    chung.update(dt, hong);
    hong.update(dt, chung);
    this.separate(chung, hong);

    if (live) this.fight(dt);
    else if (this.count) this.countDown(dt);
    else if (this.halted) this.stopped(dt);
    else if (m.phase === 'ready') {
      if ((this.phaseT -= dt) <= 0) {
        m.phase = 'fight';
        m.current.running = true;
        this.hud.announce('SHI-JAK!', '', 550);
        this.onEvent({ type: 'shijak' });
        this.sfx.whistle();
      }
    } else if (m.phase === 'rest' && (this.phaseT -= dt) <= 0) this.enterReady();
    if (m.phase === 'over' && (this.overT += dt) > (m.ko ? 2.6 : 1.6)) this.finish();
  }

  /** Không cho chồng người; người đứng sát vạch không bị ủi ra ngoài. */
  separate(a, b) {
    const need = CFG.minGap - a.gapTo(b);
    if (need <= 0) return;
    const la = Math.min(need / 2, a.roomBehind), lb = Math.min(need - la, b.roomBehind);
    a.go(-(need - lb));
    b.go(-lb);
  }

  fight(dt) {
    const m = this.match, { chung, hong } = this.f;
    // lấy cả hai va chạm trước rồi mới xử lý, để hai đòn trúng cùng lúc đều tính
    const h1 = this.hitTest(chung, hong), h2 = this.hitTest(hong, chung);
    for (const f of [chung, hong]) if (f.attackNo !== f.countedNo) { f.countedNo = f.attackNo; if (f.state === 'attack') m.current.tech[f.side].attacks++; }
    if (h1) this.land(chung, hong, h1);
    if (h2 && !m.ko) this.land(hong, chung, h2);
    if (m.ko) return;
    this.checkWhiff(chung, hong);
    this.checkWhiff(hong, chung);
    if (this.count || m.current.winner) { if (m.current.winner) this.endRound(); return; }
    if (!this.halted) this.fouls();
    if (this.training || this.halted) return;
    this.clinch(dt, chung, hong);

    const p = trackPassive(m, dt, { chung: this.active(chung), hong: this.active(hong) }, { chung: -chung.evade, hong: -hong.evade });
    if (p === 'gonggyeok') { this.hud.announce('GONG-GYEOK!', tr('Tấn công đi, sắp bị phạt'), 1100); this.onEvent({ type: 'gonggyeok' }); this.sfx.whistle(); }
    else if (p) this.halt(p);
    for (const f of [chung, hong]) this.hud.passive(f.side, RULES.passiveLimit - m.passive[f.side], f.evade > RULES.evadeWarn);
    m.current.time = Math.max(0, m.current.time - dt);
    if (m.current.time <= 0) this.endRound();
  }

  /** Đẩy không phải là ra đòn. */
  active(f) { return f.state === 'attack' && f.move.kind !== 'push'; }

  /** Lỗi thấy ngay trên sàn: ra vạch, lùi né, nhấc chân doạ. */
  fouls() {
    const bad = [], { chung, hong } = this.f;
    for (const [f, o] of [[chung, hong], [hong, chung]]) {
      if (f.outside && f.canBeHit) {
        const shoved = f.clock - f.shovedAt < RULES.pushOut;
        if (shoved && o.state === 'attack' && (o.move.kind === 'push' || o.phase !== 'recovery')) continue; // vừa bị đẩy ra: chờ xem người đẩy có đá theo không
        bad.push(shoved && o.attackNo === f.shovedNo ? { side: o.side, reason: tr('Đẩy ra vạch mà không đá'), minor: true, foul: 'push' } : { side: f.side, reason: tr('Ra khỏi vạch'), foul: 'line' });
      }
      else if (this.training) continue;
      else if (f.evade >= RULES.evadeLimit) bad.push({ side: f.side, reason: tr('Lùi né 3 nhịp, không ra đòn') });
      else if (f.feints >= RULES.feintLimit) bad.push({ side: f.side, reason: tr('Nhấc chân doạ %d lần', RULES.feintLimit), minor: true, foul: 'leg' });
    }
    if (bad.length) this.halt(bad);
  }

  /** Ôm sát không đánh: trọng tài tách hai người, không phạt ai. */
  clinch(dt, a, b) {
    const tied = a.gapTo(b) < CFG.clinch && a.state !== 'attack' && b.state !== 'attack';
    this.clinchT = tied ? this.clinchT + dt : 0;
    if (this.clinchT >= RULES.clinchTime) this.halt([], tr('Tách ra'));
  }

  /* ---------------------------------------------- trọng tài dừng trận */
  /**
   * Kal-yeo: dừng giờ, hai người về vị trí → (nếu có lỗi) trọng tài chỉ người phạm, hô gam-jeom → Kye-sok.
   * @param {{side:string, reason:string, minor?:boolean, foul?:string}[]} offences minor = không nhân đôi điểm ở 10 giây cuối; foul = trọng tài diễn lỗi gì (mặc định: né tránh)
   */
  halt(offences, sub = tr('Dừng giờ')) {
    const { chung, hong } = this.f, mid = [(chung.x + hong.x) / 2, (chung.z + hong.z) / 2];
    const k = Math.min(1, RULES.resumeIn / (len(mid[0], mid[1]) || 1));
    this.match.current.running = false;
    this.halted = { t: 0, offences, said: !offences.length };
    this.clinchT = 0;
    this.toMarks(mid[0] * k, mid[1] * k);
    this.hud.announce('KAL-YEO', sub, 700);
    this.onEvent({ type: 'kalyeo' });
    this.sfx.whistle();
  }

  toMarks(x, z) {
    const { chung, hong } = this.f, g = CFG.startGap / 2;
    for (const f of [chung, hong]) {
      f.buffered = f.queued = null;
      f.evade = f.feints = 0;
      f.shoves = [];
      f.mark = { x: x - f.fx * g, z: z - f.fz * g };
    }
  }

  stopped(dt) {
    const h = this.halted, m = this.match;
    h.t += dt;
    if (!h.said && h.t >= RULES.kalyeoTime) {
      h.said = true;
      if (!this.training) this.penalty(h.offences.filter(() => !m.current.winner).map((o) => awardGamJeom(m, o.side, o.reason, !o.minor)), h.offences[0].foul || 'avoid');
    }
    if (h.t < RULES.kalyeoTime + (h.offences.length && !this.training ? RULES.signalTime : 0.2)) return;
    if (m.current.winner) { this.halted = null; this.endRound(); } else this.resume(h.t);
  }

  /** Cả hai đã về vị trí thì cho đấu tiếp. */
  resume(waited) {
    const { chung, hong } = this.f;
    if ((!chung.onMark || !hong.onMark) && waited < 7) return;
    chung.mark = hong.mark = null;
    this.halted = this.count = null;
    this.match.current.running = true;
    this.match.still = this.match.passive.chung = this.match.passive.hong = 0;
    this.hud.announce('KYE-SOK!', '', 600);
    this.onEvent({ type: 'kyesok' });
    this.sfx.whistle();
  }

  /** Ngã vì trúng đòn: trọng tài dừng giờ, đếm tới 8 rồi cho đấu tiếp. */
  countDown(dt) {
    const c = this.count;
    c.t += dt;
    const n = Math.min(RULES.countTo, Math.floor(c.t / RULES.countTime));
    if (n > c.n) { c.n = n; this.hud.announce(COUNT[n - 1], tr('Đếm %d', n), 600); }
    if (c.t >= RULES.countTime * (RULES.countTo + 0.8)) this.resume(c.t);
  }

  /* ---------------------------------------------- va chạm */
  hitTest(att, def) {
    const hb = att.hitbox();
    if (!hb || !def.canBeHit) return null;
    const z = CFG.hurt[att.move.zone];
    const target = { x: def.x, y: z.y, z: def.z, r: z.r };
    return spheresOverlap(hb, target) ? { move: att.move, x: def.x - att.fx * z.r, z: def.z - att.fz * z.r, y: hb.y, counter: def.exposed, off: this.off(att, def, hb) } : null;
  }

  /**
   * Bàn chân lệch chỗ nào khỏi giáp. Đá mặt thì chạm là có điểm, trừ khi đứng dính sát; vào thân (cả sau lưng) thì cả bàn chân phải nằm trên giáp.
   * @returns {null|'near'|'graze'} null = có điểm; near = sát quá, chân chưa duỗi hết; graze = với không tới hoặc lệch sang bên
   */
  off(att, def, foot) {
    const dx = def.x - foot.x, dz = def.z - foot.z, deep = dx * att.fx + dz * att.fz, f = CFG.full;
    const met = att.move.kind === 'kick' && def.state === 'attack' && def.move.kind === 'kick' && Math.abs(def.moved) > 0.05 && (deep >= 0 || def.phase !== 'recovery' || def.struck); // cùng đá, cùng lướt: chạm sớm muộn hơn chút vẫn là trúng, trừ khi họ đá hụt rồi trôi sát vào
    if (att.move.zone === 'head') return deep < f.head && !met ? 'near' : null;
    if (Math.abs(dx * att.fz - dz * att.fx) > f.side || (deep > f.far && !met)) return 'graze';
    const ranIn = att.move.id === 'dap' && (def.move?.kind === 'punch' || (def.state === 'step' && !def.stepBack)); // họ tự lao vào chân đang đạp: co gối vẫn đạp trọn
    return deep < f.near && !met && !ranIn && att.move.kind !== 'punch' ? 'near' : null;
  }

  /** Khả năng cú của `att` trượt khỏi `def` vì hai bên khắc chế nhau (CFG.counter, clash, jolt). */
  slipChance(att, def, move) {
    if (att.linked && def.state === 'step' && !def.stepBack) return CFG.stepIn;
    if (def.state !== 'attack' || (def.phase === 'recovery' && !def.struck)) return 0;
    const p = this.beats(att, def, move);
    return !att.stale || def.stale ? p : p || def.move.kind === 'push' ? Math.ceil(p) : CFG.stale.slip;
  }

  beats(att, def, move) {
    const a = move.group, d = def.move.group;
    if ((a === 'che' && d === 'heel') || (a === 'heel' && d === 'che')) {
      if (def.struck) return def.slid ? 0 : 1; // cú kia đã phân định rồi
      const p = CFG.clash[a === 'che' ? def.move.id : move.id], same = att.footOf(move) === def.footOf(def.move);
      return same === (a === 'che') ? 1 - p : p;
    }
    const hitAt = def.startup + def.move.active; // vòng cầu đã trúng rồi mà cú đạp ra trong lúc đó thì vẫn tính là gặp nhau
    if (a === 'dap' && d === 'kick' && !def.linked && (def.phase === 'recovery' ? att.t > def.t - hitAt : def.t > def.startup * 0.35)) return CFG.outkick[def.move.leg];
    return Math.max(a === 'heel' && att.jolt ? CFG.jolt : 0, (def.counter && CFG.counter.slip[d]?.[att.linked ? 'turn' : a]) || 0);
  }

  land(att, def, hit) {
    const m = this.match, move = hit.move, fx = this.fx;
    const slip = hit.off ? 0 : this.slipChance(att, def, move), back = !hit.off && def.faceAway;
    if (slip && this.rng() < slip) hit.off = 'slip';
    const pBack = CFG.back[move.group === 'dap' ? 'dap' : move.id];
    if (!hit.off && back && pBack !== undefined && this.rng() >= pBack) hit.off = 'back';
    if (!hit.off && move.kind === 'punch' && def.state === 'attack' && def.phase !== 'recovery' && /^(dap|che)/.test(def.move.id)) hit.off = 'graze'; // đấm vào chân đang đạp, đang chẻ: không tới người
    if (!hit.off && att.linked && !this.training && this.rng() >= CFG.climb[move.zone][att.won]) hit.off = 'link';
    const graze = !!hit.off;
    att.struck = true;
    att.slid = hit.off === 'slip';
    if (att.slid || (hit.off === 'near' && move.kind === 'kick' && (def.canAct || def.state === 'step'))) {
      this.jam(att, def, hit);
      if (att.slid && move.group === 'dap' && def.move.leg === 'back') this.lowKick(att);
      return;
    }
    const attacking = def.phase === 'active' || (def.phase === 'startup' && def.t > def.startup * 0.35 && def.move.kind === 'kick');
    const st = m.stats[att.side], trip = def.move?.leg === 'back' ? RULES.trip.heel : RULES.trip.turn;
    const out = def.receiveHit(move, att, this.rng() < (graze ? 0 : downChance(m, def.side, move)), this.rng() < trip, graze);
    if (out === 'blocked') att.extraRec = CFG.blockExtra + (def.read ? CFG.read.extra : 0);
    else if (!att.linked) att.gas = Math.min(1, att.gas + att.cost * CFG.gas.touch); // trúng người là đánh thật; đá vào tay đỡ hay đá gió thì mất sức
    if (out === 'trade' && back && move.group === 'kick') def.jolt = true;
    if (out === 'shoved') return this.shove(att, def, hit, attacking);

    if (out === 'blocked') {
      m.stats[def.side].blocked++;
      resetCombo(m, att.side);
      this.cue(att, def, hit, out, 0);
      if (def.read) this.hud.callout(tr('BẮT BÀI!'), def.side);
      this.onEvent({ type: 'block', side: def.side, move });
      return;
    }
    const pts = graze ? 0 : this.training ? scoreFor(move) : awardHit(m, att.side, move);
    if (graze) { if (hit.off !== 'back') def.push *= CFG.push.graze; } else if (!this.training) hurt(m, def.side, move);
    if (pts) {
      att.won++;
      st[move.zone]++;
      if (move.kind === 'punch') st.punches++;
      if (move.spin) st.spins++;
      if (hit.counter) st.counters++;
    }

    const head = move.zone === 'head', down = out === 'down' || out === 'fall';
    this.cue(att, def, hit, out, pts);
    if (pts || graze) fx.floatScore(hit.x, hit.y + 0.3, hit.z, pts ? '+' + pts : hit.off === 'back' ? tr('VÀO LƯNG') : tr('SƯỢT'), !pts ? '#9aa6bd' : head ? '#ffd166' : '#eaf2ff');
    if (pts) this.hud.tag(att.side, move.spin ? (head ? tr('XOAY MẶT') : tr('XOAY GIÁP')) : head ? tr('MẶT') : move.kind === 'punch' ? tr('ĐẤM') : tr('GIÁP'), pts);
    const both = this.lastHit.side === def.side && this.clock - this.lastHit.at < 0.45;
    this.lastHit = { side: att.side, at: this.clock };
    if (hit.counter && pts) this.hud.callout(tr('PHẢN ĐÒN!'), att.side);
    else if (both) this.onEvent({ type: 'both' });
    if (down && !this.training) this.knockdown(out, def, move);
    this.onEvent({ type: 'hit', side: att.side, move, counter: hit.counter, points: pts });
  }

  /** Đạp vào người đang đá chân sau: chân đạp dễ trúng dưới thắt lưng. */
  lowKick(f) {
    if (this.training || this.halted || this.count || this.match.current.winner || this.rng() >= RULES.low) return;
    this.halt([{ side: f.side, reason: tr('Đá thấp dưới thắt lưng'), minor: true, foul: 'leg' }]);
  }

  /** Áp sát quá nên cú đá dư chân, hoặc trượt vì bị đón đòn: 0 điểm, người bị đá không khựng, người đá hở như đá hụt. */
  jam(att, def, hit) {
    att.extraRec = CFG.whiffExtra + (att.far ? CFG.whiffFar : 0);
    this.match.stats[def.side].dodges++;
    resetCombo(this.match, att.side);
    this.cue(att, def, hit, 'jam', 0);
    this.fx.floatScore(hit.x, hit.y + 0.3, hit.z, att.slid ? tr('SƯỢT') : tr('DƯ CHÂN'), '#9aa6bd');
    if (att.slid && att.stale && !def.stale) this.hud.callout(tr('BẮT BÀI!'), def.side); // cho người lặp bài biết vì sao trượt
    this.onEvent({ type: 'jam', side: def.side, move: hit.move });
  }

  /** Tiếng, tia lửa, rung lúc chân chạm người. Mỗi cú chỉ diễn một lần. */
  cue(att, def, hit, out, pts) {
    if (this.cued[att.side] === att.attackNo) return;
    this.cued[att.side] = att.attackNo;
    const { fx, sfx } = this, { move } = hit, head = move.zone === 'head';
    if (out === 'blocked') { fx.sparks(hit.x, hit.y, hit.z, 0x9fd0ff, 6); fx.shake(0.12); fx.buzz(def.side, 12); return sfx.block(); }
    const power = out === 'down' || out === 'fall' ? 3 : hit.off ? 0.5 : hit.counter ? 2 : head ? 1.5 : 1;
    if (hit.off) sfx.block(); else if (head) sfx.headHit(); else if (move.kind === 'kick') sfx.kick(); else sfx.punch();
    if (pts && (hit.counter || move.spin || head)) sfx.kiap();
    fx.shake(0.15 + power * 0.18);
    fx.sparks(hit.x, hit.y, hit.z, head && pts ? 0xffd166 : 0xffffff, Math.round(8 * power), att.side);
    fx.buzz(att.side, 25);
    fx.buzz(def.side, power > 1 ? [40, 30, 60] : 40);
  }

  /** Đẩy ở thế áp sát: được đẩy một cái rồi tách ra. Đẩy lúc đối thủ đang đá, hoặc đẩy liên tục, là lỗi. */
  shove(att, def, hit, attacking) {
    def.shovedAt = def.clock;
    def.shovedNo = att.attackNo;
    att.shoves = [...att.shoves.filter((t) => att.clock - t < RULES.pushAgain), att.clock];
    this.fx.sparks(hit.x, hit.y, hit.z, 0x9fd0ff, 5);
    this.fx.shake(0.1);
    this.fx.buzz(def.side, 20);
    this.sfx.block();
    this.onEvent({ type: 'push', side: att.side });
    if (this.training) return;
    if (attacking) this.halt([{ side: att.side, reason: tr('Đẩy khi đối thủ đang ra đòn'), minor: true, foul: 'push' }]);
    else if (att.shoves.length > 1) this.halt([{ side: att.side, reason: tr('Đẩy liên tục, không tách ra'), minor: true, foul: 'push' }]);
  }

  /**
   * Ngã vì cú đá mạnh thì đếm; đang xoay mà bị đạp ngã thì là lỗi ngã (gam-jeom), không phải đếm.
   * Từ lần đếm thứ `koFrom` của người đó trong trận trở đi thì hên xui: đếm tiếp, hoặc bất tỉnh luôn.
   */
  knockdown(out, def, move) {
    const m = this.match;
    if (out === 'down' && this.rng() < koChance(m, def.side, move)) return this.knockout(def);
    if (m.current.winner) return; // cú này đã kết thúc hiệp, không đếm nữa
    if (out === 'fall' && def.scoredSpin) { this.halt([], tr('Ngã sau khi ăn điểm đòn xoay, không phạt')); return; }
    if (out === 'fall') { this.halt([{ side: def.side, reason: tr('Ngã xuống sàn'), foul: 'fall' }]); return; }
    m.downs[def.side]++;
    recover(m, def.side);
    this.count = { t: 0, n: 0 };
    this.match.current.running = false;
    this.toMarks(0, 0);
    this.hud.announce('KAL-YEO', tr('Dừng giờ, trọng tài đếm'), 600);
    this.onEvent({ type: 'kalyeo' });
    this.sfx.whistle();
  }

  /** Bất tỉnh: hết trận. Người thắng lùi ra cho bác sĩ vào. */
  knockout(def) {
    const win = this.f[opponentOf(def.side)], back = Math.min(1.4, win.roomBehind);
    knockOut(this.match, def.side);
    def.out = true;
    this.halted = this.count = null;
    this.toMarks(0, 0);
    def.mark = null;
    win.mark = { x: win.x - win.fx * back, z: win.z - win.fz * back };
    for (const s of ['chung', 'hong']) this.hud.passive(s, 99);
    this.hud.announce('KNOCK-OUT', tr('%s không thể đấu tiếp', NAME[def.side]), 2200);
    this.onEvent({ type: 'ko', side: def.side });
    this.sfx.whistle();
  }

  /** Đòn vừa đi hết khung va chạm mà không chạm ai → hụt; xét xem đối thủ có né không. */
  checkWhiff(att, def) {
    if (att.phase !== 'recovery' || att.struck || att.checkedDodge) return;
    att.checkedDodge = true;
    att.extraRec = CFG.whiffExtra + (att.far ? CFG.whiffFar : 0);
    this.sfx.whoosh();
    const contactAt = att.clock - att.move.active, reach = reachOf(att.move) + 0.05 + (att.far ? CFG.chase.dist : 0);
    const step = [def.lastBackStep, def.prevBackStep].find((s) => contactAt - s.t > -0.03 && contactAt - s.t < 0.5 && len(s.x - att.x, s.z - att.z) <= reach), lead = step ? contactAt - step.t : 9;
    const dodged = !!step;
    if (dodged) {
      const perfect = lead <= CFG.perfectWindow, st = this.match.stats[def.side];
      st.dodges++;
      if (perfect) {
        st.perfects++;
        att.extraRec += CFG.perfectExtra;
        this.fx.buzz(def.side, 18);
        this.hud.callout(tr('NÉ HOÀN HẢO'), def.side);
      }
      this.onEvent({ type: 'dodge', side: def.side, perfect, move: att.move });
    }
    resetCombo(this.match, att.side);
    this.onEvent({ type: 'whiff', side: att.side, move: att.move, dodged });
    if (att.move.spin && !this.training && !this.halted && this.rng() < RULES.slip * att.weary) { // mệt mà đá xoay hụt: mất đà, tự ngã
      att.move = att.queued = att.buffered = null;
      att.combo = 0;
      att.to('down');
      this.halt([{ side: att.side, reason: tr('Tự ngã xuống sàn'), foul: 'fall' }]);
    }
  }

  /* ---------------------------------------------- phạt & hiệp */
  /** @param {{offender:string, creditedTo:string, points:number, reason:string}[]} list */
  penalty(list, foul) {
    if (!list.length) return;
    const p = list[0], who = list.length > 1 ? tr('Cả hai') : NAME[p.offender], last = list.some((o) => this.match.current.gamjeom[o.offender] === RULES.maxGamJeom - 1);
    this.hud.announce('GAM-JEOM', `${who}: ${p.reason} · ${list.length > 1 ? tr('mỗi bên') : NAME[p.creditedTo]} +${p.points}${last ? tr(' · thêm 1 lỗi là thua hiệp') : ''}`, RULES.signalTime * 1000);
    this.sfx.whistle();
    this.onEvent({ type: 'gamjeom', side: list.length > 1 ? 'both' : p.offender, reason: list[0].reason, foul });
  }

  endRound() {
    const m = this.match, n = m.round, res = endRound(m, this.rng), r = m.rounds[n - 1], w = roundsWon(m);
    this.count = this.halted = null;
    this.toMarks(0, 0);
    this.sfx.whistle();
    this.hud.passive('chung', 99);
    this.hud.passive('hong', 99);
    this.hud.announce('KEU-MAN', tr('%s thắng hiệp %d', NAME[r.winner], n), 1500);
    this.onEvent({ type: 'round', side: r.winner });
    if (res === 'over') return;
    this.phaseT = RULES.restDuration;
    this.hud.roundStats(r, w, RULES.restDuration);
  }

  finish() {
    if (this.overDone) return;
    this.overDone = true;
    const m = this.match;
    if (!m.ko) { this.f[m.winner].celebrate(true); this.f[opponentOf(m.winner)].celebrate(false); }
    this.hud.announce(tr('%s THẮNG', NAME[m.winner]), m.winReason, 2600);
    this.sfx.whistle();
  }
}
