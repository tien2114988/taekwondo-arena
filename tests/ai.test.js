import { describe, it, expect } from 'vitest';
import { AIController, AI_PRESETS, presetFor } from '../src/ai/aiController.js';
import { Training, FIRST, LESSONS, FREE } from '../src/ai/training.js';
import { bout, DT } from './helpers.js';
import { CFG } from '../src/combat/config.js';
import { NO_INTENT } from '../src/fighters/fighterCore.js';

/** rng cố định để kết quả lặp lại được */
const seeded = (s) => () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);

function fight(dA, dB, seconds, seed) {
  const b = bout(2.4), r = seeded(seed);
  const A = new AIController(b.chung, dA, r), B = new AIController(b.hong, dB, r);
  b.combat.rng = r;
  b.m.gap = 0; // chênh 15 điểm mà dừng hiệp thì điểm về 0, không so được
  for (let i = 0; i < seconds / DT; i++) {
    b.combat.update(DT, { chung: A.update(DT, b.hong), hong: B.update(DT, b.chung) });
    if (b.m.phase !== 'fight') b.m.phase = 'fight', b.m.current.time = 90;
  }
  return b;
}

describe('AI', () => {
  it('Khó thắng Dễ rõ rệt qua nhiều trận', () => {
    let hard = 0, easy = 0;
    for (let s = 1; s <= 8; s++) { const b = fight('hard', 'easy', 60, s); hard += b.m.current.scores.chung; easy += b.m.current.scores.hong; }
    expect(hard).toBeGreaterThan(easy * 1.5);
  });

  it('mức máy theo điểm: đúng ở từng bậc, càng nhiều điểm càng nhanh, bậc cao nhất hơn Khó', () => {
    for (const [p, d] of [[500, 'easy'], [800, 'easy'], [1150, 'normal'], [1600, 'hard'], [2000, 'elite'], [2400, 'master'], [2700, 'master']]) expect(presetFor(p).react, d).toBeCloseTo(AI_PRESETS[d].react);
    for (let p = 850; p <= 2400; p += 50) expect(presetFor(p).react).toBeLessThan(presetFor(p - 50).react);
    let top = 0, hard = 0;
    for (let s = 1; s <= 36; s++) { const b = fight(presetFor(2000), 'hard', 60, s * 7919); top += b.m.current.scores.chung; hard += b.m.current.scores.hong; }
    expect(top).toBeGreaterThan(hard);
  });

  it('mức Khó có né, phản đòn, đá liên hoàn; không tự bước ra sàn hay thụ động', () => {
    let dodges = 0, counters = 0, combo = 0, gj = 0;
    for (let s = 1; s <= 6; s++) {
      const b = fight('hard', 'hard', 60, s * 7), st = b.m.stats;
      dodges += st.chung.dodges + st.hong.dodges; counters += st.chung.counters + st.hong.counters;
      combo = Math.max(combo, st.chung.maxCombo, st.hong.maxCombo); gj += b.count('gamjeom');
    }
    expect(dodges).toBeGreaterThan(5);
    expect(counters).toBeGreaterThan(5);
    expect(combo).toBeGreaterThan(1);
    expect(gj).toBeLessThan(9); // vài lần bị dồn ra vạch hoặc bị đá cắt ngã trong 6 phút là bình thường (trung bình 0,7 lần mỗi phút)
  });

  it('không phản ứng trước khi hết độ trễ phản xạ', () => {
    const b = bout(1.6), ai = new AIController(b.hong, 'hard', () => 0); // luôn chọn né
    ai.nextThink = 99;
    let reacted = null;
    for (let i = 0; i < 60 && reacted === null; i++) {
      const it = ai.update(DT, b.chung);
      if (it.step || it.block) reacted = i * DT;
      b.combat.update(DT, { chung: { ...NO_INTENT, attack: i ? null : 'xoay' }, hong: it });
    }
    expect(reacted).toBeGreaterThanOrEqual(ai.cfg.react);
  });

  it('đứng yên không đánh thì AI vẫn tấn công ở mọi mức', () => {
    for (const d of ['easy', 'normal', 'hard']) {
      const b = bout(2.4), ai = new AIController(b.hong, d, seeded(3));
      for (let i = 0; i < 20 / DT; i++) b.combat.update(DT, { chung: NO_INTENT, hong: ai.update(DT, b.chung) });
      expect(b.count('hit', 'hong'), d).toBeGreaterThan(1);
    }
  });
});

