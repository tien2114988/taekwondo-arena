import { describe, it, expect } from 'vitest';
import { Intro } from '../src/core/intro.js';
import { Combat } from '../src/combat/combat.js';
import { FighterCore, NO_INTENT } from '../src/fighters/fighterCore.js';

const noop = new Proxy({}, { get: () => () => {} });
/** Trận thật có màn vào sân; `skipAt` = lúc bấm Bỏ qua. */
function enter(skipAt = Infinity) {
  const events = [], chung = new FighterCore('chung'), hong = new FighterCore('hong');
  for (const f of [chung, hong]) { f.wearHelmet = (b) => { f.helmet = b; }; f.perform = (a) => { f.act = a; f.t = 0; f.state = a ? 'act' : 'idle'; }; }
  const combat = new Combat({ fx: noop, hud: noop, onEvent: (e) => events.push(e.type) });
  combat.reset({ chung, hong }, { intro: true });
  const intro = new Intro({ rig: noop, hud: noop, arena: noop, referee: { root: {} }, escort: noop, chung, hong, onEnd: (at) => combat.enterReady(at) });
  intro.start({ title: '', chung: ['', ''], hong: ['', ''] });
  for (let t = 0; t < 24; t += 1 / 120) {
    if (t >= skipAt) intro.skip();
    combat.update(1 / 120, { chung: NO_INTENT, hong: NO_INTENT });
    if (combat.match.phase === 'intro') for (const f of [chung, hong]) f.t += 1 / 120;
    intro.update(1 / 120);
    if (events.includes('shijak')) break;
  }
  return { chung, hong, events, combat };
}
describe('màn vào sân', () => {
  it('đi hết trình tự thì đứng đúng vạch, đã đội mũ, rồi mới Shi-jak', () => {
    const { chung, hong, events } = enter();
    expect(events).toEqual(['ready', 'shijak']);
    expect(chung.gapTo(hong)).toBeCloseTo(2.4, 1);
    expect([chung.helmet, hong.helmet]).toEqual([true, true]);
  });
  it('bấm Bỏ qua lúc nào cũng vào trận ở vạch, không bị phạt ra sân', () => {
    for (const at of [0.1, 3, 7, 10, 13, 16.9, 19]) {
      const { chung, hong, events } = enter(at);
      expect(events, `bỏ qua lúc ${at}`).toEqual(['ready', 'shijak']);
      expect(chung.outside || hong.outside).toBe(false);
      expect(chung.gapTo(hong)).toBeCloseTo(2.4, 1);
      expect(chung.helmet && hong.helmet).toBe(true);
    }
  });
});
