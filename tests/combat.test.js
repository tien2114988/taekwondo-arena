import { describe, it, expect } from 'vitest';
import { bout } from './helpers.js';
import { BUTTONS, CFG, MOVES, moveFor, rangeOf, reachOf } from '../src/combat/config.js';

const BACK = { step: -1 }; // CHUNG đứng bên trái nên lùi là -1
const atContact = (id, before) => MOVES[id].startup - before;

describe('đòn & mục tiêu', () => {
  it('giữ ĐỠ + ĐÁ = đấm, không thể nhắm mặt kể cả khi giữ hướng MẶT', () => {
    expect(moveFor('da', true, 1, true)).toBe('dam');
    expect(MOVES.dam.zone).toBe('body');
  });
  it('mỗi nút đá có đòn MẶT riêng, đòn mặt chậm và hở hơn', () => {
    for (const b of BUTTONS) for (const gap of [1, 1.5, 2.2]) {
      const body = MOVES[moveFor(b, false, gap)], head = MOVES[moveFor(b, true, gap)];
      expect(head.zone).toBe('head');
      expect(head.startup).toBeGreaterThan(body.startup * 1.1);
      expect(head.recovery).toBeGreaterThan(body.recovery * 1.1);
    }
  });
  it('nút ĐÁ tự chọn chân theo cự ly, bấm liền tay thì đổi chân', () => {
    const near = bout(1.4).run(0.05, { attack: 'da' }), far = bout(2.2).run(0.05, { attack: 'da' });
    expect(near.chung.move.id).toBe('nhanh');
    expect(far.chung.move.id).toBe('tat');
    near.run(0.1, { attack: 'da' }).run(0.4);
    expect(near.chung.move.id).toBe('tat');
    expect(near.chung.combo).toBe(1);
  });
  it('ba nút bấm ra được mọi đòn', () => {
    const got = new Set();
    for (const b of BUTTONS) for (const head of [false, true]) for (const gap of [1, 1.5, 2.2]) for (const block of [false, true]) got.add(moveFor(b, head, gap, block));
    expect([...got].sort()).toEqual(Object.keys(MOVES).sort());
  });
  it('mọi đòn đều trúng mục tiêu đứng yên trong tầm, và hụt khi ngoài tầm', () => {
    for (const m of Object.values(MOVES)) {
      const hit = bout(rangeOf(m) - 0.05).run(1.4, { attack: m.id });
      expect(hit.count('hit', 'chung'), m.id).toBe(1);
      const miss = bout(rangeOf(m) + 0.1).run(1.4, { attack: m.id });
      expect(miss.count('hit', 'chung'), m.id).toBe(0);
    }
  });
  it('đứng sát người vẫn trúng, cả hai bên', () => {
    for (const id of Object.keys(MOVES)) {
      expect(bout(CFG.minGap).run(1.2, { attack: id }).count('hit', 'chung'), id).toBe(1);
      expect(bout(CFG.minGap).run(1.2, {}, { attack: id }).count('hit', 'hong'), id).toBe(1);
    }
  });
  it('một đòn chỉ tính điểm một lần', () => {
    const b = bout(1.4).run(1, { attack: 'tat' });
    expect(b.m.current.scores.chung).toBe(2);
  });
});

describe('lùi nhịp', () => {
  it('bước lùi luôn dài đúng một bước cố định', () => {
    const b = bout(1.6), x = b.chung.x;
    b.run(0.5, BACK);
    expect(x - b.chung.x).toBeCloseTo(CFG.backStep.dist, 5);
  });
  it('lùi đúng nhịp thì cú đá hụt', () => {
    const b = bout(1.6).run(atContact('tat', 0.12), {}, { attack: 'tat' }).run(0.6, BACK);
    expect(b.count('hit', 'hong')).toBe(0);
    expect(b.count('dodge', 'chung')).toBe(1);
  });
  it('lùi muộn thì trúng', () => {
    const b = bout(1.6).run(atContact('tat', 0.01), {}, { attack: 'tat' }).run(0.6, BACK);
    expect(b.count('hit', 'hong')).toBe(1);
  });
  it('lùi sớm quá thì bị đuổi kịp', () => {
    const b = bout(1.3).run(0.02).run(0.27, BACK).run(0.7, {}, { attack: 'tat' });
    expect(b.count('hit', 'hong')).toBe(1);
  });
  it('đi bộ lùi không né được', () => {
    const b = bout(1.6).run(0.7, { axis: -1 }, { attack: 'tat' });
    expect(b.count('hit', 'hong')).toBe(1);
  });
  it('né hoàn hảo khi lùi sát lúc chạm, và kéo dài thời gian hồi của đối thủ', () => {
    const late = bout(1.6).run(atContact('tat', 0.1), {}, { attack: 'tat' }).run(0.25, BACK);
    expect(late.events.find((e) => e.type === 'dodge').perfect).toBe(true);
    const early = bout(1.6).run(atContact('tat', 0.22), {}, { attack: 'tat' }).run(0.36, BACK);
    expect(early.events.find((e) => e.type === 'dodge')?.perfect).toBe(false);
    expect(late.hong.recovery - early.hong.recovery).toBeCloseTo(CFG.perfectExtra, 5);
  });
  it('tới mép sàn thì không lùi tiếp được', () => {
    const b = bout(1.6);
    b.chung.x = -CFG.edge + 0.3; b.hong.x = b.chung.x + 1.6;
    b.run(0.4, BACK).run(0.4, BACK);
    expect(b.chung.x).toBeCloseTo(-CFG.edge, 5);
    expect(b.m.current.gamjeom.chung).toBe(0);
  });
  it('bị dồn sát mép thì lùi không né được nữa', () => {
    const b = bout(1.6);
    b.chung.x = -CFG.edge; b.hong.x = b.chung.x + 1.6;
    b.run(atContact('tat', 0.12), {}, { attack: 'tat' }).run(0.5, BACK);
    expect(b.count('hit', 'hong')).toBe(1);
  });
  it('đi bộ ra khỏi sàn thì bị gam-jeom, đối thủ +1', () => {
    const b = bout(1.6);
    b.chung.x = -CFG.edge + 0.1;
    b.run(0.4, { axis: -1 });
    expect(b.m.current.gamjeom.chung).toBe(1);
    expect(b.m.current.scores.hong).toBe(1);
  });
});