describe('Tập luyện', () => {
  /** Học viên: lùi `lead` giây trước khi chân chạm, rồi bấm đúng nút gợi ý sau `lag` giây. */
  function student(i, lead = 0.1, lag = 0, list = LESSONS, cues = []) {
    const b = bout(2.4), done = [];
    const hud = new Proxy({}, { get: (_, k) => (k === 'lesson' ? (x) => { if (x.cue) cues.push(x.cue); } : () => {}) });
    const t = new Training({ hud, onDone: (n) => done.push(n) });
    b.combat.training = b.chung.auto = true;
    b.combat.onEvent = (e) => t.onEvent(e);
    t.start(i, b.hong, list);
    const L = list[i];
    let stepped = -1, wait = 0, twice = -1;
    for (let k = 0; k < 90 / DT && !done.length; k++) {
      const me = { ...NO_INTENT }, h = b.hong, c = b.chung, gap = c.gapTo(h);
      wait -= DT;
      const btn = L.btn?.call ? L.btn(t.ok) : L.btn, head = !!L.head?.(t.ok);
      if (h.phase === 'startup' && h.startup - h.t < (L.gap === 1.6 ? Math.max(lead, 0.2) : lead) && stepped !== h.attackNo) { stepped = h.attackNo; me.step = L.close ? 1 : -1; twice = L.gap === 1.6 ? k + 4 : -1; }
      else if (k === twice) me.step = -1; // đòn xa: kéo liền cái thứ hai
      else if (L.kicks.length) { if (t.dodged >= L.kicks.length && t.window > 0 && t.window <= 1.2 - lag && c.canAct) { me.attack = btn; me.head = head; me.axis = L.fwd && !L.close ? 1 : 0; } }
      else if (L.leo) { // cú đầu vào bụng, chân đang vung thì giữ LÊN bấm một lần
        if (c.canAct && h.canBeHit && wait <= 0) { if (gap > 1.45) me.axis = 1; else { me.attack = 'truoc'; wait = 1; } }
        else if (t.up && !c.queued && c.t > 0.1 + lag / 2) { me.attack = 'sau'; me.head = true; }
      }
      else if (L.why) { if (c.canAct && wait <= 0) { me.step = 1; wait = 0.6; } if (t.pushed && c.state === 'attack' && c.move.id === 'day') me.attack = 'truoc'; } // chạm TỚI vào sát, chạm nữa để đẩy, rồi đá nối
      else if (c.canAct && h.canBeHit && wait <= 0) {
        if (L.btn?.call && gap > CFG.clinch) { me.step = 1; wait = 0.6; }
        else if (gap > 1.6 + (L.fwd ? 0.6 : 0)) me.axis = 1;
        else me.attack = btn, me.head = head, me.axis = L.fwd ? 1 : 0;
        if (me.attack) wait = 0.35;
      }
      b.combat.update(DT, { chung: me, hong: t.update(DT, c) });
    }
    return done;
  }
  LESSONS.forEach((L, i) => it(`bài ${i + 1} (${L.title}) hoàn thành được`, () => expect(student(i)).toEqual([i])));
  FIRST.forEach((L, i) => it(`dẫn người mới, bước ${i + 1} (${L.title}) hoàn thành được`, () => expect(student(i, 0.1, 0, FIRST)).toEqual([i])));
  it('đối thủ vung chân thì có chữ nhắc lùi hoặc áp vào', () => {
    LESSONS.forEach((L, i) => { if (L.kicks.length) { const cues = []; student(i, 0.1, 0, LESSONS, cues); expect(cues, L.title).toContain(L.close ? 'ÁP VÀO!' : 'LÙI!'); } });
  });
  it('đá bao: bao đứng yên một chỗ, đếm cú trúng và liên hoàn, không bao giờ tự kết thúc', () => {
    const b = bout(1.4), done = [], spot = [b.hong.x, b.hong.z];
    let show = {};
    const t = new Training({ hud: new Proxy({}, { get: (_, k) => (k === 'lesson' ? (x) => { show = x; } : () => {}) }), onDone: (i) => done.push(i) });
    b.combat.training = b.chung.auto = true;
    b.combat.rng = () => 0; // xui nhất: cú nào cũng làm ngã
    b.combat.onEvent = (e) => t.onEvent(e);
    t.start(FREE, b.hong);
    const beat = Math.round(2 / DT), second = Math.round(0.15 / DT);
    for (let k = 0; k < beat * 10; k++) { // mỗi 2 giây một lượt: chân trước, chân sau
      const me = { ...NO_INTENT, attack: { 0: 'truoc', [second]: 'sau' }[k % beat] || null };
      b.combat.update(DT, { chung: me, hong: t.update(DT, b.chung) });
    }
    expect(t.hits).toBe(20);
    expect(t.best).toBe(2);
    expect(show.text).toContain(`${t.hits} cú trúng`);
    t.update(DT, b.chung);
    expect([b.hong.x, b.hong.z, b.hong.state]).toEqual([...spot, 'idle']);
    expect(done).toEqual([]);
  });

  it('đá kẹp leo: chỉ tính khi bụng rồi mặt nối liền, và nói đúng chỗ sai', () => {
    const play = (presses, open = 'truoc') => { // [[giây, nhắm mặt], …] tính từ lúc ra cú đầu
      const b = bout(1.5), said = [];
      const hud = new Proxy({}, { get: (_, k) => (k === 'toast' ? (x) => said.push(x) : () => {}) });
      const t = new Training({ hud, onDone: () => {} });
      b.combat.training = b.chung.auto = true;
      b.combat.onEvent = (e) => t.onEvent(e);
      t.start(LESSONS.findIndex((L) => L.leo), b.hong);
      for (let k = 0, left = [...presses]; k < 2 / DT; k++) {
        const p = left[0]?.[0] <= k * DT + 1e-9 ? left.shift() : null;
        b.combat.update(DT, { chung: p ? { ...NO_INTENT, attack: p[0] ? 'sau' : open, head: p[1] } : { ...NO_INTENT }, hong: t.update(DT, b.chung) });
      }
      return [t.ok, said[0]];
    };
    expect(play([[0, false], [0.15, true]])).toEqual([1, undefined]);
    expect(play([[0, false], [0.15, true], [0.6, true]])).toEqual([1, undefined]); // thêm cú thứ ba
    expect(play([[0, false], [0.15, false]])).toEqual([0, expect.stringContaining('phải lên mặt')]);
    expect(play([[0, false], [0.1, true], [0.2, true]])).toEqual([0, expect.stringContaining('Bấm dồn')]);
    expect(play([[0, false]])).toEqual([0, expect.stringContaining('Chưa nối kịp')]);
    expect(play([[0, false], [0.5, true]])).toEqual([0, expect.stringContaining('Chưa nối kịp')]);
    for (const open of ['truoc', 'sau']) expect(play([[0, open === 'truoc'], [0.15, true]], open)).toEqual([0, expect.stringContaining('chân trước vào bụng')]);
  });
  it('bài 2: lùi sớm quá nên đá trả không tới thì báo đúng là lùi sớm, không báo chậm', () => {
    const b = bout(1.6), said = [];
    const t = new Training({ hud: new Proxy({}, { get: (_, k) => (k === 'toast' ? (x) => said.push(x) : () => {}) }), onDone: () => {} });
    b.combat.training = b.chung.auto = true;
    b.combat.onEvent = (e) => t.onEvent(e);
    t.start(1, b.hong);
    for (let k = 0; k < 4 / DT && !said.length; k++) {
      const h = b.hong, me = { ...NO_INTENT }, left = h.startup - h.t;
      if (h.phase === 'startup' && [0.4, 0.3].some((a) => left <= a && left + DT > a)) me.step = -1;
      if (h.state === 'attack' && !t.dodged) me.axis = -1; // lùi xong còn đi lùi tiếp nên ra khỏi tầm đá trả
      if (t.dodged && b.chung.canAct) { me.attack = 'sau'; me.head = true; }
      b.combat.update(DT, { chung: me, hong: t.update(DT, b.chung) });
    }
    expect(said[0]).toContain('Lùi sớm');
  });
  LESSONS.forEach((L, i) => it(`bài ${i + 1} làm được với phản xạ người thường (0,25 giây, né không hoàn hảo)`, () => expect(student(i, 0.2, 0.25)).toEqual([i])));

  it.each([['đấm', 'dam', 'normal'], ['đạp', 'dap', 'hard']])('lặp mãi nhích tới rồi %s thì thua máy', (_, move, level) => {
    let me = 0, foe = 0;
    for (let k = 1; k <= 6; k++) for (const wait of [0.05, 0.12, 0.2]) { // nhịp bấm nào cũng vậy
      const b = bout(2), ai = new AIController(b.hong, level, seeded(k));
      b.chung.auto = true;
      let st = 0, at = 0;
      for (let i = 0; i < 45 / DT && b.m.phase === 'fight'; i++) {
        const t = i * DT, f = b.chung, it = { ...NO_INTENT };
        if (!st && f.canAct && t >= at) { it.step = f.facing; st = 1; at = t + wait; } else if (st === 1 && t >= at) { it.attack = move; st = 2; at = t + 0.05; } else if (st === 2 && f.canAct && t >= at) { st = 0; at = t + 0.08; }
        b.combat.update(DT, { chung: it, hong: ai.update(DT, f) });
      }
      const r = b.m.rounds[0] || b.m.current;
      me += r.scores.chung; foe += r.scores.hong;
    }
    expect(foe).toBeGreaterThan(me * 1.3);
  });
});
