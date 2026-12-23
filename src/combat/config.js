/**
 * TẤT CẢ thông số cảm giác chơi nằm ở đây (xem COMBAT.md để biết ý nghĩa).
 * Đơn vị: giây và mét. Căn cứ: RESEARCH.md §2–§4.
 */

export const CFG = {
  beat: 0.4,              // một nhịp nhún

  // --- bước chân ---
  backStep: { dist: 1.0, time: 0.26 },  // "lùi 1 nhịp": cố định để người chơi đoán được
  dash: { dist: 0.75, time: 0.22 },     // nhảy bước tới
  closeIn: 1.7,           // lao vào áp sát xa nhất (đủ từ vạch xuất phát)…
  closeSpeed: 3.9,        // …với tốc độ này (m/s), chậm đủ để đối thủ kịp đá chặn
  walk: 1.7,              // đi tới (m/s)
  walkBack: 1.2,          // đi lùi — chậm, không đủ để né đòn
  walkBlock: 0.6,
  walkSide: 1.45,         // đi vòng quanh đối thủ
  stepCancel: 0.55,       // sau bao nhiêu phần bước lùi thì được ra đòn
  clinch: 1.05,           // gần hơn mức này là đang áp sát: đẩy được, vòng cầu thành đá tạt
  minGap: 0.75,           // hai người không áp sát hơn mức này
  startGap: 2.4,          // khoảng cách khi vào hiệp
  foot: 0.3,              // mỗi bàn chân cách tâm người bao xa theo hướng nhìn → xét chạm vạch
  markSpeed: 2.2,         // đi về vị trí khi trọng tài dừng trận (m/s)

  // --- né & phản đòn ---
  perfectWindow: 0.16,    // bắt đầu lùi trong khoảng này trước khi đòn chạm = NÉ HOÀN HẢO
  whiffExtra: 0.18,       // đá hụt thì hồi đòn lâu thêm → cửa sổ phản đòn
  perfectExtra: 0.15,     // né hoàn hảo → cửa sổ dài thêm

  // --- đòn ---
  commit: 0.55,           // sau phần này của pha khởi động, đòn hết đuổi theo mục tiêu
  overshoot: 0.1,         // đòn đi sâu quá mục tiêu bao nhiêu (nhiều quá thì đứng dính vào nhau, chân bị co)
  carry: 0.3,             // đá hụt thì mất đà lao thêm tới trước → đối thủ trả đòn được
  hopBack: 0.3,           // đứng sát quá thì vừa đá vừa nhảy lùi để có chỗ duỗi chân
  strikeR: 0.12,          // bán kính bàn chân / nắm tay
  hurt: { body: { y: 1.27, r: 0.24 }, head: { y: 1.68, r: 0.17 } },
  comboMax: 3,            // số cú tối đa khi đá liên hoàn
  comboGap: 0.04,
  buffer: 0.2,            // nhớ nút bấm sớm

  // --- trúng đòn ---
  stun: { body: 0.3, head: 0.42, block: 0.18, shove: 0.3 },
  push: { body: 0.5, head: 0.6, block: 0.3, trade: 0.14, shove: 0.85 }, // trade: trúng đòn khi chính mình cũng đang đá
  invuln: 0.22,
  downTime: 1.6,
  getupTime: 1.2,
};

