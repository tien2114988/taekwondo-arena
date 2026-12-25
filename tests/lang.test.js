import { describe, it, expect, vi } from 'vitest';
import { parseAst } from 'vite';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fill } from '../src/core/lang.js';
import { AI_PRESETS } from '../src/ai/aiController.js';
import { MOVES } from '../src/combat/config.js';
import { BELTS, HITS, KITS, MATS } from '../src/fighters/looks.js';
import { NATIONS } from '../src/career/career.js';

const files = readdirSync('src', { recursive: true }).filter((f) => f.endsWith('.js') && f !== 'core/lang.js');
const VI = /[à-ỹÀ-ỸđĐ]/, FREE = /career\/(names|career)\.js|combat\/config\.js|fighters\/looks\.js|ai\/aiController\.js/; // tên người, tên đơn vị, và những nhãn dịch lúc hiện ra
/** Mọi câu nằm trong tr(…), kể cả hai nhánh của a ? 'x' : 'y'; và câu tiếng Việt quên bọc. */
function scan() {
  const keys = new Set(), bare = [];
  const texts = (n, f) => { if (n.type === 'Literal' && typeof n.value === 'string') f(n.value); else if (n.type === 'ConditionalExpression') { texts(n.consequent, f); texts(n.alternate, f); } else if (n.type === 'MemberExpression' && n.object.type === 'ObjectExpression') n.object.properties.forEach((p) => texts(p.value, f)); };
  for (const file of files) {
    const walk = (n, inside) => {
      if (Array.isArray(n)) return n.forEach((x) => walk(x, inside));
      if (!n || typeof n !== 'object') return;
      const call = n.type === 'CallExpression' && n.callee.name === 'tr';
      if (call) texts(n.arguments[0], (k) => keys.add(k));
      const raw = n.type === 'Literal' ? n.value : n.type === 'TemplateElement' ? n.value.raw : '';
      if (!inside && typeof raw === 'string' && VI.test(raw) && !FREE.test(file)) bare.push(`${file}: ${raw.slice(0, 80)}`);
      for (const k in n) if (k !== 'value' || n.type !== 'TemplateElement') walk(n[k], inside || call);
    };
    walk(parseAst(readFileSync(`src/${file}`, 'utf8')), false);
  }
  for (const v of Object.values({ ...MOVES, ...AI_PRESETS })) if (v.label) keys.add(v.label);
  for (const v of [KITS, BELTS, HITS, MATS].flatMap(Object.values)) keys.add(v[0]);
  for (const v of Object.values(NATIONS)) keys.add(v.name);
  for (const w of ['TRƯỚC', 'SAU', 'TẠT', 'ĐẤM', 'ĐẠP', 'CHẺ', 'TUÝT', 'LÁI', 'Tứ kết', 'Huy chương', 'Giải %s', 'Phòng %s']) keys.add(w); // chữ trên nút (touch.js) và vài câu chọn lúc chạy
  return { keys: [...keys], bare };
}

describe('bản dịch', () => {
  const { keys, bare } = scan(), marks = (s) => (s.match(/%[sd]/g) || []).join();
  it('câu nào hiện ra cũng đã qua tr()', () => {
    expect(bare.filter((b) => !/touch\.js: (TRƯỚC|SAU|TẠT|ĐẤM|ĐẠP|CHẺ|TUÝT|LÁI)$|menu\.js: (TRƯỚC|SAU|CHẺ|LÁI|ĐẠP|TUÝT)$|lang\.js|cup\.js: Giải của /.test(b))).toEqual([]);
  });
  it.each(readdirSync('src/lang'))('%s đủ câu, đủ chỗ điền số', (f) => {
    const d = JSON.parse(readFileSync(`src/lang/${f}`, 'utf8'));
    if (process.env.MISSING) return writeFileSync(process.env.MISSING, JSON.stringify(keys.filter((k) => !d[k]))); // lấy danh sách câu cần dịch
    expect(keys.filter((k) => !d[k] || marks(d[k]) !== marks(k))).toEqual([]);
    expect(Object.keys(d).filter((k) => !keys.includes(k))).toEqual([]); // câu không còn dùng thì bỏ
  });
  it('chưa chọn thì tiếng Việt dù trình duyệt để tiếng khác, đã chọn thì giữ', async () => {
    const open = async (saved) => {
      vi.resetModules();
      vi.stubGlobal('navigator', { language: 'en-US' }); vi.stubGlobal('localStorage', { getItem: () => saved });
      return (await import('../src/core/lang.js')).lang;
    };
    try { expect([await open(null), await open('de'), await open('ko'), await open('en')]).toEqual(['vi', 'vi', 'ko', 'en']); } finally { vi.unstubAllGlobals(); vi.resetModules(); }
  });
  it('điền số vào câu', () => {
    expect(fill('%s: %d%%', ['A', 0])).toBe('A: 0%');
  });
});
