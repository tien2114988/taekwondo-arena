import { beforeEach, describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { settings, setSettings } from '../src/core/settings.js';
import * as purse from '../src/core/purse.js';
import { BELTS, HITS, KITS, MATS } from '../src/fighters/looks.js';
import { PRICE, PACK } from '../server/shop.js';

const app = `${process.env.APP || `${homedir()}/Documents/side/taekwondo-ios`}/core/purse.gd`;
/** Cùng các bước với tests/purse.gd của app. */
describe('ví xu', () => {
  beforeEach(() => setSettings({ gold: 0, owned: [], ops: [], op_n: 0, day: {}, ...purse.FREE }));
  it('thưởng đúng mức, quá 10 trận máy mỗi ngày thì thôi', () => {
    expect([purse.won('easy', 'a'), purse.won('hard', 'a'), purse.won('', 'a')]).toEqual([60, 30, 0]);
    for (let i = 0; i < 8; i++) purse.won('easy', 'a');
    expect([purse.won('hard', 'a'), purse.won('online', 'a'), settings.gold, purse.won('normal', 'b')]).toEqual([0, 30, 200, 70]);
  });
  it('không mua chịu, không mua hai lần, chưa mua thì không mặc được', () => {
    purse.add(299); expect(purse.buy('belt', 'poom')).toBe(false);
    purse.add(1000); expect([purse.buy('belt', 'poom'), settings.gold, purse.buy('belt', 'poom'), settings.gold]).toEqual([true, 999, false, 999]);
    setSettings({ kit: 'dem' }); expect([purse.using('kit'), purse.wear(), purse.owned('kit', 'rong'), purse.buy('kit', 'rong')]).toEqual(['trang', 'trang.poom', false, false]);
  });
  it('sổ của máy chủ về: bỏ việc đã ghi, làm lại việc chưa báo', () => {
    setSettings({ op_n: 5 }); purse.add(500); purse.buy('belt', 'poom'); purse.add(40);
    expect(purse.report()).toEqual({ n: 5, ops: [500, 'belt.poom', 40] });
    purse.synced({ n: 7, gold: 1200, owned: ['belt.poom'] });
    expect([settings.gold, settings.owned, settings.ops, settings.op_n]).toEqual([1240, ['belt.poom'], [40], 7]);
    purse.synced({ n: null, gold: 100, owned: [] }); expect([settings.gold, settings.ops]).toEqual([140, [40]]);
  });
  it('món nào cũng có giá, giá nào cũng có món và có hình', () => {
    const goods = Object.entries({ kit: KITS, belt: BELTS, mat: MATS, hit: HITS }).flatMap(([t, g]) => Object.keys(g).map((id) => `${t}.${id}`)), free = Object.entries(purse.FREE).map((e) => e.join('.'));
    expect(goods.sort()).toEqual([...Object.keys(PRICE), ...PACK, ...free].sort());
    expect(goods.filter((k) => !existsSync(`src/assets/wear/${k.replace('.', '_')}.webp`))).toEqual([]);
  });
  it.runIf(existsSync(app))('mức thưởng giống app', () => {
    const src = readFileSync(app, 'utf8'), dict = (n) => Object.fromEntries([...src.match(new RegExp(`const ${n} := \\{(.*?)\\}`))[1].matchAll(/(\w+)\s*[=:]\s*(\d+)/g)].map((m) => [m[1], +m[2]])), num = (n) => +src.match(new RegExp(`const ${n} := (\\d+)`))[1];
    expect([dict('WIN'), dict('MEDAL'), num('FIRST_WIN'), num('LESSON'), num('BOTS')]).toEqual([purse.WIN, Object.fromEntries(Object.entries(purse.MEDAL)), purse.FIRST_WIN, purse.LESSON, purse.BOTS]);
  });
});
