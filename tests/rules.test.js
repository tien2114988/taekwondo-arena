import { describe, it, expect } from 'vitest';
import { bout, DT } from './helpers.js';
import { CFG, MOVES, RULES, spanOf } from '../src/combat/config.js';
import { downChance, koChance, hurt } from '../src/combat/scoring.js';
import { outBy, roomTo } from '../src/combat/geometry.js';

const BACK = { step: -1 }, IDS = Object.keys(MOVES).filter((id) => id !== 'day'); // đẩy có test riêng
/** Đặt hai người cách nhau `gap` theo hướng `ang` quanh điểm (x, z). */
function place(b, gap, ang, x = 0, z = 0) {
  const c = Math.cos(ang) * gap / 2, s = Math.sin(ang) * gap / 2;
  Object.assign(b.chung, { x: x - c, z: z - s }); Object.assign(b.hong, { x: x + c, z: z + s });
  b.chung.face(b.hong); b.hong.face(b.chung);
  return b;
}
/** Số ngẫu nhiên định trước, hết thì lặp số cuối. Thứ tự hỏi: ngã? knock-out? */
const dice = (...v) => () => (v.length > 1 ? v.shift() : v[0]);
/** Cự ly mà hai đòn cùng với tới nhau; null = không có. */
const both = (p, q) => { const near = Math.max(MOVES[p].near ?? 0, MOVES[q].near ?? 0) + 0.06, far = Math.min(spanOf(MOVES[p]).far, spanOf(MOVES[q]).far) - 0.06; return near <= far ? (near + far) / 2 : null; };
const order = (b) => b.events.map((e) => e.type).filter((t) => ['kalyeo', 'gamjeom', 'kyesok'].includes(t));

describe('sàn đấu bát giác', () => {
  it('vạch ngoài đúng 8 cạnh, mỗi cạnh cách tâm 4 m', () => {
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4, c = Math.cos(a), s = Math.sin(a);
      expect(outBy(c * 3.99, s * 3.99)).toBeLessThan(0);
      expect(outBy(c * 4.01, s * 4.01)).toBeGreaterThan(0);
      expect(roomTo(0, 0, c, s)).toBeCloseTo(4, 5);
    }
  });
});

describe('di chuyển hai chiều', () => {
  it('đi vòng: giữ nguyên cự ly, luôn quay mặt vào nhau, đi hết một vòng sân không bị phạt', () => {
    const b = place(bout(2.4), 2.4, 0);
    let turned = 0, last = Math.atan2(b.chung.fz, b.chung.fx);
    for (let i = 0; i < 9 / DT; i++) {
      b.m.still = b.m.passive.chung = b.m.passive.hong = 0;
      b.run(DT, { side: 1 }, { side: -1 });
      const a = Math.atan2(b.chung.fz, b.chung.fx); turned += Math.atan2(Math.sin(a - last), Math.cos(a - last)); last = a;
    }
    expect(Math.abs(turned)).toBeGreaterThan(Math.PI * 2);
    expect(b.chung.gapTo(b.hong)).toBeGreaterThan(2.2);
    expect(b.chung.gapTo(b.hong)).toBeLessThan(2.8);
    expect(b.chung.fx * b.hong.fx + b.chung.fz * b.hong.fz).toBeCloseTo(-1, 3);
    expect(b.count('gamjeom')).toBe(0);
  });
  it('mọi đòn đều trúng trong tầm và hụt ngoài tầm, theo cả 8 hướng, cho cả hai bên', () => {
    for (const id of IDS) for (let i = 0; i < 8; i++) for (const side of ['chung', 'hong']) {
      const go = (gap) => { const b = place(bout(1.6), gap, (i * Math.PI) / 4 + 0.2); return b.run(1.4, side === 'chung' ? { attack: id } : {}, side === 'hong' ? { attack: id } : {}).events.filter((e) => (e.type === 'hit' && e.side === side) || (e.type === 'jam' && e.side !== side)).length; };
      const r = spanOf(MOVES[id]).far;
      expect(go(r - 0.06), `${id} ${i} ${side} trong tầm`).toBe(1);
      expect(go(CFG.minGap + 0.02), `${id} ${i} ${side} sát người`).toBe(1);
      expect(go(r + 0.12), `${id} ${i} ${side} ngoài tầm`).toBe(0);
    }
  });
});

