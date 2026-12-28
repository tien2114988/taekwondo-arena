/**
 * TẤT CẢ thông số cảm giác chơi nằm ở đây (xem COMBAT.md để biết ý nghĩa).
 * Đơn vị: giây và mét. Căn cứ: RESEARCH.md §2–§4.
 */

export const CFG = {
  beat: 0.4,              // một nhịp nhún

  // --- bước chân ---
  backStep: { dist: 0.7, time: 0.28 },    // "lùi 1 nhịp": cố định để người chơi đoán được
  dash: { dist: 0.7, time: 0.26 },      // nhảy bước tới
  closeIn: 1.7,           // lao vào áp sát xa nhất (đủ từ vạch xuất phát)…
  closeSpeed: 4,        // …với tốc độ này (m/s), chậm đủ để đối thủ kịp đá chặn
  walk: 2,              // đi tới (m/s)
  accel: 24,              // m/s²: lấy đà và hãm lại từ từ, không vọt đi hay đứng khựng
  walkBack: 1.3,         // đi lùi — chậm, không đủ để né đòn
  walkBlock: 0.68,
  walkSide: 2.3,          // đi vòng quanh đối thủ: lách đúng lúc họ vừa ra đòn thì cú đá sau, cú đạp hụt hẳn; nhanh hơn nữa thì cứ chạy vòng là không ai đá trúng
  stepAgain: 0.5,         // kéo lùi 2 cái nhanh: xong bấy nhiêu phần nhịp đầu thì nối luôn nhịp sau → thoát được đòn xa đang đuổi
  stepCancel: 0.45,       // sau bao nhiêu phần bước lùi thì được ra đòn
  clinch: 1.05,           // gần hơn mức này là đang áp sát: đẩy được, vòng cầu thành đá tạt
  guardGap: 0.8,           // đỡ xong một cú thì tay chưa kịp về: cú liền sau trong khoảng này là trúng
  holdGap: 1.25,          // người chơi giữ cần tới thì dừng ở cự ly đá vừa tầm này; muốn áp sát hẳn thì kéo trượt TỚI
  minGap: 0.75,           // hai người không áp sát hơn mức này
  startGap: 2.4,          // khoảng cách khi vào hiệp
  foot: 0.3,              // mỗi bàn chân cách tâm người bao xa theo hướng nhìn → xét chạm vạch
  markSpeed: 1.5,         // đi bộ về vị trí khi trọng tài dừng trận (m/s)

  // --- né & phản đòn ---
  perfectWindow: 0.15,    // bắt đầu lùi trong khoảng này trước khi đòn chạm = NÉ HOÀN HẢO
  whiffExtra: 0.2,        // đá hụt thì hồi đòn lâu thêm → cửa sổ phản đòn
  whiffFar: 0.1,          // đòn tầm xa mà hụt hoặc dư chân thì hở lâu thêm nữa
  perfectExtra: 0.15,     // né hoàn hảo → cửa sổ dài thêm
  // Đón đòn: đang thủ mà ra đòn đúng lúc đối thủ đang ra đòn. Phải nghỉ ra đòn `ready` giây trước đó (bấm loạn thì không có), không phải vừa lao tới.
  // `speed`: khởi động nhân với số này. `slip[đòn đón][đòn đang tới]`: khả năng cú đang tới trượt khỏi người đón (nhóm đòn: `group` ở MOVES; cú nối liên hoàn tính như `turn`), không trượt thì hai bên cùng có điểm
  counter: { ready: 0.33, speed: { tuyt: 0.95, lai: 1.1, dap: 0.58, dap_sau: 0.62 }, stun: 0.1, // stun: trúng đòn đúng lúc vừa đá hụt thì choáng thêm bấy nhiêu giây
    slip: { kick: { heel: 0.7 }, dap: { heel: 0.7, turn: 0.7 }, che: { turn: 0.7, kick: 0.5 }, heel: { kick: 0.7, turn: 0.7 }, punch: { kick: 0.4, turn: 0.7 } } },
  outkick: { front: 0.95, back: 0.5 }, // đạp gặp cú vòng cầu đơn chân trước / chân sau đang bay tới: khả năng cú đạp trượt (chân trước trúng trước thì cú đạp còn bị chặn). Kẹp leo thì đạp vẫn trị được
  stepIn: 0.7,            // đang kéo tới áp sát thì cú nối liên hoàn của họ dư chân, với khả năng này
  // Lặp bài: ra cùng một nút từ lần thứ `from` + 1, mỗi lần cách nhau dưới `time` giây, hoặc bấm dồn trong một cú. Không chậm đi, nhưng họ đón thì cú đó trượt chắc, hai bên cùng đá thì trượt với khả năng `slip`
  stale: { from: 2, time: 2.2, slip: 0.7 },
  jolt: 0.7,              // đang tuýt, lái mà ăn đá vào lưng trước thì cú xoay lệch đi: khả năng trượt
  clash: { tuyt: 0.85, lai: 0.5 }, // chẻ gặp tuýt: cùng chân thì chẻ thắng, ngược chân thì tuýt thắng, với khả năng này; gặp lái thì chia đều. Chỉ một bên có điểm
  back: { dap: 0.1, tuyt: 0 },     // đạp, tuýt trúng lưng: khả năng được điểm (đá thì vẫn tính như trước ngực)
  both: 0.08,             // bị đạp mà cú đá của mình còn dưới bấy nhiêu giây là chạm: vẫn chạm, cả hai có điểm
  pull: 0.04,             // vòng cầu đá hụt: thu chân được bấy nhiêu giây thì lùi ngược lại được
  blockExtra: 0.15,       // đá bị đỡ thì hồi đòn lâu thêm → người đỡ trả đòn được
  // Bắt bài: ra lại đúng đòn mà đối thủ vừa nếm trong `time` giây (không tính cú nối liên hoàn). Họ đỡ được thì mình hở lâu thêm `extra`, còn tay họ về ngay sau `gap` nên cú lặp sau nữa cũng đỡ được
  read: { time: 2.5, extra: 0.15, gap: 0.3 },

  // --- đòn ---
  commit: 0.5,            // sau phần này của pha khởi động, đòn hết đuổi theo mục tiêu
  overshoot: 0.1,         // đòn đi sâu quá mục tiêu bao nhiêu (nhiều quá thì đứng dính vào nhau, chân bị co)
  carry: 0.3,             // đá hụt thì mất đà lao thêm tới trước → đối thủ trả đòn được
  // Đòn tầm xa đuổi theo người đang LÙI, với tới xa hơn tầm của nó `dist` mét, tốc độ `speed` (đuổi bao lâu thì chân tới muộn bấy lâu).
  // Bấm lúc đang vừa tầm thì lùi 1 nhịp vẫn dính, 2 nhịp mới thoát; bấm lúc đã ở cuối tầm thì 1 nhịp là thoát.
  // Không bao giờ tự co lại: người áp vào thì dư chân.
  chase: { dist: 0.4, speed: 5.5, lead: 2 },
  meet: 0.4,              // đòn chân trước đã duỗi được bấy nhiêu phần mà đối thủ đang lao vào thì chạm luôn: chặn được người áp sát
  link: { near: 1.0, far: 2.05 }, // tầm của cú thứ 2, thứ 3 khi đá liên hoàn: không đuổi theo…
  linkMiss: { near: 1.0, far: 2.0, late: 0.12 }, // …cú trước đá hụt thì mất đà: cú sau chậm thêm bấy nhiêu giây
  strikeR: 0.12,          // bán kính bàn chân / nắm tay
  hurt: { body: { y: 1.27, r: 0.24 }, head: { y: 1.68, r: 0.14 } },
  full: { near: 0.21, head: 0.15, far: 0.3, side: 0.12 }, // đứng dính sát thì chân chưa duỗi: đá không có điểm (`near` thân, `head` mặt). Cú vào thân có điểm khi tâm bàn chân cách trục người trong khoảng này và không lệch quá `side`: cả bàn chân nằm trên giáp
  climb: { body: [0.7, 0.45, 0.12], head: [0.3, 0.1, 0.02] }, // cú nối của kẹp leo đã tới người: khả năng đủ chắc để có điểm khi bài này đã ăn điểm 0, 1, 2 cú. Không chắc thì chỉ sượt
  comboMax: 3,            // số cú tối đa khi đá liên hoàn
  comboGap: 0.03,
  buffer: 0.2,            // nhớ nút bấm sớm
  mash: 0.1,              // trong một cú mà bấm hoặc kéo cần tới từ 2 lần: mất nhịp, thu chân chậm thêm bấy nhiêu giây

  // --- thể lực (0..1): chỉ để chặn bấm loạn. Đá qua đá lại nhanh thì gần như không mệt; đá gió liên tục mới cạn, cạn thì chậm lại ---
  gas: { punch: 0.025, push: 0.03, kick: 0.045, dap: 0.065, head: 0.055, spin: 0.09, step: 0.012, rest: 0.26, move: 0.2, touch: 0.6, link: 1.5 }, // tốn mỗi cú / mỗi bước; hồi mỗi giây khi đứng yên / đang đi; cú chạm được người thì hoàn lại phần `touch`; cú nối của kẹp leo tốn thêm `link` lần cho mỗi cú trước nó, và không được hoàn
  tired: { from: 0.35, startup: 0.4, recovery: 0.5, walk: 0.3 }, // dưới mức `from` thì bắt đầu chậm; các số sau là chậm thêm bao nhiêu phần khi cạn sạch

  // --- trúng đòn ---
  stun: { punch: 0.2, body: 0.28, head: 0.395, block: 0.17, shove: 0.285 },
  push: { body: 0.6, head: 0.7, block: 0.3, trade: 0.14, shove: 0.85, dap: 0.9, graze: 0.4 }, // dap: đạp thì hất ra xa; trade: trúng đòn khi chính mình cũng đang đá; graze: cú sượt thì đẩy lùi ít hơn
  invuln: 0.205,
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
  evadeWarn: 1.17,        // tự lùi bấy nhiêu mét liền không ra đòn → nhắc…
  evadeLimit: 1.88,       // …lùi liền tới nhịp thứ 3 → gam-jeom "né tránh", kể cả khi hai nhịp trước né trúng: lùi 2 nhịp là phải đánh trả
  evadeFade: 0.3,         // m/s: đứng lại thì khoảng đã lùi được quên dần
  feintLimit: 4,          // nhấc chân doạ liên tiếp tới lần thứ 4 → gam-jeom (Điều 14, 4.1.5 d)
  clinchTime: 3,          // áp sát 3 giây mà không ai ra đòn → "Kal-yeo", tách ra (RESEARCH §1.6)
  pushAgain: 2,           // đẩy xong phải tách ra; đẩy tiếp trong 2 giây → gam-jeom
  pushOut: 0.9,           // bị đẩy mà ra vạch trong khoảng này → phạt người đẩy, trừ khi đẩy xong đá luôn
  lastSeconds: 10,        // hành vi bị động trong 10 giây cuối hiệp…
  lastSecondsPoints: 2,   // …đối thủ được 2 điểm
  countTo: 8,             // ngã vì trúng đòn: trọng tài đếm tới "yeo-dul"
  countTime: 0.38,        // mỗi nhịp đếm (luật là 1 giây)
  // Đang tuýt / lái mà bị đạp thì dễ ngã (`heel`); đang xoay 360 thì hiếm (`turn`). Không ngã thì cú xoay vẫn bị chặn đứng
  trip: { heel: 0.6, turn: 0.05 },
  low: 0.4,               // đạp vào người đang đá vòng cầu chân sau: khả năng chân đạp trúng dưới thắt lưng → gam-jeom
  // Khả năng ngã phải đếm theo loại đòn: [ngay cú đầu, chịu được mấy cú cùng loại, mỗi cú sau đó thêm bao nhiêu, knock-out]. Căn cứ: RESEARCH.md §1.9
  down: { punch_body: [0, 7, 0.01, 0.08], dap: [0.002, 99, 0, 0.1], kick_body: [0.002, 6, 0.004, 0.1], spin_body: [0.015, 3, 0.015, 0.18], kick_head: [0.015, 3, 0.012, 0.2], spin_head: [0.08, 2, 0.05, 0.35] },
  downMax: 0.25,          // ngấm bao nhiêu cú thì một cú cũng không quá mức này
  fatigue: [0.75, 1.3],   // đầu trận nhân 0,75, về cuối hiệp 3 nhân dần tới 1,3: mệt thì dễ gục hơn
  recover: 0.5,           // nghỉ giữa hiệp, hoặc vừa được đếm xong: các đòn đã ngấm còn lại một nửa
  koFrom: 3,              // bị đếm lần thứ 3 trong trận trở đi thì có thể knock-out (số cuối ở `down`): thua luôn cả trận
  kalyeoTime: 0.7,        // hô "Kal-yeo" rồi mới ra hiệu phạt
  signalTime: 2.1,        // trọng tài chỉ người phạm, diễn lỗi, giơ tay hô "Gam-jeom"; điểm đổi trên bảng
  resumeIn: 1.8,          // đấu tiếp ở gần chỗ cũ, tâm hai người cách giữa sân tối đa bấy nhiêu: người ra vạch đứng lại vào trong chừng 1 m
  slip: 0.5,              // đá xoay hụt lúc đã mệt thì có thể tự ngã (nhân với độ mệt 0..1) → gam-jeom
};

