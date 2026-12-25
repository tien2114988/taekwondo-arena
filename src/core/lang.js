/**
 * Ngôn ngữ. Câu gốc viết bằng tiếng Việt ngay trong mã, tr() đổi sang tiếng đang chọn; chữ dịch ở src/lang/<mã>.json (tests/lang.test.js báo câu còn thiếu).
 * Đổi tiếng thì tải lại trang, nên câu nào cũng chỉ cần dịch một lần lúc nạp mã.
 */
export const LIST = [['English', 'en'], ['Español', 'es'], ['Português', 'pt'], ['Français', 'fr'], ['Türkçe', 'tr'], ['한국어', 'ko'], ['简体中文', 'zh'], ['繁體中文', 'zh-Hant'], ['Tiếng Việt', 'vi']];
const FILES = {
  en: () => import('../lang/en.json'), es: () => import('../lang/es.json'), pt: () => import('../lang/pt.json'), fr: () => import('../lang/fr.json'), tr: () => import('../lang/tr.json'),
  ko: () => import('../lang/ko.json'), zh: () => import('../lang/zh.json'), 'zh-Hant': () => import('../lang/zh-Hant.json'),
};
const KEY = 'tkd-lang';

/** Trình duyệt để tiếng gì thì theo tiếng đó, không có thì tiếng Anh. */
export function ofDevice(tag) {
  const l = tag.toLowerCase().split('-')[0];
  if (l === 'zh') return /hant|tw|hk|mo/i.test(tag) ? 'zh-Hant' : 'zh';
  return LIST.some((e) => e[1] === l) ? l : 'en';
}
function pick() {
  if (typeof document === 'undefined') return 'vi'; // bài thử và máy chủ: dùng câu gốc
  try { const l = localStorage.getItem(KEY); if (LIST.some((e) => e[1] === l)) return l; } catch { /* chế độ ẩn danh */ }
  return ofDevice(navigator.language || 'en');
}
export const lang = pick();
const words = lang === 'vi' ? {} : (await FILES[lang]().catch(() => ({ default: {} }))).default; // mất mạng giữa chừng: thà hiện câu gốc còn hơn không mở được game

/** Điền lần lượt vào các chỗ %s, %d. */
export const fill = (s, a) => (a.length ? s.replace(/%([sd%])/g, (_, k) => (k === '%' ? '%' : a.shift())) : s);
export const tr = (s, ...a) => fill(words[s] ?? s, a);
/** Tên giải của nhóm bạn do máy chủ đặt, luôn là "Giải của <tên>". */
export const cupName = (s) => (s.startsWith('Giải của ') ? tr('Giải của %s', s.slice(9)) : s);
export function setLang(l) { try { localStorage.setItem(KEY, l); } catch { /* chế độ ẩn danh */ } location.reload(); }