describe('hai người cùng đá', () => {
  it('đá cùng lúc bằng mọi đòn: cả hai cùng trúng, cùng có điểm', () => {
    for (const id of IDS) {
      const b = bout(both(id, id)).run(1.3, { attack: id }, { attack: id });
      expect([b.count('hit', 'chung'), b.count('hit', 'hong')], id).toEqual([1, 1]);
    }
  });
  it('người này trúng trước thì cú đá đang tung của người kia vẫn đi tiếp', () => {
    const b = bout(1.5).run(0.1, { attack: 'nhanh' }).run(1.2, {}, { attack: 'nhanh' });
    expect([b.count('hit', 'chung'), b.count('hit', 'hong')]).toEqual([1, 1]);
    expect(b.count('both')).toBe(1);
  });
  it('mọi cặp đòn đá: tung cùng lúc thì không bên nào mất đòn, trừ khi bị đạp chặn hoặc bị đá ngã', () => {
    const stop = (m) => /^dap/.test(m.id) || (m.spin && m.zone === 'head');
    const kicks = IDS.filter((id) => !/^(dam|ap)/.test(id)); // đấm và tạt áp sát thì hụt được: đối thủ vừa đá vừa nhảy lùi
    for (const p of kicks) for (const q of kicks) {
      if (!both(p, q)) continue; // một đòn gần, một đòn xa: không bao giờ cùng trúng
      const b = bout(both(p, q)).run(1.5, { attack: p }, { attack: q }), n = ['chung', 'hong'].map((x) => b.count('hit', x) + b.count('whiff', x) + b.count('jam', x === 'chung' ? 'hong' : 'chung')), P = MOVES[p], Q = MOVES[q];
      const [fast, slow] = P.startup <= Q.startup ? [P, Q] : [Q, P];
      if (!(stop(fast) || stop(slow)) || fast.startup === slow.startup) expect(n, `${p} – ${q}`).toEqual([1, 1]);
    }
  });
  /** CHUNG đạp, HONG đá `q`; `late` > 0 là HONG ra sau. `roll` là số ngẫu nhiên của trọng tài. */
  const meet = (p, q, late, roll = 0.5, hong = {}) => {
    const b = bout(1.42), a = { attack: p }, k = { ...hong, attack: q }; b.combat.rng = () => roll;
    b.run(Math.abs(late) || DT, late < 0 ? {} : a, late > 0 ? {} : k).run(1.2, late < 0 ? a : {}, late > 0 ? k : {});
    return { pts: ['chung', 'hong'].map((s) => b.events.filter((e) => e.type === 'hit' && e.side === s).reduce((n, e) => n + e.points, 0)), low: b.m.current.gamjeom.chung };
  };
  it('đạp gặp vòng cầu chân trước thì không có điểm, còn vòng cầu thì có', () => {
    for (const p of ['dap', 'dap_sau']) for (const q of ['nhanh', 'nhanh_mat']) for (const late of [-0.1, 0, 0.1]) {
      const { pts, low } = meet(p, q, late);
      expect([pts[0], pts[1] > 0, low], `${p} – ${q} ${late}`).toEqual([0, true, 0]);
    }
  });
  it('đạp gặp chân sau thì cả hai bên đều có cửa ăn điểm', () => {
    for (const p of ['dap', 'dap_sau']) for (const q of ['tat', 'tat_mat']) for (const late of [0, 0.1]) {
      expect([meet(p, q, late, 0.45).pts[1] > 0, meet(p, q, late, 0.999).pts[0]], `${p} – ${q} ${late}`).toEqual([true, 2]);
    }
  });
  it('đạp vào người đang đá chân sau thì có khi trúng dưới thắt lưng: gam-jeom; chân trước thì không', () => {
    for (const late of [-0.1, 0, 0.1]) expect([meet('dap', 'tat', late, 0.1).low, meet('dap', 'nhanh', late, 0.1).low], late).toEqual([1, 0]);
  });
  it('đạp đã gần chạm mà họ mới nhấc chân thì vẫn chặn được', () => {
    expect(meet('dap', 'tat', 0.28).pts).toEqual([2, 0]);
  });
  it('đạp chậm hơn chân trước nhiều, gần bằng chân sau', () => {
    expect(MOVES.dap.startup / MOVES.nhanh.startup).toBeGreaterThan(1.3);
    for (const id of ['dap', 'dap_sau']) { const k = MOVES[id].startup / MOVES.tat.startup; expect(k > 1 && k < 1.15, id).toBe(true); }
  });
  /** CHUNG ra `id` `n` lần cách nhau 1 giây, mỗi lần HONG đứng ngoài tầm. */
  const again = (id, n, gap = 1) => { const b = bout(3.4); for (let i = 0; i < n; i++) { b.run(gap, { attack: id }); b.chung.x = -1.7; b.hong.x = 1.7; } return b; };
  it('lặp một nút tới lần thứ ba là lặp bài; đổi đòn, nghỉ lâu, hoặc nối liên hoàn thì không', () => {
    const stale = (b, id) => b.run(DT, { attack: id }).chung.stale;
    expect([stale(again('tat', 1), 'tat'), stale(again('tat', 2), 'tat'), stale(again('tat', 2), 'tat_mat'), stale(again('tat', 2), 'nhanh'), stale(again('tat', 2, 2.5), 'tat')]).toEqual([false, true, true, false, false]);
    const b = bout(1.8).run(0.3, { attack: 'tat' }).run(0.4, { attack: 'sau' });
    expect([b.chung.linked, b.chung.stale]).toEqual([true, false]);
  });
  it('lặp bài không làm đòn chậm đi', () => {
    const t = (n) => { const b = again('tat', n).run(DT, { attack: 'tat' }); return [b.chung.startup, b.chung.recovery]; };
    expect(t(2)).toEqual(t(0));
  });
  it('lặp bài mà bị đón đúng đòn khắc chế thì trượt chắc', () => {
    const go = (n) => { const b = again('tat', n); b.combat.rng = () => 0.9; b.chung.x = -0.75; b.hong.x = 0.75; b.run(0.06, { attack: 'tat' }).run(1.2, {}, { attack: 'tuyt' }); return b.m.current.scores; };
    expect([go(0).chung, go(2).chung, go(2).hong]).toEqual([2, 0, 4]);
  });
  it('đấm đón cắt được cú nối liên hoàn và cú lặp bài, còn cú đá đơn thì không; đang áp vào thì cú nối dư chân', () => {
    const punch = (set) => { const b = bout(1.2).run(0.1, { attack: 'tat' }); Object.assign(b.chung, set); return b.chung.receiveHit(MOVES.dam, { fx: 1, fz: 0, counter: true, linked: false }); };
    expect([punch({}), punch({ linked: true }), punch({ streak: 2 })]).toEqual(['trade', 'hit', 'hit']);
    const b = bout(1.2), slip = (linked, step) => { b.chung.linked = linked; b.hong.state = step; return b.combat.slipChance(b.chung, b.hong, MOVES.tat); };
    expect([slip(true, 'step'), slip(false, 'step'), slip(true, 'idle')]).toEqual([CFG.stepIn, 0, 0]);
  });
  /** HONG tung cú xoay, CHUNG đạp chặn; `roll` là số ngẫu nhiên của trọng tài. */
  const trip = (id, roll, wait = 0.1) => { const near = id !== 'xoay', b = bout(near ? 1.5 : 1.8); b.combat.rng = () => roll; return b.run(wait, {}, { attack: id }).run(1.5, { attack: near ? 'dap' : 'dap_sau' }); };
  it('đạp trúng người đang tuýt / lái thì dễ ngã, đang xoay 360 thì hiếm; không ngã thì cú xoay vẫn bị chặn đứng', () => {
    for (const [id, roll, falls] of [['tuyt', 0.55, 1], ['lai', 0.55, 1], ['tuyt', 0.65, 0], ['xoay', 0.55, 0], ['xoay', 0.04, 1]]) {
      const b = trip(id, roll);
      expect([b.count('hit', 'chung'), b.count('hit', 'hong'), b.m.current.gamjeom.hong], `${id} ${roll}`).toEqual([1, 0, falls]);
    }
  });
  it('đạp bình thường thì gần như không bao giờ ngã, ngấm bao nhiêu cú cũng vậy', () => {
    const m = bout().m; m.round = 3; m.current.time = 0;
    for (let i = 0; i < 20; i++) hurt(m, 'hong', MOVES.dap);
    expect(downChance(m, 'hong', MOVES.dap)).toBeLessThan(0.005);
    for (const id in MOVES) if (id !== 'dap' && id !== 'dap_sau') for (let i = 0; i < 20; i++) hurt(m, 'hong', MOVES[id]);
    for (const id in MOVES) expect(downChance(m, 'hong', MOVES[id])).toBeLessThanOrEqual(RULES.downMax);
  });
  it('đang xoay mà bị đạp trúng: ngã, bị gam-jeom, không đếm; đạp vào lưng thì không có điểm đá', () => {
    const b = trip('tuyt', 0.5);
    expect(b.m.current.gamjeom.hong).toBe(1);
    expect(b.m.current.scores.chung).toBe(1); // chỉ có điểm lỗi ngã
    expect(b.combat.count).toBeNull();
  });
});

