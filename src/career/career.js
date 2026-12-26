/**
 * Luật của chế độ Giải đấu: mỗi mùa đi từ Đại hội toàn quốc tới Olympic, hệ số giải, điểm xếp hạng, điều kiện dự, bốc thăm, nhánh đấu.
 * Không đụng tới đồ hoạ. Căn cứ: WT Ranking Bylaw 30/09/2024 và thể thức chọn suất LA28 (xem RESEARCH.md §8).
 */

import { nameOf, vnName } from './names.js';
import { tr } from '../core/lang.js';
import { keep, recall } from './record.js';

// mã nước (cờ), tên, sức mạnh theo thang điểm của máy (presetFor). Tính từ huy chương các giải lớn 2023–2026, giải càng lớn và càng gần
// đây càng nặng; nước không có huy chương 1000. Công thức và nguồn: RESEARCH.md §8.
const LANDS = {
  sea: 'TH Thái Lan 1720|PH Philippines 1410|VN Việt Nam 1350|SG Singapore 1160|ID Indonesia 1150|MY Malaysia 1100|MM Myanmar 1080|LA Lào 1030|TL Timor-Leste 1030|KH Campuchia 1000|BN Brunei 1000',
  as: 'KR Hàn Quốc 1950|IR Iran 1840|CN Trung Quốc 1820|UZ Uzbekistan 1800|JO Jordan 1590|TW Đài Bắc Trung Hoa 1580|KZ Kazakhstan 1430|SA Ả Rập Xê Út 1330|JP Nhật Bản 1200|IN Ấn Độ 1140|PK Pakistan 1060|LB Liban 1050|AF Afghanistan 1030|MN Mông Cổ 1000|KG Kyrgyzstan 1000|TJ Tajikistan 1000|HK Hồng Kông 1000|NP Nepal 1000|QA Qatar 1000|AE UAE 1000|PS Palestine 1000|LK Sri Lanka 1000|MO Ma Cao 1000|BH Bahrain 1000|OM Oman 1000|BT Bhutan 1000',
  eu: 'TR Thổ Nhĩ Kỳ 1820|HR Croatia 1620|HU Hungary 1620|GB Anh 1580|FR Pháp 1550|IT Ý 1460|ES Tây Ban Nha 1440|BE Bỉ 1430|RS Serbia 1410|GR Hy Lạp 1380|AZ Azerbaijan 1360|PL Ba Lan 1290|DK Đan Mạch 1190|DE Đức 1190',
  am: 'BR Brazil 1800|US Mỹ 1660|MX Mexico 1520|CA Canada 1480|CO Colombia 1370|CU Cuba 1290|CL Chile 1260|AR Argentina 1240|DO CH Dominica 1200',
  af: 'TN Tunisia 1620|CI Bờ Biển Ngà 1540|EG Ai Cập 1520|MA Maroc 1450|NE Niger 1330|SN Senegal 1280|ML Mali 1270|NG Nigeria 1240|BF Burkina Faso 1240|KE Kenya 1050',
  oc: 'AU Úc 1220|PG Papua New Guinea 1020|FJ Fiji 1010|TO Tonga 1010|NZ New Zealand 1000|WS Samoa 1000',
};
const REGIONS = Object.keys(LANDS), CONT = { sea: 'as', as: 'as', eu: 'eu', am: 'am', af: 'af', oc: 'oc' };
export const NATIONS = Object.fromEntries(REGIONS.flatMap((r) => LANDS[r].split('|').map((s) => {
  const [, code, name, str] = s.match(/^(\S+) (.+) (\d+)$/);
  return [code, { code, name: tr(name), region: r, cont: CONT[r], str: +str, flag: code === 'TW' ? '🏳️' : String.fromCodePoint(...[...code].map((c) => 0x1f1a5 + c.charCodeAt(0))) }];
})));
/**
 * 34 tỉnh thành (từ 01/07/2025) và hai ngành, đúng 36 đoàn của Đại hội Thể thao toàn quốc 2026. Thứ tự là hạng môn taekwondo
 * ở đại hội đó (vàng, bạc, đồng), bằng huy chương thì bằng điểm; dự mà trắng tay 870; bảy đoàn không dự 800, yếu nhất.
 */
