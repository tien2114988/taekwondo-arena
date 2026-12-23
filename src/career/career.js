/**
 * Luật của chế độ Giải đấu: lịch 4 năm một kỳ Olympic, hệ số giải, điểm xếp hạng, điều kiện dự, bốc thăm, nhánh đấu.
 * Không đụng tới đồ hoạ. Căn cứ: WT Ranking Bylaw 30/09/2024 và thể thức chọn suất LA28 (xem RESEARCH.md §8).
 */

// mã nước (cờ), tên, sức mạnh theo thang điểm xếp hạng của máy (presetFor). Đây là số của game, không phải xếp hạng thật.
const LANDS = {
  sea: 'VN Việt Nam 1250|TH Thái Lan 1480|PH Philippines 1250|ID Indonesia 1160|MY Malaysia 1140|SG Singapore 960|KH Campuchia 1010|LA Lào 880|MM Myanmar 940|BN Brunei 800|TL Timor-Leste 780',
  as: 'KR Hàn Quốc 1900|IR Iran 1820|UZ Uzbekistan 1750|CN Trung Quốc 1700|JO Jordan 1640|KZ Kazakhstan 1450|JP Nhật Bản 1380|SA Ả Rập Xê Út 1330|IN Ấn Độ 1180|LB Liban 1120|KG Kyrgyzstan 1100|NP Nepal 1040|MN Mông Cổ 1080',
  eu: 'TR Thổ Nhĩ Kỳ 1800|GB Anh 1750|IT Ý 1720|FR Pháp 1690|ES Tây Ban Nha 1650|HR Croatia 1610|RS Serbia 1590|AZ Azerbaijan 1580|HU Hungary 1540|GR Hy Lạp 1430|DE Đức 1400|BE Bỉ 1390|PL Ba Lan 1340',
  am: 'US Mỹ 1620|MX Mexico 1600|BR Brazil 1580|CA Canada 1350|CL Chile 1290|CU Cuba 1290|DO CH Dominica 1250|AR Argentina 1240|CO Colombia 1240',
  af: 'TN Tunisia 1610|CI Bờ Biển Ngà 1580|EG Ai Cập 1520|MA Maroc 1400|NE Niger 1330|ML Mali 1230|SN Senegal 1150|NG Nigeria 1140|KE Kenya 1050',
  oc: 'AU Úc 1300|NZ New Zealand 1100|PG Papua New Guinea 880|FJ Fiji 850|WS Samoa 820|TO Tonga 800',
};
const REGIONS = Object.keys(LANDS), CONT = { sea: 'as', as: 'as', eu: 'eu', am: 'am', af: 'af', oc: 'oc' };
export const NATIONS = Object.fromEntries(REGIONS.flatMap((r) => LANDS[r].split('|').map((s) => {
  const [, code, name, str] = s.match(/^(\S+) (.+) (\d+)$/);
  return [code, { code, name, region: r, cont: CONT[r], str: +str, flag: String.fromCodePoint(...[...code].map((c) => 0x1f1a5 + c.charCodeAt(0))) }];
})));
const CODES = Object.keys(NATIONS);
const TEAMS_VN = ['Bình Định', 'Cần Thơ', 'Đà Nẵng', 'Thanh Hóa', 'Quân đội', 'Hà Nội', 'TP.HCM'], TEAMS = ['Miền Tây', 'Miền Đông', 'Miền Nam', 'Miền Bắc', 'Sinh viên', 'Quân đội', 'Thủ đô'];

