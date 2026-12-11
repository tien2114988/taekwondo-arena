/**
 * Bảng đòn đánh của Taekwondo.
 * Mỗi đòn có: animation, vùng hitbox (xương), offset, bán kính,
 * khung frame hoạt động (start/end dạng tỉ lệ 0..1 của clip) và cách tính điểm.
 */

/**
 * @typedef {Object} MoveDef
 * @property {string} id
 * @property {string} anim          tên file animation
 * @property {'punch'|'kick'} kind
 * @property {boolean} spin         đòn xoay (tính 4/5 điểm)
 *  @property {string} bone          xương gắn hitbox
 * @property {[number,number,number]} offset  offset local so với xương
 * @property {number} yBias         chỉnh chiều cao hitbox để nhắm thân/đầu
 * @property {number} radius        bán kính hitbox
 * @property {'body'|'head'} zone   vùng điểm khai báo (đòn nhắm thân hay đầu)
 * @property {[number,number]} active        khung frame hoạt động (0..1)
 * @property {[number,number]} animWindow    cửa sổ clip "nghĩa" (0..1) — play đúng đoạn này
 * @property {number} duration      thời gian phát của đòn (giây)
 * @property {number} recovery      thời gian hồi (giây)
 * @property {number} range         khoảng cách tối đa để ra đòn
 * @property {string} label
 */

/** Các xương bàn chân / nắm tay của rig Mixamo (Y Bot) — KHÔNG có dấu ":". */
export const BONES = {
  footL: 'mixamorigLeftFoot',
  footR: 'mixamorigRightFoot',
  toeL: 'mixamorigLeftToeBase',
  toeR: 'mixamorigRightToeBase',
  handL: 'mixamorigLeftHand',
  handR: 'mixamorigRightHand',
};

/** @type {Record<string, MoveDef>} */
export const MOVES = {
  jab: {
    id: 'jab',
    anim: 'jab',
    kind: 'punch',
    spin: false,
    zone: 'body',
    bone: BONES.handR,
    offset: [0.1, 0, 0],
    radius: 0.2,
    animWindow: [0.2, 0.725],
    active: [0.3, 0.55],
    duration: 0.45,
    recovery: 0.18,
    range: 1.45,
    yBias: -0.1,
    label: 'Đấm thân',
  },

  front_kick: {
    id: 'front_kick',
    anim: 'front_kick',
    kind: 'kick',
    spin: false,
    zone: 'body',
    // clip thay thế (Meia Lua De Frente) đá bằng CHÂN TRÁI
    bone: BONES.footL,
    offset: [0, 0, 0.12],
    radius: 0.24,
    animWindow: [0.25, 0.55],
    active: [0.35, 0.43],
    duration: 0.55,
    recovery: 0.22,
    range: 2.1,
    yBias: -0.2,
    label: 'Đá tống trước',
  },

  roundhouse_body: {
    id: 'roundhouse_body',
    anim: 'roundhouse_kick',
    kind: 'kick',
    spin: false,
    zone: 'body',
    bone: BONES.footR,
    offset: [0, 0, 0.1],
    radius: 0.26,
    animWindow: [0.28, 0.605],
    active: [0.34, 0.45],
    duration: 0.6,
    recovery: 0.24,
    range: 2.2,
    yBias: -0.35,
    label: 'Đá vòng cầu thân',
  },

  roundhouse_head: {
    id: 'roundhouse_head',
    anim: 'roundhouse_kick',
    kind: 'kick',
    spin: false,
    zone: 'head',
    bone: BONES.footR,
    offset: [0, 0, 0.1],
    radius: 0.26,
    animWindow: [0.28, 0.605],
    active: [0.35, 0.46],
    duration: 0.6,
    recovery: 0.26,
    range: 2.2,
    yBias: 0.1,
    label: 'Đá vòng cầu đầu',
  },

  axe_kick: {
    id: 'axe_kick',
    anim: 'axe_kick',
    kind: 'kick',
    spin: false,
    zone: 'head',
    bone: BONES.footR,
    // kéo hitbox về trục giữa người (bàn chân nghiêng ~0.2m lúc bổ xuống)
    offset: [0.18, 0, 0.05],
    radius: 0.28,
    animWindow: [0.17, 0.65],
    active: [0.4, 0.43],
    duration: 0.7,
    recovery: 0.28,
    range: 2.15,
    yBias: 0.4,
    label: 'Đá chẻ',
  },

  spin_kick: {
    id: 'spin_kick',
    anim: 'spinning_back_kick',
    kind: 'kick',
    spin: true,
    zone: 'body',
    bone: BONES.footR,
    offset: [0, 0, 0.12],
    radius: 0.28,
    animWindow: [0.205, 0.645],
    active: [0.46, 0.51],
    duration: 0.8,
    recovery: 0.34,
    range: 2.4,
    yBias: -0.2,
    label: 'Đá xoay sau',
  },

  body_block: {
    id: 'body_block',
    anim: 'body_block',
    kind: 'punch',
    spin: false,
    bone: null,
    offset: [0, 0, 0],
    radius: 0,
    animWindow: [0.305, 0.465],
    active: [0, 1],
    duration: 0.545,
    recovery: 0.1,
    range: 0,
    label: 'Đỡ',
    isBlock: true,
  },
};

/** Trạng thái không-đòn. */
export const NON_ATTACK = ['idle', 'walk', 'step', 'hit', 'down', 'getup', 'block', 'win', 'lose'];

/** Chọn zone cho một đòn (khai báo trong move, mặc định theo loại). */
export function defaultZone(move) {
  if (move.zone) return move.zone;
  return 'body';
}

/** Đang ở khung frame hoạt động chưa? */
export function isActiveFrame(move, progress) {
  const [a, b] = move.active;
  return progress >= a && progress <= b;
}