describe('đá vào thân: cả bàn chân phải nằm trên giáp mới có điểm', () => {
  const pts = (b) => [b.count('hit', 'chung'), b.m.current.scores.chung];
  it('đúng cự ly thì luôn có điểm, không phụ thuộc số ngẫu nhiên', () => {
    for (const id of IDS.filter((x) => MOVES[x].zone === 'body')) for (const roll of [0, 0.5, 0.99]) {
      const b = bout(/^(dam|ap)/.test(id) ? 0.95 : both(id, id)); b.combat.rng = () => roll;
      expect(b.run(1.3, { attack: id }).m.current.scores.chung, id).toBeGreaterThan(0);
    }
  });
  it('quá gần thì chân chưa duỗi, quá xa thì chỉ sượt', () => {
    const b = bout(0.85).run(1, { attack: 'tat' });
    expect([...pts(b), b.count('jam', 'hong')]).toEqual([0, 0, 1]);
    expect(pts(bout(MOVES.tat.far + 0.03).run(1, { attack: 'tat' }))).toEqual([1, 0]);
  });
  it('đối thủ đi vòng thì cú đá lệch sang bên', () => {
    const b = bout(1.6), foot = b.chung; foot.start('tat', 0, b.hong);
    const at = (z) => b.combat.off(b.chung, { x: 0.26, z }, { x: 0, z: 0 });
    expect([at(0), at(0.1), at(0.15), at(-0.15)]).toEqual([null, null, 'graze', 'graze']);
  });
  it('lách sang bên ngay lúc họ ra đòn thì cú đá sau, cú đạp hụt hẳn; lách trễ vẫn dính', () => {
    for (const id of ['tat', 'dap']) expect(bout(1.4).run(1, { side: 1 }, { attack: id }).count('hit', 'hong')).toBe(0);
    expect(bout(1.6).run(0.2, {}, { attack: 'tat' }).run(0.8, { side: 1 }).events.find((e) => e.type === 'hit' && e.side === 'hong')?.points).toBe(2);
  });
  it('đá mặt: chạm là có điểm, kể cả chạm mép', () => expect(pts(bout(MOVES.tat_mat.far - 0.02).run(1.2, { attack: 'tat_mat' }))).toEqual([1, 3]));
});

