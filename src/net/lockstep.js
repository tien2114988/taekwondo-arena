/**
 * Đấu online kiểu "khoá bước": hai máy chỉ gửi nhau nút bấm của từng nhịp 1/60 giây rồi cùng chạy một trận y hệt.
 * Trận thật (`tick`) chỉ chạy tới chỗ đã có nút của cả hai, nên hai máy luôn khớp. Hình thì chạy trước tới `half`:
 * nút của mình ăn gần như ngay, đối thủ thì đoán là giữ nguyên cần gạt (xem ahead.js). Đoán quá `GUESS` nhịp mà vẫn thiếu nút thì đứng chờ.
 * Thuần logic (không WebRTC, không DOM) nên test được với mạng giả.
 */
import { Meter } from './meter.js';
import { BUTTONS, CFG, MOVES, POINTS, RULES } from '../combat/config.js';

export const TICK = 1 / 60;
const HALF = TICK / 2; // mỗi nhịp là hai bước mô phỏng 1/120; cú bấm chỉ vào bước đầu
const held = (i) => ({ ...i, step: 0, attack: null });
const LAG = 2, GUESS = 9, MOST = 16; // nút của mình trễ ít nhất `LAG` nhịp; bình thường đoán tối đa `GUESS` nhịp, mạng khựng thì tới `MOST`
const zip = (l) => l.reduce((o, v) => { if (o.at(-1)?.[0] === v) o.at(-1)[1]++; else o.push([v, 1]); return o; }, []).map(([v, n]) => v.toString(36) + (n > 1 ? '*' + n.toString(36) : '')).join(' ');
const BTN = [null, ...BUTTONS], HEAD = 32, MAX_SEND = 240;

/** Ý định ↔ 11 bit. Giá trị lạ từ máy kia vẫn ra một ý định hợp lệ. */
export const pack = (i) => (i.axis + 1) | ((i.side + 1) << 2) | ((Math.sign(i.step) + 1) << 4) | (i.block ? 64 : 0) | (i.head ? 128 : 0) | (Math.max(0, BTN.indexOf(i.attack)) << 8);
export const unpack = (v) => ({ axis: ((v & 3) % 3) - 1, side: (((v >> 2) & 3) % 3) - 1, step: (((v >> 4) & 3) % 3) - 1, block: !!(v & 64), head: !!(v & 128), attack: BTN[(v >> 8) & 7] });

const fnv = (bytes) => { let h = 0x811c9dc5; for (const b of bytes) h = Math.imul(h ^ b, 0x01000193); return h >>> 0; };
/** Dấu vân tay trạng thái trận: hai máy phải ra cùng một số ở cùng một nhịp. */
export function stateHash({ f, match, clock }) {
  const r = match.current, v = [clock, match.round, r.time, r.scores.chung, r.scores.hong, r.gamjeom.chung, r.gamjeom.hong];
  for (const p of [f.chung, f.hong]) v.push(p.x, p.z, p.fx, p.fz, p.t, p.push, p.evade, p.attackNo, p.hits, p.gas, p.va, match.downs[p.side], ...Object.values(match.hurt[p.side]));
  return fnv(new Uint8Array(Float64Array.from(v).buffer));
}
/** Hai máy khác thông số đòn hoặc luật thì không được ghép với nhau. Đổi cách tính trong lõi trận thì tăng số đầu. */
export const VERSION = '15-' + fnv(new TextEncoder().encode(JSON.stringify([CFG, MOVES, POINTS, { ...RULES, roundDuration: 0 }]))).toString(36);

export class Lockstep {
  /** @param {{send:(b:Uint8Array, urgent:boolean)=>void, now?:()=>number}} d */
  constructor({ send, now = () => performance.now() }) {
    Object.assign(this, { send, now });
    this.mine = []; this.theirs = [];
    this.tick = 0;                 // nhịp sắp chạy của trận thật
    this.half = 0;                 // hình đã chạy bao nhiêu bước 1/120 giây
    this.acked = 0;                // máy kia đã có bao nhiêu nút của mình
    this.delay = LAG;
    this.rtt = 0; this.jitter = 0;
    this.acc = 0;
    this.lead = 0;                 // hình đang đi trước trận thật bao nhiêu giây
    this.urgent = false;           // vừa có nút mới bấm: gửi ngay
    this.edge = null;              // cú bấm chưa gửi đi
    this.peer = { tick: 0, at: now(), stamp: 0 };
    this.lastAt = now();           // lần cuối nghe được máy kia
    this.heard = false;
    this.deaf = Infinity;          // máy kia không nghe thấy mình đã bao nhiêu ms (theo gói mới nhất của họ)
    this.easeAt = 0;
    this.hashes = new Map(); this.theirHash = [0, 0]; this.myHash = [0, 0];
    this.desync = false;
    this.stuck = false;            // đang đứng hình chờ nút của máy kia
    this.meter = new Meter(now);
  }

