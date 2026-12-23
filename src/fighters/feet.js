/**
 * Bàn chân bám sàn. Chân đang đứng ghim cứng tại chỗ; người đi xa quá thì mới nhấc chân bước tới chỗ mới.
 * Sửa trực tiếp cổ chân trong dáng (chỉ số 9 = chân trước, 18 = chân sau, xem poses.js).
 */
import { G } from './poses.js';

const ease = (t) => t * t * (3 - 2 * t);
const FREE = 0.075;   // cổ chân cao hơn mức này so với sàn = chân đang đá, không ghim
const SLACK = 0.13;   // lệch bao nhiêu mét thì phải bước
const HOP = 2.6;      // nhanh hơn mức này (m/s) thì hai chân được rời sàn cùng lúc

export class Feet {
  constructor() { this.f = [{}, {}]; this.reset(); }
  reset() { for (const f of this.f) f.mode = 'free'; this.a = null; this.v = 0; this.lift = 0; }

  /**
   * @param {number[]} P dáng (bị sửa tại chỗ)  @param {number} a vị trí võ sĩ dọc theo hướng nhìn
   * @param {boolean} mir thế chân phải trước  @param {number} dt
   */
  update(P, a, mir, dt) {
    if (this.a === null || Math.abs(a - this.a) > 0.6) { this.reset(); this.a = a; }
    if (dt > 0) this.v += ((a - this.a) / dt - this.v) * (1 - Math.exp(-40 * dt));
    this.a = a;
    const s = mir ? -1 : 1, v = this.v, legs = [9, 18].map((i) => {
      const f = this.f[(i === 9) === !mir ? 0 : 1]; // f[0] luôn là chân trái thật
      return { i, f, wa: a + P[i + 2], wl: P[i] * s, y: P[i + 1] };
    });
    for (const l of legs) {
      const { f } = l;
      if (l.y > G + FREE) f.mode = 'free';
      else if (f.mode === 'free') { f.mode = 'plant'; f.a = l.wa; f.l = l.wl; }
      l.err = f.mode === 'plant' ? Math.hypot(l.wa + v * 0.06 - f.a, (l.wl - f.l) * 0.8) : 0;
    }
    legs.sort((p, q) => q.err - p.err);
    for (const l of legs) {
      const { f } = l, other = legs.find((o) => o !== l).f;
      const clear = other.mode === 'plant' || (other.mode === 'swing' && other.t > 0.6) || Math.abs(v) > HOP || l.err > 0.38;
      if (f.mode === 'plant' && l.err > SLACK && clear) { f.mode = 'swing'; f.t = 0; f.a0 = f.a; f.l0 = f.l; f.dur = Math.max(0.12, 0.21 - Math.abs(v) * 0.02); f.h = 0.035 + Math.min(0.05, l.err * 0.1); }
    }
    let lift = 0;
    for (const { i, f, wa, wl, y } of legs) {
      if (f.mode === 'free') continue;
      let up = 0;
      if (f.mode === 'swing') {
        f.t = Math.min(1, f.t + dt / f.dur);
        const k = ease(f.t), left = (1 - f.t) * f.dur;
        f.a = f.a0 + (wa + v * (left + 0.05) - f.a0) * k; f.l = f.l0 + (wl - f.l0) * k;
        up = Math.sin(Math.PI * f.t) * f.h;
        P[i + 4] -= Math.sin(Math.PI * f.t) * 0.3; // mũi chân chúi xuống khi nhấc
        if (f.t >= 1) f.mode = 'plant';
      }
      P[i] = f.l * s; P[i + 1] = Math.max(G, y) + up; P[i + 2] = f.a - a;
      lift += up;
    }
    this.lift += (lift - this.lift) * (1 - Math.exp(-30 * dt));
    P[1] += this.lift * 0.3;
  }
}
