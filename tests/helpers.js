import { FighterCore } from '../src/fighters/fighterCore.js';
import { Combat } from '../src/combat/combat.js';
import { NO_INTENT } from '../src/fighters/fighterCore.js';

const noop = new Proxy({}, { get: () => () => {} });
export const DT = 1 / 120;

/** Dựng một trận thật (không đồ hoạ), đã vào hiệp, hai người cách nhau `gap`. */
export function bout(gap = 1.6, center = 0) {
  const chung = new FighterCore('chung'), hong = new FighterCore('hong'), events = [];
  const combat = new Combat({ fx: noop, hud: noop, onEvent: (e) => events.push(e) });
  combat.rng = () => 0; // cú gọn nào cũng đủ lực, lái mặt trúng là ngã; test cần khác thì tự đổi
  combat.reset({ chung, hong });
  combat.match.phase = 'fight';
  chung.x = center - gap / 2;
  hong.x = center + gap / 2;
  let time = 0;
  const b = {
    chung, hong, combat, events, get m() { return combat.match; }, get time() { return time; },
    /** Chạy `s` giây; ý định đầu vào là một cú bấm ở frame đầu. */
    run(s, chungIt = {}, hongIt = {}) {
      for (let i = 0; i < Math.round(s / DT); i++) {
        const hold = (it) => ({ ...NO_INTENT, axis: it.axis || 0, side: it.side || 0, block: !!it.block, ...(i ? {} : it) });
        combat.update(DT, { chung: hold(chungIt), hong: hold(hongIt) });
        time += DT;
      }
      return b;
    },
    count: (type, side) => events.filter((e) => e.type === type && (!side || e.side === side)).length,
  };
  return b;
}
