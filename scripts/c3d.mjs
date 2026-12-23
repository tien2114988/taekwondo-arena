// Đọc file C3D (Vicon, số thực hoặc số nguyên little-endian) → { rate, labels, frames: [khung][điểm] = [x,y,z] mm hoặc null }.
import { readFileSync } from 'node:fs';
export function readC3D(path) {
  const b = readFileSync(path), P = {}, G = {};
  let o = (b[0] - 1) * 512 + 4;
  if (b[(b[0] - 1) * 512 + 3] !== 84) throw new Error('chỉ hỗ trợ C3D kiểu Intel');
  for (;;) { // khối tham số
    const nl = Math.abs(b.readInt8(o)), id = b.readInt8(o + 1);
    if (!nl || !id) break;
    const name = b.toString('latin1', o + 2, o + 2 + nl), q = o + 2 + nl, next = b.readInt16LE(q);
    if (id < 0) G[-id] = name;
    else {
      const type = b.readInt8(q + 2), nd = b[q + 3], dims = [...b.subarray(q + 4, q + 4 + nd)], s = q + 4 + nd, n = dims.reduce((a, d) => a * d, 1);
      const v = [];
      if (type === -1) { const L = dims[0] || 0; for (let i = 0; i < n / (L || 1); i++) v.push(b.toString('latin1', s + i * L, s + i * L + L).trim()); }
      else for (let i = 0; i < n; i++) v.push(type === 4 ? b.readFloatLE(s + i * 4) : type === 2 ? b.readUInt16LE(s + i * 2) : b[s + i]);
      (P[id] ??= {})[name] = v;
    }
    if (!next) break;
    o = q + next;
  }
  const g = (n) => P[Object.keys(G).find((k) => G[k] === n)], pt = g('POINT');
  const np = b.readUInt16LE(2), an = b.readUInt16LE(4), n = b.readUInt16LE(8) - b.readUInt16LE(6) + 1, scale = b.readFloatLE(12), start = (b.readUInt16LE(16) - 1) * 512, sz = scale < 0 ? 4 : 2;
  const labels = [...pt.LABELS, ...(pt.LABELS2 || [])], frames = [], stride = (np * 4 + an) * sz, rd = (k) => (sz === 4 ? b.readFloatLE(k) : b.readInt16LE(k) * scale);
  for (let f = 0; f < n; f++) {
    const base = start + f * stride, row = [];
    for (let i = 0; i < np; i++) { const k = base + i * 4 * sz, x = rd(k), y = rd(k + sz), z = rd(k + 2 * sz), ok = rd(k + 3 * sz) >= 0; row.push(ok && (x || y || z) ? [x, y, z] : null); }
    frames.push(row);
  }
  return { rate: b.readFloatLE(20), labels, frames };
}
