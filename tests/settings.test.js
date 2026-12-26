import { afterEach, expect, it, vi } from 'vitest';

const load = async (saved) => {
  vi.resetModules();
  vi.stubGlobal('localStorage', { getItem: () => (saved ? JSON.stringify(saved) : null), setItem() {} });
  return (await import('../src/core/settings.js')).settings.roundSeconds;
};
afterEach(() => vi.unstubAllGlobals());

it('hiệp mặc định 60 giây; 90 của bản cũ đổi sang 60 đúng một lần, số tự chọn thì giữ', async () => {
  expect(await load()).toBe(60);
  expect(await load({ roundSeconds: 90 })).toBe(60);
  expect(await load({ roundSeconds: 120 })).toBe(120);
  expect(await load({ roundSeconds: 90, r60: true })).toBe(90);
});