export const POINTS = { punch_body: 1, punch_head: 0, kick_body: 2, kick_head: 3, spin_body: 4, spin_head: 6 };

const kick = (o) => ({ kind: 'kick', group: 'kick', spin: false, zone: 'body', leg: 'back', ...o });

/**
 * Frame data. startup = khởi động (nhìn thấy được), active = khung va chạm,
 * recovery = hồi đòn, ext = tầm vươn từ thân, y = độ cao, lunge = lướt tới tối đa (tay).
 * near–far = đứng cách nhau từng này lúc bấm thì trúng người đứng yên: gần hơn là dư chân, xa hơn là không tới.
 * long = tầm khi giữ cần TỚI; stop = chặn được người lao vào; chase = đuổi theo được người lùi (`CFG.chase`).
 * back = đoạn quay lưng về đối thủ, tính theo phần của khởi động (đo từ góc hông trong poses.js).
 * Đo từ video: vòng cầu 0,28–0,36 s từ nhấc chân tới chạm, đạp ~0,2 s, chẻ ~0,3 s, lái ~0,3 s.
 * Rút ngắn thêm khoảng 30% để chơi thấy nhanh tay, vẫn đủ lâu để mắt theo kịp đòn.
 */
export const MOVES = {
  dam:       { kind: 'punch', group: 'punch', spin: false, zone: 'body', leg: 'hand', startup: 0.15, active: 0.06, recovery: 0.18, ext: 0.68, y: 1.28, lunge: 0.45, label: 'Đấm bụng', ko: 'Momtong jireugi' },
  day:       { kind: 'push', group: 'push', spin: false, zone: 'body', leg: 'hand', startup: 0.12, active: 0.07, recovery: 0.2, ext: 0.58, y: 1.3, lunge: 0.15, label: 'Đẩy', ko: 'Milgi' },
  nhanh:     kick({ leg: 'front', startup: 0.195, active: 0.07, recovery: 0.215, ext: 1.0, y: 1.22, near: 1.0, far: 1.55, stop: true, label: 'Vòng cầu chân trước', ko: 'Ap-bal dollyo chagi' }),
  nhanh_mat: kick({ leg: 'front', zone: 'head', startup: 0.23, active: 0.07, recovery: 0.25, ext: 0.9, y: 1.64, near: 0.9, far: 1.5, stop: true, label: 'Vòng cầu mặt chân trước', ko: 'Ap-bal eolgul dollyo chagi' }),
  tat:       kick({ startup: 0.25, active: 0.08, recovery: 0.27, ext: 1.06, y: 1.25, near: 1.3, far: 2.05, chase: true, label: 'Vòng cầu chân sau', ko: 'Dollyo chagi' }),
  tat_mat:   kick({ zone: 'head', startup: 0.29, active: 0.08, recovery: 0.32, ext: 0.92, y: 1.66, near: 1.3, far: 1.95, chase: true, label: 'Vòng cầu mặt chân sau', ko: 'Eolgul dollyo chagi' }),
  ap:        kick({ startup: 0.195, active: 0.07, recovery: 0.235, ext: 0.72, y: 1.2, near: 0.78, far: 1.12, label: 'Tạt bụng khi áp sát', ko: 'Geunjeop dollyo chagi' }),
  ap_mat:    kick({ zone: 'head', startup: 0.25, active: 0.08, recovery: 0.27, ext: 0.62, y: 1.62, near: 0.75, far: 0.98, label: 'Tạt mặt khi áp sát', ko: 'Geunjeop eolgul chagi' }),
  che_truoc: kick({ group: 'che', leg: 'front', zone: 'head', startup: 0.28, active: 0.09, recovery: 0.29, ext: 0.8, y: 1.62, near: 0.85, far: 1.45, label: 'Chẻ chân trước', ko: 'Ap-bal naeryo chagi' }),
  che_sau:   kick({ group: 'che', zone: 'head', startup: 0.32, active: 0.09, recovery: 0.33, ext: 0.82, y: 1.62, near: 1.35, far: 2.0, chase: true, label: 'Chẻ chân sau', ko: 'Naeryo chagi' }),
  dap:       kick({ group: 'dap', leg: 'front', startup: 0.26, active: 0.08, recovery: 0.27, ext: 1.08, y: 1.22, near: 0.8, far: 1.45, stop: true, meet: 0.3, label: 'Đạp bụng chân trước', ko: 'Ap-bal mireo chagi' }),
  dap_sau:   kick({ group: 'dap', startup: 0.28, active: 0.08, recovery: 0.31, ext: 1.08, y: 1.22, near: 1.4, far: 2.1, chase: true, label: 'Đạp bụng chân sau', ko: 'Mireo chagi' }),
  tuyt:      kick({ group: 'heel', back: [0.28, 1.25], spin: true, startup: 0.33, active: 0.08, recovery: 0.33, ext: 1.06, y: 1.22, near: 1.05, far: 1.65, long: { near: 1.45, far: 2.15 }, label: 'Tuýt (xoay vào bụng)', ko: 'Dwi chagi' }),
  lai:       kick({ group: 'heel', back: [0.25, 0.7], spin: true, zone: 'head', startup: 0.375, active: 0.08, recovery: 0.365, ext: 0.94, y: 1.64, near: 0.95, far: 1.6, long: { near: 1.4, far: 2.1 }, label: 'Lái (xoay vào mặt)', ko: 'Dwi huryeo chagi' }),
  xoay:      kick({ group: 'turn', back: [0.2, 0.52], spin: true, leg: 'front', startup: 0.425, active: 0.08, recovery: 0.365, ext: 1.02, y: 1.26, near: 1.6, far: 2.4, chase: true, label: 'Xoay 360 bụng', ko: 'Dolgae chagi' }),
  xoay_mat:  kick({ group: 'turn', back: [0.2, 0.52], spin: true, leg: 'front', zone: 'head', startup: 0.48, active: 0.08, recovery: 0.4, ext: 0.92, y: 1.66, near: 1.6, far: 2.35, chase: true, label: 'Xoay 360 mặt', ko: 'Eolgul dolgae chagi' }),
};
for (const id in MOVES) MOVES[id].id = id;