describe('trọng tài dừng trận', () => {
  it('lùi chân chạm qua vạch → Kal-yeo, dừng giờ, gam-jeom, về vị trí, Kye-sok', () => {
    const b = bout(1.6);
    b.chung.x = -3.2; b.hong.x = -1.4;
    b.run(0.3, BACK);
    expect(order(b)).toEqual(['kalyeo']);
    expect(b.m.current.scores.hong).toBe(0); // chưa ra hiệu phạt thì bảng điểm chưa đổi
    const t = b.m.current.time;
    b.run(1);
    expect(b.m.current).toMatchObject({ gamjeom: { chung: 1, hong: 0 }, scores: { chung: 0, hong: 1 }, time: t, running: false });
    b.run(3);
    expect(order(b)).toEqual(['kalyeo', 'gamjeom', 'kyesok']);
    expect(b.m.current.running).toBe(true);
    expect(b.m.current.time).toBeLessThan(t);
    expect(b.chung.outside).toBe(false);
  });
  it('phạt ra vạch xong thì đấu tiếp gần chỗ cũ: cách tâm đúng 1 m trong vạch, không về giữa sân', () => {
    const b = bout(1.6);
    b.chung.x = -3.2; b.hong.x = -1.4;
    b.run(0.3, BACK).run(4);
    expect(b.events.find((e) => e.type === 'gamjeom').foul).toBe('line');
    expect(b.m.current.running).toBe(true);
    expect((b.chung.x + b.hong.x) / 2).toBeLessThan(-1);
    expect(b.chung.outside || b.hong.outside).toBe(false);
  });
  it('kiệt sức mà đá xoay hụt thì mất đà ngã và bị gam-jeom; còn sức thì không', () => {
    const go = (gas) => { const b = bout(3.4); b.combat.rng = () => 0; b.chung.gas = gas; return b.run(1.5, { attack: 'lai' }).run(1.5); };
    const tired = go(0), fresh = go(1);
    expect(tired.events.find((e) => e.type === 'gamjeom')).toMatchObject({ side: 'chung', foul: 'fall' });
    expect(fresh.count('gamjeom')).toBe(0);
  });
  it('đi vòng ra khỏi vạch bên hông cũng bị phạt', () => {
    const b = place(bout(1.6), 1.6, 0, 0, -3.8).run(0.4, { side: 1 }).run(1);
    expect(b.m.current.gamjeom.chung).toBe(1);
  });
  it('bị đá văng ra vạch vẫn bị phạt; đang dừng trận thì bấm đòn không có tác dụng', () => {
    const b = bout(1.4);
    b.hong.x = 3.5; b.chung.x = 2.1;
    b.run(1, { attack: 'tat' }).run(0.5, { attack: 'tat' }).run(0.5);
    expect(b.m.current.gamjeom.hong).toBe(1);
    expect(b.count('hit', 'chung')).toBe(1);
  });
  it('10 giây cuối hiệp: ra vạch cho đối thủ 2 điểm', () => {
    const b = bout(1.6);
    b.m.current.time = 8;
    b.chung.x = -3.2; b.hong.x = -1.4;
    b.run(0.3, BACK).run(1);
    expect(b.m.current.scores.hong).toBe(2);
  });
  it('gam-jeom thứ 5 trong hiệp → thua hiệp sau khi trọng tài ra hiệu', () => {
    const b = bout(1.6);
    b.m.current.gamjeom.chung = 4;
    b.chung.x = -3.2; b.hong.x = -1.4;
    b.run(0.3, BACK).run(3);
    expect(b.m.rounds[0]).toMatchObject({ winner: 'hong', reason: 'Chung bị 5 gam-jeom' });
  });
  it('xoay 360 trúng mặt → ngã, dừng giờ, đếm tới 8, không gam-jeom', () => {
    const b = bout(1.9); b.combat.rng = dice(0);
    const t = b.run(0.85, { attack: 'xoay_mat' }).m.current.time;
    b.run(2.5);
    expect(b.combat.count.n).toBeGreaterThan(5);
    expect(b.m.current.time).toBe(t);
    b.run(3);
    expect(b.count('kyesok')).toBe(1);
    expect(b.m.current.gamjeom.hong).toBe(0);
  });
  it('bị đếm lần 1, 2 trong trận thì luôn đứng dậy được; từ lần 3 thì đếm hoặc knock-out tuỳ số ngẫu nhiên', () => {
    const go = (downs, roll, score = 0) => { const b = bout(1.9); b.m.downs.hong = downs; b.m.current.scores.chung = score; b.combat.rng = dice(0, roll); return b.run(0.85, { attack: 'xoay_mat' }); };
    for (const n of [0, 1]) { const b = go(n, 0); expect(b.m.ko).toBeNull(); expect(b.combat.count).not.toBeNull(); expect(b.m.downs.hong).toBe(n + 1); }
    for (const n of [2, 3]) {
      const count = go(n, 0.9).run(6); expect(count.m.phase).toBe('fight'); expect(count.hong.state).not.toBe('down');
      const b = go(n, 0.1);
      expect(b.m).toMatchObject({ phase: 'over', winner: 'chung', ko: 'hong', winReason: 'Knock-out' });
      expect(b.m.rounds).toHaveLength(1);
      b.run(12);
      expect([b.hong.state, b.count('ko'), b.count('round'), b.m.rounds.length]).toEqual(['down', 1, 0, 1]); // nằm luôn, không tính thêm hiệp nào
      expect(b.chung.gapTo(b.hong)).toBeGreaterThan(1.8);
    }
    // cú làm chênh 15 điểm: hiệp đã xong thì không đếm, nhưng vẫn có thể knock-out
    expect(go(2, 0.9, 12).m).toMatchObject({ phase: 'rest', ko: null });
    expect(go(2, 0.1, 12).m).toMatchObject({ phase: 'over', ko: 'hong' });
    const next = go(2, 0.1); next.combat.reset({ chung: next.chung, hong: next.hong }); expect([next.hong.state, next.hong.out, next.m.downs.hong]).toEqual(['idle', false, 0]);
  });
  it('số lần đếm tính riêng từng người, cộng dồn cả trận; đòn đã ngấm thì nghỉ giữa hiệp hồi một nửa', () => {
    const b = bout(1.9); b.m.downs.chung = 5; b.combat.rng = dice(0);
    expect(b.run(0.85, { attack: 'xoay_mat' }).m.ko).toBeNull();
    const c = bout(1.5); c.m.downs.hong = 2; c.m.hurt.hong = { kick_body: 5 }; c.combat.endRound();
    expect([c.m.downs.hong, c.m.hurt.hong.kick_body]).toEqual([2, 2]);
  });
  it('đòn nào cũng có thể làm ngã: đòn điểm cao dễ ngã hơn, trúng nhiều cú cùng loại và càng về cuối trận càng dễ', () => {
    const m = bout().m, p = (id) => downChance(m, 'hong', MOVES[id]), ko = (id) => koChance(m, 'hong', MOVES[id]);
    expect(p('tat')).toBeLessThan(p('tuyt')); expect(p('tat_mat')).toBeLessThan(p('lai'));
    const first = p('tat'), spin = p('lai');
    for (let i = 0; i < 8; i++) hurt(m, 'hong', MOVES.tat);
    expect(p('tat')).toBeGreaterThan(first * 4); // cú thứ 9
    expect([p('lai'), downChance(m, 'chung', MOVES.tat)]).toEqual([spin, first]); // loại khác, người khác thì không dính
    for (let i = 0; i < 3; i++) hurt(m, 'hong', MOVES.lai);
    expect(p('lai')).toBeGreaterThan(spin * 1.5); // cú lái thứ 4
    const early = p('tat'); m.round = 3; m.current.time = 0;
    expect(p('tat') / early).toBeCloseTo(RULES.fatigue[1] / RULES.fatigue[0], 5);
    expect(ko('lai')).toBe(0);
    m.downs.hong = 2;
    expect(ko('dam')).toBeGreaterThan(0); expect(ko('lai')).toBeGreaterThan(ko('tat'));
    const b = bout(1.5); b.combat.rng = dice(0); // vòng cầu thường cũng làm ngã được
    expect(b.run(0.6, { attack: 'tat' }).hong.state).toBe('down'); expect(b.combat.count).not.toBeNull();
  });
  it('đòn sượt không làm ngã, bị đỡ thì không ngấm', () => {
    const b = bout(1.6); b.combat.rng = dice(0);
    b.run(0.6, { attack: 'tat' }, { block: true });
    expect([b.count('block'), b.hong.state === 'down', b.m.hurt.hong]).toEqual([1, false, {}]);
  });
  it('lái mặt, 360 mặt trúng thì có lúc ngã, có lúc chỉ choáng; vẫn 6 điểm', () => {
    for (const id of ['lai', 'xoay_mat']) for (const [roll, state] of [[0, 'down'], [0.95, 'hit']]) {
      const b = bout(both(id, id)); b.combat.rng = dice(roll);
      while (!b.count('hit') && b.time < 2) b.run(DT, b.time ? {} : { attack: id });
      expect([b.m.current.scores.chung, b.hong.state, !!b.combat.count], id).toEqual([6, state, state === 'down']);
    }
  });
});

