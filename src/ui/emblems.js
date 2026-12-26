/** Huy hiệu từng giải, tự vẽ (SVG 64×64), và hai màu nền của giải đó. Không dùng biểu trưng thật của giải nào. */
const poly = (n, r, r2 = r, a0 = -90) => Array.from({ length: n * 2 }, (_, i) => { const a = ((a0 + (i * 180) / n) * Math.PI) / 180, q = i % 2 ? r2 : r; return `${(32 + q * Math.cos(a)).toFixed(1)} ${(32 + q * Math.sin(a)).toFixed(1)}`; }).join(' ');
const star = (r, y = 32, fill = '#ffd65c') => `<g transform="translate(0 ${y - 32})"><polygon points="${poly(5, r, r * 0.42)}" fill="${fill}"/></g>`;
/** Vành lá hai bên. */
const laurel = (r, fill) => [-1, 1].map((s) => Array.from({ length: 7 }, (_, i) => { const a = 200 - i * 22, x = 32 + s * r * Math.sin((a * Math.PI) / 180) * -1, y = 32 - r * Math.cos((a * Math.PI) / 180); return `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="5.2" ry="2.3" fill="${fill}" transform="rotate(${s * (a - 125)} ${x.toFixed(1)} ${y.toFixed(1)})"/>`; }).join('')).join('');
/** Cả hình và nửa phải. */
const SHAPE = {
  shield: ['M32 2 58 10v21c0 16-10 26-26 31C16 57 6 47 6 31V10z', 'M32 2 58 10v21c0 16-10 26-26 31z'],
  hex: ['M32 2 59 17v30L32 62 5 47V17z', 'M32 2 59 17v30L32 62z'],
  round: ['M32 2a30 30 0 1 1 0 60 30 30 0 0 1 0-60z', 'M32 2a30 30 0 0 1 0 60z'],
  gem: ['M18 5h28l15 18-29 38L3 23z', 'M32 5h14l15 18-29 38z'],
};
/** Khung: viền kim loại, lòng một màu, nửa phải tối hơn để có khối. */
const frame = (shape, c, rim) => `<path d="${SHAPE[shape][0]}" fill="${rim}"/><g transform="translate(32 32) scale(.88) translate(-32 -32)"><path d="${SHAPE[shape][0]}" fill="${c}"/><path d="${SHAPE[shape][1]}" fill="#000" opacity=".2"/></g>`;
const GOLD = '#f2b83a', SILVER = '#dfe7f5', line = (d, w = 2.6, c = '#fff') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const KICK = `<circle cx="22" cy="19" r="4.6" fill="#fff"/>${line('M24 27 30 37', 6.5)}${line('M30 37 27 52', 5)}${line('M31 36 51 18', 5)}${line('M24 27 16 33 20 38', 3.6)}`;
const FLAME = '<path d="M33 9c1 7 9 10 9 19a10 10 0 0 1-20 0c0-5 3-7 4-11 2 2 3 4 3 6 3-4 5-8 4-14z" fill="#ff8a2a"/><path d="M32.5 20c.5 4 4.5 5.5 4.5 9.5a5 5 0 0 1-10 0c0-3 2-4 2.5-6 1.2 1 1.5 2 1.5 3 1-2 1.7-4 1.5-6.5z" fill="#ffe07a"/>';
const CUP = '<path d="M22 15h20v3h7v4c0 5-3.5 8-8 8.6A11 11 0 0 1 34.5 36v5H41v6H23v-6h6.5v-5a11 11 0 0 1-6.5-5.4C18.5 30 15 27 15 22v-4h7zm0 6.5h-3.5c0 2.5 1.3 4.3 3.5 5.2zm20 0v5.2c2.2-.9 3.5-2.7 3.5-5.2z" fill="#ffd65c"/>';
/** Chữ M vẽ bằng nét, vì Godot không vẽ chữ trong SVG. */
const gp = (n) => frame('hex', '#0c6fc4', SILVER) + line('M12 23h9M9.5 29h8M12 47h40', 2, '#7fd0ff') + line('M23 41 27 24 32.500 35 40 24 41 41', 4.4) + star(5.5, 15) + [0, 1, 2].map((i) => `<circle cx="${25 + i * 7}" cy="52.5" r="2.3" fill="${i < n ? '#ffd65c' : '#0a3f73'}"/>`).join('');

