/** Hồ sơ thi đấu: sổ các giải đã dự, thống kê, đối thủ đã gặp, và các cảnh truyện đã qua để đọc lại. Chỉ có luật, màn hình ở ui/record.js. App: core/record.gd. */
const CUPS = 42, TALES = 60; // giữ nhánh đấu của bấy nhiêu giải gần nhất (ba mùa), bấy nhiêu cảnh truyện, để bản lưu không phình mãi

/** Các trận của mình trong một giải: [vòng, đối thủ, thắng?, tỉ số hiệp, điểm từng hiệp], số của mình đứng trước. */
export const bouts = (cup, me) => cup.stages.flatMap(({ k, ms }) => ms.filter((m) => m.a && m.b && m.w && (m.a === me || m.b === me)).map((m) => [k, m.a === me ? m.b : m.a, m.w === me, m.a === me ? m.s : m.s.split('–').reverse().join('–'), m.d || '']));

/** Ghi một giải vừa xong. `r`: kết quả của finish(). */
export function keep(C, i, r, cup) {
  const log = (C.log ??= []);
  log.push({ y: r.year, i, p: r.place, pts: r.pts, r: r.rank, b: bouts(cup, C.me), cup });
  if (log.length > CUPS) delete log[log.length - 1 - CUPS].cup;
}
/** Bản lưu có từ trước khi có sổ: lấy lại hạng các giải của mùa này, nhánh đấu thì đã mất. */
export const recall = (C) => { C.log ??= (C.hist || []).flatMap((p, i) => (p ? [{ y: C.year, i, p, pts: 0, r: 0, b: [] }] : [])); return C; };

const zero = () => ({ attacks: 0, hits: 0, n: { spin: 0, head: 0, body: 0, punch: 0 } });
/** Cộng số đòn của một trận vào sổ: `chung` là mình, `hong` là các đối thủ, để dùng lại bảng thông số của trận đấu. */
export function tally(C, rounds, side) {
  const T = (C.tech ??= { chung: zero(), hong: zero(), gj: { chung: 0, hong: 0 } });
  for (const r of rounds) for (const [to, from] of [['chung', side], ['hong', side === 'chung' ? 'hong' : 'chung']]) {
    const t = r.tech[from]; T[to].attacks += t.attacks; T[to].hits += t.hits; T.gj[to] += r.gamjeom[from];
    for (const k in t.n) T[to].n[k] += t.n[k];
  }
}
/** Điểm từng hiệp, của mình trước. */
export const scores = (rounds, side) => rounds.map(({ scores: s }) => (side === 'chung' ? `${s.chung}–${s.hong}` : `${s.hong}–${s.chung}`)).join(' ');

const count = (list) => { const o = { n: 0, w: 0, rw: 0, rl: 0 }; for (const [, , win, s] of list) { const [a, b] = s.split('–'); o.n++; if (win) o.w++; o.rw += +a; o.rl += +b; } return o; };
/** Thành tích cả sự nghiệp và từng mùa (mùa mới nhất trước). */
export function stats(C) {
  const log = C.log || [], all = log.flatMap((e) => e.b), ranks = log.map((e) => e.r).filter(Boolean);
  let run = 0, streak = 0;
  for (const [, , win] of all) { run = win ? run + 1 : 0; streak = Math.max(streak, run); }
  const years = [...new Set(log.map((e) => e.y))].sort((a, b) => b - a).map((y) => { const es = log.filter((e) => e.y === y); return { y, cups: es.length, ...count(es.flatMap((e) => e.b)), medals: [1, 2, 3].map((p) => es.filter((e) => medal(e) === p).length), r: es.at(-1).r }; });
  return { ...count(all), cups: log.length, streak, best: ranks.length ? Math.min(...ranks) : 0, years };
}
const QUAL = 12; // vị trí của Vòng loại Thế giới trong CALENDAR: chỉ lấy vé, không có huy chương
export const medal = (e) => (e.i !== QUAL && e.p <= 3 ? e.p : 0);
/** Những người đã gặp, gặp nhiều đứng trước. */
export function foes(C) {
  const by = {};
  for (const e of C.log || []) for (const [k, c, win, s] of e.b) { const f = (by[c] ??= { c, w: 0, l: 0 }); f[win ? 'w' : 'l']++; f.last = { y: e.y, i: e.i, k, win, s }; }
  return Object.values(by).sort((a, b) => b.w + b.l - a.w - a.l || b.last.y - a.last.y || b.last.i - a.last.i);
}
/** Ghi một cảnh truyện, kể cả cảnh người chơi bỏ qua, để đọc lại sau. `lines`: [ai, tên, lời]. */
export function jot(C, id, lines) { const t = (C.tale ??= []); t.push({ y: C.year, i: C.i, id, l: lines }); if (t.length > TALES) t.shift(); }
