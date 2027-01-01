/** Thử máy chủ thật đang chạy trên máy: npx wrangler dev -c server/wrangler.toml --var ADMIN_KEY:thu --var FIRST:moi --persist-to <thư mục trống> (bảng xếp hạng chỉ 50 dòng, dữ liệu cũ nhiều là trượt). node --experimental-websocket server/try.mjs [ws://127.0.0.1:5190/ws] */
import assert from 'node:assert/strict';
const url = process.argv[2] || 'ws://127.0.0.1:5190/ws', origin = 'http://127.0.0.1:5173', nap = (t) => new Promise((r) => setTimeout(r, t));
class P {
  constructor(name, token = crypto.randomUUID()) { Object.assign(this, { name, token, log: [], bins: 0 }); }
  async open(v = 'x', look, unit, wear) {
    this.ws = new WebSocket(url, { headers: { Origin: origin } }); this.ws.binaryType = 'arraybuffer';
    this.ws.onmessage = (e) => { if (typeof e.data === 'string') { if (e.data !== 'pong') this.log.push(JSON.parse(e.data)); } else this.bins++; };
    this.ws.onclose = (e) => { this.closed = e.code; };
    await new Promise((ok, no) => { this.ws.onopen = ok; this.ws.onerror = no; });
    this.say({ t: 'hello', token: this.token, name: this.name, v, look, unit, wear }); this.me = await this.get('me'); return this;
  }
  say(m) { this.ws.send(JSON.stringify(m)); }
  /** Lấy tin đầu tiên khớp, bỏ các tin trước nó. */
  async get(t, ok = () => true, ms = 3000) { for (const end = Date.now() + ms; Date.now() < end; await nap(5)) { const i = this.log.findIndex((m) => m.t === t && ok(m)); if (i >= 0) return this.log.splice(0, i + 1).at(-1); } throw new Error(`${this.name}: chờ "${t}" không thấy; đang có ${JSON.stringify(this.log)}`); }
}
const pair = async (a, b) => { a.say({ t: 'find' }); await a.get('searching'); b.say({ t: 'find' }); return [await a.get('match'), await b.get('match')]; };
const admin = (q = '', key = 'thu') => fetch(url.replace('ws', 'http').replace('/ws', '/admin') + q, { method: q ? 'POST' : 'GET', headers: { Authorization: `Bearer ${key}` } });
const tests = {
  async 'tên tục bị từ chối, đơn vị tục thì bỏ và báo lại'() {
    const a = await new P('F.u.c.k').open('t1'); assert.equal(a.me.name, null); a.say({ t: 'find' }); await nap(60); assert.ok(!a.log.some((m) => m.t === 'searching'));
    const b = await new P('Hồng').open('t1', '', 'vcl'); assert.deepEqual([b.me.name, b.me.badUnit], ['Hồng', true]);
  },
  async 'chặn: không ghép nhau, không vào phòng nhau, chung phòng thì tách; bỏ chặn thì gặp lại'() {
    const v = 'b1', a = await new P('Ánh').open(v), b = await new P('Bách').open(v), [m] = await pair(a, b); b.say({ t: 'leave' }); await a.get('rated');
    a.say({ t: 'block', at: 'foe', name: 'Sai tên' }); assert.equal((await a.get('error')).code, 'nobody');
    a.say({ t: 'block', at: 'foe', name: 'Bách' }); assert.equal((await a.get('done')).what, 'block');
    a.say({ t: 'find' }); b.say({ t: 'find' }); assert.ok((await a.get('match', undefined, 12000)).bot); assert.ok((await b.get('match', undefined, 12000)).bot); a.say({ t: 'leave' }); b.say({ t: 'leave' });
    a.say({ t: 'room' }); const { code } = await a.get('room'); b.say({ t: 'join', code }); assert.equal((await b.get('error')).code, 'noroom');
    a.say({ t: 'blocks' }); const { rows } = await a.get('blocks'); assert.deepEqual(rows.map((r) => r.name), ['Bách']); assert.ok(!('target' in rows[0]));
    b.say({ t: 'unblock', key: rows[0].key }); await b.get('blocks'); a.say({ t: 'blocks' }); assert.equal((await a.get('blocks')).rows.length, 1, 'chỉ người chặn mới bỏ được');
    a.say({ t: 'unblock', key: rows[0].key }); assert.equal((await a.get('blocks')).rows.length, 0);
    b.say({ t: 'join', code }); await a.get('room', (r) => r.players.length === 2); a.say({ t: 'block', at: 'seat', i: 1, name: 'Bách' }); await a.get('room', (r) => r.players.length === 1); assert.equal((await b.get('me')).room, null);
    assert.ok(m.id);
  },
  async 'báo cáo; quản trị cấm tên, khoá hẳn; xoá dữ liệu thì mất khỏi bảng xếp hạng'() {
    const v = 'r1', a = await new P('Đạt').open(v), b = await new P('Tên Xấu').open(v); await pair(a, b); b.say({ t: 'leave' }); const { pts } = await b.get('rated'); await a.get('rated');
    a.say({ t: 'report', at: 'foe', name: 'Tên Xấu', why: 'x' }); assert.equal((await a.get('error')).code, 'nobody');
    a.say({ t: 'report', at: 'foe', name: 'Tên Xấu', why: 'cheat' }); await a.get('done'); a.say({ t: 'top' }); const { key } = (await a.get('top')).rows.findLast((r) => r.name === 'Tên Xấu' && r.pts === pts); a.say({ t: 'report', at: 'top', key, why: 'name' }); await a.get('done');
    assert.equal((await admin('', 'sai')).status, 404); const row = (await (await admin()).json()).find((r) => r.name === 'Tên Xấu'); assert.deepEqual([row.n, row.why], [1, 'name'], 'mỗi người báo một lần, lấy lần sau');
    await admin(`?name=${row.id}`); await nap(80); assert.equal(b.closed, 1012); await b.open(v); assert.equal(b.me.name, null); b.name = 'Tên Đẹp'; await b.open(v); assert.equal(b.me.name, 'Tên Đẹp');
    a.say({ t: 'top' }); assert.ok((await a.get('top')).rows.some((r) => r.name === 'Đạt'));
    a.say({ t: 'forget' }); await a.get('forgot'); a.say({ t: 'find' }); await nap(60); assert.ok(!a.log.length, 'xoá xong là người lạ');
    b.say({ t: 'top' }); assert.ok(!(await b.get('top')).rows.some((r) => r.name === 'Đạt')); await a.open(v); assert.deepEqual([a.me.pts, a.me.win], [1000, 0]);
    await admin(`?ban=${row.id}`); await b.open(v); assert.deepEqual([b.me.name, b.me.banned], [null, true]); await admin(`?free=${row.id}`); await b.open(v); assert.equal(b.me.name, 'Tên Đẹp');
  },
  async 'ghép hai người, hai bên báo giống nhau'() {
    const v = 'v1', a = await new P('An').open(v); a.say({ t: 'purse', n: 0, ops: [900, 900, 'kit.dem', 'belt.vang'] }); await a.get('purse'); a.ws.close(); await nap(50); await a.open(v, 'linh', 'hà nội', 'dem.vang'); const b = await new P('Bình').open(v, '<b>', '<>', 'dem'), [m, n] = await pair(a, b);
    assert.deepEqual([n.names.chung.look, m.names.hong.look], ['linh', undefined]); // gương mặt tự chọn tới được máy kia, mã lạ thì bỏ
    assert.deepEqual([n.names.chung.wear, m.names.hong.wear], ['dem.vang', undefined]); // đồ trang trí cũng vậy
    assert.deepEqual([n.names.chung.unit, m.names.hong.unit], ['HÀ NỘI', undefined]); // đơn vị trên áo cũng vậy
    assert.equal(m.id, n.id); assert.deepEqual([m.side, n.side, m.bot, m.names.hong.name], ['chung', 'hong', false, 'Bình']); assert.equal(m.seed, n.seed);
    a.say({ t: 'rtc', d: { x: 1 } }); assert.equal((await b.get('rtc')).d.x, 1);
    b.ws.send(new Uint8Array(40)); await nap(80); assert.equal(a.bins, 1);
    a.say({ t: 'result', match: m.id, win: true }); await b.get('check'); b.say({ t: 'result', match: m.id, win: false });
    const [x, y] = [await a.get('rated'), await b.get('rated')]; assert.deepEqual([x.delta, x.pts, y.delta, y.pts], [16, 1016, -16, 984]);
    a.say({ t: 'top' }); const top = await a.get('top'); assert.ok(top.rows.some((r) => r.name === 'An')); assert.equal(top.rows[top.me.rank - 1].name, 'An'); assert.ok(!top.rows.some((r) => r.id)); assert.ok(!JSON.stringify(top).includes(a.token));
  },
  async 'hai bản game khác nhau không ghép; quá 10 giây thì gặp máy; thắng máy quá nhanh bị huỷ'() {
    const a = await new P('Cường').open('v2'), b = await new P('Dung').open('v3'), t = Date.now(); a.say({ t: 'find' }); b.say({ t: 'find' });
    const m = await a.get('match', undefined, 12000); const d = Date.now() - t; assert.ok(m.bot); assert.ok(d > 8900 && d < 11700, 'chừng 10 giây'); assert.ok(!/máy|bot/i.test(m.names.hong.name) && Math.abs(m.names.hong.pts - 1000) <= 40); await b.get('match');
    a.say({ t: 'result', match: m.id, win: true }); assert.equal((await a.get('rated')).win, null);
    b.say({ t: 'find' }); const r = await b.get('rated'); assert.equal(r.win, false); assert.ok(r.delta <= -7 && r.delta >= -9); b.say({ t: 'cancel' }); // bỏ trận với máy = thua
    await nap(11300); assert.ok(!b.log.some((x) => x.t === 'match'), 'đã huỷ tìm');
  },
  async 'trận online đầu tiên gặp máy rất dễ dù có người đang chờ, trận sau thì ghép bình thường'() {
    const v = 'moi', a = await new P('Ngân').open(v), b = await new P('Oanh').open(v); a.say({ t: 'find' }); b.say({ t: 'find' });
    for (const p of [a, b]) { const m = await p.get('match', undefined, 12000); assert.deepEqual([m.bot, m.first, m.ranked], [true, true, true]); p.say({ t: 'leave' }); await p.get('rated'); }
    const [m] = await pair(a, b); assert.deepEqual([m.bot, m.first], [false, undefined]); b.say({ t: 'leave' }); await a.get('rated');
  },
  async 'phòng riêng: mã, đổi giờ, sẵn sàng, đếm trận thắng, không tính điểm, chủ phòng rời'() {
    const a = await new P('Giang').open('v4'), b = await new P('Hà').open('v4'), c = await new P('Khoa').open('v4'); a.say({ t: 'room' }); const { code } = await a.get('room');
    b.say({ t: 'join', code: code.toLowerCase() }); await a.get('room', (r) => r.players.length === 2);
    c.say({ t: 'join', code }); assert.equal((await c.get('error')).code, 'full'); c.say({ t: 'join', code: 'ZZZZZ' }); assert.equal((await c.get('error')).code, 'noroom');
    b.say({ t: 'secs', secs: 120 }); a.say({ t: 'secs', secs: 90 }); await b.get('room', (r) => r.secs === 90 && r.gap === 15);
    b.say({ t: 'gap', gap: 0 }); a.say({ t: 'gap', gap: 20 }); a.say({ t: 'gap', gap: 0 }); assert.equal((await b.get('room', (r) => r.gap !== 15)).gap, 0, 'chỉ chủ phòng chỉnh, đúng mức cho phép'); a.ws.close(); await b.get('room', (r) => r.players.some((p) => p.away)); await a.open('v4'); await b.get('room', (r) => r.gap === 0 && r.players.every((p) => !p.away));
    a.say({ t: 'ready', on: true }); await b.get('room', (r) => r.players[0].ready); b.say({ t: 'ready', on: true });
    const m = await a.get('match'); assert.deepEqual([m.secs, m.gap, m.ranked, m.bot], [90, 0, false, false]); await b.get('match');
    b.say({ t: 'result', match: m.id, win: false }); const r = await a.get('rated'); assert.deepEqual([r.win, r.delta, r.room], [true, 0, true]);
    await a.get('room', (x) => x.players[0].wins === 1 && !x.players[0].busy); a.say({ t: 'exit' }); const left = await b.get('room', (x) => x.players.length === 1); assert.equal(left.players[0].name, 'Hà'); b.say({ t: 'secs', secs: 60 }); await b.get('room', (x) => x.secs === 60);
  },
  async 'rớt mạng thì giữ chỗ trong phòng, quay lại là ngồi tiếp; rời hẳn mới mất'() {
    const v = 'v6', a = await new P('Mai').open(v), b = new P('Nam'), size = (n) => (r) => r.players.length === n; a.say({ t: 'room' }); const { code } = await a.get('room');
    a.ws.close(); await nap(100); await b.open(v); b.say({ t: 'join', code }); const r = await b.get('room'); assert.deepEqual([r.me, r.players[0].name, r.players[0].away], [1, 'Mai', true]); // chủ phòng đang sang app khác gửi mã
    b.say({ t: 'ready', on: true }); await a.open(v); assert.equal(a.me.room, code); const k = await a.get('room', size(2)); assert.deepEqual([k.me, k.players[0].away], [0, false]); await b.get('room', (x) => !x.players[0].away);
    a.say({ t: 'find' }); await a.get('searching'); a.say({ t: 'cancel' }); a.say({ t: 'join', code }); assert.equal((await a.get('room')).me, 0); // tìm trận xếp hạng không làm mất phòng
    b.ws.close(); await a.get('room', (x) => x.players[1]?.away); const c = await new P('Oanh').open(v); c.say({ t: 'join', code }); await a.get('room', (x) => x.players[1]?.name === 'Oanh'); // khách đi mất thì nhường chỗ
    await b.open(v); assert.equal(b.me.room, null);
    a.ws.close(); await c.get('room', (x) => x.players[0].away); c.say({ t: 'exit' }); await a.open(v); assert.equal((await a.get('room')).players.length, 1); a.say({ t: 'exit' }); a.ws.close(); await nap(80); await a.open(v); assert.equal(a.me.room, null);
  },
  async 'giải của nhóm bạn: vào phòng, chọn thể thức, bốc thăm, đấu song song, đấu lại khi hai bên cãi nhau, người rời thì thua, ra kết quả'() {
    const v = 'c1', all5 = await Promise.all(['Ân', 'Bảo', 'Chi', 'Dũng', 'Em'].map((n) => new P(n).open(v))), [a, b, c, d, e] = all5; let P5 = all5;
    a.say({ t: 'room', cup: true }); const { code, cup } = await a.get('room'); assert.deepEqual([cup.fmt, cup.run, cup.name], ['ko', false, 'Giải của Ân']);
    a.say({ t: 'start' }); await nap(60); assert.ok(!a.log.some((m) => m.cup?.run), 'chưa đủ người thì không bốc thăm');
    for (const p of [b, c, d, e]) { p.say({ t: 'join', code }); await p.get('room'); }
    b.say({ t: 'start' }); b.say({ t: 'fmt', fmt: 'league' }); await nap(60); a.say({ t: 'secs', secs: 90 }); let r = await a.get('room', (x) => x.secs === 90); assert.deepEqual([r.cup.fmt, r.cup.run, r.players.length], ['ko', false, 5], 'không phải chủ phòng thì không chỉnh được');
    a.say({ t: 'start' }); r = await a.get('room', (x) => x.cup.run); assert.equal(r.cup.ms.length, 7); await Promise.all([b, c, d, e].map((p) => p.get('room', (x) => x.cup.run)));
    P5 = r.players.map((x) => all5.find((p) => p.name === x.name)); // thứ tự trong giải là của máy chủ
    const late = await new P('Muộn').open(v); late.say({ t: 'join', code }); assert.equal((await late.get('error')).code, 'started');
    let voided = false, quit = false;
    for (let guard = 0; !r.cup.over && guard < 12; guard++) {
      const now = r.cup.ms.filter((m) => m.left !== null); assert.ok(now.length, 'luôn có trận để đấu');
      if (!quit && r.cup.ms[0].w !== null) { quit = true; const i = P5[now[0].a] === a ? now[0].b : now[0].a; P5[i].say({ t: 'exit' }); r = await a.get('room', (x) => x.players[i].out); assert.ok(r.cup.ms.some((m) => m.w !== null && m.s && m.s[0] + m.s[1] === 2 && (m.a === i || m.b === i) && m.w !== i)); continue; }
      const got = await Promise.all(now.map(async (m) => { const [x, y] = [P5[m.a], P5[m.b]]; x.log.length = y.log.length = 0; x.say({ t: 'ready', on: true }); y.say({ t: 'ready', on: true }); const g = await x.get('match'); await y.get('match'); assert.deepEqual([g.side, g.secs, g.ranked, g.title], ['chung', 90, false, 'Giải của Ân']); return [x, y, g.id]; }));
      for (const [x, y, id] of got) {
        const bad = !voided; voided = true; const win = !bad && P5.indexOf(x) < P5.indexOf(y);
        x.say({ t: 'result', match: id, win: bad || win, s: win ? [2, 1] : [1, 2] }); await nap(20); y.say({ t: 'result', match: id, win: bad || !win, s: win ? [2, 1] : [1, 2] }); const z = await x.get('rated'); assert.deepEqual([z.win, z.delta, z.room], [bad ? null : win, 0, true]);
      }
      a.log.length = 0; a.say({ t: 'join', code }); r = await a.get('room');
    }
    assert.ok(r.cup.over && quit && voided); assert.deepEqual(r.cup.rows.slice(0, 3).map((x) => x.n), [1, 2, 3]); assert.equal(r.players[r.cup.rows[0].i].name, 'Ân');
    a.say({ t: 'again' }); r = await a.get('room', (x) => !x.cup.run); assert.equal(r.players.length, 4); a.say({ t: 'fmt', fmt: 'league' }); await a.get('room', (x) => x.cup.fmt === 'league'); a.say({ t: 'start' }); r = await a.get('room', (x) => x.cup.run); assert.equal(r.cup.ms.length, 6);
    // rớt mạng khi đã sẵn sàng thì vẫn tính là sẵn sàng, quay lại là vào trận; chủ phòng rời thì người khác làm chủ
    const me = P5.find((p) => p.name === r.players[r.cup.ms[0].a].name); me.say({ t: 'ready', on: true }); await a.get('room', (x) => x.cup.run && x.cup.ms[0].ra && x.cup.ms[0].left <= 60000); me.ws.close(); const w = me === a ? P5.find((p) => p !== a && p.name === r.players[r.cup.ms[0].b].name) : a;
    r = await w.get('room', (x) => x.cup.run && x.players[x.cup.ms[0].a].away); assert.equal(r.cup.ms[0].ra, true); const foe = P5.find((p) => p.name === r.players[r.cup.ms[0].b].name); foe.log.length = 0; foe.say({ t: 'ready', on: true }); await nap(80); assert.ok(!foe.log.some((x) => x.t === 'match'), 'người kia đang vắng thì chưa vào trận');
    await me.open(v); assert.equal(me.me.room, code); const g = await me.get('match'); assert.equal((await foe.get('match')).id, g.id); for (const [p, win] of [[me, true], [foe, false]]) p.say({ t: 'result', match: g.id, win, s: [2, 0] }); await me.get('room', (x) => x.cup.run && x.cup.ms[0].w !== null);
    a.log.length = 0; a.say({ t: 'exit' }); const o = P5.filter((p) => p !== a && r.players.some((x) => x.name === p.name)); const hosts = (await Promise.all(o.map((p) => p.get('room', (x) => x.players.some((y) => y.name === 'Ân' && y.out))))).length; assert.equal(hosts, 3); await nap(80); assert.equal(o.filter((p) => { p.say({ t: 'join', code }); return true; }).length, 3); assert.equal((await Promise.all(o.map((p) => p.get('room')))).filter((x) => x.host).length, 1);
  },
  async 'giải của nhóm bạn: chủ giải chỉnh điểm tuyệt đối và xoá người, trước và trong khi đấu'() {
    const v = 'k1', all = await Promise.all(['Kiên', 'Lâm', 'My', 'Ngân', 'Oai'].map((n) => new P(n).open(v))), [a, b, c, d, e] = all, size = (n) => (r) => r.players.length === n;
    a.say({ t: 'room', cup: true }); const { code, cup } = await a.get('room'); assert.equal(cup.gap, 15);
    for (const p of [b, c, d, e]) { p.say({ t: 'join', code }); await p.get('room'); } await a.get('room', size(5));
    b.say({ t: 'gap', gap: 0 }); a.say({ t: 'gap', gap: 12 }); a.say({ t: 'gap', gap: 0 }); let r = await b.get('room', (x) => x.cup.gap !== 15); assert.equal(r.cup.gap, 0, 'chỉ chủ giải chỉnh, chỉ nhận mức có sẵn'); a.say({ t: 'gap', gap: 15 }); r = await b.get('room', (x) => x.cup.gap === 15);
    const at = (name) => r.players.findIndex((p) => p.name === name), kick = (p, name) => p.say({ t: 'kick', i: at(name), name });
    kick(b, 'My'); kick(a, 'Kiên'); assert.equal((await a.get('error')).code, 'nobody', 'không tự xoá mình'); a.say({ t: 'kick', i: at('My'), name: 'Lâm' }); assert.equal((await a.get('error')).code, 'nobody', 'phòng vừa đổi người thì không xoá nhầm');
    a.log.length = 0; kick(a, 'Oai'); assert.equal((await e.get('me')).room, null); assert.equal((await e.get('error')).code, 'kicked'); r = await a.get('room', size(4)); assert.ok(r.host && at('My') > 0);
    e.say({ t: 'join', code }); r = await a.get('room', size(5)); e.ws.close(); r = await a.get('room', (x) => x.players.some((p) => p.away)); kick(a, 'Oai'); r = await a.get('room', size(4)); // người đang vắng cũng xoá được
    a.say({ t: 'start' }); r = await a.get('room', (x) => x.cup.run); const P4 = r.players.map((x) => all.find((p) => p.name === x.name)), m = r.cup.ms.find((x) => x.r === 0 && P4[x.a] !== a && P4[x.b] !== a), [x, y] = [P4[m.a], P4[m.b]];
    x.say({ t: 'ready', on: true }); y.say({ t: 'ready', on: true }); const g = await x.get('match'); assert.deepEqual([g.gap, g.late], [15, true], 'bán kết cũng theo mức đã chọn'); assert.equal((await y.get('match')).gap, 15);
    kick(a, x.name); assert.equal((await a.get('error')).code, 'playing'); x.say({ t: 'result', match: g.id, win: true, s: [2, 0] }); y.say({ t: 'result', match: g.id, win: false, s: [2, 0] }); await a.get('room', (z) => z.cup.ms.some((q) => q.w === m.a));
    kick(a, x.name); assert.equal((await x.get('error')).code, 'kicked'); r = await a.get('room', (z) => z.players[m.a].out); assert.ok(r.host && !r.cup.over);
    const o = r.cup.ms.find((z) => z.r === 0 && z.w === null), rival = P4[o.a] === a ? P4[o.b] : P4[o.a]; kick(a, rival.name); r = await a.get('room', (z) => z.cup.over); assert.equal(r.players[r.cup.rows[0].i].name, 'Kiên', 'đối thủ đều bị xoá thì vô địch');
  },
  async 'bỏ trận là thua; gian báo thắng sớm thì người thật vẫn được tính'() {
    const a = await new P('Lan').open('v5'), b = await new P('Minh').open('v5'); let [m] = await pair(a, b); a.say({ t: 'leave' }); const w = await b.get('rated'); assert.deepEqual([w.win, w.left], [true, true]); await a.get('rated');
    [m] = await pair(a, b); a.say({ t: 'result', match: m.id, win: true }); await b.get('check'); b.say({ t: 'playing', match: m.id }); await nap(60); b.say({ t: 'result', match: m.id, win: true });
    assert.equal((await b.get('rated')).win, true); assert.equal((await a.get('rated')).win, false);
  },
  async 'rớt mạng giữa trận: người ở lại thắng sau 12 giây; nối lại vẫn giữ trận'() {
    const a = await new P('Nga').open('v6'), b = await new P('Oanh').open('v6'), [m] = await pair(a, b); b.ws.close(); await nap(50); const b2 = await new P('Oanh', b.token).open('v6'); a.say({ t: 'rtc', d: 5 }); assert.equal((await b2.get('rtc')).d, 5);
    b2.say({ t: 'playing', match: m.id }); await nap(3400); assert.ok(!a.log.some((x) => x.t === 'rated'), 'còn đấu thì trận không bị huỷ');
    b2.ws.close(); a.say({ t: 'result', match: m.id, win: true }); assert.equal((await a.get('rated', undefined, 14000)).win, true);
    a.say({ t: 'top' }); assert.ok((await a.get('top')).rows.some((r) => r.name === 'Oanh'), 'người rớt mạng vẫn có tên');
  },
  async 'thoát trận mà không báo rồi vào lại phòng: không kẹt "Đang đấu"'() {
    const v = 'k1', a = await new P('Tiến').open(v), b = await new P('Bách').open(v), free = (x) => x.players.length === 2 && x.players.every((p) => !p.busy && !p.away); a.say({ t: 'room' }); const { code } = await a.get('room'); b.say({ t: 'join', code }); await b.get('room');
    const go = async () => { a.say({ t: 'ready', on: true }); b.say({ t: 'ready', on: true }); const m = await a.get('match'); await b.get('match'); return m; };
    const m = await go(); a.ws.close(); b.ws.close(); await nap(100); await a.open(v); await b.open(v); assert.equal((await a.get('check')).match, m.id); a.say({ t: 'rtc', d: 1 }); // app gửi lời nối mạng cả khi đã thoát trận
    assert.equal((await a.get('rated', undefined, 5000)).win, null); let r = await b.get('room', free, 5000); assert.deepEqual(r.players.map((p) => p.wins), [0, 0]);
    await go(); a.ws.close(); await nap(100); await a.open(v); assert.equal((await b.get('rated', undefined, 5000)).win, true); r = await a.get('room', free, 5000); assert.equal(r.players.reduce((n, p) => n + p.wins, 0), 1); // bên kia còn đấu thì họ thắng
    await go();
  },
  async 'hồ sơ online: điểm cao nhất, chuỗi thắng, lịch sử trận; xoá dữ liệu thì tên cũng mất khỏi lịch sử của người khác'() {
    const v = 'h1', a = await new P('Hiếu').open(v), b = await new P('Hoà').open(v), fight = async (winA, s) => { const [m] = await pair(a, b); a.say({ t: 'result', match: m.id, win: winA, s }); await nap(30); b.say({ t: 'result', match: m.id, win: !winA, s }); await a.get('rated'); await b.get('rated'); };
    await fight(true, [2, 1]); await fight(true, [2, 0]); await fight(false, [0, 2]);
    a.say({ t: 'profile' }); const { p, games } = await a.get('profile'); assert.deepEqual([p.win, p.loss, p.run, p.best, p.peak > p.pts], [2, 1, -1, 2, true]);
    assert.deepEqual(games.map((g) => [g.foe, g.win, g.s]), [['Hoà', 0, [0, 2]], ['Hoà', 1, [2, 0]], ['Hoà', 1, [2, 1]]]); assert.equal(games[0].pts, p.pts); assert.ok(!('fid' in games[0]));
    b.say({ t: 'profile' }); const q = await b.get('profile'); assert.deepEqual([q.p.run, q.p.best, q.games[0].s, q.games[2].s], [1, 1, [2, 0], [1, 2]]);
    a.say({ t: 'top' }); const { rows } = await a.get('top'), { key } = rows.findLast((r) => r.name === 'Hoà' && r.pts === q.p.pts); a.say({ t: 'profile', key }); const o = await a.get('profile'); assert.deepEqual([o.p.name, o.p.best, o.games], ['Hoà', 1, undefined], 'lịch sử của người khác thì không xem được');
    a.say({ t: 'profile', key: 999999 }); assert.equal((await a.get('error')).code, 'nobody');
    b.say({ t: 'forget' }); await b.get('forgot'); a.say({ t: 'profile' }); assert.deepEqual((await a.get('profile')).games.map((g) => g.foe), ['', '', '']);
  },
  async 'thoát app giữa trận: mở lại thì nhận đủ thông tin trận, xin diễn biến từ máy kia, trận đi tiếp'() {
    const v = 'q1', a = await new P('Quý').open(v), b = await new P('Rin').open(v), [m] = await pair(a, b); assert.equal(m.ice, undefined, 'chưa cài TURN thì thôi'); b.ws.close(); await nap(80); a.ws.send(new Uint8Array(40)); await b.open(v);
    const k = await b.get('check'); assert.deepEqual([k.match, k.m.id, k.m.side, k.m.seed, k.m.names.chung.name], [m.id, m.id, 'hong', m.seed, 'Quý']);
    b.say({ t: 'playing', match: m.id }); b.say({ t: 'sync', d: { ask: 1 } }); assert.equal((await a.get('sync')).d.ask, 1); a.say({ t: 'sync', d: { a: '1*3' } }); assert.equal((await b.get('sync')).d.a, '1*3');
    a.ws.send(new Uint8Array(40)); await nap(80); assert.equal(b.bins, 1, 'nút bấm đi vào đúng kết nối mới'); await nap(3200); assert.ok(!a.log.some((x) => x.t === 'rated'));
    a.say({ t: 'result', match: m.id, win: true }); b.ws.close(); await a.get('rated', undefined, 14000); await b.open(v); const r = await b.get('rated'); assert.deepEqual([r.match, r.win, r.left], [m.id, false, true], 'trận chốt lúc vắng thì lúc về vẫn được báo');
  },
  async 'bỏ trận xếp hạng lần thứ hai trong ngày thì phải chờ mới được tìm trận'() {
    const v = 'w1', a = await new P('Sáng').open(v), b = await new P('Tú').open(v);
    for (let i = 0; i < 2; i++) { await pair(a, b); a.say({ t: 'leave' }); await a.get('rated'); await b.get('rated'); }
    a.say({ t: 'find' }); const e = await a.get('error'); assert.equal(e.code, 'wait'); assert.ok(e.secs > 110 && e.secs <= 120); b.say({ t: 'find' }); await b.get('searching'); b.say({ t: 'cancel' });
    a.say({ t: 'room' }); await a.get('room');
  },
  async 'số liệu mạng của trận: chỉ nhận số hợp lệ, không kèm tên, chỉ quản trị xem được'() {
    const v = 'n1', a = await new P('Uyên').open(v), b = await new P('Vân').open(v), [m] = await pair(a, b), d = { s: 95, fps: 58, sent: 5000, got: 4100, rtt: 42, fz: 3, fzMs: 2100, fzMax: 900, direct: 80000, relay: 15000, turn: 0, end: 'win', app: 'web', ev: '12.4 freeze 900<b>', name: 'Uyên', x: 1 };
    for (const p of [a, b]) p.say({ t: 'stats', match: m.id, side: p === a ? 'chung' : 'hong', d }); a.say({ t: 'stats', match: m.id, side: 'chung', d: { ...d, s: 1 } }); a.say({ t: 'stats', match: 'x', side: 'chung', d }); await nap(80);
    const get = (key) => fetch(url.replace('ws', 'http').replace('/ws', '/admin/net'), { headers: { Authorization: `Bearer ${key}` } }); assert.equal((await get('sai')).status, 404); const t = await (await get('thu')).text();
    assert.ok(t.includes('GIẬT') && t.includes('mất 18% gói') && t.includes('12.4 freeze 900b') && !t.includes('Uyên'), t); a.say({ t: 'leave' });
  },
  async 'mở hai tab: tab cũ bị đóng; nguồn lạ bị chặn'() {
    const a = await new P('Phúc').open('v7'); await new P('Phúc', a.token).open('v7'); await nap(80); assert.equal(a.closed, 4001);
    await assert.rejects(new Promise((ok, no) => { const w = new WebSocket(url, { headers: { Origin: 'https://evil.example' } }); w.onopen = ok; w.onerror = no; }));
  },
};
let bad = 0;
await Promise.all(Object.entries(tests).map(([n, f]) => f().then(() => console.log('✓', n), (e) => { bad++; console.log('✗', n, '\n ', e.message); })));
process.exit(bad ? 1 : 0);
