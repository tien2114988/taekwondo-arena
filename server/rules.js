/** Cách tính điểm xếp hạng và kiểm tra dữ liệu người chơi gửi lên. Hàm thuần để test được. */
export const START = 1000, FLOOR = 100;
const K = { pvp: 32, bot: 16 }; // thắng máy chỉ được nửa điểm

/** Điểm được/mất sau trận (kiểu Elo): thắng người mạnh hơn được nhiều hơn. */
export function change(mine, foe, won, bot = false) {
  const d = Math.round((bot ? K.bot : K.pvp) * ((won ? 1 : 0) - 1 / (1 + 10 ** ((foe - mine) / 400))));
  return Math.max(FLOOR - mine, d || (won ? 1 : -1));
}

/** Tên hiển thị: 2–16 ký tự, bỏ ký tự điều khiển và ký tự tàng hình. */
export function cleanName(s) {
  const n = [...String(s ?? '').normalize('NFC').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').replace(/\s+/g, ' ').trim()].slice(0, 16).join('').trim();
  return [...n].length >= 2 ? n : null;
}

const NAMES = ['Tuấn Kiệt', 'minhkhoa', 'Bảo Ngọc', 'Hoàng Long', 'thanhtam', 'Gia Bảo', 'Khánh Linh', 'ducanh', 'Quốc Huy', 'Phương Thảo', 'hainam', 'Nhật Minh', 'Trúc Anh', 'vietanh', 'Đăng Khoa', 'Hải Đăng', 'ngocmai', 'Thành Đạt', 'Mỹ Duyên', 'trunghieu', 'Anh Thư', 'Phúc Lâm', 'kimngan', 'Tiến Dũng', 'Hồng Phúc', 'baolong', 'Thu Hà', 'Công Vinh', 'lananh', 'Hữu Phước'];
/** Gương mặt người chơi chọn: chỉ là mã ngắn để máy kia vẽ, lạ thì bỏ. */
export const cleanLook = (s) => (/^[a-z]{2,10}$/.test(s) ? s : undefined);
/** Tên đơn vị in trên áo: chữ hoa, tối đa 10 ký tự, chỉ chữ, số, dấu cách, chấm, gạch nối. Trống = không có. */
export const cleanUnit = (s) => [...String(s ?? '').normalize('NFC').toUpperCase().replace(/[^\p{L}\p{N} .-]/gu, '').replace(/ +/g, ' ').trim()].slice(0, 10).join('').trim();
/** Tên và điểm cho đối thủ máy khi không có người: sát trình với người chơi, không trùng tên họ. */
export function stranger(name, pts, rnd = Math.random) {
  const list = NAMES.filter((n) => n !== name), n = list[Math.floor(rnd() * list.length)];
  return { name: rnd() < 0.4 ? n + Math.floor(rnd() * 90 + 10) : n, pts: Math.max(FLOOR, pts + Math.round(rnd() * 80 - 40)) };
}

const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // bỏ I L O 0 1 cho khỏi đọc nhầm
export const roomCode = (rnd = (n) => crypto.getRandomValues(new Uint8Array(n))) => [...rnd(5)].map((b) => ABC[b % ABC.length]).join('');
export const cleanCode = (s) => { const c = String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, ''); return c.length === 5 ? c : null; };

/**
 * Hai bên báo ai thắng ('a' | 'b'); null = chưa báo. `early` = bên báo trước bị bên kia cãi "vẫn đang đánh".
 * @returns {'a'|'b'|'void'|null} null = chờ thêm
 */
export function verdict({ ra, rb, first, early, timeout }) {
  if (ra && rb) return ra === rb ? ra : early ? (first === 'a' ? rb : ra) : 'void';
  if (!timeout) return null;
  return (!early && (ra || rb)) || 'void';
}