describe('đá liên hoàn N cú cần N nhịp lùi', () => {
  /** HONG đá n cú; CHUNG lùi `steps` nhịp, mỗi nhịp ngay trước một cú. */
  function combo(n, steps) {
    const b = bout(1.6, 1.4);
    let steppedFor = 0;
    b.run(1 / 120, {}, { attack: 'tat' });
    for (let i = 0; i < 260; i++) {
      const h = b.hong, press = {}, mine = {};
      if (h.phase === 'active' && h.combo < n - 1 && !h.queued) press.attack = 'tat';
      if (h.phase === 'startup' && h.startup - h.t < 0.12 && steppedFor === h.combo && steps > steppedFor) { steppedFor++; mine.step = -1; }
      b.run(1 / 120, mine, press);
    }
    expect(h2(b)).toBe(n);
    return b;
  }
  const h2 = (b) => b.count('whiff', 'hong') + b.count('hit', 'hong');
  for (const n of [1, 2, 3]) {
    it(`${n} cú: lùi ${n} nhịp thì né hết`, () => {
      const b = combo(n, n);
      expect(b.count('hit', 'hong')).toBe(0);
      expect(b.count('dodge', 'chung')).toBe(n);
    });
    it(`${n} cú: chỉ lùi ${n - 1} nhịp thì dính`, () => {
      expect(combo(n, n - 1).count('hit', 'hong')).toBeGreaterThan(0);
    });
  }
});

describe('phản đòn', () => {
  const dodge = () => bout(1.6).run(atContact('tat', 0.12), {}, { attack: 'tat' }).run(0.21, BACK);
  for (const id of ['tat', 'tat_mat', 'cat']) {
    it(`lùi 1 nhịp + ${MOVES[id].label}: trúng trong cửa sổ, đối thủ giữ ĐỠ cũng không đỡ được`, () => {
      const b = dodge().run(0.6, { attack: id }, { block: true });
      const hit = b.events.find((e) => e.type === 'hit' && e.side === 'chung');
      expect(hit?.counter).toBe(true);
    });
  }
  it('lùi nhịp + đá xoay sau vẫn kịp khi đối thủ hụt đòn dài', () => {
    const b = bout(2.1).run(atContact('tat', 0.1), {}, { attack: 'tat' }).run(0.18, BACK).run(0.7, { attack: 'xoay' });
    expect(b.events.find((e) => e.type === 'hit' && e.side === 'chung')?.counter).toBe(true);
  });
  it('ngoài cửa sổ thì đỡ được', () => {
    const b = dodge().run(0.8).run(0.7, { attack: 'tat' }, { block: true });
    expect(b.count('hit', 'chung')).toBe(0);
    expect(b.count('block', 'hong')).toBe(1);
    expect(b.m.current.scores.chung).toBe(0);
  });
  it('phản đòn không cộng thêm điểm ngoài luật', () => {
    const b = dodge().run(0.6, { attack: 'tat' });
    expect(b.m.current.scores.chung).toBe(2);
  });
});

describe('khác', () => {
  it('bấm ĐỠ ngay khi vừa nhấc chân = giả đòn', () => {
    const b = bout(1.6).run(0.05, { attack: 'tat' }).run(0.1, { block: true });
    expect(b.chung.state).not.toBe('attack');
  });
  it('đá móc xoay trúng mặt: 6 điểm và ngã', () => {
    const b = bout(1.5).run(0.7, { attack: 'xoay_mat' });
    expect(b.m.current.scores.chung).toBe(6);
    expect(b.hong.state).toBe('down');
  });
  it('hai người không chồng lên nhau, kể cả ở mép sàn', () => {
    const b = bout(1.2);
    b.hong.x = CFG.edge; b.chung.x = CFG.edge - 1;
    b.run(1.5, { axis: 1 });
    expect(b.hong.x - b.chung.x).toBeGreaterThanOrEqual(CFG.minGap - 1e-6);
    expect(b.hong.x).toBeLessThanOrEqual(CFG.edge + 1e-6);
  });
  it('tầm với không vượt quá bước lùi: lùi 1 nhịp luôn đủ né', () => {
    for (const m of Object.values(MOVES)) expect(reachOf(m) - CFG.minGap, m.id).toBeLessThan(CFG.backStep.dist);
  });
});

describe('ôm sát', () => {
  it('áp sát mà không ai đánh → Kal-yeo, tách ra, không phạt', () => {
    const b = bout(CFG.minGap).run(1.5);
    expect(b.events.filter((e) => e.type === 'kalyeo').length).toBe(1);
    expect(b.m.current.gamjeom).toEqual({ chung: 0, hong: 0 });
    b.run(0.8);
    expect(b.hong.x - b.chung.x).toBeCloseTo(CFG.startGap, 1);
  });
});