const CONT_NAME = { as: 'châu Á', eu: 'châu Âu', am: 'châu Mỹ', af: 'châu Phi', oc: 'châu Đại Dương' };
const GAMES_NAME = { as: 'ASIAD', eu: 'Đại hội châu Âu', am: 'Đại hội châu Mỹ', af: 'Đại hội châu Phi', oc: 'Đại hội Thái Bình Dương' };
/** g = hệ số giải (G-1…G-20); hạng nhất được g × 10 điểm. */
export const EVENTS = {
  nat: { name: () => 'Vô địch quốc gia', g: 0 },
  open1: { name: () => 'Giải mở rộng', g: 1 },
  open2: { name: () => 'Giải mở rộng', g: 2 },
  region: { name: (n) => (n.region === 'sea' ? 'SEA Games' : 'Đại hội khu vực'), g: 1 },
  cont: { name: (n) => 'Vô địch ' + CONT_NAME[n.cont], g: 4 },
  games: { name: (n) => GAMES_NAME[n.cont], g: 4 },
  gp: { name: () => 'Grand Prix', g: 6 },
  final: { name: () => 'Chung kết Grand Prix', g: 10 },
  world: { name: () => 'Vô địch thế giới', g: 14 },
  qual: { name: () => 'Vòng loại Olympic', g: 0 },
  oly: { name: () => 'Olympic', g: 20 },
};
export const YEARS = [
  ['nat', 'open1', 'open2', 'region', 'world'],
  ['nat', 'open2', 'cont', 'games', 'gp'],
  ['nat', 'gp', 'world', 'region', 'final'],
  ['nat', 'open2', 'qual', 'oly'],
];

/** Điểm theo hạng (Điều 2): 60% mỗi bậc, từ hạng 9 trở đi 70%. Olympic có đấu vớt nên có bảng riêng. */
const SHARE = { 1: 1, 2: 0.6, 3: 0.36, 5: 0.216, 7: 0.216, 9: 0.1512, 11: 0.1512, 17: 0.10584 }, OLY = { 1: 200, 2: 120, 3: 72, 5: 43.2, 7: 30.24, 9: 21.17, 11: 14.82 };
export const award = (g, place) => (g === 20 ? OLY[place] : Math.round(g * 10 * SHARE[place] * 100) / 100);

const shuffle = (a, rng) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// ---------- sự nghiệp ----------
export function newCareer(me, rng = Math.random) {
  const C = { v: 1, me, year: 1, i: 0, pts: {}, str: {}, nat: 0, cont: 0, quota: [], cup: null, last: null, medals: [0, 0, 0] };
  for (const c of CODES) { C.pts[c] = [0, 0]; C.str[c] = NATIONS[c].str + Math.round((rng() - 0.5) * 120); }
  // hai năm trước đó đã có người thi đấu nên bảng xếp hạng không trống
  for (const y of [2, 3]) { for (const id of YEARS[y]) if (id !== 'nat') runOthers(C, id, [], rng); newYear(C); }
  C.quota = [];
  return C;
}
const newYear = (C) => { for (const c of CODES) C.pts[c] = [0, C.pts[c][0]]; C.nat = 0; }; // Điều 5: sau 12 tháng còn một nửa, sau 24 tháng thì hết
export const points = (C, c = C.me) => Math.round((C.pts[c][0] + C.pts[c][1] / 2) * 100) / 100;
/** Bảng xếp hạng thế giới; bằng điểm thì mình đứng sau. */
export const ranking = (C) => CODES.map((c) => ({ c, pts: points(C, c) })).sort((a, b) => b.pts - a.pts || (a.c === C.me) - (b.c === C.me));
export const rankOf = (C, c = C.me) => ranking(C).findIndex((r) => r.c === c) + 1;
const calendar = (C) => YEARS[(C.year - 1) % 4];
export const describe = (C, id) => ({ id, g: EVENTS[id].g, name: EVENTS[id].name(NATIONS[C.me]) });
export const season = (C) => calendar(C).map((id, i) => ({ ...describe(C, id), now: i === C.i, past: i < C.i }));
export const eventNow = (C) => describe(C, calendar(C)[C.i]);

