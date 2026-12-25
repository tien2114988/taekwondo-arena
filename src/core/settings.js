/** Cài đặt lưu trên máy người chơi. */
import { RULES } from '../combat/config.js';
import { setWomen } from '../career/names.js';
import { isWoman } from '../fighters/looks.js';

const KEY = 'tkd-settings';
const DEFAULTS = { touchMode: 'buttons', btnSize: 72, btnOpacity: 55, music: 70, vibrate: true, quality: 'auto', fps: 120, roundSeconds: 90, lessons: [], name: '', token: '', look: 'chung', unit: '', agreed: false, signed: '' }; // signed: đã chọn ở màn đăng nhập ('guest' hoặc nơi đăng nhập), trống thì hỏi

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
function apply() { RULES.roundDuration = settings.roundSeconds; setWomen(isWoman(settings.look)); }
apply();
