/**
 * Luật của chế độ Giải đấu: mỗi mùa đi từ Đại hội toàn quốc tới Olympic, hệ số giải, điểm xếp hạng, điều kiện dự, bốc thăm, nhánh đấu.
 * Không đụng tới đồ hoạ. Căn cứ: WT Ranking Bylaw 30/09/2024 và thể thức chọn suất LA28 (xem RESEARCH.md §8).
 */

import { nameOf, vnName } from './names.js';

// mã nước (cờ), tên, sức mạnh theo thang điểm xếp hạng của máy (presetFor). Đây là số của game, xếp dựa trên kết quả hạng cân trung bình
// ở SEA Games 2025, ASIAD 2026 và Olympic 2024; không phải xếp hạng thật.
const LANDS = {
  sea: 'VN Việt Nam 1320|TH Thái Lan 1560|PH Philippines 1360|ID Indonesia 1340|MY Malaysia 1230|SG Singapore 1150|KH Campuchia 1080|LA Lào 980|MM Myanmar 1140|BN Brunei 820|TL Timor-Leste 920',
  as: 'KR Hàn Quốc 1880|IR Iran 1860|UZ Uzbekistan 1820|JO Jordan 1750|CN Trung Quốc 1690|KZ Kazakhstan 1640|TW Đài Bắc Trung Hoa 1580|SA Ả Rập Xê Út 1370|JP Nhật Bản 1390|MN Mông Cổ 1330|IN Ấn Độ 1220|KG Kyrgyzstan 1200|TJ Tajikistan 1180|LB Liban 1150|AF Afghanistan 1180|PK Pakistan 1140|HK Hồng Kông 1120|NP Nepal 1090|QA Qatar 1080|AE UAE 1070|PS Palestine 1060|LK Sri Lanka 980|MO Ma Cao 960|BH Bahrain 950|OM Oman 930|BT Bhutan 900',
  eu: 'TR Thổ Nhĩ Kỳ 1740|GB Anh 1750|IT Ý 1740|FR Pháp 1690|ES Tây Ban Nha 1650|HR Croatia 1620|RS Serbia 1640|AZ Azerbaijan 1610|HU Hungary 1580|DK Đan Mạch 1600|GR Hy Lạp 1430|DE Đức 1400|BE Bỉ 1420|PL Ba Lan 1340',
  am: 'US Mỹ 1660|MX Mexico 1580|BR Brazil 1620|CA Canada 1390|CL Chile 1330|CU Cuba 1330|DO CH Dominica 1250|AR Argentina 1240|CO Colombia 1240',
  af: 'TN Tunisia 1760|CI Bờ Biển Ngà 1570|EG Ai Cập 1520|MA Maroc 1400|ML Mali 1330|NE Niger 1330|BF Burkina Faso 1290|SN Senegal 1150|NG Nigeria 1140|KE Kenya 1050',
  oc: 'AU Úc 1310|NZ New Zealand 1100|PG Papua New Guinea 880|FJ Fiji 850|WS Samoa 820|TO Tonga 800',
};
const REGIONS = Object.keys(LANDS), CONT = { sea: 'as', as: 'as', eu: 'eu', am: 'am', af: 'af', oc: 'oc' };
export const NATIONS = Object.fromEntries(REGIONS.flatMap((r) => LANDS[r].split('|').map((s) => {
  const [, code, name, str] = s.match(/^(\S+) (.+) (\d+)$/);
  return [code, { code, name, region: r, cont: CONT[r], str: +str, flag: code === 'TW' ? '🏳️' : String.fromCodePoint(...[...code].map((c) => 0x1f1a5 + c.charCodeAt(0))) }];
})));
/**
 * 34 tỉnh thành (từ 01/07/2025) và hai ngành, đúng 36 đoàn của Đại hội Thể thao toàn quốc 2026. Thứ tự là hạng môn taekwondo
 * ở đại hội đó (vàng, bạc, đồng), bằng huy chương thì bằng điểm; dự mà trắng tay 770; bảy đoàn không dự 710, yếu nhất.
 */
