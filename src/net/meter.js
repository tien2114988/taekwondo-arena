/** Đo mạng và máy trong một trận online: đứng hình, trễ, mất gói, đi đường nào. Hết trận gửi máy chủ (server/nets.js) để biết giật vì đâu. App: net/meter.gd. */
export class Meter {
  /** @param {()=>number} now mili giây */
  constructor(now = () => performance.now()) { Object.assign(this, { now, t0: now(), at: now(), frames: 0, stuckAt: 0, way: '', turnAt: -1e9, ev: [] }); this.d = { slow: 0, slowMax: 0, rttMax: 0, fz: 0, fzMs: 0, fzMax: 0, delay: 0, sent: 0, got: 0, direct: 0, turn: 0, relay: 0, away: 0, re: 0, back: 0 }; }
  /** Ghi một việc đáng chú ý, kèm giây thứ mấy của trận. */
  note(what) { if (this.ev.length < 40) this.ev.push(`${((this.now() - this.t0) / 1000).toFixed(1)} ${what}`); }
  /** Mỗi khung hình một lần. @param {import('./lockstep.js').Lockstep} net  @param {'direct'|'turn'|'relay'} way đường đang đi */
  frame(net, way) {
    const { d } = this, now = this.now();
    if (!this.frames) this.t0 = this.at = now; // tính từ lúc vào trận, không tính bảng tên
    const dt = now - this.at;
    this.at = now; this.frames++;
    if (dt > 100) { d.slow++; d.slowMax = Math.max(d.slowMax, dt); if (dt > 250) this.note(`slow ${Math.round(dt)}`); }
    d[way] += dt;
    if (way === this.way) this.turnAt = now; else if (now - this.turnAt > 400) { this.way = way; this.note(way); } // đổi đường thoáng qua thì không ghi
    d.rttMax = Math.max(d.rttMax, net.rtt); d.delay = Math.max(d.delay, net.delay);
    if (net.stuck) this.stuckAt ||= now; else if (this.stuckAt) this.free(now);
  }
  free(now) {
    const { d } = this, ms = now - this.stuckAt;
    this.stuckAt = 0; d.fz++; d.fzMs += ms; d.fzMax = Math.max(d.fzMax, ms);
    if (ms > 150) this.note(`freeze ${Math.round(ms)}`);
  }
  /** @param {object} net  @param {string} end win, loss, void, left, silent, lost, desync */
  done(net, end, more = {}) {
    if (this.stuckAt) this.free(this.now());
    const s = (this.now() - this.t0) / 1000;
    return { ...this.d, s, fps: this.frames / s, rtt: net.rtt, jit: net.jitter, end, ev: this.ev.join('; '), ...more };
  }
}
