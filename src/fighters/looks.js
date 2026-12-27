/** Gương mặt của võ sĩ: chọn theo quốc gia và tên nên cùng một người thì lúc nào cũng cùng một mặt. Chỉ là hình ảnh, không đụng tới luật. */
/** id → [tên hiện ở trang chọn, nữ?, độ sáng da của ảnh gốc]. Ba lưới chung, hong, referee nằm trong fighter.glb, còn lại mỗi người một file head_*.glb. */
export const FACES = {
  chung: ['Khoa', 0, 1], bao: ['Bảo', 0, 0.88], minjun: ['Min-jun', 0, 1], hong: ['Leo', 0, 1], omar: ['Omar', 0, 0.82], nils: ['Nils', 0, 1], kofi: ['Kofi', 0, 0.5],
  linh: ['Linh', 1, 1], thu: ['Thu', 1, 0.88], mina: ['Mina', 1, 0.88], anna: ['Anna', 1, 1], ada: ['Ada', 1, 0.5],
};
/** Tên Việt đổi thành tên này khi game không để tiếng Việt. */
export const ABROAD = { chung: 'Kai', bao: 'Rico', linh: 'Yuna', thu: 'Maya' };
/** Nước → gương mặt có thể gặp: [các nước, nam, nữ]; dòng đầu tiên khớp thì lấy. */
export const FACE_SETS = [
  ['KR CN JP TW HK MO MN', 'minjun chung', 'linh thu'],
  ['VN TH PH SG ID MY MM LA TL KH BN', 'chung bao minjun', 'linh thu'],
  ['UZ KZ KG TJ NP BT', 'chung bao omar', 'linh thu mina'],
  ['IR AF IN PK LK JO SA LB QA AE PS BH OM TR AZ TN EG MA', 'omar', 'mina'],
  ['US GB FR BE CA', 'hong nils kofi', 'anna ada mina'],
  ['BR CU DO CO', 'hong omar kofi', 'mina ada'],
  ['MX CL AR ES IT GR', 'hong omar', 'mina anna'],
  ['CI NE SN ML NG BF KE PG FJ TO WS', 'kofi', 'ada'],
  ['AU NZ HR HU RS PL DK DE', 'nils hong', 'anna'],
].map(([a, m, w]) => [a.split(' '), m.split(' '), w.split(' ')]);
/** Độ sáng da theo nước, 1 = như ảnh gốc của 'chung'. */
export const TONES = { TH: 0.9, PH: 0.88, ID: 0.86, MY: 0.88, MM: 0.86, LA: 0.9, TL: 0.72, KH: 0.86, BN: 0.88, SG: 0.95, KR: 0.99, IN: 0.7, PK: 0.78, LK: 0.66, NP: 0.82, BT: 0.86, PG: 0.5, FJ: 0.55, TO: 0.62, WS: 0.62, CU: 0.7, DO: 0.66, BR: 0.82, CO: 0.85, MX: 0.88, EG: 0.8, MA: 0.84, TN: 0.86 };

export const isWoman = (id) => !!FACES[id]?.[1];
const hash = (s) => [...s].reduce((h, c) => (h * 31 + c.codePointAt(0)) % 99991, 7);
/** @param {string} name  @param {string} code mã nước, rỗng = nước nào cũng được  @param {boolean} women  @param {string} not mặt của người kia: tránh nếu còn mặt khác */
export function look(name, code, women, not = '') {
  const set = FACE_SETS.find((s) => s[0].includes(code)), all = set ? set[women ? 2 : 1] : Object.keys(FACES).filter((k) => isWoman(k) === !!women);
  const list = all.filter((k) => k !== not), h = hash(name), who = (list.length ? list : all)[h % (list.length || all.length)];
  const tone = Math.min(1.15, Math.max(0.72, (TONES[code] ?? FACES[who][2]) / FACES[who][2])) * (0.95 + 0.1 * ((h >> 4) % 11) / 10);
  return { who, tone, style: (h >> 3) % 4 };
}
/** Của người chơi: mặt tự chọn, da như ảnh, thế thủ chuẩn. */
export const mine = (id) => ({ who: FACES[id] ? id : 'chung', tone: 1, style: 0 });

/** Đồ trang trí, chỉ đổi hình; giá ở server/shop.js. Giáp, mũ luôn xanh đỏ để không nhầm người. App: core/looks.gd. */
/** Võ phục: tên, màu vải, màu cổ và sọc (trống = cổ đen, không sọc), hoạ tiết (1 lửa, 2 ngân hà, 3 vằn hổ, 4 vảy rồng) trong surface.js. */
export const KITS = {
  trang: ['Truyền thống', '#ffffff'], vang: ['Sọc vàng', '#ffffff', '#e8a800'], ngoc: ['Sọc ngọc', '#ffffff', '#00a58e'], tim: ['Sọc tím', '#ffffff', '#7a3ff2'], dem: ['Đen vàng', '#3a3d49', '#ffc21a'],
  ho: ['Vằn hổ', '#ffffff', '#e8750a', 3], lua: ['Rồng lửa', '#ffffff', '#d8300a', 1], sao: ['Ngân hà', '#5a5f8f', '#8fd8ff', 2], rong: ['Rồng vàng', '#23252e', '#ffcb3d', 4],
};
/** Đai: tên, màu, màu nửa kia. */
export const BELTS = { den: ['Đai đen'], poom: ['Đai poom', '', '#c01524'], vang: ['Đai đen vàng', '', '#e8a800'], trang: ['Đai trắng', '#e4e6ea'], kim: ['Đai kim', '#f2b10c', '#14151c'] };
/** Hiệu ứng khi mình đá trúng: tên, màu [đỏ, lục, lam] theo ánh sáng thật, số tia. */
export const HITS = { goc: ['Bình thường'], lua: ['Lửa', [1, 0.36, 0.06], 0], bang: ['Băng', [0.25, 0.75, 1], 6], set: ['Sấm sét', [1, 0.85, 0.2], 11], kim: ['Hào quang', [1, 0.72, 0.12], 18] };
/** Sân đấu: tên; màu ở core/arena.js. */
export const MATS = { blue: ['Xanh giải đấu'], ngoc: ['Xanh ngọc'], cam: ['Hoàng hôn'], dem: ['Đêm hội'], tuyet: ['Băng tuyết'], kim: ['Võ đài vàng'] };
