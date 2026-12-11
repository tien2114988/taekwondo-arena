import {
  RULES,
  createMatch,
  awardPoints,
  awardGamJeom,
  endRound,
  endMatch,
  trackPassive,
  scoreFor,
  resetCombo,
  opponentOf,
} from './scoring.js';
import { spheresOverlap, insideOctagon, distanceToBorder, separate } from './geometry.js';
import { contactPoint } from './hitbox.js';
import { sfx } from '../audio/sfx.js';

/**
 * Trung tâm chiến đấu: resolve va chạm → điểm, hiệp đấu, gam-jeom, hiệu ứng.
 *
 * Phases (match.phase): ready → fight → rest → ready → … | golden | over
 *   - ready : thông báo "HIỆP n / SẴN SÀNG" rồi bấm giờ chạy
 *   - fight : đếm ngược roundDuration, resolve đòn, ra khỏi sàn, thụ động
 *   - rest  : nghỉ restDuration rồi sang hiệp sau
 *   - golden: hiệp vàng — điểm đầu tiên quyết định thắng thua
 *   - over  : ăn mừng + thông báo lý do
 */
export class Combat {
  /**
   * @param {{fx:import('./fx.js').CombatFX, hud:import('../ui/hud.js').Hud}} deps
   */
  constructor({ fx, hud }) {
    this.fx = fx;
    this.hud = hud;
    this.match = createMatch();
    this.phaseT = 0;
    this._oobCd = { chung: 0, hong: 0 };
    this._overDone = false;
    this._fighters = null;
    this._enterReady();
  }

  /* -------------------------------------------------- phases */
  /** Bắt đầu trận mới (menu "Chơi lại" ở M6). */
  reset(fighters) {
    this.match = createMatch();
    this.phaseT = 0;
    this._oobCd = { chung: 0, hong: 0 };
    this._overDone = false;
    if (fighters) {
      fighters.chung.reset(-1.4, 0);
      fighters.hong.reset(1.4, 0);
    }
    this._enterReady();
  }

  _enterReady() {
    const m = this.match;
    this.phaseT = 1.6;
    const golden = m.current.golden;
    this.hud.announce(
      golden ? 'HIỆP VÀNG' : 'HIỆP ' + m.round,
      golden ? 'ĐIỂM ĐẦU QUYẾT ĐỊNH' : 'SẴN SÀNG',
      1500
    );
  }

  _enterRest() {
    this.phaseT = RULES.restDuration;
    this.hud.announce(
      'HẾT HIỆP ' + (this.match.round - 1),
      'NGHỈ ' + RULES.restDuration + ' GIÂY',
      2600
    );
  }

  _onOver() {
    if (this._overDone) return;
    this._overDone = true;
    const m = this.match;
    const f = this._fighters;
    if (m.winner && f) {
      f[m.winner].celebrate(true);
      f[opponentOf(m.winner)].celebrate(false);
      this.hud.announce(
        'THẮNG: ' + (m.winner === 'chung' ? 'CHUNG' : 'HONG'),
        m.winReason || '',
        5000
      );
    } else {
      this.hud.announce('HÒA', m.winReason || '', 5000);
    }
    this.fx.shake(0.35);
    sfx.whistle();
  }

  /* -------------------------------------------------- update chính */
  /**
   * @param {number} dt game time (đã nhân timeScale)
   * @param {{chung:object, hong:object}} fighters
   */
  update(dt, fighters) {
    const m = this.match;
    this._fighters = fighters;
    this.hud.sync(m);

    this._oobCd.chung = Math.max(0, this._oobCd.chung - dt);
    this._oobCd.hong = Math.max(0, this._oobCd.hong - dt);

    // không cho 2 võ sĩ chồng lên nhau (nhất là khi AI truy cận sát người)
    if (m.phase !== 'over') {
      const sep = separate(fighters.chung.x, fighters.chung.z, fighters.hong.x, fighters.hong.z, 0.85);
      if (sep) {
        fighters.chung.x = sep.x;
        fighters.chung.z = sep.z;
        fighters.hong.x = sep.x2;
        fighters.hong.z = sep.z2;
      }
    }

    switch (m.phase) {
      case 'ready': {
        this.phaseT -= dt;
        if (this.phaseT <= 0) {
          m.phase = m.current.golden ? 'golden' : 'fight';
          m.current.running = true;
          this.hud.announce('CHƠI!', '', 600);
          sfx.whistle();
        }
        break;
      }
      case 'rest': {
        this.phaseT -= dt;
        if (this.phaseT <= 0) {
          m.phase = 'ready';
          this._enterReady();
        }
        break;
      }
      case 'golden': {
        if (!m.current.running) {
          this.phaseT -= dt;
          if (this.phaseT <= 0) {
            m.current.running = true;
            this.hud.announce('CHƠI!', '', 600);
            sfx.whistle();
          }
        } else {
          this._fight(dt, fighters);
        }
        break;
      }
      case 'fight':
        this._fight(dt, fighters);
        break;
      case 'over':
        this._onOver();
        break;
      default:
        break;
    }
  }