const top5 = (C) => ranking(C).slice(0, 5).map((r) => r.c);
const team = (C) => (C.nat > 0 && C.nat <= 3) || rankOf(C) <= 32;
/** Điều kiện dự giải: [đủ chưa, chữ hiện cho người chơi]. */
export function need(C, id) {
  switch (id) {
    case 'open2': return [points(C) >= 3, 'Từ 3 điểm'];
    case 'region': case 'cont': return [team(C), 'Huy chương quốc gia hoặc top 32'];
    case 'games': return [(C.cont > 0 && C.cont <= 5) || points(C) >= 40, 'Tứ kết châu lục hoặc 40 điểm'];
    case 'gp': return [rankOf(C) <= 32, 'Top 32 thế giới'];
    case 'world': return [points(C) >= 20, 'Từ 20 điểm'];
    case 'final': return [rankOf(C) <= 16, 'Top 16 thế giới'];
    case 'qual': return top5(C).includes(C.me) ? [false, 'Top 5: vào thẳng Olympic'] : [team(C), 'Huy chương quốc gia hoặc top 32'];
    case 'oly': return [C.quota.includes(C.me), 'Top 5 hoặc qua vòng loại'];
    default: return [true, ''];
  }
}

/** Ai dự giải `id` ở nhóm nước `group`. Có mình thì mình chiếm một suất. */
function field(C, id, group, withMe, rng) {
  const rest = ranking(C).map((r) => r.c).filter((c) => c !== C.me), room = (id === 'world' ? 32 : 16) - (withMe ? 1 : 0), mine = withMe ? [C.me] : [];
  const by = { region: (c) => NATIONS[c].region === group, cont: (c) => NATIONS[c].cont === group, open1: (c) => C.str[c] < 1420, open2: (c) => C.str[c] < 1620 };
  if (id === 'oly') return [...new Set([...C.quota, ...rest])].slice(0, 16); // 14 suất đã giành, còn lại là chủ nhà và suất đặc cách
  if (id === 'qual') { const out = top5(C); return [...mine, ...rest.filter((c) => by.cont(c) && !out.includes(c)).slice(0, room)]; }
  if (id === 'open1' || id === 'open2') return [...mine, ...shuffle(rest.filter(by[id]), rng).slice(0, room)];
  const ok = by[id === 'games' ? 'cont' : id];
  return [...mine, ...(ok ? rest.filter(ok) : rest).slice(0, room)];
}
const quotas = (group) => (group === 'oc' ? 1 : 2); // suất Olympic của mỗi vòng loại châu lục

// ---------- bốc thăm và nhánh đấu ----------
/** Thứ tự hạt giống trong nhánh: 1 và 2 chỉ gặp nhau ở chung kết. */
const seedOrder = (n) => { let a = [1]; while (a.length < n) a = a.flatMap((s) => [s, a.length * 2 + 1 - s]); return a; };

/** `codes` đã xếp theo hạng: nửa trên là hạt giống (tối đa 8), còn lại bốc thăm. Thiếu người thì hạt giống cao được miễn vòng đầu. */
export function draw(id, codes, rng = Math.random, stop = 1) {
  const size = 2 ** Math.ceil(Math.log2(Math.max(4, codes.length))), k = Math.min(8, size / 2), order = seedOrder(size), byes = size - codes.length;
  const slot = Array(size).fill(undefined);
  codes.slice(0, k).forEach((c, i) => { slot[order.indexOf(i + 1)] = c; });
  for (let i = 1; i <= byes; i++) slot[order.indexOf(i) ^ 1] = null;
  const lots = shuffle(codes.slice(k), rng);
  for (let i = 0; i < size; i++) if (slot[i] === undefined) slot[i] = lots.pop();
  const ms = [];
  for (let i = 0; i < size; i += 2) ms.push(pair(slot[i], slot[i + 1]));
  return { id, stop, seeds: codes.slice(0, k), stages: [{ k: stageOf(ms.length), ms }] };
}
const pair = (a, b) => ({ a, b, w: a && b ? '' : a || b, s: '' }), stageOf = (n) => ({ 16: 'r32', 8: 'r16', 4: 'qf', 2: 'sf', 1: 'f' }[n]);
export const STAGE = { r32: 'Vòng 1/16', r16: 'Vòng 1/8', qf: 'Tứ kết', sf: 'Bán kết', rep: 'Đấu vớt', br: 'Tranh đồng', f: 'Chung kết' };
export const loser = (m) => (m.w === m.a ? m.b : m.a);
const at = (cup, k) => cup.stages.find((s) => s.k === k)?.ms || [];