export const UNITS = Object.fromEntries(('HCM TP.HCM 1250|DNG Đà Nẵng 1210|HN Hà Nội 1190|VL Vĩnh Long 1160|GL Gia Lai 1150|LĐ Lâm Đồng 1130|ĐT Đồng Tháp 1100|AG An Giang 1090|SL Sơn La 1080|QĐ Quân đội 1070|CA Công an 1040|QN Quảng Ninh 1020|HY Hưng Yên 1010|TH Thanh Hóa 1010'
  + '|HUE Huế 980|LCH Lai Châu 980|LC Lào Cai 980|CT Cần Thơ 960|KH Khánh Hòa 960|CM Cà Mau 930|ĐN Đồng Nai 930|HP Hải Phòng 930|NA Nghệ An 930|TNG Thái Nguyên 910|ĐL Đắk Lắk 870|LS Lạng Sơn 870|PT Phú Thọ 870|QNG Quảng Ngãi 870|TN Tây Ninh 870'
  + '|BN Bắc Ninh 800|CB Cao Bằng 800|ĐB Điện Biên 800|HT Hà Tĩnh 800|NB Ninh Bình 800|QT Quảng Trị 800|TQ Tuyên Quang 800')
  .split('|').map((s, i) => { const [, code, name, str] = s.match(/^(\S+) (.+) (\d+)$/); return [code, { code, name, str: +str, i }]; }));
export const TEAMS = [tr('Miền Tây'), tr('Miền Đông'), tr('Miền Nam'), tr('Miền Bắc'), tr('Sinh viên'), tr('Quân đội'), tr('Thủ đô')];