describe('né tránh trận đấu', () => {
  const steps = (b, n) => { for (let i = 0; i < n; i++) b.run(0.3, BACK); return b; };
  it('lùi 2 nhịp thì chưa, nhịp thứ 3 không ra đòn → gam-jeom', () => {
    expect(steps(bout(1.6, 1.8), 2).count('kalyeo')).toBe(0);
    const b = steps(bout(1.6, 1.8), 3).run(1);
    expect(b.m.current.gamjeom.chung).toBe(1);
  });
  it('lùi 2 nhịp, đá, rồi lùi tiếp thì không bị phạt', () => {
    const b = steps(bout(1.6, 2.2), 2).run(0.9, { attack: 'nhanh' });
    expect(steps(b, 1).count('kalyeo')).toBe(0);
  });
  it('đi bộ lùi mãi cũng tính', () => {
    const b = bout(1.6, 2).run(2.8, { axis: -1 }, { axis: -1 }).run(1);
    expect(b.count('gamjeom', 'chung')).toBe(1);
  });
  it('nhấc chân doạ 4 lần liền → gam-jeom; có đá thật xen vào thì không', () => {
    const feint = (b) => b.run(0.05, { attack: 'tat' }).run(0.15, { block: true });
    let b = bout(2.4); for (let i = 0; i < 4; i++) feint(b);
    expect(b.run(1).m.current.gamjeom.chung).toBe(1);
    b = bout(2.4); feint(b); feint(b); feint(b); b.run(1, { attack: 'nhanh' }); feint(b);
    expect(b.count('kalyeo')).toBe(0);
  });
  it('cả hai đứng im: Gong-gyeok sau 3 giây, đủ 5 giây thì dừng trận phạt cả hai', () => {
    const b = bout(2.4).run(3.05);
    expect(b.count('gonggyeok')).toBe(1);
    b.run(4);
    expect(b.m.current.gamjeom).toEqual({ chung: 1, hong: 1 });
  });
});