/** id: [màu nền tối, màu sáng, hình] */
const E = {
  nat: ['#5c0d16', '#e0303c', frame('shield', '#c81f2d', GOLD) + `<circle cx="32" cy="29" r="17" fill="none" stroke="#ffd65c" stroke-width="1.6"/><circle cx="32" cy="29" r="20" fill="none" stroke="#ffd65c" stroke-width="1" stroke-dasharray="1.5 2.4"/>` + star(14, 30) + line('M20 53c4-3 8-3 12 0 4-3 8-3 12 0', 2.2, '#ffd65c')],
  open1: ['#0c3f34', '#1fa67a', frame('hex', '#16845f', SILVER) + KICK],
  open2: ['#4a2a08', '#e08a2a', frame('hex', '#cf6f16', SILVER) + KICK + star(4.5, 54)],
  region: ['#0a3e57', '#1fb3d6', frame('round', '#0f8fb8', GOLD) + `<path d="M19 35a13 13 0 0 1 26 0z" fill="#ffd65c"/>` + Array.from({ length: 7 }, (_, i) => { const a = Math.PI + (i * Math.PI) / 6; return line(`M${(32 + 16.5 * Math.cos(a)).toFixed(1)} ${(35 + 16.5 * Math.sin(a)).toFixed(1)} ${(32 + 21 * Math.cos(a)).toFixed(1)} ${(35 + 21 * Math.sin(a)).toFixed(1)}`, 2.6, '#ffd65c'); }).join('') + line('M12 40c5-3 8-3 13 0s9 3 14 0 8-3 13 0M17 47c4-3 7-3 11 0s7 3 11 0 5-2.5 8-1', 2.8)],
  cont: ['#0b4430', '#2fbf6b', frame('round', '#168a4c', GOLD) + `<polygon points="${poly(4, 23, 6)}" fill="#fff"/><polygon points="${poly(4, 14, 5, -45)}" fill="#ffd65c"/><circle cx="32" cy="32" r="4" fill="#168a4c"/>`],
  games: ['#5b2108', '#f0702c', frame('round', '#b8391a', GOLD) + FLAME + '<path d="M22 38h20l-4 5H26z" fill="#ffd65c"/><path d="M27.5 44h9L33.5 57h-3z" fill="#fff"/>'],
  gp1: ['#08305c', '#1f8df0', gp(1)], gp2: ['#08305c', '#1f8df0', gp(2)], gp3: ['#08305c', '#1f8df0', gp(3)],
  final: ['#1d1650', '#7a5cf5', frame('hex', '#4a34b8', GOLD) + CUP + line('M22 53h20', 3, '#ffd65c')],
  chal: ['#123a4c', '#38a8b8', frame('gem', '#1c7c92', SILVER) + line('M17 23h30M24 23l8 28 8-28-8-13z', 2)],
  slam: ['#3a0f3f', '#d64ad0', frame('gem', '#8d1f9b', GOLD) + '<path d="M18.5 9.5 24 23h16l5.5-13.5z" fill="#e9a5f2"/><path d="M24 23h16l-8 30z" fill="#fff" opacity=".9"/><path d="M8 23h16l8 30zM56 23H40l-8 30z" fill="#c25fd0"/>' + star(6, 29)],
  cup: ['#4a1604', '#ff7a1a', frame('shield', '#c2410c', GOLD) + FLAME.replaceAll('<path', '<path transform="translate(-9 -5) scale(1.28)"') + CUP.replace('<path', '<path transform="translate(9.6 18) scale(.7)"')],
  qual: ['#14304a', '#4f86c6', frame('hex', '#2a5c93', SILVER) + '<path d="M13 22h38v7a3.5 3.5 0 0 0 0 7v7H13v-7a3.5 3.5 0 0 0 0-7z" fill="#fff"/><path d="M40 24v3m0 3v3m0 3v3" stroke="#2a5c93" stroke-width="2"/>' + `<g transform="translate(-5 .5)">${star(7, 32, '#f2a81f')}</g>`],
  oly: ['#3d2a06', '#e8b12c', frame('round', '#14265c', GOLD) + laurel(23, '#ffd65c') + `<g transform="translate(5.5 5.5) scale(.83)">${FLAME}</g>` + '<path d="M24 40h16l-3 4H27z" fill="#fff"/><path d="M28.5 45h7L33.5 53h-3z" fill="#fff"/>'],
};

