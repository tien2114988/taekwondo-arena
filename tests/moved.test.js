import { expect, it } from 'vitest';
import { bring } from '../src/core/settings.js';

it('bản lưu từ địa chỉ cũ: chỉ nhận từ đúng trang cũ, không đè bản đang có', () => {
  const box = (o = {}) => ({ o, getItem: (k) => o[k] ?? null, setItem: (k, v) => { o[k] = v; } });
  const hash = '#luu=' + encodeURIComponent(JSON.stringify({ 'tkd-settings': '{"name":"Tiến"}', khac: '1' })), old = 'https://tien2114988.github.io/';
  const go = (from, s = box()) => { bring(from, hash, s); return s.o; };
  expect(go(old)).toEqual({ 'tkd-settings': '{"name":"Tiến"}' });
  expect(go('https://ke-xau.example/')).toEqual({});
  expect(go(old, box({ 'tkd-settings': '{}' }))).toEqual({ 'tkd-settings': '{}' });
});
