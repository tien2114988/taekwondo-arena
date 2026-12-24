import { describe, it, expect } from 'vitest';
import { footfall } from '../src/fighters/poses.js';

describe('bước đi', () => {
  it('bàn chân đang chịu lực không trượt, cả chu kỳ không giật', () => {
    const N = 400, at = (i) => footfall((i % N) / N), ball = (i) => at(i)[0] + at(i)[2] + (1.3 * i) / N; // 1.3 = STRIDE: người đi tới bao nhiêu
    for (let i = 60; i < 230; i++) expect(Math.abs(ball(i) - ball(60))).toBeLessThan(0.002);
    for (let i = 0; i < N; i++) for (let k = 0; k < 4; k++) expect(Math.abs(at(i + 1)[k] - at(i)[k])).toBeLessThan(0.02);
  });
});
