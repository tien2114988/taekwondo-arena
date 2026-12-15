/* src/ui/shell.js — "vỏ" chơi trên điện thoại:
   - Ép xoay ngang (hiện overlay khi đang dọc trên thiết bị cảm ứng)
   - Vào fullscreen + khóa hướng ngang khi bấm Chơi
   - Chặn zoom / kéo trang / giữ-ngón / menu bấm-chuột-phải
   - Đăng ký service worker (PWA, chơi offline) */

import { isPortraitTouch, isTouchDevice } from '../input/index.js';

let rotateEl = null;
let wakeLock = null;
let inited = false;

/** Hiện/ẩn overlay "Xoay ngang điện thoại để chơi". */
function updateRotate() {
  if (!rotateEl) return;
  const portrait = isPortraitTouch();
  rotateEl.hidden = !portrait;
  document.body.classList.toggle('need-rotate', portrait);
}

/** Chặn các cử chỉ làm trang bị zoom / cuộn / kéo. */
function blockGestures() {
  const stop = (e) => {
    // Cho phép cuộn trong panel dài có data-allow-scroll (vd: hướng dẫn)
    if (e.target && e.target.closest && e.target.closest('[data-allow-scroll]')) return;
    e.preventDefault();
  };
  // Chặn kéo tray, giữ-ngón, chụm zoom (iOS), nhấp đúp zoom
  document.addEventListener('touchmove', stop, { passive: false, capture: true });
  document.addEventListener('gesturestart', stop, { passive: false, capture: true });
  document.addEventListener('gesturechange', stop, { passive: false, capture: true });
  document.addEventListener('dblclick', stop, { passive: false });
  document.addEventListener('contextmenu', (e) => {
    if (e.target && e.target.closest && e.target.closest('[data-allow-context]')) return;
    e.preventDefault();
  });
  // Chặn phím zoom của trình duyệt (Ctrl/Cmd + +/-, Ctrl + '=') nhưng giữ DevTools
  window.addEventListener(
    'keydown',
    (e) => {
      const k = (e.key || '').toLowerCase();
      if ((e.ctrlKey || e.metaKey) && ['+', '-', '=', '0'].includes(k)) {
        if (k !== '0') e.preventDefault();
        else if (e.ctrlKey && !e.shiftKey && !e.altKey) e.preventDefault();
      }
      if (e.key === 'F5' && !e.ctrlKey && !e.metaKey) e.preventDefault();
    },
    { passive: false },
  );
}

/** Vào fullscreen + khóa hướng ngang + giữ màn hình sáng (gọi trong gesture của người dùng). */
export async function enterImmersive() {
  const el = document.documentElement;
  try {
    if (el.requestFullscreen && !document.fullscreenElement) await el.requestFullscreen({ navigationUI: 'hide' });
    else if (el.webkitRequestFullscreen && !document.webkitFullscreenElement) el.webkitRequestFullscreen();
  } catch {
    /* trình duyệt từ chối — không chặn gameplay */
  }
  try {
    const o = screen.orientation || screen.lockOrientation;
    if (o && o.lock) await o.lock('landscape');
  } catch {
    /* iOS không hỗ trợ — overlay xoay ngang sẽ lo */
  }
  try {
    if ('wakeLock' in navigator) wakeLock = await navigator.wakeLock.request('screen');
  } catch {
    /* bỏ qua */
  }
}

/** Thoát fullscreen (khi về menu có thể giữ nguyên — chỉ release wake lock). */
export function exitImmersive() {
  try {
    if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen();
  } catch {
    /* bỏ qua */
  }
  try {
    if (wakeLock) {
      wakeLock.release();
      wakeLock = null;
    }
  } catch {
    /* bỏ qua */
  }
}

/** Đăng ký PWA service worker (chỉ khi build thật, tránh cache làm hỏng dev). */
export function registerSW() {
  if (!('serviceWorker' in navigator)) return;
  if (!import.meta.env.PROD) return;
  const base = import.meta.env.BASE_URL || '/';
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${base}sw.js`, { scope: base }).catch(() => {});
  });
}

/** Khởi tạo vỏ: overlay xoay ngang + chặn cử chỉ + PWA. Gọi 1 lần lúc boot. */
export function initShell() {
  if (inited) return;
  inited = true;
  rotateEl = document.getElementById('rotate-notice');
  blockGestures();
  updateRotate();
  window.addEventListener('resize', updateRotate);
  window.addEventListener('orientationchange', updateRotate);
  window.addEventListener('orientationchange', () => setTimeout(updateRotate, 120));
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') updateRotate();
  });
  registerSW();
}

export { isTouchDevice };
