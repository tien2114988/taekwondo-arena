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
