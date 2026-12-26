import { describe, it, expect } from 'vitest';
import { cleanUnit } from '../server/rules.js';
import { NATIONS } from '../src/career/career.js';
import { IOC, flagOf, myUnit, shortName, unitOf } from '../src/fighters/unit.js';
import { settings } from '../src/core/settings.js';

describe('Tên đơn vị', () => {
  it('rút tên còn ba chữ', () => {
    for (const [n, s] of [['Nguyễn Văn Đạt', 'NVD'], ['Trần Lê Bảo Ngọc', 'LBN'], ['Tuấn Kiệt', 'TUA'], ['Hà My', 'HAM'], ['đạt', 'DAT'], ['Al', 'AL'], ['🥋🥋', ''], ['', '']]) expect(shortName(n), n).toBe(s);
  });
  it('mã nước ra cờ, chữ khác thì không có cờ', () => { expect([flagOf('VIE'), flagOf('KOR'), flagOf('CAND'), flagOf('')]).toEqual(['🇻🇳', '🇰🇷', '', '']); });
  it('lọc chữ người lạ gửi lên', () => {
    for (const [a, b] of [['  hà   nội ', 'HÀ NỘI'], ['tp.hcm', 'TP.HCM'], ['<b>x</b>', 'BXB'], ['a\u200b\nb', 'AB'], ['mười hai ký tự', 'MƯỜI HAI K'], [null, ''], [{}, 'OBJECT OBJ']]) expect(cleanUnit(a)).toBe(b);
  });
  it('tự nhập > đơn vị ở giải > tên rút gọn > VIE', () => {
    expect(myUnit()).toBe('VIE');
    settings.name = 'Minh Khôi';
    expect([myUnit(), myUnit('KOR')]).toEqual(['MIN', 'KOR']);
    settings.unit = 'clb a';
    expect(myUnit('KOR')).toBe('CLB A');
    settings.name = settings.unit = '';
    expect(unitOf({ name: 'minhkhoa' })).toBe('MIN'); // máy, bản cũ không gửi đơn vị
  });
  it('nước nào cũng có mã', () => { expect(Object.keys(IOC).sort()).toEqual(Object.keys(NATIONS).sort()); });
});