export const UNITS = Object.fromEntries(('HCM TP.HCM 1080|DNG Đà Nẵng 1050|HN Hà Nội 1030|VL Vĩnh Long 1010|GL Gia Lai 1000|LĐ Lâm Đồng 980|ĐT Đồng Tháp 960|AG An Giang 950|SL Sơn La 940|QĐ Quân đội 930|CA Công an 910|QN Quảng Ninh 890|HY Hưng Yên 880|TH Thanh Hóa 880'
  + '|HUE Huế 860|LCH Lai Châu 860|LC Lào Cai 860|CT Cần Thơ 840|KH Khánh Hòa 840|CM Cà Mau 820|ĐN Đồng Nai 820|HP Hải Phòng 820|NA Nghệ An 820|TNG Thái Nguyên 800|ĐL Đắk Lắk 770|LS Lạng Sơn 770|PT Phú Thọ 770|QNG Quảng Ngãi 770|TN Tây Ninh 770'
  + '|BN Bắc Ninh 710|CB Cao Bằng 710|ĐB Điện Biên 710|HT Hà Tĩnh 710|NB Ninh Bình 710|QT Quảng Trị 710|TQ Tuyên Quang 710')
  .split('|').map((s, i) => { const [, code, name, str] = s.match(/^(\S+) (.+) (\d+)$/); return [code, { code, name, str: +str, i }]; }));
const TEAMS = ['Miền Tây', 'Miền Đông', 'Miền Nam', 'Miền Bắc', 'Sinh viên', 'Quân đội', 'Thủ đô'];

const CONT_NAME = { as: 'châu Á', eu: 'châu Âu', am: 'châu Mỹ', af: 'châu Phi', oc: 'châu Đại Dương' };
const GAMES_NAME = { as: 'ASIAD', eu: 'Đại hội châu Âu', am: 'Đại hội châu Mỹ', af: 'Đại hội châu Phi', oc: 'Đại hội Thái Bình Dương' };
/** g = hệ số giải (G-1…G-20); hạng nhất được g × 10 điểm. */
export const EVENTS = {
  nat: { name: () => 'Đại hội toàn quốc', g: 0 },
  open1: { name: () => 'Vietnam Open', g: 1 },
  open2: { name: () => 'Korea Open', g: 2 },
  region: { name: (n) => (n.region === 'sea' ? 'SEA Games' : 'Đại hội khu vực'), g: 1 },
  cont: { name: (n) => 'Vô địch ' + CONT_NAME[n.cont], g: 4 },
  games: { name: (n) => GAMES_NAME[n.cont], g: 4 },
  gp1: { name: () => 'Grand Prix Rome', g: 6 },
  gp2: { name: () => 'Grand Prix Muju', g: 6 },
  gp3: { name: () => 'Grand Prix Paris', g: 6 },
  final: { name: () => 'Grand Prix Final', g: 10 },
  chal: { name: () => 'Grand Slam Challenge', g: 2 },
  slam: { name: () => 'Grand Slam', g: 0 },
  qual: { name: () => 'Vòng loại Olympic', g: 0 },
  oly: { name: () => 'Olympic', g: 20 },
};
/** Một mùa. Ngoài đời các đại hội cách nhau 2–4 năm; dồn vào một mùa để thấy trọn đường lên Olympic. */
export const CALENDAR = ['nat', 'open1', 'region', 'open2', 'cont', 'games', 'gp1', 'gp2', 'gp3', 'final', 'chal', 'slam', 'qual', 'oly'];

/** Điểm theo hạng (Điều 2): 60% mỗi bậc, từ hạng 9 trở đi 70%. Olympic có đấu vớt nên có bảng riêng. */
const SHARE = { 1: 1, 2: 0.6, 3: 0.36, 5: 0.216, 7: 0.216, 9: 0.1512, 11: 0.1512, 17: 0.10584 }, OLY = { 1: 200, 2: 120, 3: 72, 5: 43.2, 7: 30.24, 9: 21.17, 11: 14.82 };
export const award = (g, place) => (g === 20 ? OLY[place] : Math.round(g * 10 * SHARE[place] * 100) / 100);