/** Vòng kế tiếp khi vòng cuối đã xong, null = hết giải. */
function nextStage(cup) {
  const { k, ms } = cup.stages.at(-1), pairs = (a) => { const o = []; for (let i = 0; i < a.length; i += 2) o.push(pair(a[i], a[i + 1])); return o; };
  if (k === 'f' || (k === 'sf' && cup.stop === 2)) return null; // vòng loại Olympic: vào chung kết là có suất, không đánh nữa
  if (k === 'sf' && cup.id === 'oly') { // đấu vớt: những người thua hai võ sĩ vào chung kết đánh với nhau…
    const lost = (w, r) => loser(at(cup, r).find((m) => m.w === w));
    return { k: 'rep', ms: ms.map(({ w }) => pair(lost(w, 'r16'), lost(w, 'qf'))) };
  }
  if (k === 'rep') { const sf = at(cup, 'sf'); return { k: 'br', ms: ms.map((m, i) => pair(m.w, loser(sf[1 - i]))) }; } // …người thắng gặp người thua bán kết nhánh kia
  if (k === 'br') return { k: 'f', ms: pairs(at(cup, 'sf').map((m) => m.w)) };
  return { k: stageOf(ms.length / 2), ms: pairs(ms.map((m) => m.w)) };
}

/** Đấu hết các trận không có mình. @returns {{m:object, k:string}|null} trận của mình đang chờ, null = giải đã xong */
export function advance(C, cup, rng = Math.random) {
  for (;;) {
    const { k, ms } = cup.stages.at(-1);
    for (const m of ms) {
      if (m.w || m.a === C.me || m.b === C.me) continue;
      const p = 1 / (1 + 10 ** ((strength(C, m.b) - strength(C, m.a)) / 400));
      m.w = rng() < p ? m.a : m.b;
      const two = rng() < 0.6 ? 0 : 1;
      m.s = m.w === m.a ? `2–${two}` : `${two}–2`;
    }
    const mine = ms.find((m) => !m.w);
    if (mine) return { m: mine, k };
    const next = nextStage(cup);
    if (!next) return null;
    cup.stages.push(next);
  }
}

/** Hạng của từng người khi giải đã xong. */
export function places(cup) {
  const out = {}, put = (k, p) => { for (const m of at(cup, k)) if (loser(m)) out[loser(m)] = p; };
  put('r32', 17); put('r16', cup.id === 'oly' ? 11 : 9); put('qf', cup.id === 'oly' ? 9 : 5); put('sf', 3); put('rep', 7); put('br', 5); put('f', 2);
  for (const m of at(cup, 'br')) out[m.w] = 3;
  for (const m of cup.stages.at(-1).ms) out[m.w] = 1; // vòng loại Olympic có hai người cùng hạng 1
  return out;
}

/** Cộng điểm cho cả giải. G-1 tới G-3 phải thắng ít nhất một trận, được miễn đấu không tính. */
function settle(C, cup) {
  const pl = places(cup), { g } = EVENTS[cup.id], won = new Set(cup.stages.flatMap((s) => s.ms).filter((m) => m.a && m.b).map((m) => m.w));
  if (cup.id === 'qual') C.quota.push(...Object.keys(pl).filter((c) => pl[c] === 1));
  else if (g) for (const c in pl) if (g > 3 || won.has(c)) C.pts[c][0] += award(g, pl[c]);
  return pl;
}

