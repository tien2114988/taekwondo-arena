/** Cài đặt lưu trên máy người chơi. */
import { RULES } from '../combat/config.js';

const KEY = 'tkd-settings';
const DEFAULTS = { touchMode: 'buttons', btnSize: 72, btnOpacity: 55, music: 70, vibrate: true, quality: 'auto', roundSeconds: 90, lessons: [], name: '', token: '' };

/** Bản lưu mang từ địa chỉ cũ (.github/pages). Chỉ nhận khi đúng trang cũ chuyển sang, để không ai gửi link gài dữ liệu; máy đã có bản lưu thì giữ. */
export function bring(from, hash, store) {
  if (from !== 'https://tien2114988.github.io/' || !hash.startsWith('#luu=') || store.getItem(KEY)) return;
  const d = JSON.parse(decodeURIComponent(hash.slice(5)));
  for (const k in d) if (k.startsWith('tkd-')) store.setItem(k, d[k]);
}
try {
  bring(document.referrer, location.hash, localStorage);
  if (location.hash.startsWith('#luu=')) history.replaceState(null, '', location.pathname + location.search);
} catch { /* chế độ ẩn danh, hoặc đang chạy test */ }

function load() {
  try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return { ...DEFAULTS }; }
}
export const settings = load();
const listeners = new Set();
export const onSettings = (fn) => { listeners.add(fn); fn(settings); };

export function setSetting(k, v) {
  settings[k] = v;
  apply();
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* chế độ ẩn danh */ }
  for (const fn of listeners) fn(settings);
}
function apply() { RULES.roundDuration = settings.roundSeconds; }
apply();