const shuffle = (a, rng) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// ---------- sự nghiệp ----------
const CODES = Object.keys(NATIONS), slamPts = (place) => Math.round(100 * SHARE[place]); // điểm Grand Slam: thật không công bố, đây là số của game
/** @param {string} [unit] tỉnh thành hoặc ngành, chỉ khi chọn Việt Nam */
export function newCareer(me, unit = '', rng = Math.random) {
  const C = { v: 3, me, unit, seed: Math.floor(rng() * 1e6), year: 1, i: 0, pts: {}, str: {}, cup: null, medals: [0, 0, 0] };
  for (const c of CODES) { C.pts[c] = [0, 0]; C.str[c] = NATIONS[c].str + Math.round((rng() - 0.5) * 80); }
  clean(C);
  // hai mùa trước đó đã có người thi đấu nên bảng xếp hạng không trống
  for (let y = 0; y < 2; y++) { for (const id of CALENDAR) if (id !== 'nat') runOthers(C, id, [], rng); newYear(C); }
  return C;
}
/** Bản lưu của lịch giải cũ: giữ tỉnh thành, điểm, huy chương; đánh lại mùa hiện tại. */
export function migrate(C, rng = Math.random) {
  if (C.v === 3) return C;
  for (const c of CODES) { C.pts[c] ||= [0, 0]; C.str[c] ||= NATIONS[c].str; }
  C.unit ||= ''; C.seed ??= Math.floor(rng() * 1e6);
  Object.assign(C, { v: 3, i: 0, cup: null });
  return clean(C);
}
/** Những thứ tính theo từng mùa: người vào tứ kết châu lục, vào chung kết chặng Grand Prix, có vé Grand Slam, có vé Olympic, điểm mùa Grand Prix và Grand Slam, hạng của mình ở từng giải. */
const clean = (C) => Object.assign(C, { nat: 0, qf: [], gpf: [], slamIn: [], quota: [], tour: {}, slam: {}, hist: [] });
const newYear = (C) => { for (const c of CODES) C.pts[c] = [0, C.pts[c][0]]; clean(C); }; // Điều 5: sau 12 tháng còn một nửa, sau 24 tháng thì hết; ở đây một mùa tính là 12 tháng
export const points = (C, c = C.me) => Math.round((C.pts[c][0] + C.pts[c][1] / 2) * 100) / 100;
/** Bảng xếp hạng thế giới; bằng điểm thì mình đứng sau, còn lại ai mạnh hơn đứng trước. */
export const ranking = (C) => CODES.map((c) => ({ c, pts: points(C, c) })).sort((a, b) => b.pts - a.pts || (a.c === C.me) - (b.c === C.me) || C.str[b.c] - C.str[a.c]);
export const rankOf = (C, c = C.me) => ranking(C).findIndex((r) => r.c === c) + 1;
export const describe = (C, id) => ({ id, g: EVENTS[id].g, name: EVENTS[id].name(NATIONS[C.me]) });
export const season = (C) => CALENDAR.map((id, i) => ({ ...describe(C, id), now: i === C.i, past: i < C.i, place: C.hist[i] || 0 }));
export const eventNow = (C) => describe(C, CALENDAR[C.i]);

