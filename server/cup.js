/**
 * Giải của một nhóm bạn: bốc thăm, ai gặp ai, xếp hạng. Hàm thuần để test được.
 * Giải `c` = { fmt: 'ko' | 'league', p: [{ out }], ms: [trận] }; người là số thứ tự trong `p`.
 * Trận = { r: vòng (từ 0), a, b, w, s: [hiệp của a, của b], to, slot }: thắng thì sang trận `to`, ngồi chỗ `slot`.
 * a/b = null: chưa biết ai; w = null: chưa đấu, -1: cả hai cùng bỏ.
 */
export const MIN = 3, MAX = { ko: 16, league: 8 }; // vòng tròn 8 người đã là 28 trận

const shuffle = (a, rnd) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/** Bốc thăm. Loại trực tiếp mà không đủ 4, 8, 16 người thì vài người được vào thẳng vòng sau. */
export function draw(n, fmt, rnd = Math.random) {
  const who = shuffle([...Array(n).keys()], rnd), ms = [], add = (r, a, b) => ms.push({ r, a, b, w: null, s: null });
  if (fmt === 'league') {
    const ring = n % 2 ? [...who, null] : who, m = ring.length;
    for (let r = 0; r < m - 1; r++) {
      for (let i = 0; i < m / 2; i++) { const a = ring[i], b = ring[m - 1 - i]; if (a !== null && b !== null) add(r, ...(r % 2 ? [b, a] : [a, b])); } // đổi màu giáp qua các vòng
      ring.splice(1, 0, ring.pop());
    }
    return ms;
  }
  let seats = [0];
  while (seats.length < n) { const m = seats.length * 2; seats = seats.flatMap((s) => [s, m - 1 - s]); }
  for (let r = 0, k = seats.length / 2; k >= 1; r++, k /= 2) for (let i = 0; i < k; i++) add(r, ...(r ? [null, null] : [who[seats[i * 2]], who[seats[i * 2 + 1]] ?? null]));
  for (let i = 0, k = seats.length / 2; i < ms.length - 1; i += k, k /= 2) for (let j = 0; j < k; j++) Object.assign(ms[i + j], { to: i + k + (j >> 1), slot: j % 2 ? 'b' : 'a' });
  ms.forEach((m, i) => { if (!m.r && m.b === null) win(ms, i, m.a, null); });
  return ms;
}

/** Ghi người thắng và đưa họ vào trận sau. */
export function win(ms, i, w, s) { const m = ms[i]; Object.assign(m, { w, s }); if (m.to !== undefined) ms[m.to][m.slot] = w; }

const busy = (m, i) => m.w === null && (m.a === i || m.b === i);
/** Trận thứ `i` đã đấu được chưa: biết đủ hai người và cả hai đã xong các trận trước. */
export const open = (ms, i) => { const m = ms[i]; return m.w === null && m.a !== null && m.b !== null && !ms.slice(0, i).some((x) => busy(x, m.a) || busy(x, m.b)); };

/** Người đã rời giải thì đối thủ thắng 2–0 các trận còn lại. */
export function sweep(c) {
  for (let again = true; again;) {
    again = false;
    c.ms.forEach((m, i) => {
      if (m.w !== null || m.a === null || m.b === null || m.on || !(c.p[m.a].out || c.p[m.b].out)) return;
      walkover(c, i, !c.p[m.a].out, !c.p[m.b].out); again = true;
    });
  }
}
/** Hết giờ gọi tên. Cả hai cùng vắng: vòng tròn thì không ai được điểm, loại trực tiếp vẫn phải có người đi tiếp. */
export function walkover(c, i, hereA, hereB) {
  const m = c.ms[i];
  if (hereA === hereB) win(c.ms, i, c.fmt === 'league' ? -1 : m.a, [0, 0]); else win(c.ms, i, hereA ? m.a : m.b, hereA ? [2, 0] : [0, 2]);
}
/** Hết giờ: người đã sẵn sàng và đang có mặt thắng; không có ai như vậy thì người đã bấm sẵn sàng thắng, dù đang rớt mạng. */
export function callOver(c, i, inA, inB) {
  const { ra, rb } = c.ms[i], a = !!ra && inA, b = !!rb && inB;
  walkover(c, i, ...(a || b ? [a, b] : [!!ra, !!rb]));
}
/** Bán kết hoặc chung kết: đấu trên sàn tím. */
export const late = (c, m) => c.fmt === 'ko' && m.r >= c.ms.at(-1).r - 1;
export const over = (ms) => ms.every((m) => m.w !== null);

/** Bảng xếp hạng: [{ i, n: hạng (null = còn đấu), w, l, d: hiệu số hiệp, pts }]. */
export function table(c) {
  const rows = c.p.map((p, i) => ({ i, n: null, w: 0, l: 0, d: 0, pts: 0, out: !!p.out })), all = over(c.ms);
  for (const m of c.ms) {
    if (m.w === null || m.b === null) continue;
    for (const [x, k] of [[m.a, 1], [m.b, -1]]) { const r = rows[x]; if (m.w === x) { r.w++; r.pts += 3; } else r.l++; r.d += k * (m.s[0] - m.s[1]); }
    if (c.fmt === 'ko' && m.w >= 0) rows[m.w === m.a ? m.b : m.a].n = c.ms.filter((x) => x.r === m.r).length + 1; // thua bán kết: hạng 3
  }
  if (c.fmt === 'ko') { if (all) rows[c.ms.at(-1).w].n = 1; return rows.sort((x, y) => (x.n ?? 0) - (y.n ?? 0) || y.w - x.w || y.d - x.d || x.i - y.i); }
  // vòng tròn: điểm, rồi đối đầu giữa những người bằng điểm, rồi hiệu số hiệp
  const duel = (r) => c.ms.filter((m) => m.w === r.i && rows[m.a === r.i ? m.b : m.a].pts === r.pts).length, h2h = new Map(rows.map((r) => [r, duel(r)]));
  rows.sort((x, y) => x.out - y.out || y.pts - x.pts || h2h.get(y) - h2h.get(x) || y.d - x.d || x.i - y.i);
  if (all) rows.forEach((r, k) => { r.n = k + 1; });
  return rows;
}