/** Luật WT 06/2026, thể thức thắng 2/3 hiệp (xem RESEARCH.md §1). Độ dài hiệp đổi được trong Cài đặt. */
export const RULES = {
  roundsToWin: 2,         // tối đa 3 hiệp
  roundDuration: 90,      // 60 / 90 / 120 đều nằm trong mức luật cho phép
  restDuration: 10,       // luật là 60; rút ngắn cho game, chạm để bỏ qua
  pointGap: 15,           // chênh 15 điểm trong hiệp → dừng hiệp
  maxGamJeom: 5,          // 5 gam-jeom trong hiệp → thua hiệp
  passiveLimit: 5,        // luật 5 giây: một người 5 giây không ra đòn → gam-jeom
  stillWarn: 3,           // cả hai đứng im 3 giây → "Gong-gyeok"…
  stillLimit: 2,          // …thêm 2 giây nữa (đủ 5 giây) → phạt người lùi, hoặc cả hai
  evadeWarn: 1.7,         // tự lùi bấy nhiêu mét liền không ra đòn → nhắc…
  evadeLimit: 2.7,        // …lùi tới nhịp thứ 3 → gam-jeom "né tránh"; nhịp né trúng một cú đá thật thì không tính
  evadeFade: 0.3,         // m/s: đứng lại thì khoảng đã lùi được quên dần
  feintLimit: 4,          // nhấc chân doạ liên tiếp tới lần thứ 4 → gam-jeom (Điều 14, 4.1.5 d)
  clinchTime: 3,          // áp sát 3 giây mà không ai ra đòn → "Kal-yeo", tách ra (RESEARCH §1.6)
  pushAgain: 2,           // đẩy xong phải tách ra; đẩy tiếp trong 2 giây → gam-jeom
  pushOut: 0.9,           // bị đẩy mà ra vạch trong khoảng này → phạt người đẩy
  lastSeconds: 10,        // hành vi bị động trong 10 giây cuối hiệp…
  lastSecondsPoints: 2,   // …đối thủ được 2 điểm
  countTo: 8,             // ngã vì trúng đòn: trọng tài đếm tới "yeo-dul"
  countTime: 0.38,        // mỗi nhịp đếm (luật là 1 giây)
  kalyeoTime: 0.7,        // hô "Kal-yeo" rồi mới ra hiệu phạt
  signalTime: 1.6,        // trọng tài chỉ người phạm lỗi, điểm đổi trên bảng
};

export const POINTS = { punch_body: 1, punch_head: 0, kick_body: 2, kick_head: 3, spin_body: 4, spin_head: 6 };

const kick = (o) => ({ kind: 'kick', spin: false, zone: 'body', leg: 'back', ...o });

/**
 * Frame data. startup = khởi động (nhìn thấy được), active = khung va chạm,
 * recovery = hồi đòn, ext = tầm vươn từ thân, lunge = lướt tới tối đa, y = độ cao.
 * Nhịp đo từ chung kết +80 kg Paris 2024: nhấc chân → chạm 0,28–0,36 s, chạm → đặt chân 0,3–0,4 s.
 */
