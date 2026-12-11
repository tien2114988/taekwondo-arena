/**
 * Hurtbox (thân/đầu) và hitbox (bàn chân/nắm tay) của võ sĩ.
 * Mô hình hình cầu để va chạm nhanh và ổn định ở 60fps.
 */

import { sphere, spheresOverlap, dist2D } from './geometry.js';

/**
 * Hurtbox cố định theo local space của võ sĩ (giả định cao ~1.8m).
 * Hai vùng: đầu và thân (giáp).
 */
export function defaultHurtboxes(height = 1.8) {
  const s = height / 1.8;
  return [
    { zone: 'head', local: sphere(0, 1.62 * s, 0.05 * s, 0.2 * s) },
    { zone: 'body', local: sphere(0, 1.24 * s, 0, 0.3 * s) },
    { zone: 'body', local: sphere(0, 0.95 * s, 0, 0.27 * s) },
  ];
}

/**
 * Đổi hurtbox local -> world (xoay theo hướng võ sĩ + dịch chuyển).
 * @param {{zone:string, local:{x:number,y:number,z:number,r:number}}} hb
 * @param {{x:number,y:number,z:number, rot:number}} f vị trí + góc quay (rad, quanh Y)
 */
export function hurtboxWorld(hb, f) {
  const c = Math.cos(f.rot);
  const s = Math.sin(f.rot);
  const l = hb.local;
  return {
    zone: hb.zone,
    x: f.x + (l.x * c + l.z * s),
    y: f.y + l.y,
    z: f.z + (-l.x * s + l.z * c),
    r: l.r,
  };
}

/** Hitbox vũ khí: tâm = vị trí thế giới của xương + offset đã xoay theo hướng võ sĩ. */
export function hitboxWorld(boneWorld, rot, offset, radius) {
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  const [ox, oy, oz] = offset;
  return {
    x: boneWorld.x + (ox * c + oz * s),
    y: boneWorld.y + oy,
    z: boneWorld.z + (-ox * s + oz * c),
    r: radius,
  };
}

/**
 * Trúng khớp hay không.
 * @returns {{hit:boolean, zone:'head'|'body'|null}}
 */
export function testHit(hitbox, hurtboxes) {
  // ưu tiên đầu nếu cả hai cùng trúng (đòn cao)
  let head = false;
  let body = false;
  for (const hb of hurtboxes) {
    if (!spheresOverlap(hitbox, hb)) continue;
    if (hb.zone === 'head') head = true;
    else body = true;
  }
  if (head) return { hit: true, zone: 'head' };
  if (body) return { hit: true, zone: 'body' };
  return { hit: false, zone: null };
}

/** Vị trí chạm (tâm hitbox) để đặt hạt hiệu ứng. */
export function contactPoint(hitbox, hurtboxes) {
  for (const hb of hurtboxes) {
    if (spheresOverlap(hitbox, hb)) {
      return {
        x: (hitbox.x + hb.x) / 2,
        y: (hitbox.y + hb.y) / 2,
        z: (hitbox.z + hb.z) / 2,
      };
    }
  }
  return { x: hitbox.x, y: hitbox.y, z: hitbox.z };
}

export { sphere, spheresOverlap, dist2D };