const CONT_NAME = { as: tr('châu Á'), eu: tr('châu Âu'), am: tr('châu Mỹ'), af: tr('châu Phi'), oc: tr('châu Đại Dương') };
const GAMES_NAME = { as: tr('Đại hội châu Á'), eu: tr('Đại hội châu Âu'), am: tr('Đại hội châu Mỹ'), af: tr('Đại hội châu Phi'), oc: tr('Đại hội Thái Bình Dương') };
/** Tên giải tự đặt, đừng dùng tên giải thật (Olympic, SEA Games, Grand Prix…) vì là nhãn hiệu. g = hệ số giải (G-1…G-20); hạng nhất được g × 10 điểm; up = mức máy cộng thêm ở giải đó (xem levelOf). */
export const EVENTS = {
  nat: { name: () => tr('Đại hội toàn quốc'), g: 0 },
  open1: { name: () => tr('Cúp Rồng Vàng'), g: 1 },
  open2: { name: () => tr('Cúp Bạch Hổ'), g: 2 },
  region: { name: (n) => (n.region === 'sea' ? tr('Cúp Đông Nam Á') : tr('Cúp khu vực')), g: 1 },
  cont: { name: (n) => tr('Vô địch %s', CONT_NAME[n.cont]), g: 4, up: 100 },
  games: { name: (n) => GAMES_NAME[n.cont], g: 4, up: 150 },
  gp1: { name: () => 'Masters Rome', g: 6, up: 200 },
  gp2: { name: () => 'Masters Busan', g: 6, up: 200 },
  gp3: { name: () => 'Masters Paris', g: 6, up: 200 },
  final: { name: () => 'Masters Final', g: 10, up: 300 },
  chal: { name: () => tr('Vòng loại Siêu Cúp'), g: 2, up: 150 },
  slam: { name: () => tr('Siêu Cúp'), g: 0, up: 350 },
  qual: { name: () => tr('Vòng loại Thế giới'), g: 0, up: 200 },
  oly: { name: () => tr('Đại hội Thế giới'), g: 20, up: 400 },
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
  const C = { v: 4, me, unit, seed: Math.floor(rng() * 1e6), year: 1, i: 0, pts: {}, str: {}, cup: null, medals: [0, 0, 0], log: [] };
  for (const c of CODES) { C.pts[c] = [0, 0]; C.str[c] = NATIONS[c].str; }
  clean(C);
  // hai mùa trước đó đã có người thi đấu nên bảng xếp hạng không trống
  for (let y = 0; y < 2; y++) { for (const id of CALENDAR) if (id !== 'nat') runOthers(C, id, [], rng); newYear(C); }
  // điểm khởi đầu chia lại theo thành tích thật, để bảng xếp hạng mùa đầu giống ngoài đời
  const rest = CODES.filter((c) => c !== me).sort((a, b) => NATIONS[b].str - NATIONS[a].str), pts = rest.map((c) => C.pts[c]).sort((a, b) => b[1] - a[1]);
  rest.forEach((c, i) => { C.pts[c] = pts[i]; });
  for (const c of CODES) C.str[c] = NATIONS[c].str;
  return C;
}
/** Bản lưu cũ. v3: chỉ đổi sang bảng sức mạnh mới. Cũ hơn (lịch giải khác): giữ tỉnh thành, điểm, huy chương; đánh lại mùa hiện tại. */
export function migrate(C, rng = Math.random) {
  if (C.v === 4) return recall(C);
  for (const c of CODES) { C.pts[c] ||= [0, 0]; C.str[c] = NATIONS[c].str; }
  if (C.v === 3) { C.v = 4; return recall(C); }
  C.unit ||= ''; C.seed ??= Math.floor(rng() * 1e6);
  Object.assign(C, { v: 4, i: 0, cup: null });
  return clean(C);
}
/** Những thứ tính theo từng mùa: người vào tứ kết châu lục, vào chung kết chặng Grand Prix, có vé Grand Slam, có vé Olympic, điểm mùa Grand Prix và Grand Slam, hạng của mình ở từng giải. */
const clean = (C) => Object.assign(C, { nat: 0, qf: [], gpf: [], slamIn: [], quota: [], tour: {}, slam: {}, hist: [] });
const newYear = (C) => { for (const c of CODES) { C.pts[c] = [0, C.pts[c][0]]; C.str[c] = Math.round(0.7 * C.str[c] + 0.3 * NATIONS[c].str); } clean(C); }; // Điều 5: sau 12 tháng còn một nửa, sau 24 tháng thì hết; ở đây một mùa tính là 12 tháng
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
export const team = (C) => (C.nat > 0 && C.nat <= (C.unit ? 5 : 3)) || rankOf(C) <= 32; // nước khác chỉ có 8 đội nên phải có huy chương
const teamText = (C) => tr('%s đại hội toàn quốc hoặc top 32 thế giới', tr(C.unit ? 'Tứ kết' : 'Huy chương'));
/** Điều kiện dự giải: [đủ chưa, chữ hiện cho người chơi]. */
export function need(C, id) {
  switch (id) {
    case 'open2': case 'chal': return [points(C) >= 3, tr('Từ 3 điểm xếp hạng')];
    case 'region': if (C.story?.trial === 'lost' && rankOf(C) > 32) return [false, tr('Thua trận đấu tuyển')]; // rơi xuống: cùng điều kiện với cont
    case 'cont': return [team(C), teamText(C)];
    case 'games': return [C.qf.includes(C.me) || rankOf(C) <= 32, tr('Tứ kết Vô địch %s hoặc top 32 thế giới', CONT_NAME[NATIONS[C.me].cont])];
    case 'gp1': case 'gp2': case 'gp3': return [rankOf(C) <= 32, tr('Top 32 thế giới')];
    case 'final': return [C.gpf.includes(C.me) || rankOf(C) <= 10, tr('Vào chung kết một chặng Masters hoặc top 10')];
    case 'slam': return [C.slamIn.includes(C.me), tr('Vào chung kết Vòng loại Siêu Cúp hoặc vô địch một giải Masters')];
    case 'qual': return direct(C).includes(C.me) ? [false, tr('Đã có vé thẳng tới Đại hội Thế giới')] : [team(C), teamText(C)];
    case 'oly': return [(C.quota.length ? C.quota : direct(C)).includes(C.me), tr('Top 5 thế giới, nhất Siêu Cúp, hoặc qua vòng loại')];
    default: return [true, ''];
  }
}

