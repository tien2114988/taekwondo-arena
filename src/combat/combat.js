import { CFG, RULES } from './config.js';
import { createMatch, awardHit, awardGamJeom, endRound, trackPassive, scoreFor, resetCombo, roundsWon, opponentOf } from './scoring.js';
import { spheresOverlap } from './geometry.js';
import { reachOf } from './config.js';
import { NO_INTENT } from '../fighters/fighterCore.js';
import { sfx } from '../audio/sfx.js';

const NAME = { chung: 'CHUNG', hong: 'HONG' };
const COUNT = ['HANA', 'DUL', 'SET', 'NET', 'DASEOT', 'YEOSEOT', 'ILGOP', 'YEODEOL'];

/**
 * Trọng tài: chạy hai võ sĩ, xét va chạm / né / phản đòn, tính điểm, quản hiệp đấu.
 *
 * match.phase: ready → fight → rest → ready → … → over
 * Chế độ tập (`training`): không đồng hồ, không điểm, chỉ phát sự kiện.
 */
export class Combat {
  /** @param {{fx:object, hud:object, onEvent?:(e:object)=>void}} deps */
  constructor({ fx, hud, onEvent = () => {} }) {
    this.fx = fx;
    this.hud = hud;
    this.onEvent = onEvent;
    this.match = createMatch();
    this.phaseT = 0;
  }

  /** Trận mới. */
  reset(fighters, { training = false } = {}) {
    this.training = training;
    this.match = createMatch();
    this.f = fighters;
    this.breakT = 0;
    this.clinchT = 0;
    this.count = null;
    this.overDone = false;
    this.place();
    if (training) this.match.phase = 'fight';
    else this.enterReady();
  }

  place() {
    this.f.chung.reset(-CFG.startGap / 2);
    this.f.hong.reset(CFG.startGap / 2);
  }

  enterReady() {
    const m = this.match;
    this.place();
    m.current.running = false;
    this.phaseT = 1.5;
    this.count = null;
    this.hud.announce('HIỆP ' + m.round, 'Sẵn sàng', 1400);
    this.onEvent({ type: 'ready' });
  }

  /** Bỏ qua phần nghỉ giữa hiệp. */
  skipRest() { if (this.match.phase === 'rest') this.phaseT = 0; }

  /** @param {{chung:object, hong:object}} intents */
  update(dt, intents) {
    if (dt <= 0) return;
    const m = this.match, { chung, hong } = this.f;
    const live = m.phase === 'fight' && this.breakT <= 0 && !this.count;

    if (live) {
      chung.intend(intents.chung, hong);
      hong.intend(intents.hong, chung);
    } else {
      chung.intend(NO_INTENT, hong);
      hong.intend(NO_INTENT, chung);
    }
    chung.update(dt, hong);
    hong.update(dt, chung);
    this.separate(chung, hong);

    if (live) this.fight(dt);
    else if (this.count) this.countDown(dt);
    else if (this.breakT > 0) { if ((this.breakT -= dt) <= 0 && m.phase !== 'over') this.place(); }
    else if (m.phase === 'ready') {
      if ((this.phaseT -= dt) <= 0) {
        m.phase = 'fight';
        m.current.running = true;
        this.hud.announce('SHIJAK!', '', 550);
        this.onEvent({ type: 'shijak' });
        sfx.whistle();
      }
    } else if (m.phase === 'rest' && (this.phaseT -= dt) <= 0) { m.phase = 'ready'; this.enterReady(); }
    if (m.phase === 'over') this.finish();
  }

  /** Không cho chồng người; người sát mép không bị đẩy ra ngoài. */
  separate(a, b) {
    const need = CFG.minGap - (b.x - a.x);
    if (need <= 0) return;
    const la = Math.min(need / 2, Math.max(0, a.x + CFG.edge)), rb = Math.min(need - la, Math.max(0, CFG.edge - b.x));
    a.x -= need - rb;
    b.x += rb;
  }