export const MOVES = {
  dam:       { kind: 'punch', spin: false, zone: 'body', leg: 'hand', startup: 0.2, active: 0.06, recovery: 0.24, ext: 0.68, y: 1.28, lunge: 0.45, label: 'Đấm bụng', ko: 'Momtong jireugi' },
  day:       { kind: 'push', spin: false, zone: 'body', leg: 'hand', startup: 0.15, active: 0.07, recovery: 0.24, ext: 0.58, y: 1.3, lunge: 0.15, label: 'Đẩy', ko: 'Milgi' },
  nhanh:     kick({ leg: 'front', startup: 0.26, active: 0.07, recovery: 0.3, ext: 1.0, y: 1.22, lunge: 0.8, label: 'Vòng cầu chân trước', ko: 'Ap-bal dollyo chagi' }),
  nhanh_mat: kick({ leg: 'front', zone: 'head', startup: 0.31, active: 0.07, recovery: 0.34, ext: 0.9, y: 1.64, lunge: 0.9, label: 'Vòng cầu mặt chân trước', ko: 'Ap-bal eolgul dollyo chagi' }),
  tat:       kick({ startup: 0.34, active: 0.08, recovery: 0.38, ext: 1.06, y: 1.25, lunge: 0.95, label: 'Vòng cầu chân sau', ko: 'Dollyo chagi' }),
  tat_mat:   kick({ zone: 'head', startup: 0.39, active: 0.08, recovery: 0.44, ext: 0.92, y: 1.66, lunge: 1.0, label: 'Vòng cầu mặt chân sau', ko: 'Eolgul dollyo chagi' }),
  ap:        kick({ startup: 0.26, active: 0.07, recovery: 0.32, ext: 0.72, y: 1.2, lunge: 0.2, label: 'Tạt bụng khi áp sát', ko: 'Geunjeop dollyo chagi' }),
  ap_mat:    kick({ zone: 'head', startup: 0.34, active: 0.08, recovery: 0.38, ext: 0.62, y: 1.62, lunge: 0.2, label: 'Tạt mặt khi áp sát', ko: 'Geunjeop eolgul chagi' }),
  che_truoc: kick({ leg: 'front', zone: 'head', startup: 0.38, active: 0.1, recovery: 0.42, ext: 0.8, y: 1.7, lunge: 0.8, label: 'Chẻ chân trước', ko: 'Ap-bal naeryo chagi' }),
  che_sau:   kick({ zone: 'head', startup: 0.42, active: 0.1, recovery: 0.46, ext: 0.82, y: 1.7, lunge: 1.0, label: 'Chẻ chân sau', ko: 'Naeryo chagi' }),
  dap:       kick({ leg: 'front', startup: 0.28, active: 0.08, recovery: 0.34, ext: 1.08, y: 1.22, lunge: 0.7, label: 'Đạp bụng chân trước', ko: 'Ap-bal mireo chagi' }),
  dap_sau:   kick({ startup: 0.36, active: 0.08, recovery: 0.42, ext: 1.08, y: 1.22, lunge: 0.95, label: 'Đạp bụng chân sau', ko: 'Mireo chagi' }),
  tuyt:      kick({ startup: 0.38, active: 0.08, recovery: 0.4, ext: 0.98, y: 1.24, lunge: 0.85, label: 'Tuýt bụng', ko: 'Biteureo chagi' }),
  tuyt_mat:  kick({ zone: 'head', startup: 0.42, active: 0.08, recovery: 0.44, ext: 0.86, y: 1.64, lunge: 0.85, label: 'Tuýt mặt', ko: 'Eolgul biteureo chagi' }),
  lai:       kick({ spin: true, startup: 0.46, active: 0.08, recovery: 0.46, ext: 1.06, y: 1.22, lunge: 0.85, label: 'Lái bụng', ko: 'Dwi chagi' }),
  lai_mat:   kick({ spin: true, zone: 'head', startup: 0.52, active: 0.08, recovery: 0.5, ext: 0.94, y: 1.6, lunge: 0.9, label: 'Lái mặt', ko: 'Eolgul dwi chagi' }),
  xoay:      kick({ spin: true, leg: 'front', startup: 0.58, active: 0.08, recovery: 0.5, ext: 1.02, y: 1.26, lunge: 1.2, label: 'Xoay 360 bụng', ko: 'Dolgae chagi' }),
  xoay_mat:  kick({ spin: true, leg: 'front', zone: 'head', startup: 0.64, active: 0.08, recovery: 0.54, ext: 0.92, y: 1.66, lunge: 1.2, label: 'Xoay 360 mặt', ko: 'Eolgul dolgae chagi' }),
};
for (const id in MOVES) MOVES[id].id = id;

/** Mỗi nút một đòn, đánh số theo tên gọi ở phòng tập. */
export const BUTTONS = ['truoc', 'sau', 'che', 'tuyt', 'dam', 'day', 'lai', 'xoay'];
export const PICK = { front: 1.75 }; // gần hơn mức này thì chẻ / đạp bằng chân trước

/**
 * Nút bấm → đòn. @param btn một trong BUTTONS  @param head đang nhắm MẶT
 * @param gap khoảng cách hai người  @param combo đang nối liên hoàn (đổi chân)
 */
export function moveFor(btn, head = false, gap = 9, combo = false) {
  const m = head ? '_mat' : '';
  if (btn === 'truoc' || btn === 'sau') return (combo ? 'tat' : gap < CFG.clinch ? 'ap' : btn === 'truoc' ? 'nhanh' : 'tat') + m;
  if (btn === 'che') return head ? (gap < PICK.front ? 'che_truoc' : 'che_sau') : gap < PICK.front ? 'dap' : 'dap_sau';
  if (btn === 'tuyt' || btn === 'lai' || btn === 'xoay') return btn + m;
  return btn === 'dam' || btn === 'day' ? btn : null; // luật không cho đấm mặt
}

/** Tầm trúng tính từ thân tới thân tại lúc va chạm (chưa kể lướt). */
export const reachOf = (m) => m.ext + CFG.strikeR + CFG.hurt[m.zone].r;
/** Khoảng cách xa nhất mà bắt đầu đòn vẫn trúng mục tiêu đứng yên. */
export const rangeOf = (m) => reachOf(m) + m.lunge;