/** Trên màn hình chỉ có 4 nút đầu; ba đòn sau ra từ cần gạt và cự ly (moveFor), bàn phím vẫn có phím tắt 5–7. */
export const BUTTONS = ['truoc', 'sau', 'che', 'tuyt', 'dam', 'day', 'xoay'];
/**
 * Nút bấm → đòn. @param btn một trong BUTTONS  @param head đang nhắm MẶT
 * @param gap khoảng cách hai người  @param combo đang nối liên hoàn (đổi chân)  @param fwd đang giữ cần về phía đối thủ: ra bản tầm xa
 */
export function moveFor(btn, head = false, gap = 9, combo = false, fwd = false) {
  const m = head ? '_mat' : '';
  if (btn === 'truoc' || btn === 'sau') {
    if (combo) return 'tat' + m;
    if (gap < CFG.clinch) return btn === 'truoc' && !head ? 'dam' : 'ap' + m;
    return (btn === 'truoc' ? 'nhanh' : fwd ? 'xoay' : 'tat') + m;
  }
  if (btn === 'che') return (head ? 'che' : 'dap') + (fwd ? '_sau' : head ? '_truoc' : '');
  if (btn === 'tuyt') return head ? 'lai' : 'tuyt';
  if (btn === 'xoay') return btn + m;
  return btn === 'dam' || btn === 'day' ? btn : null; // luật không cho đấm mặt
}

/** Tầm trúng tính từ thân tới thân tại lúc va chạm (chưa kể lướt). */
export const reachOf = (m) => m.ext + CFG.strikeR + CFG.hurt[m.zone].r;
/** Cự ly lúc bấm mà đòn trúng người đứng yên. @returns {{near:number, far:number}} */
export const spanOf = (m, fwd = false) => (m.kind !== 'kick' ? { near: 0, far: reachOf(m) + m.lunge } : (fwd && m.long) || m);
/** Lướt tới ít nhất / nhiều nhất bao nhiêu để đúng tầm trên. */
export function lungeOf(m, span) {
  if (m.kind !== 'kick') return [0, m.lunge];
  const f = CFG.full, head = m.zone === 'head';
  return [span.near - m.ext - (head ? f.head : f.near), span.far - m.ext - (head ? CFG.strikeR + CFG.hurt.head.r : f.far)];
}