  fight(dt) {
    const m = this.match, { chung, hong } = this.f;
    // lấy cả hai va chạm trước rồi mới xử lý, để hai đòn trúng cùng lúc đều tính
    const h1 = this.hitTest(chung, hong), h2 = this.hitTest(hong, chung);
    for (const f of [chung, hong]) if (f.attackNo !== f.countedNo) { f.countedNo = f.attackNo; if (f.state === 'attack') m.current.tech[f.side].attacks++; }
    if (h1) this.land(chung, hong, h1);
    if (h2) this.land(hong, chung, h2);
    this.checkWhiff(chung, hong);
    this.checkWhiff(hong, chung);
    this.bounds(chung);
    this.bounds(hong);
    if (this.training) return;
    this.clinch(dt, chung, hong);

    const p = trackPassive(m, dt, { chung: chung.state === 'attack', hong: hong.state === 'attack' }, { chung: chung.x, hong: -hong.x });
    if (p === 'gonggyeok') { this.hud.announce('GONG-GYEOK!', 'Tấn công đi, sắp bị phạt', 1100); sfx.whistle(); }
    else if (p) this.penalty(p);
    for (const f of [chung, hong]) this.hud.passive(f.side, RULES.passiveLimit - m.passive[f.side]);
    m.current.time = Math.max(0, m.current.time - dt);
    if (m.current.winner || m.current.time <= 0) this.endRound();
  }

  /** Ôm sát không đánh: trọng tài tách hai người, không phạt ai. */
  clinch(dt, a, b) {
    const tied = b.x - a.x < CFG.minGap + 0.12 && a.state !== 'attack' && b.state !== 'attack';
    this.clinchT = tied ? this.clinchT + dt : 0;
    if (this.clinchT < RULES.clinchTime || this.breakT > 0) return;
    this.clinchT = 0;
    this.breakT = 0.9;
    this.hud.announce('KAL-YEO', 'Tách ra', 800);
    this.onEvent({ type: 'kalyeo' });
    sfx.whistle();
  }

  /** Ngã vì trúng đòn: trọng tài dừng giờ, đếm tới 8 rồi cho đấu tiếp. */
  countDown(dt) {
    const c = this.count;
    c.t += dt;
    const n = Math.min(RULES.countTo, Math.floor(c.t / RULES.countTime));
    if (n > c.n) { c.n = n; this.hud.announce(COUNT[n - 1], `Đếm ${n}`, 600); }
    if (c.t < RULES.countTime * (RULES.countTo + 0.8)) return;
    this.count = null;
    this.place();
    this.hud.announce('KYE-SOK!', 'Tiếp tục', 600);
    this.onEvent({ type: 'kyesok' });
  }

  /* ---------------------------------------------- va chạm */
  hitTest(att, def) {
    const hb = att.hitbox();
    if (!hb || !def.canBeHit) return null;
    const z = CFG.hurt[att.move.zone];
    const target = { x: def.x, y: z.y, r: z.r };
    return spheresOverlap(hb, target) ? { x: def.x - att.facing * z.r, y: hb.y, counter: def.exposed } : null;
  }

  land(att, def, hit) {
    const m = this.match, move = att.move, fx = this.fx;
    if (!move) return; // vừa bị trúng cùng lúc
    att.struck = true;
    const st = m.stats[att.side], out = def.receiveHit(move, att.facing);

    if (out === 'blocked') {
      m.stats[def.side].blocked++;
      resetCombo(m, att.side);
      fx.sparks(hit.x, hit.y, 0.1, 0x9fd0ff, 6);
      fx.shake(0.12);
      fx.buzz(def.side, 12);
      sfx.block();
      this.onEvent({ type: 'block', side: def.side, move });
      return;
    }
    const pts = this.training ? scoreFor(move) : awardHit(m, att.side, move);
    st[move.zone]++;
    if (move.kind === 'punch') st.punches++;
    if (move.spin) st.spins++;
    if (hit.counter) st.counters++;

    const head = move.zone === 'head';
    if (head) sfx.headHit(); else if (move.kind === 'kick') sfx.kick(); else sfx.punch();
    if (hit.counter || move.spin || head) sfx.kiap();
    const power = out === 'down' ? 3 : hit.counter ? 2 : head ? 1.5 : 1;
    fx.hitStop(0.045 + power * 0.025);
    fx.shake(0.15 + power * 0.18);
    if (power > 1) fx.slowMo(0.12 + power * 0.12, 0.35);
    fx.sparks(hit.x, hit.y, 0.1, head ? 0xffd166 : 0xffffff, Math.round(8 * power));
    fx.floatScore(hit.x, hit.y + 0.3, 0, '+' + pts, head ? '#ffd166' : '#eaf2ff');
    if (hit.counter) this.hud.callout('PHẢN ĐÒN!', att.side);
    fx.buzz(att.side, 25);
    fx.buzz(def.side, power > 1 ? [40, 30, 60] : 40);
    if (out === 'down' && !this.training && !m.current.winner) { this.count = { t: 0, n: 0 }; this.hud.announce('KAL-YEO', 'Dừng giờ, trọng tài đếm', 600); this.onEvent({ type: 'kalyeo' }); sfx.whistle(); }
    this.onEvent({ type: 'hit', side: att.side, move, counter: hit.counter, points: pts });
  }

