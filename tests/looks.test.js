import { readdirSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { FACES, FACE_SETS, isWoman, look } from '../src/fighters/looks.js';
import { NATIONS } from '../src/career/career.js';
import { POOLS, nameOf, setWomen } from '../src/career/names.js';
import { cleanLook } from '../server/rules.js';

describe('Gương mặt', () => {
  it('nước nào cũng có mặt, đúng giới, cùng tên thì cùng mặt', () => {
    for (const code of Object.keys(NATIONS)) for (const women of [false, true]) {
      expect(FACE_SETS.some((s) => s[0].includes(code)), code).toBe(true);
      for (const name of ['Kim', 'Ana Silva', 'Trần Minh']) { const a = look(name, code, women); expect(isWoman(a.who)).toBe(women); expect(look(name, code, women)).toEqual(a); expect(a.tone).toBeGreaterThan(0.6); expect(a.tone).toBeLessThan(1.25); }
    }
  });
  it('đủ file cho từng mặt và tránh trùng mặt người kia khi được', () => {
    const files = readdirSync('src/assets');
    for (const id in FACES) { for (const f of ['_skin.webp', '_hair.webp']) expect(files).toContain(id + f); expect(readdirSync('src/assets/faces')).toContain(id + '.webp'); if (!['chung', 'hong'].includes(id)) expect(files).toContain(`head_${id}.glb`); expect(cleanLook(id)).toBe(id); }
    for (let i = 0; i < 50; i++) expect(look('a' + i, 'KR', false, 'chung').who).toBe('minjun'); // nước này chỉ có hai mặt nam
    expect(cleanLook('<b>')).toBeUndefined();
  });
  it('giải nữ: không ai trùng tên', () => {
    setWomen(true);
    for (let s = 0; s < 60; s++) { const l = POOLS.flatMap((p) => p.codes).map((c) => nameOf(s, c).name); expect(new Set(l).size).toBe(l.length); }
    setWomen(false);
  });
});
