import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { PRICE, PACK, GOODS, apply, fresh, refill, worn } from '../server/shop.js';

const app = process.env.APP || `${homedir()}/Documents/side/taekwondo-ios`;
describe('ví xu trên máy chủ', () => {
  it('cộng, mua, không mua chịu, không mua hai lần, không mua món của gói', () => {
    const w = [500, 'belt.poom', 'belt.poom', 'kit.sao', 'kit.rong', '__proto__', -9, 0.5].reduce(apply, fresh(0));
    expect([w.gold, w.owned]).toEqual([200, ['belt.poom']]);
  });
  it('xu tự báo có trần, qua ngày thì nới', () => {
    let w = Array(99).fill(1000).reduce(apply, fresh(0)); expect(w.gold).toBe(17500);
    w = apply(refill(w, 86_400_000), 1000); expect(w.gold).toBe(18500); expect(refill(w, 99 * 86_400_000).room).toBe(17500);
  });
  it('đồ chưa mua thì không khoe được', () => {
    expect(['trang.den', 'dem.den', 'dem.kim', undefined].map((x) => worn(x, ['kit.dem']))).toEqual(['trang.den', 'dem.den', undefined, undefined]);
  });
  it.runIf(existsSync(app))('giá giống app', () => {
    const src = readFileSync(`${app}/core/purse.gd`, 'utf8'), block = (n) => src.split(`const ${n} := `)[1];
    expect(Object.fromEntries([...block('PRICE').split('}')[0].matchAll(/"([a-z]+\.[a-z]+)": (\d+)/g)].map((m) => [m[1], +m[2]]))).toEqual(PRICE);
    expect([...block('PACK').split(']')[0].matchAll(/"([a-z.]+)"/g)].map((m) => m[1])).toEqual(PACK);
    expect(Object.fromEntries([...block('GOODS').split('}')[0].matchAll(/(\w+) = (\d+)/g)].map((m) => [m[1], +m[2]]))).toEqual(GOODS);
  });
});
