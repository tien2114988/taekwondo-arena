/** Thử máy chủ thật đang chạy trên máy (npx wrangler dev). node --experimental-websocket server/try.mjs [ws://127.0.0.1:5190/ws] */
import assert from 'node:assert/strict';
const url = process.argv[2] || 'ws://127.0.0.1:5190/ws', origin = 'http://127.0.0.1:5173', nap = (t) => new Promise((r) => setTimeout(r, t));
class P {
  constructor(name, token = crypto.randomUUID()) { Object.assign(this, { name, token, log: [], bins: 0 }); }
  async open(v = 'x') {
    this.ws = new WebSocket(url, { headers: { Origin: origin } }); this.ws.binaryType = 'arraybuffer';
    this.ws.onmessage = (e) => { if (typeof e.data === 'string') { if (e.data !== 'pong') this.log.push(JSON.parse(e.data)); } else this.bins++; };
    this.ws.onclose = (e) => { this.closed = e.code; };
    await new Promise((ok, no) => { this.ws.onopen = ok; this.ws.onerror = no; });
    this.say({ t: 'hello', token: this.token, name: this.name, v }); this.me = await this.get('me'); return this;
  }
  say(m) { this.ws.send(JSON.stringify(m)); }
  /** Lấy tin đầu tiên khớp, bỏ các tin trước nó. */
  async get(t, ok = () => true, ms = 3000) { for (const end = Date.now() + ms; Date.now() < end; await nap(5)) { const i = this.log.findIndex((m) => m.t === t && ok(m)); if (i >= 0) return this.log.splice(0, i + 1).at(-1); } throw new Error(`${this.name}: chờ "${t}" không thấy; đang có ${JSON.stringify(this.log)}`); }
}
const pair = async (a, b) => { a.say({ t: 'find' }); await a.get('searching'); b.say({ t: 'find' }); return [await a.get('match'), await b.get('match')]; };
const tests = {
  async 'ghép hai người, hai bên báo giống nhau'() {
    const v = 'v1', a = await new P('An').open(v), b = await new P('Bình').open(v), [m, n] = await pair(a, b);
    assert.equal(m.id, n.id); assert.deepEqual([m.side, n.side, m.bot, m.names.hong.name], ['chung', 'hong', false, 'Bình']); assert.equal(m.seed, n.seed);
    a.say({ t: 'rtc', d: { x: 1 } }); assert.equal((await b.get('rtc')).d.x, 1);
    b.ws.send(new Uint8Array(40)); await nap(80); assert.equal(a.bins, 1);
    a.say({ t: 'result', match: m.id, win: true }); await b.get('check'); b.say({ t: 'result', match: m.id, win: false });
    const [x, y] = [await a.get('rated'), await b.get('rated')]; assert.deepEqual([x.delta, x.pts, y.delta, y.pts], [16, 1016, -16, 984]);
    a.say({ t: 'top' }); const top = await a.get('top'); assert.ok(top.rows.some((r) => r.name === 'An')); assert.equal(top.rows[top.me.rank - 1].name, 'An'); assert.ok(!top.rows.some((r) => r.id)); assert.ok(!JSON.stringify(top).includes(a.token));
  },
  async 'hai bản game khác nhau không ghép; quá 5 giây thì gặp máy; thắng máy quá nhanh bị huỷ'() {
    const a = await new P('Cường').open('v2'), b = await new P('Dung').open('v3'), t = Date.now(); a.say({ t: 'find' }); b.say({ t: 'find' });
    const m = await a.get('match', undefined, 7000); const d = Date.now() - t; assert.ok(m.bot); assert.ok(d > 3900 && d < 6700, 'chừng 5 giây'); assert.ok(!/máy|bot/i.test(m.names.hong.name) && Math.abs(m.names.hong.pts - 1000) <= 40); await b.get('match');
    a.say({ t: 'result', match: m.id, win: true }); assert.equal((await a.get('rated')).win, null);
    b.say({ t: 'find' }); const r = await b.get('rated'); assert.equal(r.win, false); assert.ok(r.delta <= -7 && r.delta >= -9); b.say({ t: 'cancel' }); // bỏ trận với máy = thua
    await nap(6300); assert.ok(!b.log.some((x) => x.t === 'match'), 'đã huỷ tìm');
  },
  async 'phòng riêng: mã, đổi giờ, sẵn sàng, đếm trận thắng, không tính điểm, chủ phòng rời'() {
    const a = await new P('Giang').open('v4'), b = await new P('Hà').open('v4'), c = await new P('Khoa').open('v4'); a.say({ t: 'room' }); const { code } = await a.get('room');
    b.say({ t: 'join', code: code.toLowerCase() }); await a.get('room', (r) => r.players.length === 2);
    c.say({ t: 'join', code }); assert.equal((await c.get('error')).code, 'full'); c.say({ t: 'join', code: 'ZZZZZ' }); assert.equal((await c.get('error')).code, 'noroom');
    b.say({ t: 'secs', secs: 120 }); a.say({ t: 'secs', secs: 90 }); await b.get('room', (r) => r.secs === 90);
    a.say({ t: 'ready', on: true }); await b.get('room', (r) => r.players[0].ready); b.say({ t: 'ready', on: true });
    const m = await a.get('match'); assert.deepEqual([m.secs, m.ranked, m.bot], [90, false, false]); await b.get('match');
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
  async 'bỏ trận là thua; gian báo thắng sớm thì người thật vẫn được tính'() {
    const a = await new P('Lan').open('v5'), b = await new P('Minh').open('v5'); let [m] = await pair(a, b); a.say({ t: 'leave' }); const w = await b.get('rated'); assert.deepEqual([w.win, w.left], [true, true]); await a.get('rated');
    [m] = await pair(a, b); a.say({ t: 'result', match: m.id, win: true }); await b.get('check'); b.say({ t: 'playing', match: m.id }); await nap(60); b.say({ t: 'result', match: m.id, win: true });
    assert.equal((await b.get('rated')).win, true); assert.equal((await a.get('rated')).win, false);
  },
  async 'rớt mạng giữa trận: người ở lại thắng sau 12 giây; nối lại vẫn giữ trận'() {
    const a = await new P('Nga').open('v6'), b = await new P('Oanh').open('v6'), [m] = await pair(a, b); b.ws.close(); await nap(50); const b2 = await new P('Oanh', b.token).open('v6'); a.say({ t: 'rtc', d: 5 }); assert.equal((await b2.get('rtc')).d, 5);
    b2.ws.close(); a.say({ t: 'result', match: m.id, win: true }); assert.equal((await a.get('rated', undefined, 14000)).win, true);
    a.say({ t: 'top' }); assert.ok((await a.get('top')).rows.some((r) => r.name === 'Oanh'), 'người rớt mạng vẫn có tên');
  },
  async 'mở hai tab: tab cũ bị đóng; nguồn lạ bị chặn'() {
    const a = await new P('Phúc').open('v7'); await new P('Phúc', a.token).open('v7'); await nap(80); assert.equal(a.closed, 4001);
    await assert.rejects(new Promise((ok, no) => { const w = new WebSocket(url, { headers: { Origin: 'https://evil.example' } }); w.onopen = ok; w.onerror = no; }));
  },
};
let bad = 0;
await Promise.all(Object.entries(tests).map(([n, f]) => f().then(() => console.log('✓', n), (e) => { bad++; console.log('✗', n, '\n ', e.message); })));
process.exit(bad ? 1 : 0);
