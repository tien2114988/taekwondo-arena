/* Nhận diện thiết bị + rung phản hồi. Bàn phím/tay cầm: keyboard.js, cảm ứng: touch.js. */

/** true nếu trình duyệt có cảm ứng (điện thoại/tablet, hoặc laptop cảm ứng). */
export function isTouchDevice() {
  if (typeof navigator === 'undefined') return false;
  if (navigator.maxTouchPoints > 0) return true;
  try {
    return window.matchMedia('(hover: none) and (pointer: coarse)').matches;
  } catch {
    return false;
  }
}

/** Đang ở chế độ dọc trên thiết bị cảm ứng → cần hiện "Xoay ngang". */
export function isPortraitTouch() {
  if (typeof window === 'undefined') return false;
  if (!isTouchDevice()) return false;
  return window.innerHeight > window.innerWidth;
}

/** Rung phản hồi (mặc định bật, người chơi tắt được trong Cài đặt). */
export function vibrate(pattern, enabled = true) {
  if (!enabled) return false;
  try {
    if (navigator.vibrate) return navigator.vibrate(pattern);
  } catch {
    /* iOS Safari không hỗ trợ */
  }
  return false;
}