  /** Đòn vừa đi hết khung va chạm mà không chạm ai → hụt; xét xem đối thủ có né không. */
  checkWhiff(att, def) {
    if (att.phase !== 'recovery' || att.struck || att.checkedDodge) return;
    att.checkedDodge = true;
    att.extraRec = CFG.whiffExtra;
    sfx.whoosh();
    const contactAt = att.clock - att.move.active, lead = contactAt - def.lastBackStep.t;
    const wouldHit = Math.abs(def.lastBackStep.from - att.x) <= reachOf(att.move) + 0.05;
    const dodged = lead > -0.03 && lead < 0.5 && wouldHit;
    if (dodged) {
      const perfect = lead <= CFG.perfectWindow, st = this.match.stats[def.side];
      st.dodges++;
      if (perfect) {
        st.perfects++;
        att.extraRec += CFG.perfectExtra;
        this.fx.slowMo(0.22, 0.4);
        this.fx.buzz(def.side, 18);
        this.hud.callout('NÉ HOÀN HẢO', def.side);
      }
      this.onEvent({ type: 'dodge', side: def.side, perfect, move: att.move });
    }
    resetCombo(this.match, att.side);
    this.onEvent({ type: 'whiff', side: att.side, move: att.move, dodged });
  }

  /* ---------------------------------------------- luật sân & hiệp */
  bounds(f) {
    if (Math.abs(f.x) <= CFG.edge + 0.12 || this.breakT > 0 || this.match.current.winner) return;
    this.breakT = 0.9;
    if (this.training) return;
    this.penalty([awardGamJeom(this.match, f.side, 'Ra khỏi vạch')]);
  }

  /** @param {{offender:string, creditedTo:string, points:number, reason:string}[]} list */
  penalty(list) {
    const p = list[0], who = list.length > 1 ? 'Cả hai' : NAME[p.offender];
    this.hud.announce('GAM-JEOM', `${who}: ${p.reason} · ${list.length > 1 ? 'mỗi bên' : NAME[p.creditedTo]} +${p.points}`, 1500);
    this.fx.shake(0.2);
    sfx.whistle();
    for (const q of list) this.onEvent({ type: 'gamjeom', side: q.offender });
  }

  endRound() {
    const m = this.match, n = m.round, res = endRound(m), r = m.rounds[n - 1], w = roundsWon(m);
    this.count = null;
    this.breakT = 0;
    sfx.whistle();
    this.hud.passive('chung', 99);
    this.hud.passive('hong', 99);
    this.onEvent({ type: 'round', side: r.winner });
    if (res === 'over') return;
    this.phaseT = RULES.restDuration;
    this.hud.announce(`${NAME[r.winner]} THẮNG HIỆP ${n}`, `${r.scores.chung}–${r.scores.hong} · ${r.reason} · Tỉ số hiệp ${w.chung}–${w.hong} · Chạm để vào hiệp tiếp`, RULES.restDuration * 1000);
  }

  finish() {
    if (this.overDone) return;
    this.overDone = true;
    const m = this.match;
    this.f[m.winner].celebrate(true);
    this.f[opponentOf(m.winner)].celebrate(false);
    this.hud.announce(NAME[m.winner] + ' THẮNG', m.winReason, 2600);
    sfx.whistle();
  }
}
