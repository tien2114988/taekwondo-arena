/**
 * TẤT CẢ thông số cảm giác chơi nằm ở đây (xem COMBAT.md để biết ý nghĩa).
 * Đơn vị: giây và mét. Căn cứ: RESEARCH.md §2–§4.
 */

export const CFG = {
  beat: 0.4,              // một nhịp nhún

  // --- bước chân ---
  backStep: { dist: 1.0, time: 0.26 },  // "lùi 1 nhịp": cố định để người chơi đoán được
  dash: { dist: 0.75, time: 0.22 },     // nhảy bước tới
  walk: 1.7,              // đi tới (m/s)
  walkBack: 1.2,          // đi lùi — chậm, không đủ để né đòn
  walkBlock: 0.6,
  stepCancel: 0.55,       // sau bao nhiêu phần bước lùi thì được ra đòn
  minGap: 0.75,           // hai người không áp sát hơn mức này
  startGap: 2.4,          // khoảng cách khi vào hiệp
  edge: 3.82,             // mép sàn (|x|)

  // --- né & phản đòn ---
  perfectWindow: 0.16,    // bắt đầu lùi trong khoảng này trước khi đòn chạm = NÉ HOÀN HẢO
  whiffExtra: 0.18,       // đá hụt thì hồi đòn lâu thêm → cửa sổ phản đòn
  perfectExtra: 0.15,     // né hoàn hảo → cửa sổ dài thêm

  // --- đòn ---
  commit: 0.55,           // sau phần này của pha khởi động, đòn hết đuổi theo mục tiêu
  overshoot: 0.4,         // đòn đi sâu quá mục tiêu bao nhiêu (đi bộ lùi không né được)
  strikeR: 0.12,          // bán kính bàn chân / nắm tay
  hurt: { body: { y: 1.27, r: 0.24 }, head: { y: 1.68, r: 0.17 } },
  comboMax: 3,            // số cú tối đa khi đá liên hoàn
  comboGap: 0.04,
  buffer: 0.2,            // nhớ nút bấm sớm

  // --- trúng đòn ---
  stun: { body: 0.3, head: 0.42, block: 0.18 },
  push: { body: 0.5, head: 0.6, block: 0.3 },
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
  stillWarn: 3,           // cả hai đứng im 3 giây → "Gong-gyeok"
  stillLimit: 3,          // thêm 3 giây nữa → gam-jeom
  passiveLimit: 10,       // một người né mãi không ra đòn
  clinchTime: 1.2,        // áp sát mà không ai ra đòn → "Kal-yeo", tách ra (RESEARCH §1.6)
  lastSeconds: 10,        // hành vi bị động trong 10 giây cuối hiệp…
  lastSecondsPoints: 2,   // …đối thủ được 2 điểm
  countTo: 8,             // ngã vì trúng đòn: trọng tài đếm tới "yeo-dul"
  countTime: 0.38,        // mỗi nhịp đếm (luật là 1 giây)
};

export const POINTS = { punch_body: 1, punch_head: 0, kick_body: 2, kick_head: 3, spin_body: 4, spin_head: 6 };

const kick = (o) => ({ kind: 'kick', spin: false, zone: 'body', leg: 'back', ...o });

/**
 * Frame data. startup = khởi động (nhìn thấy được), active = khung va chạm,
 * recovery = hồi đòn, ext = tầm vươn từ thân, lunge = lướt tới tối đa, y = độ cao.
 */
export const MOVES = {
  dam:      { kind: 'punch', spin: false, zone: 'body', leg: 'hand', startup: 0.15, active: 0.06, recovery: 0.2, ext: 0.68, y: 1.28, lunge: 0.45, label: 'Đấm thẳng', ko: 'Jireugi' },
  tat:      kick({ startup: 0.28, active: 0.08, recovery: 0.34, ext: 1.06, y: 1.25, lunge: 0.95, label: 'Đá tạt giáp', ko: 'Dollyo chagi' }),
  tat_mat:  kick({ zone: 'head', startup: 0.33, active: 0.08, recovery: 0.4, ext: 0.92, y: 1.66, lunge: 1.0, label: 'Đá tạt mặt', ko: 'Eolgul dollyo chagi' }),
  cat:      kick({ leg: 'front', startup: 0.2, active: 0.07, recovery: 0.24, ext: 1.0, y: 1.2, lunge: 0.8, label: 'Đá cắt giáp', ko: 'Ap-bal chagi' }),
  cat_mat:  kick({ leg: 'front', zone: 'head', startup: 0.25, active: 0.07, recovery: 0.28, ext: 0.9, y: 1.64, lunge: 0.9, label: 'Đá cắt mặt', ko: 'Ap-bal eolgul dollyo' }),
  tong:     kick({ startup: 0.26, active: 0.08, recovery: 0.32, ext: 1.08, y: 1.22, lunge: 0.6, label: 'Đá tống trước', ko: 'Ap chagi' }),
  ngang:    kick({ leg: 'front', startup: 0.32, active: 0.08, recovery: 0.38, ext: 1.1, y: 1.24, lunge: 0.95, label: 'Đá tống ngang', ko: 'Yeop chagi' }),
  moc:      kick({ leg: 'front', zone: 'head', startup: 0.37, active: 0.08, recovery: 0.44, ext: 0.9, y: 1.66, lunge: 0.8, label: 'Đá móc', ko: 'Huryeo chagi' }),
  che:      kick({ zone: 'head', startup: 0.4, active: 0.1, recovery: 0.46, ext: 0.82, y: 1.7, lunge: 1.0, label: 'Đá chẻ', ko: 'Naeryo chagi' }),
  xoay:     kick({ spin: true, startup: 0.42, active: 0.08, recovery: 0.5, ext: 1.06, y: 1.22, lunge: 0.85, label: 'Đá xoay sau', ko: 'Dwit chagi' }),
  xoay_mat: kick({ spin: true, zone: 'head', startup: 0.5, active: 0.09, recovery: 0.58, ext: 0.92, y: 1.66, lunge: 1.0, label: 'Đá móc xoay', ko: 'Dwi huryeo chagi' }),
};
for (const id in MOVES) MOVES[id].id = id;

/** Nút bấm → đòn. `head` = đang chọn mục tiêu MẶT, `toward` = đang giữ hướng tới. */
export function moveFor(btn, head = false, toward = false) {
  switch (btn) {
    case 'dam': return 'dam';                       // đấm không bao giờ nhắm mặt
    case 'tat': return head ? 'tat_mat' : 'tat';
    case 'cat': return head ? 'cat_mat' : 'cat';
    case 'tong': return head ? 'moc' : toward ? 'ngang' : 'tong';
    case 'che': return 'che';
    case 'xoay': return head ? 'xoay_mat' : 'xoay';
    default: return null;
  }
}

/** Tầm trúng tính từ thân tới thân tại lúc va chạm (chưa kể lướt). */
export const reachOf = (m) => m.ext + CFG.strikeR + CFG.hurt[m.zone].r;
/** Khoảng cách xa nhất mà bắt đầu đòn vẫn trúng mục tiêu đứng yên. */
export const rangeOf = (m) => reachOf(m) + m.lunge;
