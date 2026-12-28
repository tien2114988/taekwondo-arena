/** Số liệu mạng của từng trận hai người đấu nhau: máy chơi gửi lên lúc hết trận, xem ở /admin/net. Không kèm tên hay mã người chơi. */
/** Các số nhận từ máy chơi (thời gian tính bằng ms trừ `s`), và mức trần. */
const KEYS = { s: 3600, fps: 240, slow: 1e4, slowMax: 6e4, rtt: 1e4, rttMax: 1e4, jit: 1e4, fz: 1e4, fzMs: 1e7, fzMax: 1e6, delay: 60, sent: 1e6, got: 1e6, direct: 1e7, turn: 1e7, relay: 1e7, away: 1e6, re: 100, back: 10, tier: 9 };

/** Bỏ mọi thứ lạ. `end`: trận kết thúc kiểu gì; `ev`: diễn biến, ví dụ "12.4 dung 350; 13 relay". */
export function cleanStats(d) {
  if (!d || typeof d !== 'object') return null;
  const o = {};
  for (const k in KEYS) if (Number.isFinite(d[k])) o[k] = Math.round(Math.min(KEYS[k], Math.max(0, d[k])) * 10) / 10;
  if (!(o.s > 0)) return null;
  for (const [k, n] of [['end', 12], ['app', 24], ['ev', 700]]) if (typeof d[k] === 'string') o[k] = d[k].replace(/[^\w .;:+-]/g, '').slice(0, n);
  return o;
}

/** Gói `a` gửi mà `b` không nhận được, phần trăm. */
const loss = (a, b) => (a?.sent > 100 && b?.got !== undefined ? Math.max(0, Math.round((1 - b.got / a.sent) * 100)) : null);

/** Nguyên nhân giật của một trận, nặng nhất trước. `x`, `y`: số liệu hai bên, bên nào không gửi thì trống. */
export function blame(x, y) {
  const why = [], both = [['xanh', x, y], ['đỏ', y, x]];
  for (const [n, a, b] of both) {
    if (!a) { why.push(`${n}: không gửi số liệu (tắt app hoặc mất mạng hẳn)`); continue; }
    if (a.back) why.push(`${n}: thoát ra vào lại ${a.back} lần`);
    if (a.re) why.push(`${n}: rớt mạng ${a.re} lần`);
    if (a.slow > 2) why.push(`${n}: máy khựng ${a.slow} lần, lâu nhất ${a.slowMax} ms`);
    if (a.fps && a.fps < 28) why.push(`${n}: máy yếu, ${a.fps} hình/giây`);
    if (loss(a, b) > 5) why.push(`${n}: mất ${loss(a, b)}% gói gửi đi`);
  }
  const a = x || y;
  if (a?.rtt > 150) why.push(`hai máy ở xa nhau, đi về ${a.rtt} ms`);
  if (a?.jit > 25) why.push(`mạng chập chờn, lệch ${a.jit} ms`);
  if (a && a.relay > (a.direct || 0) + (a.turn || 0)) why.push('không nối thẳng được, đi qua máy chủ game');
  return why;
}

const pct = (n, all) => `${all ? Math.round((n / all) * 100) : 0}%`, mid = (l) => l.sort((a, b) => a - b)[l.length >> 1] ?? '-';
/** Bản đọc được bằng mắt. @param {{at:number, id:string, side:string, place:string, d:string}[]} rows mới nhất trước */
export function report(rows) {
  const games = new Map();
  for (const r of rows) { const g = games.get(r.id) || { at: r.at }; g[r.side] = { ...JSON.parse(r.d), place: r.place }; games.set(r.id, g); }
  const all = [...games.values()], one = all.flatMap((g) => [g.chung, g.hong].filter(Boolean)), way = (k) => one.filter((o) => (o[k] || 0) >= Math.max(o.direct || 0, o.turn || 0, o.relay || 0) && o[k]).length;
  const bad = (g) => Math.max(g.chung?.fzMs || 0, g.hong?.fzMs || 0) / Math.max(1, g.chung?.s || g.hong?.s) > 10; // đứng hình quá 1% thời gian trận
  const show = (n, o) => (o ? `  ${n}: ${o.s}s ${o.fps ?? '-'}hình/s | đi về ${o.rtt}ms (cao nhất ${o.rttMax}) lệch ${o.jit}ms | trễ nút ${o.delay} nhịp | đứng hình ${o.fz} lần, tổng ${o.fzMs}ms, lâu nhất ${o.fzMax}ms | thẳng ${pct(o.direct, o.direct + o.turn + o.relay)} TURN ${pct(o.turn, o.direct + o.turn + o.relay)} máy chủ ${pct(o.relay, o.direct + o.turn + o.relay)} | ${o.end} | ${o.app} | ${o.place}${o.ev ? `\n      ${o.ev}` : ''}` : `  ${n}: không có số liệu`);
  return [
    `${all.length} trận gần nhất. Giật: ${all.filter(bad).length} trận (${pct(all.filter(bad).length, all.length)}).`,
    `Đường chính: nối thẳng ${pct(way('direct'), one.length)}, TURN ${pct(way('turn'), one.length)}, máy chủ game ${pct(way('relay'), one.length)}.`,
    `Đi về ở giữa: ${mid(one.map((o) => o.rtt))} ms. Một nửa số máy đứng hình dưới ${mid(one.map((o) => o.fzMs))} ms mỗi trận.`, '',
    ...all.slice(0, 60).flatMap((g) => [`${new Date(g.at + 7 * 3600_000).toISOString().slice(5, 16).replace('T', ' ')}${bad(g) ? '  GIẬT' : ''}  ${blame(g.chung, g.hong).join('; ') || 'ổn'}`, show('xanh', g.chung), show('đỏ', g.hong), '']),
  ].join('\n');
}