/** Bảng điểm cộng dồn: mùa Grand Prix (`tour`) hoặc Grand Slam (`slam`). */
export const table = (C, key) => { const r = ranking(C).map((x) => x.c); return Object.entries(C[key]).map(([c, pts]) => ({ c, pts })).sort((a, b) => b.pts - a.pts || r.indexOf(a.c) - r.indexOf(b.c)); };
/** Vé Olympic không phải đánh vòng loại: đầu bảng Grand Slam và 5 người đầu bảng thế giới. */
const direct = (C) => { const s = table(C, 'slam')[0]?.c; return [...ranking(C).map((r) => r.c).filter((c) => c !== s).slice(0, 5), ...(s ? [s] : [])]; };
const team = (C) => (C.nat > 0 && C.nat <= (C.unit ? 5 : 3)) || rankOf(C) <= 32; // nước khác chỉ có 8 đội nên phải có huy chương
const teamText = (C) => `${C.unit ? 'Tứ kết' : 'Huy chương'} đại hội toàn quốc hoặc top 32 thế giới`;
/** Điều kiện dự giải: [đủ chưa, chữ hiện cho người chơi]. */
export function need(C, id) {
  switch (id) {
    case 'open2': case 'chal': return [points(C) >= 3, 'Từ 3 điểm xếp hạng'];
    case 'region': case 'cont': return [team(C), teamText(C)];
    case 'games': return [C.qf.includes(C.me) || rankOf(C) <= 32, `Tứ kết Vô địch ${CONT_NAME[NATIONS[C.me].cont]} hoặc top 32 thế giới`];
    case 'gp1': case 'gp2': case 'gp3': return [rankOf(C) <= 32, 'Top 32 thế giới'];
    case 'final': return [C.gpf.includes(C.me) || rankOf(C) <= 10, 'Vào chung kết một chặng Grand Prix hoặc top 10'];
    case 'slam': return [C.slamIn.includes(C.me), 'Vào chung kết Challenge hoặc vô địch một giải Grand Prix'];
    case 'qual': return direct(C).includes(C.me) ? [false, 'Đã có vé thẳng tới Olympic'] : [team(C), teamText(C)];
    case 'oly': return [(C.quota.length ? C.quota : direct(C)).includes(C.me), 'Top 5 thế giới, nhất Grand Slam, hoặc qua vòng loại'];
    default: return [true, ''];
  }
}

// số người trong nhánh đấu, theo giải thật (RESEARCH.md §8); không ghi thì 16
const SIZE = { open1: 32, open2: 32, cont: 32, gp1: 32, gp2: 32, gp3: 32, slam: 8 };
/** Số nước của cả giải, khi nhiều hơn số người ở hạng cân của mình. */
export const lands = (C, id) => (id === 'oly' ? 60 : NATIONS[C.me].cont === 'as' ? { cont: 43, games: 35 }[id] : 0) || 0;
/** Những người dự, để giới thiệu giải; giải mở rộng thì tới lúc bốc thăm mới biết chắc là ai. */
export const entrants = (C, id) => (id === 'nat' ? natField(C, () => 0) : field(C, id, groupOf(C, id), true, () => 0));
/** Ai dự giải `id` ở nhóm nước `group`. Có mình thì mình chiếm một suất. */
function field(C, id, group, withMe, rng) {
  const rest = ranking(C).map((r) => r.c).filter((c) => c !== C.me), room = (SIZE[id] || 16) - (withMe ? 1 : 0), mine = withMe ? [C.me] : [];
  const by = { region: (c) => NATIONS[c].region === group, cont: (c) => NATIONS[c].cont === group, open1: (c) => C.str[c] < 1420, open2: (c) => C.str[c] < 1620, chal: (c) => C.str[c] < 1700 };
  const first = (list, ok = () => true) => [...mine, ...[...new Set([...list, ...rest])].filter((c) => c !== C.me && ok(c)).slice(0, room)]; // người có vé trước, thiếu thì lấy theo xếp hạng
  if (id === 'oly') return [...new Set([...C.quota, ...rest])].slice(0, 16); // 15 suất đã giành, còn lại là chủ nhà hoặc đặc cách
  if (id === 'qual') { const out = direct(C); return first([], (c) => by.cont(c) && !out.includes(c)); }
  if (id === 'open1' || id === 'open2' || id === 'chal') return [...mine, ...shuffle(rest.filter(by[id]), rng).slice(0, room)];
  if (id === 'games') return first(C.qf, by.cont);
  if (id === 'final') return first(C.gpf);
  if (id === 'slam') return first(C.slamIn);
  return first([], by[id]);
}
/** Đại hội toàn quốc: Việt Nam đủ 36 đoàn. Nước khác thì 8 đội vùng. Đã xếp theo sức mạnh. */
function natField(C, rng) {
  if (!C.unit) return shuffle([C.me, ...TEAMS.map((_, i) => '#' + i)], rng);
  const others = Object.keys(UNITS).filter((u) => u !== C.unit), str = (c) => UNITS[c === C.me ? C.unit : c.slice(1)].str;
  return [C.me, ...others.map((u) => '#' + u)].sort((a, b) => str(b) - str(a));
}
const quotas = (group) => (group === 'oc' ? 1 : 2); // suất Olympic của mỗi vòng loại châu lục

