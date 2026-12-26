/** Chuẩn bị trước mỗi giải: ba tuần, mỗi tuần một việc, rồi lên cân. Thể lực mang vào trận thành thời gian choáng khi trúng đòn (`daze`); 50 là y như không chuẩn bị. Chỉ có luật, màn hình ở ui/career.js. */
export const WEEKS = 3, PASS = 12; // PASS: tập đòn mà Đạt bài thì thêm chừng này thể lực
/** Việc của một tuần: [thể lực, ký]. */
export const JOBS = { drill: [8, -0.4], run: [10, -0.8], diet: [-5, -1.4] };
const r10 = (v) => Math.round(v * 10) / 10;

/** `max`: mức của hạng cân (hạng Olympic); `over`: đang dư mấy ký; `due`: bài tập đòn tuần này chưa Đạt; `dry`: đã vắt mồ hôi cho đủ cân. */
export const openCamp = (C, women, rng = Math.random) => (C.camp = { week: 0, max: women ? 57 : 68, over: r10(1.2 + rng() * 1.8), fit: 50, due: false, dry: false });
export function work(C, id) {
  const c = C.camp, [fit, kg] = JOBS[id];
  c.week++; c.fit = Math.min(100, c.fit + fit); c.over = r10(c.over + kg); c.due = id === 'drill';
}
/** Đạt bài tập đòn: tập lại lần nữa thì không cộng thêm. */
export function drilled(C) { const c = C.camp; if (c?.due) { c.due = false; c.fit = Math.min(100, c.fit + PASS); } }
/** Dư ký ở lần cân đầu: chạy cho ra mồ hôi để kịp lần cân thứ hai, càng dư càng mất sức. */
export const toll = (c) => Math.min(c.fit - 20, 10 + Math.round(c.over * 20));
export function sweat(C) { const c = C.camp; c.fit -= toll(c); c.over = 0; c.dry = true; }
/** Trúng đòn thì choáng lâu gấp mấy lần bình thường: thể lực 100 thì 0,8, thể lực 20 thì 1,12. Không dùng thanh sức vì đánh bình thường không bao giờ cạn (COMBAT.md). */
export const daze = (C) => 1 + (50 - (C.camp?.fit ?? 50)) * 0.004;
/** Bài của tuần này: tuần đầu trị đúng đòn vừa làm mình thua (`cure`), còn lại đi lần lượt. */
export const lesson = (C, cure, n) => (!C.camp.week && cure !== null ? cure : (C.i * WEEKS + C.camp.week) % n);
