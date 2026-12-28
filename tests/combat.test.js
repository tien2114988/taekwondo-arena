import { describe, it, expect } from 'vitest';
import { bout, DT } from './helpers.js';
import { FighterCore, NO_INTENT } from '../src/fighters/fighterCore.js';
import { BUTTONS, CFG, MOVES, RULES, moveFor, reachOf, spanOf } from '../src/combat/config.js';

const BACK = { step: -1 }; // CHUNG đứng bên trái nên lùi là -1
const atContact = (id, before) => MOVES[id].startup - before;

describe('đòn & mục tiêu', () => {
  it('từng nút ra đúng đòn: 1 vòng cầu trước, 2 vòng cầu sau, 3 chẻ/đạp, 4 tuýt/lái; giữ tới + 2 = 360, giữ tới + 3 = chân sau; áp sát 1 = đấm, 2 = tạt', () => {
    expect(BUTTONS.map((b) => [moveFor(b, false, 2.2), moveFor(b, true, 2.2)])).toEqual([
      ['nhanh', 'nhanh_mat'], ['tat', 'tat_mat'], ['dap', 'che_truoc'], ['tuyt', 'lai'], ['dam', 'dam'], ['day', 'day'], ['xoay', 'xoay_mat']]);
    expect([moveFor('che', false, 1.2, false, true), moveFor('che', true, 1.2, false, true)]).toEqual(['dap_sau', 'che_sau']);
    expect(['truoc', 'sau'].flatMap((x) => [moveFor(x, false, 1), moveFor(x, true, 1)])).toEqual(['dam', 'ap_mat', 'ap', 'ap_mat']);
    expect([moveFor('sau', false, 2, false, true), moveFor('sau', true, 2, false, true)]).toEqual(['xoay', 'xoay_mat']);
    expect([moveFor('sau', false, 2, true, true), moveFor('truoc', false, 2, false, true), moveFor('sau', false, 1, false, true)]).toEqual(['tat', 'nhanh', 'ap']);
  });
  it('không thể đấm mặt kể cả khi giữ hướng MẶT', () => {
    expect(moveFor('dam', true, 1)).toBe('dam');
    expect(MOVES.dam.zone).toBe('body');
  });
  it('mỗi nút đá có đòn MẶT riêng, đòn mặt chậm và hở hơn', () => {
    for (const b of BUTTONS.filter((x) => x !== 'dam' && x !== 'day')) for (const gap of [1, 1.5, 2.2]) {
      const body = MOVES[moveFor(b, false, gap)], head = MOVES[moveFor(b, true, gap)];
      expect(head.zone).toBe('head');
      if (body.group !== 'dap') expect(head.startup).toBeGreaterThan(body.startup * 1.1); // đạp cố ý chậm hơn chẻ: vòng cầu phải khắc chế được nó
      expect(head.recovery).toBeGreaterThan(body.recovery * 1.05);
    }
  });
  it('bấm 1 liền tay thì đổi chân thành liên hoàn', () => {
    const near = bout(1.4).run(0.05, { attack: 'truoc' });
    expect(near.chung.move.id).toBe('nhanh');
    near.run(0.1, { attack: 'truoc' }).run(0.4);
    expect(near.chung.move.id).toBe('tat');
    expect(near.chung.combo).toBe(1);
  });
  it('các nút bấm ra được mọi đòn', () => {
    const got = new Set();
    for (const b of BUTTONS) for (const head of [false, true]) for (const gap of [1, 1.5]) for (const fwd of [false, true]) got.add(moveFor(b, head, gap, false, fwd));
    expect([...got].sort()).toEqual(Object.keys(MOVES).sort());
  });
  it('mọi đòn đều trúng mục tiêu đứng yên trong tầm, và hụt khi ngoài tầm', () => {
    for (const m of Object.values(MOVES).filter((x) => x.kind !== 'push')) for (const axis of m.long ? [0, 1] : [0]) {
      const r = spanOf(m, !!axis), go = (gap) => { const b = bout(gap); return b.run(DT, { attack: m.id, axis }).run(1.4); };
      const hit = go(r.far - 0.05);
      expect(hit.count('hit', 'chung'), m.id).toBe(1);
      if (m.kind === 'kick') for (const [gap, pts] of [[r.near + 0.03, true], [r.near - 0.05, false]]) expect(go(gap).m.current.scores.chung > 0, `${m.id} ${axis} ${gap}`).toBe(pts); // gần hơn tầm là dư chân
      const miss = go(r.far + 0.1);
      expect(miss.count('hit', 'chung'), m.id).toBe(0);
    }
  });
  it('đứng sát người vẫn trúng, cả hai bên', () => {
    for (const id of Object.keys(MOVES).filter((x) => x !== 'day')) for (const [me, foe, ...its] of [['chung', 'hong', { attack: id }, {}], ['hong', 'chung', {}, { attack: id }]]) {
      const b = bout(CFG.minGap).run(1.2, ...its);
      expect(b.count('hit', me) + b.count('jam', foe), id).toBe(1); // chạm người, dư chân thì không có điểm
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
    const b = bout(1.4).run(atContact('nhanh', 0.12), {}, { attack: 'nhanh' }).run(0.6, BACK);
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
  it('đi bộ lùi kịp thì cú đá cùng lắm chỉ sượt, không có điểm', () => {
    const b = bout(1.4).run(0.7, { axis: -1 }, { attack: 'nhanh' });
    expect(b.m.current.scores.hong).toBe(0);
  });
  it('né hoàn hảo khi lùi sát lúc chạm, và kéo dài thời gian hồi của đối thủ', () => {
    const late = bout(1.4).run(atContact('nhanh', 0.1), {}, { attack: 'nhanh' }).run(0.25, BACK);
    expect(late.events.find((e) => e.type === 'dodge').perfect).toBe(true);
    const early = bout(1.4).run(atContact('nhanh', 0.155), {}, { attack: 'nhanh' }).run(0.3, BACK);
    expect(early.events.find((e) => e.type === 'dodge')?.perfect).toBe(false);
    expect(late.hong.recovery - early.hong.recovery).toBeCloseTo(CFG.perfectExtra, 5);
  });
});

describe('khoảng cách: chọn đúng đòn cho đúng tầm', () => {
  /** HONG đá `id` (fwd = giữ cần tới) từ cự ly `gap`; CHUNG làm `mine` sau `react` giây. Trả về [điểm HONG, hụt, dư chân]. */
  const face = (id, gap, react, mine, fwd = false, auto = false) => {
    const b = bout(gap, 1.2); b.chung.auto = auto;
    b.run(DT, {}, { attack: id, axis: fwd ? -1 : 0 }).run(react - DT);
    for (const it of mine) b.run(0.03, it);
    b.run(1);
    return [b.m.current.scores.hong > 0, b.count('whiff', 'hong') > 0, b.count('jam', 'chung') > 0];
  };
  const HIT = [true, false, false], MISS = [false, true, false], JAM = [false, false, true];
  const NEAR = [['nhanh', 1.3], ['dap', 1.35], ['nhanh_mat', 1.25], ['che_truoc', 1.2], ['tuyt', 1.35], ['lai', 1.3]];
  const FAR = [['tat', 1.6], ['dap_sau', 1.65], ['tat_mat', 1.55], ['che_sau', 1.6], ['xoay', 1.9], ['xoay_mat', 1.9], ['tuyt', 1.7, true], ['lai', 1.7, true]];
  it('đòn gần: lùi 1 nhịp là né được', () => { for (const [id, gap] of NEAR) expect(face(id, gap, 0.09, [BACK]), id).toEqual(MISS); });
  it('đòn xa: lùi 1 nhịp vẫn dính, lùi liền 2 nhịp thì né được', () => {
    for (const [id, gap, fwd] of FAR) {
      expect(face(id, gap, 0.12, [BACK], fwd), `${id} 1 nhịp`).toEqual(HIT);
      expect(face(id, gap, 0.12, [BACK, BACK], fwd), `${id} 2 nhịp`).toEqual(MISS);
    }
  });
  it('đòn xa bấm lúc đã ở cuối tầm thì lùi 1 nhịp cũng thoát', () => { for (const [id, , fwd] of FAR) expect(face(id, spanOf(MOVES[id], fwd).far - 0.05, 0.12, [BACK], fwd), id).toEqual(MISS); });
  it('đòn xa mà đối thủ áp vào thì dư chân, kể cả áp vào muộn', () => { for (const [id, gap, fwd] of FAR) for (const react of [0.05, 0.1, 0.16]) expect(face(id, gap, react, [{ step: 1 }], fwd, true), `${id} ${react}`).toEqual(JAM); });
  it('đòn chân trước chặn được người đang lao vào', () => { for (const id of ['nhanh', 'dap', 'nhanh_mat']) for (const gap of [1.7, 2.1]) expect(face(id, gap, 0.02, [{ step: 1 }], false, true), `${id} ${gap}`).toEqual(HIT); });
  it('đuổi theo thì chân tới muộn hơn; ở ngoài tầm mà đối thủ đứng yên thì không tự với thêm', () => {
    const b = bout(1.6, 1.2).run(0.12, {}, { attack: 'tat' }).run(0.2, BACK);
    expect(b.hong.glide).toBeGreaterThan(0.08);
    expect(face('tat', 2.2, 0.1, [{}])).toEqual(MISS);
  });
  it('đòn xa hụt thì hở lâu hơn đòn gần hụt', () => {
    const rec = (id) => bout(3).run(0.6, { attack: id }).chung.extraRec;
    expect(rec('tat') - rec('nhanh')).toBeCloseTo(CFG.whiffFar, 5);
  });
});

describe('đá liên hoàn N cú cần N nhịp lùi', () => {
  /** HONG đá n cú; CHUNG lùi `steps` nhịp, mỗi nhịp ngay trước một cú. */
  function combo(n, steps) {
    const b = bout(1.4, 1.4); // mở bằng chân trước: mở bằng chân sau thì cú đầu đã phải lùi 2 nhịp
    let steppedFor = 0;
    b.run(1 / 120, {}, { attack: 'nhanh' });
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
    if (n < 3) it(`${n} cú: lùi ${n} nhịp thì né hết`, () => {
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
  const dodge = () => bout(1.4).run(atContact('nhanh', 0.12), {}, { attack: 'nhanh' }).run(0.21, BACK);
  for (const id of ['tat', 'tat_mat', 'dap_sau']) {
    it(`lùi 1 nhịp + ${MOVES[id].label}: trúng trong cửa sổ, đối thủ giữ ĐỠ cũng không đỡ được`, () => {
      const b = dodge().run(0.6, { attack: id }, { block: true });
      const hit = b.events.find((e) => e.type === 'hit' && e.side === 'chung');
      expect(hit?.counter).toBe(true);
    });
  }
  it('lùi nhịp + tuýt vẫn kịp khi đối thủ hụt đòn dài', () => {
    const b = bout(1.6, 1).run(0.12, {}, { attack: 'tat' }).run(0.03, BACK).run(0.5, BACK).run(0.7, { attack: 'tuyt', axis: 1 }); // đòn xa: lùi 2 nhịp
    expect(b.events.find((e) => e.type === 'hit' && e.side === 'chung')?.counter).toBe(true);
  });
  it('đang thủ mà tuýt đúng lúc đối thủ ra đòn thì xoay nhanh hơn; vừa đá xong mà tuýt ngay thì không', () => {
    const b = bout(1.7).run(0.6).run(0.1, {}, { attack: 'tat' }).run(DT, { attack: 'tuyt' });
    expect([b.chung.counter, b.chung.startup]).toEqual([true, MOVES.tuyt.startup * CFG.counter.speed.tuyt]);
    const m = bout(1.7).run(0.6, { attack: 'nhanh' }).run(0.1, {}, { attack: 'tat' }).run(DT, { attack: 'tuyt' });
    expect([m.chung.move.id, m.chung.counter]).toEqual(['tuyt', false]);
  });
  it('đang xoay đón đòn thì cú đang tới có thể trượt, không có điểm', () => {
    for (const [roll, pts] of [[0.6, 0], [0.8, 2]]) {
      const b = bout(1.5).run(0.6); b.combat.rng = () => roll;
      b.run(0.1, {}, { attack: 'tat' }).run(0.3, { attack: 'tuyt' });
      expect(b.m.current.scores.hong, `${roll}`).toBe(pts);
    }
  });
  /** CHUNG ra `p` trước, HONG trả `q` sau `late` giây; `roll` là số ngẫu nhiên của trận. @returns điểm [CHUNG, HONG] */
  const answer = (gap, p, q, roll, late = 0.2, fwd = 0) => {
    const b = bout(gap).run(0.6); b.combat.rng = () => roll;
    b.run(late, { attack: p }).run(1.2, {}, { attack: q, axis: -fwd });
    const pts = (s) => b.events.filter((e) => e.type === 'hit' && e.side === s).reduce((n, e) => n + e.points, 0);
    return [pts('chung'), pts('hong')];
  };
  it('tuýt, lái ra trước thì đá vào lưng ăn điểm còn cú xoay trượt; đạp vào lưng chặn được đòn mà không có điểm', () => {
    for (const [p, q] of [['tuyt', 'nhanh'], ['tuyt', 'tat'], ['lai', 'nhanh'], ['lai', 'tat']]) expect(answer(1.45, p, q, 0.6), `${p} ${q}`).toEqual([0, 2]);
    expect(answer(1.35, 'tuyt', 'dap', 0.65)).toEqual([0, 0]);
  });
  it('đá sau ra trước thì tuýt, lái đón được', () => {
    expect(answer(1.5, 'tat', 'tuyt', 0.6)).toEqual([0, 4]);
    expect(answer(1.5, 'tat', 'lai', 0.6)).toEqual([0, 6]);
  });
  it('360 bị đạp, chẻ, tuýt, lái đón', () => {
    for (const [q, n] of [['dap_sau', 2], ['che_sau', 3], ['tuyt', 4], ['lai', 6]]) expect(answer(1.8, 'xoay', q, 0.6, 0.2, 1), q).toEqual([0, n]);
  });
  it('chẻ gặp tuýt: cùng chân thì chẻ ăn, ngược chân thì tuýt ăn; chẻ gặp lái thì mỗi lần một bên', () => {
    expect(answer(1.35, 'tuyt', 'che_truoc', 0.5)).toEqual([0, 3]); // vào hiệp hai bên đứng ngược thế: chân trước của HONG cùng bên với chân sau của CHUNG
    expect(answer(1.5, 'tuyt', 'che_sau', 0.5)).toEqual([4, 0]);
    expect([answer(1.35, 'lai', 'che_truoc', 0.4), answer(1.35, 'lai', 'che_truoc', 0.6)]).toEqual([[0, 3], [6, 0]]);
  });
  it('hai cú tuýt cùng lúc đều trúng lưng: không ai có điểm', () => {
    for (const g of [1.1, 1.3, 1.5]) expect(answer(g, 'tuyt', 'tuyt', 0.99, DT), `${g}`).toEqual([0, 0]);
  });
  it('đá sau xong thì chân đó xuống trước: đổi chân trụ; đá trước thì giữ nguyên', () => {
    const lead = (id, s) => bout(1.6).run(s, { attack: id }).chung.footOf(MOVES.nhanh);
    expect([lead('tat', 0.2), lead('tat', 1.2), lead('nhanh', 1.2)]).toEqual([false, true, false]);
  });
  it('vòng cầu hụt thì lùi lại được ngay, đạp hay chẻ hụt thì phải đợi hết hồi đòn', () => {
    const after = (id) => bout(2.6).run(MOVES[id].startup + MOVES[id].active + 0.06, { attack: id }).run(0.05, BACK).chung.state;
    expect(['nhanh', 'tat', 'dap', 'che_truoc'].map(after)).toEqual(['step', 'step', 'attack', 'attack']);
  });
  it('đạp chậm, tốn sức và tại chỗ ngắn hơn đá trước; chẻ tại chỗ cũng ngắn hơn', () => {
    expect(MOVES.dap.startup).toBeGreaterThan(MOVES.nhanh.startup);
    expect(MOVES.dap_sau.startup).toBeGreaterThan(MOVES.tat.startup);
    expect(CFG.gas.dap).toBeGreaterThan(CFG.gas.head);
    expect(Math.max(MOVES.dap.far, MOVES.che_truoc.far)).toBeLessThan(MOVES.nhanh.far);
  });
  it('kẹp leo trúng cú đầu mà họ lùi hoặc áp vào ngay lúc hết choáng thì cú sau hụt; đứng yên thì dính', () => {
    const leo = (step) => {
      const b = bout(1.3); b.combat.rng = () => 0.09; // cú nối đủ chắc để có điểm (CFG.climb)
      b.run(0.12, { attack: 'nhanh' }).run(0.12, { attack: 'sau', head: true }).run(0.27); // cú đầu chạm ở 0,2 giây, choáng 0,28 giây
      return b.run(0.8, {}, step ? { step } : {}).m.current.scores.chung;
    };
    expect([leo(0), leo(1), leo(-1)]).toEqual([5, 2, 2]);
  });
  it('kẹp leo tốn sức và hiếm khi ăn đủ: 3 cú thường được 1–2 cú, leo lên mặt thì khó ăn cú thứ hai', () => {
    const N = 300, tries = (ids) => {
      const by = [0, 0, 0, 0]; let gas = 0;
      for (let k = 0; k < N; k++) {
        const b = bout(1.2), f = b.chung; let s = k + 1, i = 1, low = 1;
        b.combat.rng = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
        b.run(DT, { attack: ids[0] });
        for (let t = 0; t < 150; t++) { const next = i < ids.length && f.phase === 'active' && f.attackNo === i; b.run(DT, next ? { attack: ids[i++] } : {}); low = Math.min(low, f.gas); }
        gas += low / N;
        by[b.events.filter((e) => e.type === 'hit' && e.points && e.side === 'chung').length]++;
      }
      return [by.map((n) => n / N), gas];
    };
    const [body, gas] = tries(['nhanh', 'tat', 'tat']), [head] = tries(['nhanh_mat', 'tat_mat', 'tat_mat']);
    expect(body[1] + body[2]).toBeGreaterThan(0.85); expect(body[3]).toBeLessThan(0.12);
    expect(head[2] + head[3]).toBeLessThan(0.25); expect(head[3]).toBeLessThan(0.02);
    expect(gas).toBeLessThan(0.72);
  });
  it('bấm dồn thì không nối được liên hoàn; bấm một cái đúng nhịp thì nối', () => {
    const b = bout(1.5).run(0.12, { attack: 'nhanh' }).run(0.6, { attack: 'sau' });
    expect(b.chung.attackNo).toBe(2);
    const m = bout(1.5).run(0.06, { attack: 'nhanh' }).run(0.08, { attack: 'sau' }).run(0.25, { attack: 'sau' });
    expect(m.chung.attackNo).toBe(1);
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
  it('xoay 360 trúng mặt: 6 điểm và ngã', () => {
    const b = bout(1.9); b.combat.rng = () => 0; b.run(0.8, { attack: 'xoay_mat' });
    expect(b.m.current.scores.chung).toBe(6);
    expect(b.hong.state).toBe('down');
  });
  it('hai người không chồng lên nhau, và không ủi được đối thủ ra vạch', () => {
    const b = bout(1.2);
    b.hong.x = 4 - CFG.foot - 0.01; b.chung.x = b.hong.x - 1;
    b.run(1, { axis: 1 });
    expect(b.chung.gapTo(b.hong)).toBeGreaterThanOrEqual(CFG.minGap - 1e-6);
    expect(b.m.current.gamjeom.hong).toBe(0);
  });
  it('tầm với không vượt quá bước lùi: lùi 1 nhịp luôn đủ né', () => {
    for (const m of Object.values(MOVES)) expect(reachOf(m) - CFG.minGap, m.id).toBeLessThan(CFG.backStep.dist);
  });
});

describe('ôm sát', () => {
  it('áp sát 3 giây mà không ai đánh → Kal-yeo, tách ra, không phạt', () => {
    const b = bout(CFG.minGap).run(RULES.clinchTime + 0.1);
    expect(b.events.filter((e) => e.type === 'kalyeo').length).toBe(1);
    expect(b.m.current.gamjeom).toEqual({ chung: 0, hong: 0 });
    b.run(1.2);
    expect(b.chung.gapTo(b.hong)).toBeCloseTo(CFG.startGap, 1);
    expect(b.count('kyesok')).toBe(1);
  });
});

describe('áp sát & đẩy', () => {
  it('nút 6: còn xa thì lao vào sát, đã sát thì đẩy ra; đẩy không có điểm', () => {
    const b = bout(CFG.startGap).run(0.5, { attack: 'day' });
    expect(b.count('push')).toBe(0);
    expect(b.chung.gapTo(b.hong)).toBeLessThan(CFG.clinch);
    b.run(0.6, { attack: 'day' });
    expect(b.count('push', 'chung')).toBe(1);
    expect(b.chung.gapTo(b.hong)).toBeGreaterThan(1.3);
    expect(b.m.current.scores).toEqual({ chung: 0, hong: 0 });
    expect(b.count('kalyeo')).toBe(0);
  });
  it('đẩy xong bấm đá ngay thì cú đá nối luôn và trúng', () => {
    const b = bout(0.9).run(0.18, { attack: 'day' }).run(1, { attack: 'sau' });
    expect(b.count('hit', 'chung')).toBe(1);
    expect(b.m.current.scores.chung).toBe(2);
  });
  it('đẩy được cả người đang đỡ', () => {
    expect(bout(0.9).run(0.5, { attack: 'day' }, { block: true }).count('push', 'chung')).toBe(1);
  });
});

describe('Tự đỡ, tự áp sát, tự đẩy (người chơi)', () => {
  const human = (gap) => { const b = bout(gap); b.chung.auto = true; return b; };

  it('buông cần thì đỡ được một cú, cú liền sau thì trúng, nghỉ 1 giây lại đỡ được', () => {
    const b = human(1.6).run(0.6, {}, { attack: 'tat' });
    expect([b.count('block', 'chung'), b.count('hit', 'hong')]).toEqual([1, 0]);
    b.run(0.7, {}, { attack: 'nhanh' });
    expect([b.count('block', 'chung'), b.count('hit', 'hong')]).toEqual([1, 1]);
    b.run(1).run(0.7, {}, { attack: 'tat' });
    expect(b.count('block', 'chung')).toBe(2);
  });

  it('bắt bài: lặp lại đúng đòn vừa bị đỡ thì hở lâu, người đỡ thấy rồi mới bấm vẫn đá trả kịp; đổi đòn thì không', () => {
    const answer = (...moves) => { // đỡ từng cú, 0,28 giây sau cú đỡ cuối mới đá trả
      const b = human(1.4); b.hong.auto = true;
      for (const [i, attack] of moves.entries()) { b.hong.x = b.chung.x + 1.4; const n = b.count('block', 'chung'); b.run(0, {}, {}); for (let t = 0; b.count('block', 'chung') === n; t++) { if (t > 99) throw new Error('không đỡ được cú ' + attack); b.run(DT, {}, t ? {} : { attack }); } if (i < moves.length - 1) b.run(1.2); }
      const open = b.hong.recovery; b.run(0.28).run(0.5, { attack: 'nhanh' });
      return [+open.toFixed(3), b.count('hit', 'chung')];
    };
    expect(answer('nhanh', 'nhanh')).toEqual([0.515, 1]);
    expect(answer('dap', 'nhanh')).toEqual([0.365, 0]);
  });

  it('đang giữ cần, đang ra đòn, hoặc là máy thì không tự đỡ', () => {
    expect(human(1.6).run(0.6, { side: 1 }, { attack: 'tat' }).count('block')).toBe(0);
    expect(human(1.6).run(0.6, { attack: 'tuyt' }, { attack: 'tat' }).count('block')).toBe(0);
    expect(bout(1.6).run(0.6, {}, { attack: 'tat' }).count('block')).toBe(0);
  });

  it('giữ cần tới thì dừng ở cự ly đá; kéo TỚI thì vào sát hẳn, kéo nữa thì đẩy ra, đá nối ăn điểm', () => {
    const b = human(CFG.startGap).run(2, { axis: 1 });
    expect(b.chung.gapTo(b.hong)).toBeGreaterThan(CFG.clinch);
    expect(b.chung.gapTo(b.hong)).toBeLessThan(CFG.holdGap);
    b.run(0.4, { step: 1 });
    expect(b.chung.gapTo(b.hong)).toBeCloseTo(CFG.minGap, 1);
    b.run(0.2, { step: 1 });
    expect(b.count('push', 'chung')).toBe(1);
    b.run(0.7, { attack: 'sau' });
    expect(b.m.current.scores.chung).toBe(2);
    expect(b.count('gamjeom')).toBe(0);
  });
  it('đang sát mà chỉ giữ cần tới thì không tự đẩy', () => {
    expect(human(0.8).run(1.5, { axis: 1 }).count('push')).toBe(0);
  });
  it('kéo TỚI lúc đối thủ đang đá, hoặc vừa đẩy xong, thì không đẩy', () => {
    expect(human(0.9).run(0.02, {}, { attack: 'tat' }).run(0.05, { step: 1 }).run(0.2).count('push')).toBe(0);
    const twice = human(0.9).run(0.6, { step: 1 }); twice.chung.x = twice.hong.x - 0.9;
    expect(twice.run(0.6, { step: 1 }).count('push')).toBe(1);
  });
  it('áp sát lúc đối thủ tung chân thì họ dư chân: 0 điểm, mình không khựng; kéo tới nữa thì đẩy ra', () => {
    const b = human(1.6).run(0.03, {}, { attack: 'tat' }).run(0.35, { step: 1 });
    expect([b.count('jam', 'chung'), b.m.current.scores.hong, b.chung.state === 'hit', b.hong.phase]).toEqual([1, 0, false, 'recovery']);
    b.run(0.25, { step: 1 });
    expect([b.count('push', 'chung'), b.count('gamjeom')]).toEqual([1, 0]);
  });
  it('bị áp sát thì giật lùi 1 nhịp là có chỗ đá trả ăn điểm', () => {
    const b = human(0.8).run(0.3, {}, { step: 1 }).run(1, {}, { attack: 'sau' });
    expect(b.count('block', 'chung') + b.m.current.scores.hong).toBeGreaterThan(0);
  });
  it('kéo lùi liền 2 lần thì đủ 2 nhịp, né hết 2 cú rồi đá trả được; kéo lần 3 thì phạm lỗi', () => {
    const b = bout(1.4, 1.4).run(atContact('nhanh', 0.15), {}, { attack: 'nhanh' });
    b.run(0.03, BACK, { attack: 'tat' }).run(0.76, BACK); // hai lần kéo cách nhau 0,03 giây
    expect([b.count('hit', 'hong'), b.count('gamjeom')]).toEqual([0, 0]);
    expect(b.chung.evade).toBeGreaterThan(CFG.backStep.dist * 1.8);
    expect(b.count('dodge', 'chung')).toBeGreaterThan(0);
    b.run(1, { attack: 'sau' });
    expect(b.m.current.scores.chung).toBe(2);
    const c = bout(1.6); for (let i = 0; i < 3; i++) c.run(0.32, BACK);
    expect(c.run(1).count('gamjeom', 'chung')).toBe(1);
  });
  it('xen kéo cần giữa các cú đá vẫn tính là bấm dồn: không nối được, thu chân chậm hơn', () => {
    const go = (...its) => { const b = human(1.6).run(0.05, { attack: 'sau' }); for (const it of its) b.run(0.05, it); return b; };
    expect(go({ attack: 'sau' }).chung.queued).toBe('tat');
    const m = go({ attack: 'sau' }, { step: 1 });
    expect(m.chung.queued).toBe(null);
    expect(m.chung.recovery - go({ attack: 'sau' }).chung.recovery).toBeCloseTo(CFG.mash, 5);
  });
  it('giữ lùi mãi không đánh cũng phạm lỗi', () => {
    expect(bout(1.6).run(3, { axis: -1 }).count('gamjeom', 'chung')).toBe(1);
  });
  it('đẩy đối thủ ra vạch: không đá thì người đẩy bị phạt, đá theo thì người ra vạch bị phạt', () => {
    const edge = () => { const b = human(0.9); while (b.hong.roomBehind > 0.4) { b.hong.x += 0.05; b.chung.x += 0.05; } return b; };
    expect(edge().run(1.5, { step: 1 }).events.filter((e) => e.type === 'gamjeom').map((e) => e.side)).toEqual(['chung']);
    const b = edge().run(0.18, { step: 1 }).run(2, { attack: 'sau' });
    expect([b.m.current.scores.chung, b.count('gamjeom', 'chung'), b.count('gamjeom', 'hong')]).toEqual([3, 0, 1]);
  });
  it('dính sát thì mọi cú đá cần duỗi chân đều không có điểm; đấm thì có', () => {
    for (const id in MOVES) if (id !== 'day' && id !== 'dam' && id !== 'ap_mat') { const b = bout(CFG.minGap).run(1, { attack: id }); expect(b.m.current.scores.chung, id).toBe(0); }
    expect(bout(CFG.minGap).run(1, { attack: 'dam' }).m.current.scores.chung).toBe(1);
  });

  it('giữ tới + nút 2 ra 360, bấm liên tiếp vẫn là liên hoàn', () => {
    expect(human(2.2).run(0.05, { axis: 1, attack: 'sau' }).chung.move.id).toBe('xoay');
    expect(human(1.6).run(0.05, { attack: 'truoc' }).run(0.5, { axis: 1, attack: 'sau' }).chung.move.id).toBe('tat');
  });
});

describe('thể lực và bước chân', () => {
  it('đá dồn dập thì cạn dần, đòn chậm lại; đứng thở thì hồi', () => {
    const a = new FighterCore('chung'), b = new FighterCore('hong'), startup = MOVES.tat.startup, slow = [];
    for (let i = 0; i < 20 / DT; i++) { a.x = -2; b.x = 2; const go = a.canAct; a.intend({ ...NO_INTENT, attack: go ? 'tat' : null }, b); if (go) slow.push(a.startup / startup); a.update(DT, b); }
    expect(slow.slice(0, 12).every((k) => k === 1)).toBe(true); // cả chục cú liền tay vẫn nhanh như cú đầu
    expect(slow.at(-1)).toBeGreaterThan(1.2);
    const low = a.gas; for (let i = 0; i < 2.5 / DT; i++) { a.intend(NO_INTENT, b); a.update(DT, b); }
    expect(a.gas).toBeGreaterThan(low + 0.35);
  });
  it('đá một cú rồi nghỉ một nhịp thì không bao giờ thấy chậm', () => {
    const b = bout(3.4);
    for (let i = 0; i < 20; i++) { b.chung.x = -1.7; b.hong.x = 1.7; b.run(1.4, { attack: 'tat' }); expect(b.chung.weary).toBe(0); }
  });
  it('đi, dừng, nối bước đều có đà: vận tốc không nhảy vọt', () => {
    const b = bout(3.6), v = [];
    const go = (s, it) => { for (let i = 0; i < s / DT; i++) { const x = b.chung.x; b.run(DT, i ? { axis: it.axis } : it); v.push((b.chung.x - x) / DT); } };
    go(0.4, { axis: 1 }); go(0.3, {}); go(0.6, { axis: -1, step: -1 });
    for (let i = 1; i < v.length; i++) expect(Math.abs(v[i] - v[i - 1])).toBeLessThan(1); // m/s mỗi 1/120 giây
    expect(Math.max(...v.map(Math.abs))).toBeLessThan(5);
    expect(Math.min(...v.slice(-30).map(Math.abs))).toBeGreaterThan(0.8); // hết bước lùi thì đi lùi tiếp, không khựng
  });
  it('đang nhảy bước mà kéo ngược lại thì đổi hướng ngay, nhịp cũ còn nhớ cũng bỏ', () => {
    for (const d of [1, -1]) {
      const b = bout(3).run(0.1, { step: d, axis: d }), c = b.chung; b.run(DT, { step: d, axis: d }).run(0.12, { axis: -d });
      const x = c.x; b.run(0.1, { axis: -d });
      expect((c.x - x) * d, `${d}`).toBeLessThan(-0.05);
    }
  });
  it('đang đi mà ra đòn hay nhảy bước thì giữ đà, không khựng lại rồi mới lao; vẫn trúng như đứng yên', () => {
    for (const [axis, side] of [[1, 0], [-1, 0], [0, 1]]) for (const it of [...Object.keys(MOVES).map((attack) => ({ attack })), { step: 1 }, { step: -1 }]) {
      const b = bout(2.6).run(0.3, { axis, side }), c = b.chung, v = [[c.va, c.vl]], x = c.x, z = c.z;
      b.run(DT, { axis, side, ...it });
      const now = [((c.x - x) * c.fx + (c.z - z) * c.fz) / DT, ((c.x - x) * c.fz - (c.z - z) * c.fx) / DT];
      for (const k of [0, 1]) expect(Math.abs(now[k] - v[0][k]), `${axis} ${side} ${JSON.stringify(it)} ${k}`).toBeLessThan(1);
    }
    for (const id of ['nhanh', 'nhanh_mat', 'dap', 'tat']) { const b = bout(1.6).run(0.12, { axis: 1 }).run(1, { attack: id }); expect(b.count('hit', 'chung'), id).toBe(1); }
  });

  it('khắc chế: đấm vào chân đang đạp thì không có điểm, còn cú đạp chặn đứng cú đấm và ăn điểm', () => {
    const b = bout(0.95);
    b.run(0.05, {}, { attack: 'dap' }).run(0.5, { attack: 'dam' });
    expect(b.m.current.scores).toEqual({ chung: 0, hong: 2 });
    expect(b.chung.gapTo(b.hong)).toBeGreaterThan(1.5); // bị hất ra xa
  });

  it('khắc chế: đứng thủ mà gặp một đòn lặp mãi thì cùng lắm lọt một cú, từ đó cú nào cũng đỡ được', () => {
    const b = bout(0.95);
    b.run(0.7, { attack: 'dam' }, { block: true });
    for (let i = 0; i < 5; i++) { b.chung.x = b.hong.x - 0.95; b.run(0.7, { attack: 'dam' }, { block: true }); }
    expect(b.m.current.scores.chung).toBe(1);
    expect(b.m.stats.hong.blocked).toBe(5);
  });
});
