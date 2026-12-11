/**
 * AI đối kháng — M5 sẽ viết state machine đầy đủ:
 *   truy cận → giữ khoảng cách → ra đòn theo độ khó → đỡ/ghi bàn.
 *
 * Hiện tại là placeholder: intent trung lập để võ sĩ đứng yên,
 * đủ để hệ thống controller chạy đồng nhất với người chơi.
 */

export class AIController {
  /**
   * @param {import('../fighters/fighter.js').Fighter} fighter
   * @param {'easy'|'normal'|'hard'} difficulty
   */
  constructor(fighter, difficulty = 'normal') {
    this.fighter = fighter;
    this.difficulty = difficulty;
    this._t = 0;
  }

  /** @returns {object} intent */
  update(_dt) {
    this._t += _dt;
    return {
      worldAxis: 0,
      block: false,
      step: false,
      stepDir: 1,
      attack: null,
    };
  }
}