// ---------- bốc thăm và nhánh đấu ----------
/** Thứ tự hạt giống trong nhánh: 1 và 2 chỉ gặp nhau ở chung kết. */
const seedOrder = (n) => { let a = [1]; while (a.length < n) a = a.flatMap((s) => [s, a.length * 2 + 1 - s]); return a; };

/** `codes` đã xếp theo hạng: nửa trên là hạt giống (tối đa 8), còn lại bốc thăm. Thiếu người thì hạt giống cao được miễn vòng đầu. */
export function draw(id, codes, rng = Math.random, stop = 1) {
  if (codes.length > 32) { // vòng loại: những đoàn xếp cuối đấu lấy các chỗ còn lại của nhánh 32
    const n = codes.length - 32, low = shuffle(codes.slice(-2 * n), rng), cup = draw(id, [...codes.slice(0, -2 * n), ...low.slice(0, n).map((_, i) => '?' + i)], rng, stop);
    return { ...cup, main: cup.stages[0].ms, stages: [{ k: 'pre', ms: low.slice(0, n).map((c, i) => pair(c, low[n + i])) }] };
  }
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
export const STAGE = { pre: 'Vòng loại', r32: 'Vòng 1/16', r16: 'Vòng 1/8', qf: 'Tứ kết', sf: 'Bán kết', rep: 'Đấu vớt', br: 'Tranh đồng', f: 'Chung kết' };
export const loser = (m) => (m.w === m.a ? m.b : m.a);
const at = (cup, k) => cup.stages.find((s) => s.k === k)?.ms || [];

/** Vòng kế tiếp khi vòng cuối đã xong, null = hết giải. */
function nextStage(cup) {
  const { k, ms } = cup.stages.at(-1), pairs = (a) => { const o = []; for (let i = 0; i < a.length; i += 2) o.push(pair(a[i], a[i + 1])); return o; };
  if (k === 'pre') { const real = (c) => (c?.[0] === '?' ? ms[c[1]].w : c); return { k: 'r32', ms: cup.main.map((m) => pair(real(m.a), real(m.b))) }; }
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
  put('pre', 33); put('r32', 17); put('r16', cup.id === 'oly' ? 11 : 9); put('qf', cup.id === 'oly' ? 9 : 5); put('sf', 3); put('rep', 7); put('br', 5); put('f', 2);
  for (const m of at(cup, 'br')) out[m.w] = 3;
  for (const m of cup.stages.at(-1).ms) out[m.w] = 1; // vòng loại Olympic có hai người cùng hạng 1
  return out;
}

/** Cộng điểm cho cả giải. G-1 tới G-3 phải thắng ít nhất một trận, được miễn đấu không tính. */
function settle(C, cup) {
  const pl = places(cup), { g } = EVENTS[cup.id], won = new Set(cup.stages.flatMap((s) => s.ms).filter((m) => m.a && m.b).map((m) => m.w));
  const top = (n) => Object.keys(pl).filter((c) => pl[c] <= n), add = (key, pts) => { for (const c in pl) C[key][c] = Math.round(((C[key][c] || 0) + pts(pl[c])) * 100) / 100; };
  if (cup.id === 'cont') C.qf.push(...top(5));
  if (cup.id.startsWith('gp')) { C.gpf.push(...top(2)); add('tour', (p) => award(g, p)); }
  if (cup.id === 'chal') C.slamIn.push(...top(2)); else if (['gp1', 'gp2', 'gp3', 'final'].includes(cup.id)) C.slamIn.push(...top(1));
  if (cup.id === 'slam') add('slam', slamPts);
  if (cup.id === 'qual') C.quota.push(...top(1));
  else if (g) for (const c in pl) if (g > 3 || won.has(c)) C.pts[c][0] += award(g, pl[c]);
  return pl;
}

/** Giải cùng cấp của các nhóm nước khác, và giải mình không dự. */
function runOthers(C, id, skip, rng) {
  const groups = id === 'region' ? REGIONS : ['cont', 'games', 'qual'].includes(id) ? Object.keys(CONT_NAME) : id.startsWith('open') ? [0, 1, 2] : [0];
  if (id === 'qual') C.quota.push(...direct(C));
  const cups = groups.filter((g) => !skip.includes(g)).map((g) => draw(id, byRank(C, field(C, id, g, false, rng)), rng, id === 'qual' ? quotas(g) : 1));
  for (const cup of cups) { advance({ ...C, me: '' }, cup, rng); settle(C, cup); }
}
const byRank = (C, codes) => { const r = ranking(C).map((x) => x.c); return [...codes].sort((a, b) => r.indexOf(a) - r.indexOf(b)); };
const groupOf = (C, id) => (id === 'region' ? NATIONS[C.me].region : ['cont', 'games', 'qual'].includes(id) ? NATIONS[C.me].cont : 0);

/** Vào giải hiện tại: bốc thăm. */
export function enter(C, rng = Math.random) {
  const { id } = eventNow(C), g = groupOf(C, id);
  const codes = id === 'nat' ? natField(C, rng) : byRank(C, field(C, id, g, true, rng));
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
/** Trận kế tiếp của mình, null nếu hết. Ô trên của cặp đấu là giáp xanh (CHUNG), ô dưới là giáp đỏ. */
export const bout = (C) => { const { k, ms } = C.cup.stages.at(-1), m = ms.find((x) => !x.w); return m ? { k, ...(m.a === C.me ? { side: 'chung', foe: m.b } : { side: 'hong', foe: m.a }) } : null; };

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
  }
  if (id !== 'nat') runOthers(C, id, cup ? [groupOf(C, id)] : [], rng);
  C.cup = null;
  C.hist[C.i] = place;
  const last = { ...ev, place, pts, podium, before, rank: rankOf(C), year: C.year, quota: id === 'qual' && C.quota.includes(C.me), slam: id === 'slam' && place ? slamPts(place) : 0 };
  if (++C.i >= CALENDAR.length) { C.i = 0; C.year++; newYear(C); }
  return last;
}

