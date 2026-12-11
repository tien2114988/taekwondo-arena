import { describe, it, expect } from 'vitest';
import { AIController, AI_PRESETS } from '../src/ai/aiController.js';
import { MOVES } from '../src/combat/moves.js';

/** Võ sĩ giả để test AI mà không cần Three.js. */
function fakeFighter(x) {
  return {
    x,
    z: 0,
    state: 'idle',
    attackMove: null,
    worldAxis: 0,
    canAct() {
      return ['idle', 'move', 'block'].includes(this.state);
    },
  };
}

const INTENT_KEYS = ['worldAxis', 'block', 'step', 'stepDir', 'attack'];

function run(ai, self, opp, frames = 1, dt = 1 / 60) {
  let last;
  for (let i = 0; i < frames; i++) last = ai.update(dt, opp);
  return last;
}

describe('AI presets', () => {
  it('có đủ 3 mức khó', () => {
    expect(Object.keys(AI_PRESETS).sort()).toEqual(['easy', 'hard', 'normal']);
  });

  it('khó phản xạ nhanh hơn dễ', () => {
    expect(AI_PRESETS.hard.react).toBeLessThan(AI_PRESETS.normal.react);
    expect(AI_PRESETS.normal.react).toBeLessThan(AI_PRESETS.easy.react);
  });

  it('khó đỡ nhiều và ít đánh hụt hơn dễ', () => {
    expect(AI_PRESETS.hard.blockChance).toBeGreaterThan(AI_PRESETS.easy.blockChance);
    expect(AI_PRESETS.hard.whiff).toBeLessThan(AI_PRESETS.easy.whiff);
  });

  it('setDifficulty bỏ giá trị lạ', () => {
    const ai = new AIController(fakeFighter(0), 'normal', fakeFighter(3));
    ai.setDifficulty('hack');
    expect(ai.difficulty).toBe('normal');
    ai.setDifficulty('easy');
    expect(ai.difficulty).toBe('easy');
    expect(ai.cfg).toBe(AI_PRESETS.easy);
  });
});

describe('intent hợp lệ', () => {
  it('luôn trả về đủ trường intent', () => {
    const self = fakeFighter(0);
    const ai = new AIController(self, 'normal', fakeFighter(3));
    for (let i = 0; i < 30; i++) {
      const intent = ai.update(1 / 60, fakeFighter(3 + i * 0.01));
      for (const k of INTENT_KEYS) expect(Object.keys(intent)).toContain(k);
      expect(intent.worldAxis).toBeGreaterThanOrEqual(-1);
      expect(intent.worldAxis).toBeLessThanOrEqual(1);
    }
  });

  it('không hành động khi đã thắng/thua', () => {
    const self = fakeFighter(0);
    self.state = 'win';
    const ai = new AIController(self, 'hard', fakeFighter(2));
    const intent = ai.update(1 / 60, fakeFighter(2));
    expect(intent.attack).toBeNull();
    expect(intent.worldAxis).toBe(0);
  });

  it('không hành động khi thiếu đối thủ', () => {
    const ai = new AIController(fakeFighter(0), 'hard', null);
    expect(ai.update(1 / 60, null).attack).toBeNull();
  });
});

describe('khoảng cách & tấn công', () => {
  it('quá xa → tiến về phía đối thủ', () => {
    const self = fakeFighter(0);
    const ai = new AIController(self, 'normal', fakeFighter(6));
    const seen = new Set();
    for (let i = 0; i < 40; i++) seen.add(Math.sign(ai.update(1 / 60, fakeFighter(6)).worldAxis));
    expect(seen.has(1)).toBe(true); // đối thủ ở +X
  });

  it('đối thủ ở bên trái thì đi hướng âm', () => {
    const self = fakeFighter(0);
    const ai = new AIController(self, 'normal', fakeFighter(-6));
    let toward = 0;
    for (let i = 0; i < 40; i++) if (ai.update(1 / 60, fakeFighter(-6)).worldAxis < 0) toward++;
    expect(toward).toBeGreaterThan(0);
  });

  it('đòn AI tung ra luôn nằm trong bảng MOVES và không ngoài tầm', () => {
    const self = fakeFighter(0);
    const opp = fakeFighter(2);
    const ai = new AIController(self, 'hard', opp);
    let attacked = 0;
    for (let i = 0; i < 400; i++) {
      const dist = Math.abs(opp.x - self.x);
      const intent = ai.update(1 / 60, opp);
      if (intent.attack) {
        attacked++;
        expect(MOVES[intent.attack], intent.attack).toBeTruthy();
        expect(dist).toBeLessThanOrEqual(MOVES[intent.attack].range + 0.15);
      }
      // mô phỏng AI di chuyển để không lặp y hệt nhau
      self.x += intent.worldAxis * 0.05;
    }
    expect(attacked).toBeGreaterThan(0);
  });

  it('gần biên thì ưu tiên vào giữa sân thay vì tấn công', () => {
    const self = fakeFighter(3.7);
    const ai = new AIController(self, 'hard', fakeFighter(3.9));
    const intent = ai.update(1 / 60, fakeFighter(3.9));
    expect(intent.attack).toBeNull();
    expect(Math.sign(intent.worldAxis)).toBe(-1); // đi về tâm (-X)
  });
});

describe('phòng thủ', () => {
  it('đối thủ ra đòn trong tầm → thỉnh thoảng ra lệnh đỡ', () => {
    const self = fakeFighter(0);
    const ai = new AIController(self, 'hard', fakeFighter(1.6));
    let blocked = 0;
    for (let i = 0; i < 300; i++) {
      const opp = fakeFighter(1.6);
      opp.state = 'attack';
      opp.attackMove = MOVES.roundhouse_body;
      if (ai.update(1 / 60, opp).block) blocked++;
    }
    expect(blocked).toBeGreaterThan(0);
  });

  it('dễ ít đỡ hơn khó', () => {
    const count = (diff) => {
      const ai = new AIController(fakeFighter(0), diff, fakeFighter(1.6));
      let n = 0;
      for (let i = 0; i < 400; i++) {
        const opp = fakeFighter(1.6);
        opp.state = 'attack';
        opp.attackMove = MOVES.roundhouse_body;
        if (ai.update(1 / 60, opp).block) n++;
      }
      return n;
    };
    expect(count('hard')).toBeGreaterThan(count('easy'));
  });
});
