/**
 * AI đối kháng — state machine theo độ khó.
 *
 * Trạng thái: close (truy cận) → space (giữ khoảng cách) → attack (ra đòn)
 *             → defend (đỡ) / retreat (lùi sau trúng đòn).
 *
 * AI trả về cùng dạng intent với người chơi:
 *   { worldAxis, block, step, stepDir, attack }
 * nên `main.js` áp dụng y hệt như P2 (tryAttack / retarget).
 *
 * Độ khó đổi: phản xạ, thời gian cooldown, xác suất đỡ, tỉ lệ đòn đầu,
 * mức "cố tình đánh hụt" (whiff) và xu hướng lùi.
 */

import { MOVES } from '../combat/moves.js';
import { distanceToBorder } from '../combat/geometry.js';

/** Thông số từng mức khó. */
export const AI_PRESETS = {
  easy: {
    label: 'Dễ',
    react: 0.42, // chậm phản ứng
    cooldown: [1.0, 1.8],
    blockChance: 0.18,
    blockTime: [0.3, 0.6],
    aggression: 0.4,
    stepChance: 0.12,
    whiff: 0.35, // đánh hụt / sai quãng
    preferHead: 0.1,
    retreat: 0.55,
    band: [1.5, 2.4], // dải khoảng cách ưa thích
  },
  normal: {
    label: 'Trung bình',
    react: 0.26,
    cooldown: [0.6, 1.15],
    blockChance: 0.45,
    blockTime: [0.4, 0.8],
    aggression: 0.62,
    stepChance: 0.25,
    whiff: 0.18,
    preferHead: 0.3,
    retreat: 0.32,
    band: [1.5, 2.3],
  },
  hard: {
    label: 'Khó',
    react: 0.12,
    cooldown: [0.35, 0.7],
    blockChance: 0.72,
    blockTime: [0.5, 1.0],
    aggression: 0.8,
    stepChance: 0.35,
    whiff: 0.06,
    preferHead: 0.5,
    retreat: 0.15,
    band: [1.4, 2.2],
  },
};

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[(Math.random() * arr.length) | 0];

export class AIController {
  /**
   * @param {import('../fighters/fighter.js').Fighter} fighter  võ sĩ do AI điều khiển
   * @param {'easy'|'normal'|'hard'} difficulty
   * @param {import('../fighters/fighter.js').Fighter} opponent
   */
  constructor(fighter, difficulty = 'normal', opponent = null) {
    this.fighter = fighter;
    this.opponent = opponent;
    this.difficulty = AI_PRESETS[difficulty] ? difficulty : 'normal';
    this.cfg = AI_PRESETS[this.difficulty];

    this._t = 0;
    this._think = 0; // bộ đếm "suy nghĩ" — hết mới ra quyết định mới
    this._cooldown = 0; // thời gian giữa 2 đòn
    this._blockT = 0; // còn bao lâu nữa bỏ đỡ
    this._blockStreak = 0; // đã đỡ liên tục bao lâu
    this._retreatT = 0; // còn bao lâu nữa ngừng lùi
    this._pending = null; // đòn sẽ bắn ra trong frame kế tiếp (edge)
    this._wander = 0; // hướng dao động khi giữ khoảng cách
    this._stepCd = 0;
  }

  /** @param {'easy'|'normal'|'hard'} d */
  setDifficulty(d) {
    if (AI_PRESETS[d]) {
      this.difficulty = d;
      this.cfg = AI_PRESETS[d];
    }
  }

  /** Gắn đối thủ (gọi 1 lần sau khi tạoFighter). */
  setOpponent(f) {
    this.opponent = f;
  }

