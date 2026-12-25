import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';

/** Các màn hình không chạy được trong vitest, nên gọi hàm của file khác mà quên import thì chỉ người chơi mới thấy. */
describe('Import', () => {
  it('gọi hàm của file khác thì phải import', () => {
    const files = readdirSync('src', { recursive: true }).filter((f) => f.endsWith('.js')).map((f) => [f, readFileSync(`src/${f}`, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/ .*$/gm, '')]);
    const shared = new Set(files.flatMap(([, s]) => [...s.matchAll(/^export (?:const|function|class) (\w+)/gm)].map((m) => m[1]))), lost = new Set();
    for (const [f, s] of files) {
      const imports = (s.match(/^import [^;]*;/gm) || []).join(' ');
      for (const [, name] of s.matchAll(/(?<![\w.])(\w+)\(/g)) {
        if (shared.has(name) && !new RegExp(`\\b${name}\\b`).test(imports) && !new RegExp(`\\b(const|let|function|class) ([^;]*, )?${name}\\b|^ +(async )?${name}\\(.*\\{`, 'm').test(s)) lost.add(`${f}: ${name}`);
      }
    }
    expect([...lost]).toEqual([]);
  });
});
