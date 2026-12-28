import { describe, it, expect, vi } from 'vitest';
import { Lockstep, pack, unpack, stateHash, TICK } from '../src/net/lockstep.js';
import { Ahead } from '../src/net/ahead.js';
import { FIELDS } from '../src/fighters/fighterCore.js';
import { bout, DT } from './helpers.js';
import { BUTTONS } from '../src/combat/config.js';
import { FLOOR, change, cleanCode, cleanName, roomCode, rude, stranger, verdict, holdOff } from '../server/rules.js';
import { blame, cleanStats } from '../server/nets.js';
import { Meter } from '../src/net/meter.js';
import { allNames } from '../src/career/names.js';
import { NATIONS, UNITS } from '../src/career/career.js';

const seeded = (s) => () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);

/** Hai máy đấu qua mạng giả: trễ `lag` ms, lắc `jitter` ms, mất `loss` phần gói. fps khác nhau. */
function network({ lag, jitter, loss, seconds, fps = [60, 60], cut = () => false }) {
  let time = 0;
  const r = seeded(7), wire = [], now = () => time;
  const side = (n) => {
    const b = bout(2.4), press = seeded(n + 1); b.combat.rng = seeded(5); // máy chủ phát cùng một số cho hai máy
    const p = { b, log: [], held: { axis: 0, side: 0, step: 0, block: false, attack: null, head: false }, next: 0, stall: 0, waits: [] };
    const ahead = new Ahead(b.combat), me = n ? 'hong' : 'chung';
    p.net = new Lockstep({ now, send: (x) => { if (r() >= loss && !cut(time)) wire.push({ at: time + lag + r() * jitter, to: 1 - n, x: x.slice().buffer }); } });
    p.frame = () => {
      const it = { ...p.held };
      const calm = time - (p.pressed ?? -99) > 90; // không ai bấm hai nút trong 90 ms
      if (calm && press() < 0.05) it.attack = BUTTONS[Math.floor(press() * 7)]; else if (calm && press() < 0.03) it.step = press() < 0.5 ? 1 : -1;
      if (press() < 0.04) p.held = { ...p.held, axis: Math.floor(press() * 3) - 1, side: Math.floor(press() * 3) - 1, block: press() < 0.15 };
      if (it.attack || it.step) p.pressed = time;
      if (it.attack) p.sent = (p.sent || 0) + 1;
      const h0 = p.net.half, was = b.combat.f[me], ready = was.canAct && !was.buffered;
      p.net.update(1 / fps[n], it, (mine, theirs) => {
        if (mine.attack) p.used = (p.used || 0) + 1;
        b.combat.update(DT, n ? { chung: theirs, hong: mine } : { chung: mine, hong: theirs });
      }, () => stateHash(b.combat));
      const h = stateHash(b.combat);
      p.log[p.net.tick] = h;
      if (p.net.half === h0) p.stall++;
      ahead.play(p.net, me);
      if (it.attack && ready && b.combat.match.phase === 'fight') p.asked = [time, was.attackNo]; // bấm xong bao lâu thì thấy mình ra đòn
      if (p.asked && was.attackNo > p.asked[1]) { p.waits.push(time - p.asked[0]); p.asked = null; } else if (p.asked && time - p.asked[0] > 400) p.asked = null;
      p.lead = Math.max(p.lead || 0, p.net.lead);
      ahead.back();
      expect(stateHash(b.combat)).toBe(h); // diễn thử xong thì trận thật còn nguyên
    };
    return p;
  };
  const P = [side(0), side(1)];
  while (time < seconds * 1000) {
    time += 1;
    for (let i = wire.length - 1; i >= 0; i--) if (wire[i].at <= time) { const [w] = wire.splice(i, 1); P[w.to].net.receive(w.x); }
    P.forEach((p, i) => { if (time >= p.next) { p.next += 1000 / fps[i]; p.frame(); } });
  }
  return P;
}
const mid = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];
const same = ([a, b]) => { let n = 0; a.log.forEach((h, t) => { if (b.log[t] !== undefined) { n++; expect(b.log[t], `nhịp ${t}`).toBe(h); } }); return n; };

