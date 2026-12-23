import { describe, expect, it } from 'vitest';
import { Engine, steady } from '../src/core/engine.js';

describe('khung hình', () => {
  it('lệch vài phần nghìn giây thì coi như đúng nhịp, lệch hẳn thì giữ nguyên', () => {
    for (const ms of [15.2, 16, 17, 18.4]) expect(steady(ms / 1000)).toBe(1 / 60);
    expect(steady(0.0085)).toBe(1 / 120);
    expect(steady(0.033)).toBe(1 / 30);
    expect(steady(0.024)).toBe(0.024);
  });
  /** Máy giả: thời gian mỗi khung theo độ phân giải đang vẽ. */
  const play = (ms, secs = 15) => {
    globalThis.document ??= { hidden: false };
    const e = { quality: 'auto', _level: 2, _scale: 1, _watch: { t: 0, n: 0, slow: 0, steps: 0 }, _resize() {}, _applyLevel() {} };
    for (let t = 0; t < secs;) { const raw = ms(e) / 1000; Engine.prototype._autoQuality.call(e, raw); t += raw; }
    return e;
  };
  it('máy khoẻ giữ nguyên độ nét', () => expect(play(() => 16.7)).toMatchObject({ _scale: 1, _level: 2 }));
  it('máy yếu bớt độ phân giải vừa đủ, không tắt bóng', () => { const e = play((x) => Math.max(16.7, 27 * x._scale ** 2)); expect(e._scale).toBeLessThan(0.86); expect(e._scale).toBeGreaterThan(0.6); expect(e._level).toBe(2); });
  it('rất yếu thì tắt cả bóng', () => expect(play((x) => (x._level ? 45 : 30) * (0.4 + 0.6 * x._scale ** 2), 25)._level).toBe(0));
  it('bị khoá 30 hình/giây (tiết kiệm pin) thì trả lại độ nét', () => expect(play(() => 33.3)).toMatchObject({ _scale: 1, _level: 2 }));
});
