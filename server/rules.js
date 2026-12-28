/** Cách tính điểm xếp hạng và kiểm tra dữ liệu người chơi gửi lên. Hàm thuần để test được. */
export const START = 1000, FLOOR = 100;
const K = { pvp: 32, bot: 16 }; // thắng máy chỉ được nửa điểm

/** Điểm được/mất sau trận (kiểu Elo): thắng người mạnh hơn được nhiều hơn. */
export function change(mine, foe, won, bot = false) {
  const d = Math.round((bot ? K.bot : K.pvp) * ((won ? 1 : 0) - 1 / (1 + 10 ** ((foe - mine) / 400))));
  return Math.max(FLOOR - mine, d || (won ? 1 : -1));
}

const bare = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd'), LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's' };
// Từ đứng riêng mới tính. Từ tiếng Việt phải đủ dấu, vì bỏ dấu thì trùng họ tên thật (Lồng, Bưởi, Cúc).
const WORDS = new Set('địt đụ lồn cặc buồi đĩ đéo cứt điếm dâm hiếp đcm dcm đkm dkm đmm dmm vcl vkl clgt ditme ditcon dume concac cailon vailon occho bucu shit cunt cock porn porno rape rapist nazi sex slut'.split(' '));
const PHRASES = /\b(dit me|dit con|con cac|du me|oc cho|bu cu|bu cac)\b/, PARTS = /f+u+c+k|n+i+g{2,}(er|a)|f+a+g{2,}o+t|b+i+t+c+h|w+h+o+r+e|p+u+s{2,}y|a+s{2,}h+o+l+e|hitler|pornhub|blowjob/;
/** Tên tục, kể cả chen dấu chấm, dấu cách hay thay chữ bằng số. shortcut: danh sách ngắn, lọt thì khoá tên bằng /admin (README). */
export function rude(s) {
  const low = String(s ?? '').normalize('NFC').toLowerCase();
  return [low, low.replace(/[013457@$]/g, (c) => LEET[c])].some((t) => {
    const w = t.split(/[^\p{L}]+/u).filter(Boolean), all = w.join('');
    return [...w, all].some((x) => WORDS.has(x)) || PHRASES.test(bare(w.join(' '))) || PARTS.test(bare(all));
  });
}

/** Tên hiển thị: 2–16 ký tự, bỏ ký tự điều khiển và ký tự tàng hình. Ngắn quá hoặc tục thì null. */
export function cleanName(s) {
  const n = [...String(s ?? '').normalize('NFC').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').replace(/\s+/g, ' ').trim()].slice(0, 16).join('').trim();
  return [...n].length >= 2 && !rude(n) ? n : null;
}

const NAMES = ['Alex', 'samkick', 'Noah', 'Mateo', 'luca', 'Leo', 'Emre', 'denizz', 'Can', 'Jisoo', 'minjae', 'Haneul', 'Yuna', 'Kai', 'Robin', 'charlie', 'Jordan', 'Rafa', 'thiago', 'Gabi', 'Nico', 'sofi', 'Camille', 'theo', 'Maxime', 'Ariel', 'dani', 'Andrea', 'Reza', 'Amir', 'Sasha', 'Timur', 'Wei', 'xiaoyu', 'Ming', 'haruki', 'Ren', 'Arjun', 'Bao', 'minhkhoa']; // nhiều nước, phần lớn nam nữ đều dùng vì mặt đối thủ theo giới của người chơi
/** Gương mặt người chơi chọn: chỉ là mã ngắn để máy kia vẽ, lạ thì bỏ. */
export const cleanLook = (s) => (/^[a-z]{2,10}$/.test(s) ? s : undefined);
/** Đồ trang trí đang mặc, "võ phục.đai": máy kia tự vẽ, lạ thì bỏ. */
export const cleanWear = (s) => (/^[a-z]{2,10}\.[a-z]{2,10}$/.test(s) ? s : undefined);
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

const HOLD = [0, 0, 2, 10, 30]; // phút chờ sau lần bỏ trận xếp hạng thứ 0, 1, 2, 3, 4 trở lên trong 24 giờ; lần đầu coi như rớt mạng thật
/** Còn phải chờ bao nhiêu ms mới được tìm trận xếp hạng. @param {number[]} times những lần bỏ trận trong 24 giờ qua */
export const holdOff = (times, now) => Math.max(0, Math.max(0, ...times) + HOLD[Math.min(times.length, HOLD.length - 1)] * 60_000 - now);