describe('đấu online khoá bước', () => {
  it('nén nút bấm không mất gì, giá trị lạ vẫn hợp lệ', () => {
    for (const attack of [null, ...BUTTONS]) for (const axis of [-1, 0, 1]) { const i = { axis, side: axis, step: axis, block: true, head: !axis, attack }; expect(unpack(pack(i))).toEqual(i); }
    for (let v = 0; v < 65536; v += 7) { const i = unpack(v); expect(Math.abs(i.axis) <= 1 && Math.abs(i.side) <= 1 && Math.abs(i.step) <= 1 && (i.attack === null || BUTTONS.includes(i.attack))).toBe(true); }
  });
  it('mạng tốt: hai máy ra cùng một trận, gần như không khựng', () => {
    const P = network({ lag: 15, jitter: 6, loss: 0, seconds: 40 });
    expect(same(P)).toBeGreaterThan(40);
    for (const p of P) { expect(p.net.desync).toBe(false); expect(p.net.tick).toBeGreaterThan(38 / TICK); expect(p.net.delay).toBe(2); expect(p.stall).toBeLessThan(40); }
    expect(P[0].b.events.filter((e) => e.type === 'hit').length).toBeGreaterThan(3);
  });
  it('mạng xấu (trễ 90ms, lắc 60ms, mất 15% gói), máy 144Hz gặp máy 30Hz: vẫn khớp', () => {
    const P = network({ lag: 90, jitter: 60, loss: 0.15, seconds: 40, fps: [144, 30] });
    expect(same(P)).toBeGreaterThan(30);
    for (const p of P) { expect(p.net.desync).toBe(false); expect(p.net.tick).toBeGreaterThan(33 / TICK); expect(p.sent - p.used).toBeLessThan(6); }
  });
  it('mạng qua máy chủ (trễ 80 ms): bấm là thấy mình ra đòn ngay, trận thật vẫn khớp', () => {
    const P = network({ lag: 80, jitter: 30, loss: 0, seconds: 60 });
    expect(same(P)).toBeGreaterThan(50);
    for (const p of P) { expect(p.net.desync).toBe(false); expect(p.waits.length).toBeGreaterThan(8); expect(mid(p.waits)).toBeLessThanOrEqual(50); expect(p.lead).toBeLessThan(0.2); }
  });
  it('chụp lại trạng thái võ sĩ thì không sót trường nào', () => {
    const b = bout(1.5); b.run(1, { attack: 'tat' }).run(0.5, { step: -1 }, { attack: 'day' }).run(1, { attack: 'tuyt' }, { attack: 'dap' });
    for (const f of [b.chung, b.hong]) expect(Object.keys(f).filter((k) => !FIELDS.includes(k))).toEqual([]);
  });
  it('đứt mạng 2 giây rồi có lại: đứng chờ rồi đấu tiếp, không lệch', () => {
    const P = network({ lag: 30, jitter: 10, loss: 0, seconds: 20, cut: (t) => t > 8000 && t < 10000 });
    expect(same(P)).toBeGreaterThan(15);
    expect(Math.abs(P[0].net.tick - P[1].net.tick)).toBeLessThan(20);
    expect(P[0].net.tick).toBeGreaterThan(16 / TICK);
  });
  it('thoát app giữa trận rồi mở lại: diễn lại từ nút bấm của máy kia, ra đúng trận cũ rồi đấu tiếp', () => {
    const [a, b] = network({ lag: 60, jitter: 20, loss: 0.05, seconds: 25 }), old = b.log.length;
    let time = 25_000;
    const c = bout(2.4), wire = [], net = new Lockstep({ now: () => time, send: (x) => wire.push([a.net, x]) }), run = (mine, theirs) => c.combat.update(DT, { chung: theirs, hong: mine }), h = () => stateHash(c.combat);
    c.combat.rng = seeded(5);
    expect(net.recall('zz')).toBe(false);
    const story = a.net.story(); expect(story.length).toBeLessThan(12_000);
    expect(net.recall(story)).toBe(true); expect(net.recall(story)).toBe(true);
    net.now = () => (time += 0.01); // mỗi lần chỉ chạy một đoạn cho khỏi đứng máy
    let slices = 0; while (!net.replay(1, run, h)) slices++;
    expect(slices).toBeGreaterThan(3); expect(net.tick).toBeGreaterThan(old - 30); expect(h()).toBe(b.log[net.tick] ?? h());
    const at = net.tick; net.now = a.net.now = () => time; a.net.send = (x) => wire.push([net, x]);
    const idle = { axis: 1, side: 0, step: 0, block: false, attack: null, head: false };
    for (let i = 0; i < 300; i++) { time += 1000 / 60; for (const [to, x] of wire.splice(0)) to.receive(x.slice().buffer); net.update(TICK, idle, run, h); a.net.update(TICK, idle, (m, t) => a.b.combat.update(DT, { chung: m, hong: t }), () => stateHash(a.b.combat)); }
    expect(net.tick).toBeGreaterThan(at + 200); expect(net.desync || a.net.desync).toBe(false); expect(net.hashes.size).toBeGreaterThan(15);
  });
  it('số liệu mạng: đếm số lần đứng hình, mất gói; máy chủ chỉ ra đúng nguyên nhân', () => {
    const P = network({ lag: 30, jitter: 10, loss: 0.1, seconds: 20, cut: (t) => t > 8000 && t < 9000 }); // Meter chỉ đọc số của Lockstep
    const [x, y] = P.map((p) => { p.net.meter.d.relay = 1; return cleanStats(p.net.meter.done(p.net, 'win')); });
    expect(blame(x, y).join()).toMatch(/mất 1\d% gói gửi đi/); expect(blame(x, null).join()).toMatch(/không gửi số liệu/);
    let t = 0; const m = new Meter(() => t), net = { rtt: 40, jitter: 3, delay: 2, stuck: false };
    for (let i = 0; i < 100; i++) { t += i === 50 ? 400 : 16; net.stuck = i > 20 && i < 40; m.frame(net, i > 25 ? 'relay' : 'direct'); } // đổi đường quá 0,4 giây mới ghi
    const d = cleanStats(m.done(net, 'loss')); expect([d.fz, d.slow, d.slowMax, d.end]).toEqual([1, 1, 400, 'loss']); expect(d.fzMs).toBe(304); expect(d.ev).toMatch(/direct.*freeze 304.*slow 400.*relay/);
    expect(cleanStats({ s: 1e9, rtt: NaN, x: 1, ev: 'a<b>"' })).toEqual({ s: 3600, ev: 'ab' }); expect(cleanStats('x')).toBe(null);
  });
  it('bỏ trận nhiều lần thì chờ lâu dần, lần đầu không phạt', () => {
    const now = 1e12, m = 60_000; expect([[], [now], [now, now], [now, now - m, now], Array(9).fill(now), [now - 3 * m, now - 2 * m]].map((l) => holdOff(l, now) / m)).toEqual([0, 0, 2, 10, 30, 0]);
  });
  it('phát hiện khi hai máy tính ra khác nhau; bỏ gói rác', () => {
    const [a, b] = network({ lag: 10, jitter: 0, loss: 0, seconds: 3 });
    const t = a.net.tick;
    for (const n of [0, 5, 31, 33, 4000]) a.net.receive(new ArrayBuffer(n));
    const junk = new Uint8Array(40).fill(255); a.net.receive(junk.buffer);
    expect(a.net.tick).toBe(t); expect(a.net.desync).toBe(false);
    b.net.myHash = [60, 1]; b.net.send = (x) => a.net.receive(x.slice().buffer); b.net.flush();
    expect(a.net.desync).toBe(true);
  });
});

