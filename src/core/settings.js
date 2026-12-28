/** Cài đặt lưu trên máy người chơi. */
import { RULES } from '../combat/config.js';
import { setWomen } from '../career/names.js';
import { isWoman } from '../fighters/looks.js';

const KEY = 'tkd-settings';
const DEFAULTS = { touchMode: 'buttons', btnSize: 72, btnOpacity: 55, music: 70, vibrate: true, story: true, quality: 'auto', fps: 120, roundSeconds: 60, r60: true, lessons: [], name: '', token: '', look: 'chung', unit: '', unitOn: true, agreed: false, signed: '', met: false, gold: 0, owned: [], ops: [], op_n: 0, day: {}, kit: 'trang', belt: 'den', mat: 'blue', hit: 'goc' }; // signed: đã chọn ở màn đăng nhập ('guest' hoặc nơi đăng nhập), trống thì hỏi; met: đã qua phần dẫn người mới; r60: đã đổi hiệp mặc định từ 90 sang 60 giây; gold…day: ví xu, xem purse.js

function load() {
  try { const s = JSON.parse(localStorage.getItem(KEY) || '{}'); return { ...DEFAULTS, met: !!(s.signed || s.name || s.lessons?.length), ...s, ...(!s.r60 && s.roundSeconds === 90 && { roundSeconds: 60 }) }; } catch { return { ...DEFAULTS }; }
}
export const settings = load();
const listeners = new Set();
export const onSettings = (fn) => { listeners.add(fn); fn(settings); };

export const setSetting = (k, v) => setSettings({ [k]: v });
export function setSettings(o) {
  Object.assign(settings, o);
  if ('roundSeconds' in o || 'look' in o) apply(); // xu về giữa trận online thì không được đụng tới giờ của hiệp
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* chế độ ẩn danh */ }
  for (const fn of listeners) fn(settings);
}
function apply() { RULES.roundDuration = settings.roundSeconds; setWomen(isWoman(settings.look)); }
apply();
