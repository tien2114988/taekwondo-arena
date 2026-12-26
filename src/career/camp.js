/** Chuẩn bị trước mỗi giải: ba tuần, mỗi tuần một buổi tập, rồi lên cân. Thể lực mang vào trận thành thời gian choáng khi trúng đòn (`daze`); 50 là y như không chuẩn bị. Chỉ có luật, màn hình ở ui/career.js, hình ở core/gym.js. */
export const WEEKS = 3;
/** Buổi tập của một tuần: [thể lực, ký, thể lực cộng thêm khi tập tới cùng (sparring: khi thắng)]. */
export const JOBS = { run: [2, -1.2, 4], paddle: [8, -0.4, 12], spar: [6, -0.8, 8] };
const r10 = (v) => Math.round(v * 10) / 10;

/** `max`: mức của hạng cân (hạng Olympic); `over`: đang dư mấy ký; `due`: buổi đang tập dở; `dry`: đã vắt mồ hôi cho đủ cân; `on`: đã lên cân. */
export const openCamp = (C, women, rng = Math.random) => (C.camp = { week: 0, max: women ? 57 : 68, over: r10(1.2 + rng() * 1.8), fit: 50, due: '', dry: false, on: false });
export function work(C, id) {
  const c = C.camp, [fit, kg] = JOBS[id];
  c.week++; c.fit = Math.min(100, c.fit + fit); c.over = r10(c.over + kg); c.due = id;
}
/** Tập tới cùng: tập lại lần nữa thì không cộng thêm. */
export function drilled(C) { const c = C.camp, more = JOBS[c?.due]?.[2]; if (more) { c.due = ''; c.fit = Math.min(100, c.fit + more); } }
/** Dư ký ở lần cân đầu: chạy cho ra mồ hôi để kịp lần cân thứ hai, càng dư càng mất sức. */
export const toll = (c) => Math.min(c.fit - 20, 10 + Math.round(c.over * 20));
export function sweat(C) { const c = C.camp; c.fit -= toll(c); c.over = 0; c.dry = true; c.on = false; }
/** Trúng đòn thì choáng lâu gấp mấy lần bình thường: thể lực 100 thì 0,8, thể lực 20 thì 1,12. Không dùng thanh sức vì đánh bình thường không bao giờ cạn (COMBAT.md). */
export const daze = (C) => 1 + (50 - (C.camp?.fit ?? 50)) * 0.004;
