/**
 * Bàn chân bám sàn. Chân đang đứng ghim cứng tại chỗ trên sàn (toạ độ thế giới) dù người đi vòng hay xoay;
 * người đi xa quá thì mới nhấc chân bước tới chỗ mới.
 * Điểm ghim là ụ ngón chân, nên khi trụ xoay thì gót quét quanh nó như người thật.
 * Sửa trực tiếp cổ chân trong dáng (chỉ số 9 = chân trước, 18 = chân sau, xem poses.js).
 */
import { G } from './poses.js';

const ease = (t) => t * t * (3 - 2 * t);
const FREE = 0.075;   // cổ chân cao hơn mức này so với sàn = chân đang đá, không ghim
const BALL = 0.13;    // cổ chân tới ụ ngón chân
export const SLACK = 0.1;    // lệch bao nhiêu mét thì phải bước
const HOP = 2.6;      // nhanh hơn mức này (m/s) thì hai chân được rời sàn cùng lúc

export class Feet {
  constructor() { this.f = [{}, {}]; this.slack = SLACK; this.reset(); }
  reset() { for (const f of this.f) f.mode = 'free'; this.x = null; this.vx = this.vz = 0; this.lift = 0; }

  /**
   * @param {number[]} P dáng (bị sửa tại chỗ)
   * @param {{x:number, z:number, yaw:number}} at vị trí và hướng nhìn của võ sĩ (yaw 0 = +Z)
   * @param {boolean} mir thế chân phải trước  @param {number} dt
   */
  update(P, at, mir, dt) {
    const { x, z } = at, sn = Math.sin(at.yaw), cs = Math.cos(at.yaw);
    if (this.x === null || Math.hypot(x - this.x, z - this.z) > 0.6) { this.reset(); this.x = x; this.z = z; }
    if (dt > 0) { const k = 1 - Math.exp(-40 * dt); this.vx += ((x - this.x) / dt - this.vx) * k; this.vz += ((z - this.z) / dt - this.vz) * k; }
    this.x = x; this.z = z;
    const s = mir ? -1 : 1, { vx, vz } = this, v = Math.hypot(vx, vz), legs = [9, 18].map((i) => {
      const h = BALL / (Math.hypot(P[i + 3], P[i + 5]) || 1), bx = P[i + 3] * h, bz = P[i + 5] * h, l = (P[i] + bx) * s, a = P[i + 2] + bz;
      return { i, bx, bz, f: this.f[(i === 9) === !mir ? 0 : 1], wx: x + l * cs + a * sn, wz: z - l * sn + a * cs, y: P[i + 1] }; // f[0] luôn là chân trái thật
    });
    for (const l of legs) {
      const { f } = l;
      if (l.y > G + FREE) f.mode = 'free';
      else if (f.mode === 'free') { f.mode = 'plant'; f.x = l.wx; f.z = l.wz; }
      l.err = f.mode === 'plant' ? Math.hypot(l.wx + vx * 0.06 - f.x, l.wz + vz * 0.06 - f.z) : 0;
    }
    legs.sort((p, q) => q.err - p.err);
    for (const l of legs) {
      const { f } = l, other = legs.find((o) => o !== l).f;
      const clear = other.mode === 'plant' || (other.mode === 'swing' && other.t > 0.6) || v > HOP || l.err > 0.38;
      if (f.mode === 'plant' && l.err > this.slack && clear) { f.mode = 'swing'; f.t = 0; f.x0 = f.x; f.z0 = f.z; f.dur = Math.max(0.12, 0.21 - v * 0.02); f.h = 0.035 + Math.min(0.05, l.err * 0.1); }
    }
    let lift = 0;
    for (const { i, f, wx, wz, y, bx, bz } of legs) {
      if (f.mode === 'free') continue;
      let up = 0;
      if (f.mode === 'swing') {
        f.t = Math.min(1, f.t + dt / f.dur);
        const k = ease(f.t), left = (1 - f.t) * f.dur + 0.05;
        f.x = f.x0 + (wx + vx * left - f.x0) * k; f.z = f.z0 + (wz + vz * left - f.z0) * k;
        up = Math.sin(Math.PI * f.t) * f.h;
        P[i + 4] -= Math.sin(Math.PI * f.t) * 0.3; // mũi chân chúi xuống khi nhấc
        if (f.t >= 1) f.mode = 'plant';
      }
      const dx = f.x - x, dz = f.z - z;
      P[i] = (dx * cs - dz * sn) * s - bx; P[i + 1] = Math.max(G, y) + up; P[i + 2] = dx * sn + dz * cs - bz;
      lift += up;
    }
    this.lift += (lift - this.lift) * (1 - Math.exp(-30 * dt));
    P[1] += this.lift * 0.3;
  }
}