describe('máy chủ: điểm, tên, xử kết quả', () => {
  it('đối thủ ghép khi không có người: tên như người chơi, sát điểm, không trùng tên mình', () => {
    for (let i = 0; i < 400; i++) { const s = stranger('minhkhoa', 1200); expect(cleanName(s.name)).toBe(s.name); expect(s.name).not.toBe('minhkhoa'); expect(s.name).not.toMatch(/máy|bot/i); expect(Math.abs(s.pts - 1200)).toBeLessThanOrEqual(40); }
    expect(stranger('An', FLOOR, () => 0).pts).toBe(FLOOR);
  });
  it('thắng người mạnh hơn được nhiều hơn; đấu máy được nửa; không tụt dưới sàn', () => {
    expect([change(1000, 1000, true), change(1000, 1000, false), change(1000, 1000, true, true)]).toEqual([16, -16, 8]);
    expect(change(1000, 1300, true)).toBeGreaterThan(25); expect(change(1300, 1000, true)).toBeLessThan(7);
    expect(change(2500, 1000, true)).toBe(1); expect(change(FLOOR, FLOOR, false)).toBe(0);
  });
  it('tên và mã phòng', () => {
    expect(cleanName('  Bảo\u200b   Tiên\n ')).toBe('Bảo Tiên'); expect(cleanName('a')).toBe(null); expect(cleanName(null)).toBe(null); expect([...cleanName('x'.repeat(40))].length).toBe(16);
    for (let i = 0; i < 50; i++) expect(cleanCode(roomCode())).not.toBe(null);
    expect(cleanCode(' ab-c2d ')).toBe('ABC2D'); expect(cleanCode('ABC')).toBe(null);
  });
  it('chặn tên tục, kể cả viết lách; không chặn nhầm tên thật', () => {
    for (const s of ['Lồn', 'đ.ị.t', 'Đ Ụ', 'ditme99', 'dcm2k', 'vcl1', 'fuuuck you', 'F_u_c_k', 'N1gger', 'b1tch', 'sh1t', 'Địt Mẹ', 'dit me']) expect([s, rude(s)]).toEqual([s, true]);
    expect(cleanName('Cặc')).toBe(null);
    const real = allNames(), more = ['Lồng Đèn', 'Bùi Cúc', 'Bưởi', 'Lon Ton', 'Con Cá Cảnh', 'Phúc King', 'Phuc Kien', 'Siriporn', 'Porntip', 'Ashita', 'Nazir', 'Niger', 'Nigeria', 'Hancock', 'Scunthorpe', 'Sexton', 'Grape', 'Mắt Lớn', 'An 2010'];
    expect(real.length).toBeGreaterThan(200);
    expect([...real, ...more, ...Object.values(NATIONS).map((n) => n.name), ...Object.values(UNITS).map((u) => u.name)].filter(rude)).toEqual([]);
  });
  it('hai bên báo giống nhau thì tính; cãi nhau thì huỷ; gian báo sớm thì tin bên kia', () => {
    expect(verdict({ ra: 'a', rb: 'a' })).toBe('a'); expect(verdict({ ra: 'a', rb: 'b' })).toBe('void');
    expect(verdict({ ra: 'a', rb: 'b', first: 'a', early: 1 })).toBe('b');
    expect(verdict({ ra: 'a' })).toBe(null); expect(verdict({ ra: 'a', timeout: true })).toBe('a'); expect(verdict({ ra: 'a', early: 1, timeout: true })).toBe('void'); expect(verdict({ timeout: true })).toBe('void');
  });
});