  /** Toàn bộ nút hai bên từ đầu trận, cho máy kia vừa thoát ra vào lại. */
  story() { return `${zip(this.mine)}|${zip(this.theirs)}`; }
  /** Vừa mở lại game giữa trận: nhận `story` của máy kia. Sau đó gọi `replay` tới khi xong. @returns {boolean} đọc được không */
  recall(text) {
    const [theirs, mine] = text.split('|').map((s) => s.split(' ').filter(Boolean).flatMap((w) => { const [v, n = '1'] = w.split('*').map((x) => parseInt(x, 36)); return Array(Math.min(Number(n) || 1, 1e5)).fill(v & 0xffff); }));
    if (!mine || this.tick || Math.max(mine.length, theirs.length) > 1e5) return false;
    Object.assign(this, { mine, theirs, acked: mine.length, past: Math.min(mine.length, theirs.length) });
    return true;
  }
  /** Diễn lại phần đã đấu, mỗi lần tối đa `ms` mili giây. @returns {boolean} đã kịp hiện tại */
  replay(ms, step, hash) {
    for (const end = this.now() + ms; this.tick < this.past && this.now() < end;) this.advance(step, hash);
    this.half = this.tick * 2; this.lastAt = this.now();
    return this.tick >= this.past;
  }
  advance(step, hash) {
    const a = unpack(this.mine[this.tick]), b = unpack(this.theirs[this.tick]);
    step(a, b); step(held(a), held(b));
    if (++this.tick % 60 === 0) { this.myHash = [this.tick, hash()]; this.hashes.set(this.tick, this.myHash[1]); this.hashes.delete(this.tick - 1200); this.compare(); }
  }

  /** Mili giây không nghe thấy máy kia. */
  get silent() { return this.now() - this.lastAt; }

  /**
   * @param it ý định của mình ở khung hình này
   * @param {(mine:object, theirs:object)=>void} step chạy một bước 1/120 giây của trận
   * @param {()=>number} hash dấu vân tay trận
   */
  update(dt, it, step, hash) {
    if (it.attack) this.edge = { step: 0, attack: it.attack, head: it.head }; else if (it.step) this.edge = { step: it.step, attack: null, head: false };
    // máy nào đi trước thì chạy chậm lại một chút để hai bên chờ nhau bằng nhau
    const ahead = (this.half >> 1) - (this.peer.tick + (this.now() - this.peer.at + this.rtt / 2) / 1000 / TICK);
    this.acc += dt * (this.heard && ahead > 1 ? 1 - Math.min(0.12, ahead * 0.02) : 1);
    this.stuck = false;
    while (this.acc >= HALF) {
      while (this.mine.length <= (this.half >> 1) + this.delay) this.press(it);
      if ((this.half >> 1) >= this.theirs.length + MOST) { this.acc = 0; this.stuck = true; break; }
      this.acc -= HALF;
      this.half++;
    }
    while (this.tick < Math.min(this.theirs.length, this.half >> 1)) this.advance(step, hash);
    this.lead = (this.half - this.tick * 2) * HALF;
    this.flush();
  }

  press(it) {
    const v = pack({ ...held(it), head: false, ...this.edge });
    this.urgent ||= v !== this.mine.at(-1);
    this.mine.push(v);
    this.edge = null;
  }

  /** Các bước hình đi trước trận thật: nút của mình đã biết, nút của đối thủ chưa tới thì coi như giữ nguyên. */
  guess(step) {
    const last = held(unpack(this.theirs.at(-1) ?? pack({ axis: 0, side: 0, step: 0 })));
    for (let h = this.tick * 2; h < this.half; h++) {
      const a = unpack(this.mine[h >> 1]), v = this.theirs[h >> 1], b = v === undefined ? last : unpack(v);
      if (h % 2) step(held(a), held(b)); else step(a, b);
    }
  }

  /** Gửi mọi nút máy kia chưa xác nhận: mất gói thì gói sau bù. */
  flush() {
    const from = this.acked, list = this.mine.slice(from, from + MAX_SEND), b = new Uint8Array(HEAD + list.length * 2), v = new DataView(b.buffer);
    [this.half >> 1, this.theirs.length, from, this.now() >>> 0, this.peer.stamp, this.peer.stamp ? Math.round(this.now() - this.peer.at) : 0, ...this.myHash].forEach((x, i) => v.setUint32(i * 4, x));
    list.forEach((x, i) => v.setUint16(HEAD + i * 2, x));
    this.meter.d.sent++;
    this.send(b, this.urgent);
    this.urgent = false;
  }

  /** @param {ArrayBuffer} buf gói của máy kia; gói hỏng thì bỏ */
  receive(buf) {
    if (buf.byteLength < HEAD || buf.byteLength > HEAD + MAX_SEND * 2 || buf.byteLength % 2) return;
    const v = new DataView(buf), [tick, have, from, stamp, echo, held, hTick, h] = Array.from({ length: 8 }, (_, i) => v.getUint32(i * 4));
    if (have > this.mine.length || from > this.theirs.length) return;
    const now = this.now();
    this.heard = true;
    this.lastAt = now;
    this.meter.d.got++;
    this.acked = Math.max(this.acked, have);
    for (let i = this.theirs.length - from; i < (buf.byteLength - HEAD) / 2; i++) this.theirs.push(v.getUint16(HEAD + i * 2));
    if (tick >= this.peer.tick) { this.peer = { tick, at: now, stamp }; this.deaf = echo ? held : Infinity; }
    if (hTick) { this.theirHash = [hTick, h]; this.compare(); }
    if (echo) this.measure(((now >>> 0) - echo) - held, now);
  }

  measure(rtt, now) {
    if (rtt < 0 || rtt > 5000) return;
    this.jitter += (Math.abs(rtt - this.rtt) - this.jitter) * 0.1;
    this.rtt = this.rtt ? this.rtt + (rtt - this.rtt) * 0.1 : rtt;
    const want = Math.min(14, Math.max(LAG, Math.ceil((this.rtt / 2 + this.jitter * 1.5) / 1000 / TICK) + 1 - GUESS));
    if (want > this.delay) { this.delay = want; this.easeAt = now + 3000; } else if (want < this.delay && now > this.easeAt) { this.delay--; this.easeAt = now + 1500; }
  }

  compare() { const mine = this.hashes.get(this.theirHash[0]); if (mine !== undefined && mine !== this.theirHash[1]) this.desync = true; }
}
