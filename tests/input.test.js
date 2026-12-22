import { describe, it, expect } from 'vitest';
import { classifySwipe } from '../src/input/touch.js';

const line = (dx, dy) => Array.from({ length: 9 }, (_, i) => [(dx * i) / 8, (dy * i) / 8]);

describe('Cử chỉ vuốt', () => {
  it.each([
    ['chạm', 2, 0, 'dam'], ['tới', 100, 0, 'tat'], ['chéo lên', 80, -80, 'tat_mat'], ['lên', 0, -100, 'tong'],
    ['xuống', 0, 100, 'che'], ['chéo xuống', 80, 80, 'cat'], ['lùi', -100, 0, 'back'],
  ])('%s', (_, dx, dy, move) => {
    expect(classifySwipe(line(dx, dy), 1)).toBe(move);
    expect(classifySwipe(line(-dx, dy), -1)).toBe(move); // người chơi bên phải: đảo chiều ngang
  });
  it('vẽ vòng tròn = đá xoay', () => {
    const c = Array.from({ length: 25 }, (_, i) => [40 * Math.cos(i / 4), 40 * Math.sin(i / 4)]);
    expect(classifySwipe(c, 1)).toBe('xoay');
  });
});