it('đường thẳng chết một chiều thì nút vẫn tới máy kia qua máy chủ', async () => {
  const had = globalThis.WebSocket;
  vi.useFakeTimers({ toFake: ['performance', 'setInterval', 'setTimeout'] });
  globalThis.WebSocket = { OPEN: 1 };
  try {
    const { Online } = await import('../src/net/online.js');
    let cut = false, relayed = 0;
    const P = [0, 1].map(() => { const o = new Online({}); o.stop(); o.relayAt = 0; o.net = new Lockstep({ send: (b) => o.send(b) }); return o; });
    P.forEach((o, n) => {
      const to = P[1 - n];
      o.dc = { readyState: 'open', send: (b) => { if (n === 0 && cut) return; to.direct = performance.now(); to.net.receive(b.slice().buffer); } };
      o.ws = { readyState: 1, send: (b) => { relayed++; to.net.receive(b.slice().buffer); } };
    });
    const run = (s) => { for (let i = 0; i < s * 60; i++) { for (const o of P) o.net.update(1 / 60, { axis: 0, side: 0, step: 0, block: false, head: false, attack: null }, () => {}, () => 1); vi.advanceTimersByTime(1000 / 60); } };
    run(3); relayed = 0; run(3);
    expect(relayed).toBe(0); // thông hai chiều: không tốn máy chủ
    cut = true; run(1);
    const at = P[1].net.tick; run(5);
    expect(P[1].net.tick - at).toBeGreaterThan(280);
    expect(P[1].net.silent).toBeLessThan(200);
  } finally { vi.useRealTimers(); globalThis.WebSocket = had; }
});