/** Giải cùng cấp của các nhóm nước khác, và giải mình không dự. */
function runOthers(C, id, skip, rng) {
  const groups = id === 'region' ? REGIONS : ['cont', 'games', 'qual'].includes(id) ? Object.keys(CONT_NAME) : id.startsWith('open') ? [0, 1, 2] : [0];
  if (id === 'qual') C.quota.push(...top5(C));
  const cups = groups.filter((g) => !skip.includes(g)).map((g) => draw(id, byRank(C, field(C, id, g, false, rng)), rng, id === 'qual' ? quotas(g) : 1));
  for (const cup of cups) { advance({ ...C, me: '' }, cup, rng); settle(C, cup); }
}
const byRank = (C, codes) => { const r = ranking(C).map((x) => x.c); return [...codes].sort((a, b) => r.indexOf(a) - r.indexOf(b)); };
const groupOf = (C, id) => (id === 'region' ? NATIONS[C.me].region : ['cont', 'games', 'qual'].includes(id) ? NATIONS[C.me].cont : 0);

/** Vào giải hiện tại: bốc thăm. */
export function enter(C, rng = Math.random) {
  const { id } = eventNow(C), g = groupOf(C, id);
  const codes = id === 'nat' ? shuffle([C.me, ...TEAMS.map((_, i) => '#' + i)], rng) : byRank(C, field(C, id, g, true, rng));
  C.cup = draw(id, codes, rng, id === 'qual' ? quotas(g) : 1);
  advance(C, C.cup, rng);
}
/** Ghi kết quả trận của mình rồi cho các trận khác chạy tiếp. @param {number[]} s số hiệp thắng [mình, đối thủ] */
export function played(C, win, s, rng = Math.random) {
  const { m } = advance(C, C.cup, rng), left = m.a === C.me;
  m.w = win === left ? m.a : m.b;
  m.s = left ? `${s[0]}–${s[1]}` : `${s[1]}–${s[0]}`;
  advance(C, C.cup, rng);
}
/** Trận kế tiếp của mình, null nếu hết. */
export const bout = (C) => { const { k, ms } = C.cup.stages.at(-1), m = ms.find((x) => !x.w); return m ? { k, foe: m.a === C.me ? m.b : m.a } : null; };

/** Kết thúc giải đang đánh, hoặc bỏ qua giải hiện tại: cộng điểm, sang giải sau. */
export function finish(C, rng = Math.random) {
  const ev = eventNow(C), { id } = ev, cup = C.cup, before = rankOf(C);
  let place = 0, pts = 0, podium = [];
  if (cup) {
    const had = C.pts[C.me][0], pl = settle(C, cup);
    place = pl[C.me]; pts = Math.round((C.pts[C.me][0] - had) * 100) / 100;
    podium = [1, 2, 3].flatMap((p) => Object.keys(pl).filter((c) => pl[c] === p)).slice(0, 4);
    if (place <= 3 && id !== 'qual') C.medals[place - 1]++;
    if (id === 'nat') C.nat = place;
    if (id === 'cont') C.cont = place;
  } else if (id === 'cont') C.cont = 0;
  if (id !== 'nat') runOthers(C, id, cup ? [groupOf(C, id)] : [], rng);
  C.cup = null;
  C.last = { ...ev, place, pts, podium, before, rank: rankOf(C), year: C.year, quota: id === 'qual' && C.quota.includes(C.me) };
  if (id === 'oly') C.quota = [];
  if (++C.i >= calendar(C).length) { C.i = 0; C.year++; newYear(C); }
  return C.last;
}

/** Sức của một võ sĩ. Đối thủ trong nước mạnh dần theo từng năm. */
export const strength = (C, c) => (c[0] === '#' ? 700 + 50 * c[1] + 50 * Math.min(6, C.year - 1) : C.str[c]);
export function who(C, c) {
  if (c[0] !== '#') return NATIONS[c];
  return { code: c, flag: NATIONS[C.me].flag, name: (C.me === 'VN' ? TEAMS_VN : TEAMS)[c[1]] };
}