// số người trong nhánh đấu, theo giải thật (RESEARCH.md §8); không ghi thì 16
const SIZE = { open1: 32, open2: 32, cont: 32, gp1: 32, gp2: 32, gp3: 32, slam: 8 };
/** Số nước của cả giải, khi nhiều hơn số người ở hạng cân của mình. */
export const lands = (C, id) => (id === 'oly' ? 60 : NATIONS[C.me].cont === 'as' ? { cont: 43, games: 35 }[id] : 0) || 0;
/** Những người dự, để giới thiệu giải; giải mở rộng thì tới lúc bốc thăm mới biết chắc là ai. */
export const entrants = (C, id) => (id === 'nat' ? natField(C) : field(C, id, groupOf(C, id), true, () => 0));
/** Ai dự giải `id` ở nhóm nước `group`. Có mình thì mình chiếm một suất. */
function field(C, id, group, withMe, rng) {
  const rest = ranking(C).map((r) => r.c).filter((c) => c !== C.me), room = (SIZE[id] || 16) - (withMe ? 1 : 0), mine = withMe ? [C.me] : [];
  const by = { region: (c) => NATIONS[c].region === group, cont: (c) => NATIONS[c].cont === group, open1: (c) => C.str[c] < 1360, open2: (c) => C.str[c] < 1540, chal: (c) => C.str[c] < 1680 };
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
function natField(C) {
  if (!C.unit) return [...TEAMS.map((_, i) => '#' + i).reverse(), C.me];
  const others = Object.keys(UNITS).filter((u) => u !== C.unit), str = (c) => UNITS[c === C.me ? C.unit : c.slice(1)].str;
  return [C.me, ...others.map((u) => '#' + u)].sort((a, b) => str(b) - str(a));
}
const quotas = (group) => (group === 'oc' ? 1 : 2); // suất Olympic của mỗi vòng loại châu lục

// ---------- bốc thăm và nhánh đấu ----------
/** Thứ tự hạt giống trong nhánh: 1 và 2 chỉ gặp nhau ở chung kết. */
const seedOrder = (n) => { let a = [1]; while (a.length < n) a = a.flatMap((s) => [s, a.length * 2 + 1 - s]); return a; };

/**
 * `codes` đã xếp theo sức mạnh: nửa trên là hạt giống (tối đa 8), còn lại bốc thăm. Hạt giống 1 và 2 ở hai đầu nhánh; nhóm 3–4 và nhóm 5–8
 * bốc thăm chỗ trong nhóm, nên 4 người đầu chỉ gặp nhau từ bán kết. Thiếu người thì hạt giống cao được miễn vòng đầu.
 */
export function draw(id, codes, rng = Math.random, stop = 1) {
  if (codes.length > 32) { // vòng loại: những đoàn xếp cuối đấu lấy các chỗ còn lại của nhánh 32
    const n = codes.length - 32, low = shuffle(codes.slice(-2 * n), rng), cup = draw(id, [...codes.slice(0, -2 * n), ...low.slice(0, n).map((_, i) => '?' + i)], rng, stop);
    return { ...cup, main: cup.stages[0].ms, stages: [{ k: 'pre', ms: low.slice(0, n).map((c, i) => pair(c, low[n + i])) }] };
  }
  const size = 2 ** Math.ceil(Math.log2(Math.max(4, codes.length))), k = Math.min(8, size / 2), order = seedOrder(size), byes = size - codes.length;
  const pos = order.map((_, i) => order.indexOf(i + 1)), at = [...pos.slice(0, 2), ...shuffle(pos.slice(2, 4), rng), ...shuffle(pos.slice(4, 8), rng), ...pos.slice(8)];
  const slot = Array(size).fill(undefined);
  codes.slice(0, k).forEach((c, i) => { slot[at[i]] = c; });
  for (let i = 0; i < byes; i++) slot[at[i] ^ 1] = null;
  const lots = shuffle(codes.slice(k), rng);
  for (let i = 0; i < size; i++) if (slot[i] === undefined) slot[i] = lots.pop();
  const ms = [];
  for (let i = 0; i < size; i += 2) ms.push(pair(slot[i], slot[i + 1]));
  return { id, stop, seeds: codes.slice(0, k), stages: [{ k: stageOf(ms.length), ms }] };
}
const pair = (a, b) => ({ a, b, w: a && b ? '' : a || b, s: '' }), stageOf = (n) => ({ 16: 'r32', 8: 'r16', 4: 'qf', 2: 'sf', 1: 'f' }[n]);
export const STAGE = { pre: tr('Vòng loại'), r32: tr('Vòng 1/16'), r16: tr('Vòng 1/8'), qf: tr('Tứ kết'), sf: tr('Bán kết'), rep: tr('Đấu vớt'), br: tr('Tranh đồng'), f: tr('Chung kết') };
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

/** Khả năng `a` thắng `b`: hơn 100 điểm sức mạnh thì 64%, hơn 400 thì 91%. */
const chance = (C, a, b) => 1 / (1 + 10 ** ((strength(C, b) - strength(C, a)) / 400));

/** Đấu hết các trận không có mình. @returns {{m:object, k:string}|null} trận của mình đang chờ, null = giải đã xong */
export function advance(C, cup, rng = Math.random) {
  for (;;) {
    const { k, ms } = cup.stages.at(-1);
    for (const m of ms) {
      if (m.w || m.a === C.me || m.b === C.me) continue;
      m.w = rng() < chance(C, m.a, m.b) ? m.a : m.b;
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
  for (const { a, b, w } of cup.stages.flatMap((x) => x.ms)) { // phong độ: thắng người mạnh hơn thì lên nhiều; người thua mình không bị yếu đi, để các mùa sau vẫn khó
    if (!a || !b || a[0] === '#' || b[0] === '#') continue;
    const l = w === a ? b : a, d = 24 * (1 - chance(C, w, l));
    if (l !== C.me) C.str[w] += d;
    if (w !== C.me) C.str[l] -= d;
  }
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
  const cups = groups.filter((g) => !skip.includes(g)).map((g) => draw(id, bySeed(C, field(C, id, g, false, rng)), rng, id === 'qual' ? quotas(g) : 1));
  for (const cup of cups) { advance({ ...C, me: '' }, cup, rng); settle(C, cup); }
}
/** Hạt giống xếp theo sức mạnh của nước, dù ở giải nào. */
const bySeed = (C, codes) => [...codes].sort((a, b) => C.str[b] - C.str[a]);
const groupOf = (C, id) => (id === 'region' ? NATIONS[C.me].region : ['cont', 'games', 'qual'].includes(id) ? NATIONS[C.me].cont : 0);

/** Vào giải hiện tại: bốc thăm. */
export function enter(C, rng = Math.random) {
  const { id } = eventNow(C), g = groupOf(C, id);
  const codes = id === 'nat' ? natField(C) : bySeed(C, field(C, id, g, true, rng));
  C.cup = draw(id, codes, rng, id === 'qual' ? quotas(g) : 1);
  advance(C, C.cup, rng);
}
/** Ghi kết quả trận của mình rồi cho các trận khác chạy tiếp. @param {number[]} s số hiệp thắng [mình, đối thủ]  @param {string} d điểm từng hiệp */
export function played(C, win, s, rng = Math.random, d = '') {
  const { m } = advance(C, C.cup, rng), left = m.a === C.me;
  m.w = win === left ? m.a : m.b;
  m.s = left ? `${s[0]}–${s[1]}` : `${s[1]}–${s[0]}`;
  if (d) m.d = d;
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
  C.cup = C.camp = null;
  C.hist[C.i] = place;
  const last = { ...ev, place, pts, podium, before, rank: rankOf(C), year: C.year, quota: id === 'qual' && C.quota.includes(C.me), slam: id === 'slam' && place ? slamPts(place) : 0 };
  if (cup) keep(C, C.i, last, cup);
  if (++C.i >= CALENDAR.length) { C.i = 0; C.year++; newYear(C); }
  return last;
}

/** Sức của một võ sĩ. Đối thủ trong nước mạnh dần theo từng mùa. */
export const strength = (C, c) => (c[0] !== '#' ? C.str[c] : (UNITS[c.slice(1)]?.str ?? 800 + 60 * c[1]) + 40 * Math.min(6, C.year - 1));
/** Mức máy khi gặp `c` ở giải `id`: sức của họ cộng `up` của giải. Giải càng lớn thì ai cũng ở phong độ cao nhất, đội yếu ở Đại hội Thế giới cũng ngang mức Khó trở lên. */
export const levelOf = (C, c, id) => strength(C, c) + (EVENTS[id].up || 0);
/** Từ bán kết trở lên không có luật chênh 15 điểm. */
export const LATE = ['sf', 'br', 'f'];
/** Tên võ sĩ, tên gọi ngắn, đoàn, cờ (tỉnh thành thì là mã). Của mình thì tên do người chơi đặt. */
export function who(C, c, id) {
  const home = id === 'nat' && c === C.me && UNITS[C.unit], u = home || (c[0] === '#' && UNITS[c.slice(1)]), n = NATIONS[c[0] === '#' ? C.me : c];
  const p = u ? vnName(C.seed, u.i) : c[0] === '#' ? nameOf(C.seed, C.me, +c[1] + 1) : nameOf(C.seed, c);
  return { ...p, team: u ? u.name : c[0] === '#' ? TEAMS[c[1]] : n.name, flag: n.flag, crest: u ? u.code : '' };
}