describe('luật 5 giây', () => {
  it('5 giây không ra đòn thì bị trừ điểm dù đối thủ vẫn đánh; ra đòn thì đếm lại', () => {
    const go = (hongIt) => { const b = bout(2.4); for (let i = 0; i < 11; i++) { b.m.current.time = 60; b.run(0.5, i % 4 ? {} : { attack: 'nhanh' }, hongIt(i)); if (b.count('kalyeo')) break; } return b.run(1); };
    const lazy = go(() => ({ block: true }));
    expect(lazy.m.current.gamjeom).toEqual({ chung: 0, hong: 1 });
    expect(lazy.events.find((e) => e.type === 'gamjeom').side).toBe('hong');
    expect(go((i) => (i % 4 === 2 ? { attack: 'nhanh' } : { block: true })).m.current.gamjeom.hong).toBe(0);
  });
  it('đẩy không tính là ra đòn', () => {
    const b = bout(0.9).run(0.4, { attack: 'day' });
    expect(b.m.passive.chung).toBeGreaterThan(0.35);
  });
});

describe('lỗi khi đẩy', () => {
  it('đẩy đối thủ ra vạch → người đẩy bị phạt', () => {
    const b = bout(0.9); b.hong.x = 3.4; b.chung.x = 2.5;
    b.run(0.6, { attack: 'day' }).run(1);
    expect(b.m.current.gamjeom).toEqual({ chung: 1, hong: 0 });
  });
  it('đẩy lúc đối thủ đang đá → người đẩy bị phạt', () => {
    const b = bout(0.9).run(0.02, {}, { attack: 'tat' }).run(0.3, { attack: 'day' }).run(1.2);
    expect(b.m.current.gamjeom).toEqual({ chung: 1, hong: 0 });
  });
  it('đẩy hai lần liền → bị phạt', () => {
    const b = bout(0.9).run(0.8, { attack: 'day' }); b.hong.x = b.chung.x + 0.9; b.hong.z = b.chung.z;
    b.run(0.4, { attack: 'day' }).run(1.2);
    expect(b.m.current.gamjeom.chung).toBe(1);
  });
  it('10 giây cuối: lỗi đẩy chỉ cho đối thủ 1 điểm, khác với lỗi ra vạch', () => {
    const b = bout(0.9).run(0.02, {}, { attack: 'tat' }); b.m.current.time = 8;
    b.run(0.3, { attack: 'day' }).run(1.2);
    expect(b.m.current.scores.hong).toBe(1);
  });
});