/** Sức của một võ sĩ. Đối thủ trong nước mạnh dần theo từng mùa. */
export const strength = (C, c) => (c[0] !== '#' ? C.str[c] : (UNITS[c.slice(1)]?.str ?? 700 + 50 * c[1]) + 40 * Math.min(6, C.year - 1));
/** Từ bán kết trở lên không có luật chênh 15 điểm. */
export const LATE = ['sf', 'br', 'f'];
const BASE = { nat: 820, open1: 900, region: 950, open2: 1050, cont: 1130, games: 1200, gp1: 1300, gp2: 1330, gp3: 1360, final: 1480, chal: 1250, slam: 1500, qual: 1380, oly: 1500 };
const ROUND = { pre: 0, r32: 0, r16: 80, qf: 220, rep: 260, sf: 360, br: 360, f: 480 };
/** Mức máy của đối thủ: theo tầm giải, càng vào sâu càng căng (chung kết giải nhỏ khó hơn vòng ngoài giải lớn), cộng sức riêng của người đó. */
export const levelOf = (C, k, foe) => Math.round(0.65 * (BASE[C.cup.id] + ROUND[k]) + 0.35 * strength(C, foe));
/** Tên võ sĩ, tên gọi ngắn, đoàn, cờ (tỉnh thành thì là mã). Của mình thì tên do người chơi đặt. */
export function who(C, c, id) {
  const home = id === 'nat' && c === C.me && UNITS[C.unit], u = home || (c[0] === '#' && UNITS[c.slice(1)]), n = NATIONS[c[0] === '#' ? C.me : c];
  const p = u ? vnName(C.seed, u.i) : c[0] === '#' ? nameOf(C.seed + 7 * c[1] + 3, C.me) : nameOf(C.seed, c);
  return { ...p, team: u ? u.name : c[0] === '#' ? TEAMS[c[1]] : n.name, flag: n.flag, crest: u ? u.code : '' };
}
