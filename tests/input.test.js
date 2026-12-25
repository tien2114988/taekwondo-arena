import { describe, it, expect } from 'vitest';
import { classifySwipe, Flick } from '../src/input/touch.js';
import { KEYS } from '../src/input/keyboard.js';
import { BUTTONS } from '../src/combat/config.js';

const line = (dx, dy) => Array.from({ length: 9 }, (_, i) => [(dx * i) / 8, (dy * i) / 8]);

describe('Cử chỉ vuốt', () => {
  it.each([
    ['chạm', 2, 0, 'truoc'], ['tới', 100, 0, 'sau'], ['chéo lên', 80, -80, 'sau_mat'], ['lên', 0, -100, 'che_mat'],
    ['xuống', 0, 100, 'che'], ['chéo xuống', 80, 80, 'tuyt'], ['chéo xuống sau', -80, 80, 'lai'], ['lùi', -100, 0, 'back'],
  ])('%s', (_, dx, dy, move) => {
    expect(classifySwipe(line(dx, dy))).toBe(move);
  });
  it('vẽ vòng tròn = đá xoay', () => {
    const c = Array.from({ length: 25 }, (_, i) => [40 * Math.cos(i / 4), 40 * Math.sin(i / 4)]);
    expect(classifySwipe(c)).toBe('xoay');
  });
});

describe('Kéo trượt cần gạt', () => {
  /** Đi qua các điểm [x, ms] (tâm cần ở x = 0), 8 ms một mẫu. Trả về các lần giật. */
  const drag = (...pts) => {
    const f = new Flick(52), out = [];
    f.start(...pts[0]);
    for (let i = 1; i < pts.length; i++) for (let [x0, t0] = pts[i - 1], [x1, t1] = pts[i], t = t0 + 8; t <= t1; t += 8) { const x = x0 + ((x1 - x0) * (t - t0)) / (t1 - t0), d = f.move(x, x, t, -1); if (d) out.push(d); }
    return out;
  };
  it('kéo nhanh thì giật 1 nhịp, đúng phía', () => { expect(drag([0, 0], [-50, 80])).toEqual([-1]); expect(drag([0, 0], [50, 80])).toEqual([1]); });
  it('ấn mũi tên lùi, kéo chậm hay nhích nhẹ ra sau: lùi ngay 1 nhịp, giữ lâu cũng chỉ 1 nhịp', () => {
    const f = new Flick(52);
    f.start(-45, 0);
    expect(f.move(-45, -45, 0, -1)).toBe(-1);
    expect(drag([-45, 0], [-48, 600])).toEqual([-1]);
    expect(drag([0, 0], [-50, 400])).toEqual([-1]);
    expect(drag([0, 0], [-18, 60])).toEqual([-1]);
  });
  it('đặt ngón lên mũi tên tới rồi giữ, hoặc kéo chậm tới, thì chỉ là đi', () => { expect(drag([45, 0], [48, 600])).toEqual([]); expect(drag([0, 0], [50, 400])).toEqual([]); });
  it('đang giữ mũi tên mà kéo trượt thêm thì vẫn giật', () => expect(drag([40, 0], [40, 500], [90, 580])).toEqual([1]));
  it('không nhấc ngón: kéo về rồi kéo ra lần nữa là 2 nhịp, đường kéo về không tính là giật tới', () => expect(drag([0, 0], [-50, 80], [-8, 160], [-55, 240])).toEqual([-1, -1]));
  it('lùi rồi kéo thẳng sang phía kia thì áp sát', () => expect(drag([0, 0], [-50, 80], [50, 200])).toEqual([-1, 1]));
  it('đang giữ tới mà giật về sau là lùi ngay', () => expect(drag([0, 0], [20, 200], [40, 700], [-40, 800])).toEqual([-1]));
  it('kéo qua kéo lại thì mỗi lần kéo là một bước theo ngón, không sót không ngược', () => {
    for (const half of [100, 150, 200]) expect(drag([0, 0], ...Array.from({ length: 12 }, (_, i) => [i % 2 ? 50 : -50, (i + 1) * half])), `${half} ms`).toEqual(Array.from({ length: 12 }, (_, i) => (i % 2 ? 1 : -1)));
  });
  it('ấn mũi tên tới 2 lần liền thì lao vào, ấn chậm thì không', () => {
    const tap = (f, t) => { f.start(45, t); return f.move(45, 45, t, -1); }, f = new Flick(52);
    expect([tap(f, 0), tap(f, 200), tap(f, 900)]).toEqual([0, 1, 0]);
  });
  it('một cú kéo dài chỉ là 1 nhịp', () => expect(drag([0, 0], [-160, 250])).toEqual([-1]));
});

describe('Bàn phím', () => {
  it('phím 1–7 đúng thứ tự nút, 8 là đỡ, không phím nào dùng hai lần', () => {
    BUTTONS.forEach((b, i) => { expect(KEYS[b][0]).toBe('Digit' + (i + 1)); });
    expect(KEYS.block[0]).toBe('Digit8');
    const all = Object.values(KEYS).flat();
    expect(new Set(all).size).toBe(all.length);
  });
});
