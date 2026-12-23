import { describe, it, expect } from 'vitest';
import { classifySwipe } from '../src/input/touch.js';
import { KEYS } from '../src/input/keyboard.js';
import { BUTTONS } from '../src/combat/config.js';

const line = (dx, dy) => Array.from({ length: 9 }, (_, i) => [(dx * i) / 8, (dy * i) / 8]);

describe('Cử chỉ vuốt', () => {
  it.each([
    ['chạm', 2, 0, 'truoc'], ['tới', 100, 0, 'sau'], ['chéo lên', 80, -80, 'sau_mat'], ['lên', 0, -100, 'che_mat'],
    ['xuống', 0, 100, 'che'], ['chéo xuống', 80, 80, 'tuyt'], ['chéo xuống sau', -80, 80, 'lai'], ['lùi', -100, 0, 'back'],
  ])('%s', (_, dx, dy, move) => {
    expect(classifySwipe(line(dx, dy), 1)).toBe(move);
    expect(classifySwipe(line(-dx, dy), -1)).toBe(move); // người chơi bên phải: đảo chiều ngang
  });
  it('vẽ vòng tròn = đá xoay', () => {
    const c = Array.from({ length: 25 }, (_, i) => [40 * Math.cos(i / 4), 40 * Math.sin(i / 4)]);
    expect(classifySwipe(c, 1)).toBe('xoay');
  });
});

describe('Bàn phím', () => {
  it('phím 1–8 đúng thứ tự nút, cả hai người, không phím nào dùng hai lần', () => {
    BUTTONS.forEach((b, i) => { expect(KEYS.p1[b][0]).toBe('Digit' + (i + 1)); expect(KEYS.p2[b][0]).toBe('Numpad' + (i + 1)); });
    const all = [...Object.values(KEYS.p1), ...Object.values(KEYS.p2)].flat();
    expect(new Set(all).size).toBe(all.length);
  });
});