/** Cánh hai bên khiên, `n` lông mỗi bên. */
const wings = (n, c, edge) => [-1, 1].map((s) => Array.from({ length: n }, (_, i) => { const y = 34 + i * 6.5, x = 31.5 - i * 4, p = (dx, dy) => `${(32 + s * dx).toFixed(1)} ${dy.toFixed(1)}`; return `<path d="M${p(12, y - 8)} Q${p(x - 7, y - 9)} ${p(x, y - 22 + i * 2)} Q${p(x + 0.5, y - 5)} ${p(12, y + 7)}z" fill="${i % 2 ? edge : c}" stroke="${edge}" stroke-width=".8" stroke-linejoin="round"/>`; }).reverse().join('')).join('');
/** Khiên của bậc: viền, lòng, sọc chéo sáng, hình người đá ở giữa. */
const crestOf = (shape, c, rim, lit) => `<g transform="translate(32 30) scale(.74) translate(-32 -32)">${frame(shape, c, rim)}<path d="M14 40 40 8h8L18 46z" fill="${lit}" opacity=".28"/>`;
const CROWN = '<g transform="translate(6.400 1) scale(.8)"><path d="M20 11 25.500 14.500 32 6l6.500 8.500L44 11l-2.500 9h-19z" fill="#ffd65c" stroke="#b9740c" stroke-width="1.200" stroke-linejoin="round"/><circle cx="32" cy="5" r="2.200" fill="#fff"/><circle cx="19.500" cy="10" r="1.800" fill="#fff"/><circle cx="44.500" cy="10" r="1.800" fill="#fff"/></g>';
const small = (g, k = 0.8, y = 32) => `<g transform="translate(32 ${y}) scale(${k}) translate(-32 -34)">${g}</g>`;
/** Hình của sáu bậc hạng online, bậc càng cao càng nhiều chi tiết. Nấc (1–3) là số vạch dưới khiên. */
const RANKS = [
  crestOf('shield', '#8a4a22', '#d08a52', '#ffd9b0') + small(KICK) + '</g>',
  wings(2, '#d5deec', '#94a5c2') + crestOf('shield', '#5c6f92', '#e3eaf6', '#fff') + small(KICK) + '</g>',
  wings(3, '#ffd65c', '#e09a14') + crestOf('shield', '#c47a08', '#ffe08a', '#fff') + small(KICK) + '</g>',
  wings(3, '#a6f0e6', '#45b9b4') + crestOf('hex', '#0f7f86', '#d6fbf6', '#fff') + small(KICK) + '</g>',
  wings(3, '#a8d4ff', '#4a8cf0') + crestOf('hex', '#2347c8', '#cfe6ff', '#9fd0ff') + '<path d="M32 4 38 12 32 22 26 12z" fill="#e8f6ff"/><path d="M32 4 38 12 32 22z" fill="#8cc4ff"/>' + small(KICK, 0.74, 37) + '</g>',
  `<g transform="translate(0 4.500)">` + wings(3, '#ffd65c', '#e8304b') + crestOf('round', '#7a1230', '#ffd65c', '#ff9a5c') + laurel(23, '#ffd65c') + small(KICK, 0.74, 32) + '</g></g>' + CROWN,
];
const PIP = ['#d08a52', '#dfe7f5', '#ffd65c', '#8ff0e4', '#8cc4ff'];
/** @param {number} t bậc 0–5  @param {number} n nấc 1–3, 0 = không chia nấc */
export const rankMark = (t, n) => `<svg class="em rk" viewBox="0 0 64 64" aria-hidden="true">${RANKS[t]}${Array.from({ length: n }, (_, i) => { const x = 32 + (i - (n - 1) / 2) * 9; return `<path d="M${x - 3.6} 57.500 ${x} 54l3.600 3.500L${x} 62z" fill="${PIP[t]}" stroke="#14213d" stroke-width="1.200"/>`; }).join('')}</svg>`;
const of = (e) => E[e.id];
/** @param {{id:string}} e giải, xem describe() */
export const emblem = (e) => `<svg class="em" viewBox="0 0 64 64" aria-hidden="true">${of(e)[2]}</svg>`;
export const tint = (e) => `--e1:${of(e)[0]};--e2:${of(e)[1]}`;
export const EMBLEMS = Object.keys(E);