  /** @returns {object} intent */
  update(dt, opponent = this.opponent) {
    const self = this.fighter;
    const opp = opponent;
    const cfg = this.cfg;
    const intent = {
      worldAxis: 0,
      block: false,
      step: false,
      stepDir: 1,
      attack: null,
    };
    if (!opp || !self || self.state === 'win' || self.state === 'lose') return intent;

    this._t += dt;
    this._cooldown = Math.max(0, this._cooldown - dt);
    this._blockT = Math.max(0, this._blockT - dt);
    this._retreatT = Math.max(0, this._retreatT - dt);
    this._think = Math.max(0, this._think - dt);
    this._stepCd = Math.max(0, this._stepCd - dt);

    const dx = opp.x - self.x;
    const dz = opp.z - self.z;
    const dist = Math.hypot(dx, dz);
    const dir = dx >= 0 ? 1 : -1; // hướng về đối thủ trên trục X

    // đòn đang bắn ra (edge 1 frame)
    if (this._pending) {
      intent.attack = this._pending;
      this._pending = null;
    }

    // --- 1) an toàn sân: gần biên thì ưu tiên vào giữa, bỏ mọi ý định khác ---
    const border = distanceToBorder(self.x, self.z);
    if (border < 0.75) {
      const toCenter = self.x >= 0 ? -1 : 1;
      intent.worldAxis = toCenter;
      intent.stepDir = toCenter;
      // nếu đang đỡ thì bỏ đỡ để di chuyển nhanh vào
      if (Math.abs(self.x) > 2.6 && this._stepCd <= 0 && Math.random() < cfg.stepChance) {
        intent.step = true;
        this._stepCd = 1.2;
      }
      return intent;
    }

    // --- 2) phản xạ phòng thủ: đối thủ đang ra đòn trong tầm ---
    const oppMove = opp.attackMove;
    const threatRange = oppMove ? oppMove.range + 0.45 : 0;
    const incoming = opp.state === 'attack' && dist < threatRange;
    if (incoming && this._blockT <= 0 && this._think <= 0) {
      // quyết định đỡ có độ trễ = reaction time
      if (Math.random() < cfg.blockChance) {
        this._blockT = rand(cfg.blockTime[0], cfg.blockTime[1]);
      }
      this._think = cfg.react;
    }
    // vừa trúng đòn → lùi lấy hơi
    if ((self.state === 'hit' || self.state === 'getup') && this._retreatT <= 0) {
      this._retreatT = rand(0.4, 0.9) * (0.5 + cfg.retreat);
    }

    // --- 3) đỡ (nhưng phản đòn ngay khi đối thủ hết đòn) ---
    let defending = this._blockT > 0 && self.canAct();
    if (defending) {
      this._blockStreak += dt;
      const opponentRecovering = opp.state !== 'attack';
      const inRange = dist <= cfg.band[1] + 0.4;
      // bỏ đỡ để đánh phản khi đối thủ đang lỡ đòn / hồi phục
      const counter =
        opponentRecovering &&
        inRange &&
        this._cooldown <= 0 &&
        this._blockStreak > 0.25 &&
        Math.random() < cfg.aggression;
      if (counter || this._blockStreak > 1.4) {
        this._blockT = 0;
        this._blockStreak = 0;
        defending = false;
      }
    } else {
      this._blockStreak = 0;
    }
    if (defending) {
      intent.block = true;
      // lùi nhẹ trong lúc đỡ
      intent.worldAxis = -dir * 0.55;
      intent.stepDir = -dir;
      return intent;
    }

    // --- 4) lùi sau trúng đòn ---
    if (this._retreatT > 0 && self.canAct()) {
      intent.worldAxis = -dir;
      intent.stepDir = -dir;
      // thỉnh thoảng giật lùi bằng bước nhảy
      if (this._stepCd <= 0 && Math.random() < 0.02) {
        intent.step = true;
        this._stepCd = 1.4;
      }
      return intent;
    }

    // --- 5) quyết định tấn công ---
    const canHit = self.canAct() && this._cooldown <= 0 && this._think <= 0;
    if (canHit) {
      this._think = cfg.react;
      const [rMin, rMax] = cfg.band;
      if (dist <= rMax + 0.35 && Math.random() < cfg.aggression) {
        const move = this._pickMove(dist, cfg);
        if (move && dist <= MOVES[move].range + 0.15) {
          this._pending = move;
          this._cooldown = rand(cfg.cooldown[0], cfg.cooldown[1]);
        }
      }
    }

    // --- 6) giữ khoảng cách / truy cận ---
    const [bMin, bMax] = cfg.band;
    if (dist > bMax) {
      intent.worldAxis = dir; // tiến
      intent.stepDir = dir;
      if (this._stepCd <= 0 && dist > bMax + 0.9 && Math.random() < cfg.stepChance) {
        intent.step = true;
        this._stepCd = rand(1.0, 1.8);
      }
    } else if (dist < bMin - 0.25) {
      intent.worldAxis = -dir; // quá gần → lùi ra
      intent.stepDir = -dir;
    } else {
      // trong dải ưa thích: dao động nhẹ để không bị phạt "thụ động" 10 giây
      if (this._think <= 0) {
        this._wander = pick([-1, -0.5, 0, 0, 0.5, 1]);
        this._think = rand(0.25, 0.6);
      }
      intent.worldAxis = this._wander * 0.6;
      intent.stepDir = this._wander >= 0 ? dir : -dir;
      // thỉnh thoảng bước tiếp cận để tạo áp lực
      if (this._stepCd <= 0 && Math.random() < cfg.stepChance * 0.4) {
        intent.step = true;
        intent.stepDir = dir;
        this._stepCd = rand(1.2, 2.2);
      }
    }

    return intent;
  }

  /**
   * Chọn đòn theo khoảng cách + độ khó.
   * @returns {string|null}
   */
  _pickMove(dist, cfg) {
    // danh sách ứng viên [id, trọng số]
    const cands = [];
    if (dist <= 1.55) cands.push(['jab', 1.2]);
    if (dist >= 1.25 && dist <= 2.2) cands.push(['front_kick', 0.9], ['roundhouse_body', 1]);
    if (dist >= 1.5 && dist <= 2.35) {
      cands.push(['roundhouse_head', 0.4 + cfg.preferHead]);
      cands.push(['axe_kick', 0.25 + cfg.preferHead * 0.8]);
    }
    if (dist >= 1.75 && dist <= 2.45) cands.push(['spin_kick', 0.5 + cfg.preferHead * 0.6]);
    if (!cands.length) return dist <= 1.5 ? 'jab' : null;

    // "whiff": với độ khó thấp, đôi khi chọn đòn không với tới
    if (Math.random() < cfg.whiff) {
      const far = ['roundhouse_body', 'spin_kick', 'axe_kick'];
      return pick(far);
    }

    let total = 0;
    for (const [, w] of cands) total += w;
    let r = Math.random() * total;
    for (const [id, w] of cands) {
      r -= w;
      if (r <= 0) return id;
    }
    return cands[cands.length - 1][0];
  }
}

export default AIController;