  /* -------------------------------------------------- trong hiệp */
  _fight(dt, fighters) {
    const m = this.match;
    const { chung, hong } = fighters;

    m.current.time -= dt;

    this._resolve(chung, hong);
    this._resolve(hong, chung);

    this._bounds(chung);
    this._bounds(hong);

    if (trackPassive(m, 'chung', dt, this._active(chung))) {
      this.hud.announce('GAM-JEOM', 'CHUNG thụ động quá 10 giây — HONG +1 điểm', 1500);
    }
    if (trackPassive(m, 'hong', dt, this._active(hong))) {
      this.hud.announce('GAM-JEOM', 'HONG thụ động quá 10 giây — CHUNG +1 điểm', 1500);
    }

    if (m.current.time <= 0) {
      m.current.time = 0;
      this._endRoundFlow();
    }

    if (m.phase === 'over') this._onOver();
  }

  _active(f) {
    return (
      f.state === 'attack' ||
      f.state === 'step' ||
      f.state === 'block' ||
      Math.abs(f.worldAxis) > 0.01
    );
  }

  _endRoundFlow() {
    const m = this.match;
    const res = endRound(m);
    if (res === 'continue') {
      this._enterRest();
    } else if (res === 'golden') {
      // endRound đã tạo hiệp vàng + phase 'golden'
      this.phaseT = 1.6;
      this.hud.announce('HIỆP VÀNG', 'ĐIỂM ĐẦU QUYẾT ĐỊNH', 1500);
    } else {
      this._onOver();
    }
  }

  /* -------------------------------------------------- va chạm */
  /**
   * Đòn của `att` trúng `def` (nếu đang ở khung frame hoạt động).
   * Zone điểm lấy theo `move.zone` khai báo; hình học chỉ quyết định TRÚNG/KHÔNG.
   */
  _resolve(att, def) {
    const hb = att.currentHitbox();
    if (!hb) return;
    const move = att.attackMove;
    const m = this.match;

    const hurts = def.getHurtboxes();
    let overlap = false;
    for (const h of hurts) {
      if (spheresOverlap(hb, h)) {
        overlap = true;
        break;
      }
    }
    if (!overlap) return;

    // đã dùng khung trúng của đòn này
    att.attackHit = true;
    if (!def.canBeHit) return; // đang bất khả xâm / đang ngã

    const blocked = def.state === 'block';
    const zone = move.zone;
    const contact = contactPoint(hb, hurts);
    const out = def.receiveHit({ zone, move, blocked });

    if (blocked) {
      this.fx.sparks(contact.x, contact.y, contact.z, 0x9fd0ff, 6);
      this.fx.shake(0.15);
      resetCombo(m, att.side);
      sfx.block();
      return;
    }

    const pts = scoreFor({ kind: move.kind, zone, spin: move.spin });
    if (pts > 0) awardPoints(m, att.side, pts);

    // thống kê (cho màn hình kết quả ở M6)
    const st = m.stats[att.side];
    if (move.kind === 'kick') st.kicks += 1;
    else st.punches += 1;
    if (move.spin) st.spinKicks += 1;
    if (zone === 'head') st.headHits += 1;

    // hiệu ứng theo mức độ
    const head = zone === 'head';
    if (out === 'down' || head) sfx.headHit();
    else if (move.kind === 'kick') sfx.kick();
    else sfx.punch();
    if (out === 'down') {
      this.fx.hitStop(0.12);
      this.fx.slowMo(0.6, 0.25);
      this.fx.shake(0.9);
      this.fx.sparks(contact.x, contact.y, contact.z, 0xffd166, 26);
    } else if (head) {
      this.fx.hitStop(0.08);
      this.fx.slowMo(0.4, 0.3);
      this.fx.shake(0.6);
      this.fx.sparks(contact.x, contact.y, contact.z, 0xffe9a8, 18);
    } else {
      this.fx.hitStop(0.06);
      this.fx.shake(0.3);
      this.fx.sparks(contact.x, contact.y, contact.z, 0xffffff, 10);
    }
    if (pts > 0) {
      this.fx.floatScore(
        contact.x,
        contact.y + 0.25,
        contact.z,
        '+' + pts,
        head ? '#ffd166' : '#eaf2ff'
      );
    }

    // hiệp vàng: điểm đầu tiên quyết định
    if (m.current.golden) {
      const s = m.current.scores;
      if (s.chung > s.hong) endMatch(m, 'chung', 'Hiệp vàng — điểm đầu');
      else if (s.hong > s.chung) endMatch(m, 'hong', 'Hiệp vàng — điểm đầu');
    }
  }

  /* -------------------------------------------------- luật sân */
  _bounds(f) {
    const m = this.match;
    if (this._oobCd[f.side] > 0) return;
    if (insideOctagon(f.x, f.z, 0.18)) return;

    awardGamJeom(m, f.side, 'Ra khỏi sàn');
    this._oobCd[f.side] = 1.5;
    const other = opponentOf(f.side);
    this.hud.announce(
      'GAM-JEOM',
      (f.side === 'chung' ? 'CHUNG' : 'HONG') +
        ' ra khỏi sàn — ' +
        (other === 'chung' ? 'CHUNG' : 'HONG') +
        ' +1 điểm',
      1500
    );
    this.fx.shake(0.25);

    // đẩy về phía trong sân
    const d = distanceToBorder(f.x, f.z);
    const step = 0.3 - Math.min(d, 0.3);
    const len = Math.hypot(f.x, f.z) || 1;
    f.x -= (f.x / len) * step;
    f.z -= (f.z / len) * step;
  }
}
