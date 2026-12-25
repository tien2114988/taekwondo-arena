/** Thử đăng nhập, ví xu, mua hàng: npx wrangler dev server/try-login.js -c server/wrangler.toml --port 5191 --var GOOGLE_ID:g GOOGLE_SECRET:s FACEBOOK_ID:f FACEBOOK_SECRET:s APPLE_ID:a APPLE_TEAM:t APPLE_KEY:k APPLE_SECRET:$(openssl genpkey -algorithm EC -pkeyopt ec_paramgen_curve:P-256 | sed /---/d | tr -d '\n') IAP_ISSUER:i IAP_KEY:k IAP_SECRET:<khoá EC như APPLE_SECRET> PLAY_EMAIL:p PLAY_SECRET:$(openssl genpkey -algorithm RSA | sed /---/d | tr -d '\n') ADMIN_KEY:thu --persist-to <thư mục trống>, rồi node --experimental-websocket server/try-login.mjs */
import assert from 'node:assert/strict';
const http = 'http://127.0.0.1:5191', web = 'http://127.0.0.1:5173', app = 'app://taekwondo', nap = (t) => new Promise((r) => setTimeout(r, t));
class P {
  constructor(name, from = app, token = crypto.randomUUID()) { Object.assign(this, { name, from, token, log: [] }); }
  async open() {
    this.ws = new WebSocket(http.replace('http', 'ws') + '/ws', { headers: { Origin: this.from } });
    this.ws.onmessage = (e) => this.log.push(JSON.parse(e.data));
    this.ws.onclose = (e) => { this.closed = e.code; };
    await new Promise((ok, no) => { this.ws.onopen = ok; this.ws.onerror = no; });
    return this.hello();
  }
  async hello() { this.say({ t: 'hello', token: this.token, name: this.name, v: this.v ?? this.token }); this.me = await this.get('me'); return this; }
  say(m) { this.ws.send(JSON.stringify(m)); }
  async get(t, ms = 3000) { for (const end = Date.now() + ms; Date.now() < end; await nap(5)) { const i = this.log.findIndex((m) => m.t === t); if (i >= 0) return this.log.splice(0, i + 1).at(-1); } throw new Error(`${this.name}: chờ "${t}" không thấy; đang có ${JSON.stringify(this.log)}`); }
  async err(m) { this.say(m); return (await this.get('error')).code; }
  async ask(via, at) { this.say({ t: 'login', via, at }); return new URL((await this.get('login')).url); }
  /** Bấm đăng nhập, qua trang của Google hoặc Facebook, trả về mã. */
  async code(via, user) { return codeOf(await back(await this.ask(via), user)); }
  async login(via, user) { this.say({ t: 'code', code: await this.code(via, user) }); const r = await this.get('logged'); if (r.name) this.name = r.name; await this.hello(); return r; }
}
const back = (url, user) => fetch(`${url.searchParams.get('redirect_uri')}?${new URLSearchParams({ code: user, state: url.searchParams.get('state') })}`, { redirect: 'manual' });
const codeOf = async (r) => (r.status === 302 ? r.headers.get('location').split('#login=')[1] : (await r.text()).match(/<b>(\d{6})<\/b>/)?.[1]);
/** Thắng một trận để có điểm. */
async function win(a) { const b = await new P('Thua', app).open(); b.v = a.v = crypto.randomUUID(); await a.hello(); await b.hello(); a.say({ t: 'find' }); await a.get('searching'); b.say({ t: 'find' }); await b.get('match'); b.say({ t: 'leave' }); await a.get('rated'); await a.hello(); }

const tag = crypto.randomUUID(); // chạy lại nhiều lần không vướng người cũ
const tests = {
  async 'ví: báo việc hai lần không cộng hai lần, mua thiếu xu thì thôi, đồ chưa mua không khoe được với đối thủ'() {
    const a = await new P('Ví').open(), go = async (n, ops) => { a.say({ t: 'purse', n, ops }); return a.get('purse'); };
    let p = await go(0, [60, 400, 'belt.poom']); assert.deepEqual([p.n, p.gold, p.owned, p.pay], [3, 160, ['belt.poom'], ['ios', 'android']]);
    p = await go(0, [60, 400, 'belt.poom', 30]); assert.deepEqual([p.n, p.gold], [4, 190], 'gửi lại kèm một việc mới');
    p = await go(4, ['kit.sao', 'belt.poom', 'kit.rong', 'toString', -5, 1.5, null, 999999]); assert.deepEqual([p.n, p.gold, p.owned], [12, 1190, ['belt.poom']]);
    p = await go(12, Array(400).fill(1000)); assert.ok(p.gold <= 17_800 && p.gold > 17_000, 'xu tự báo có trần'); a.say({ t: 'purse', n: -1, ops: 'x' }); assert.equal((await a.get('purse')).n, 412);
    const b = await new P('Xem').open(); b.v = a.v = crypto.randomUUID(); await b.hello(); const seen = async (wear) => { a.say({ t: 'hello', token: a.token, name: a.name, v: a.v, wear, purse: { n: 412, ops: [] } }); await a.get('purse'); a.say({ t: 'find' }); await a.get('searching'); b.say({ t: 'find' }); const m = await b.get('match'); await a.get('match'); b.say({ t: 'leave' }); await a.get('rated'); await b.get('rated'); return m.names.chung.wear; };
    assert.equal(await seen('trang.poom'), 'trang.poom'); assert.equal(await seen('rong.poom'), undefined); assert.equal(await seen('sao.den'), undefined);
  },
  async 'mua bằng tiền: Apple, Google; mỗi hoá đơn một lần; hoá đơn sai bị loại, chưa rõ thì để hỏi lại'() {
    const id = (first, last) => `${first}${String(Date.now()).slice(-9)}${Math.floor(Math.random() * 1e6)}${last}`, a = await new P('Mua').open(), b = await new P('Trộm').open();
    const buy = async (p, via, sku, tx) => { p.say({ t: 'bought', via, sku, tx }); for (;;) { const i = p.log.findIndex((m) => m.tx === tx); if (i >= 0) return p.log.splice(i, 1)[0]; await nap(5); } };
    const t1 = id(1, 1), t2 = id(1, 2), pack = id(2, 1);
    assert.equal((await buy(a, 'ios', 'coins_1000', t1)).gold, 1000); assert.equal((await buy(a, 'ios', 'coins_1000', t1)).gold, 1000); assert.equal((await buy(a, 'ios', 'coins_1000', t2)).gold, 2000, 'giao dịch sandbox');
    assert.equal((await buy(b, 'ios', 'coins_1000', t1)).gold, 0, 'hoá đơn của người khác');
    for (const [via, sku, tx] of [['ios', 'coins_12000', id(1, 1)], ['ios', 'coins_1000', id(3, 1)], ['ios', 'coins_1000', id(4, 1)], ['ios', 'coins_1000', '../x'], ['ios', 'toString', id(1, 1)], ['web', 'coins_1000', id(1, 1)], ['android', 'coins_1000', `khong-co-${id(1, 1)}`], ['android', 'coins_1000', `huy-tien-${id(1, 1)}`]]) assert.equal((await buy(a, via, sku, tx)).bad, true, `${via} ${sku} ${tx}`);
    for (const [via, tx] of [['ios', id(9, 1)], ['android', `cho-tra-${id(1, 1)}`]]) assert.equal((await buy(a, via, 'coins_1000', tx)).later, true);
    const g = `that-${id(1, 1)}`; assert.equal((await buy(a, 'android', 'coins_5500', g)).gold, 7500); assert.equal((await buy(a, 'android', 'coins_5500', g)).gold, 7500);
    assert.deepEqual((await buy(a, 'ios', 'supporter', pack)).owned, ['kit.rong', 'belt.kim', 'hit.kim']);
    assert.equal((await buy(b, 'ios', 'supporter', pack)).owned.length, 3, 'khôi phục ở người chơi khác'); a.say({ t: 'purse', n: 0, ops: [] }); assert.deepEqual((await a.get('purse')).owned, [], 'gói chỉ theo một người');
  },
  async 'khách đăng nhập vào tài khoản cũ: xu và đồ dồn sang; đăng xuất thì ví ở lại; xoá dữ liệu thì mất, hoá đơn không dùng lại được'() {
    const user = `vi-${tag}`, purse = async (p, ops = [], n = 0) => { p.say({ t: 'purse', n, ops }); return p.get('purse'); }, tx = `1${Date.now()}1`;
    const a = await new P('Máy A').open(); await a.login('google', user); await purse(a, [500, 'belt.poom']);
    const b = await new P('Máy B').open(); await purse(b, [900, 'mat.cam']); b.say({ t: 'bought', via: 'ios', sku: 'coins_1000', tx }); await b.get('purse'); await b.login('google', user);
    let p = await purse(b); assert.deepEqual([p.gold, p.owned.sort()], [1600, ['belt.poom', 'mat.cam']]);
    b.say({ t: 'logout' }); await b.get('out'); await b.hello(); assert.deepEqual([(await purse(b)).gold, (await purse(b)).owned], [0, []]);
    await b.login('google', user); assert.equal((await purse(b)).gold, 1600); b.say({ t: 'forget' }); await b.get('forgot'); await b.hello(); assert.equal((await purse(b)).gold, 0);
    b.say({ t: 'bought', via: 'ios', sku: 'coins_1000', tx }); assert.equal((await b.get('purse')).gold, 0);
  },
  async 'đổi máy: đăng nhập là có lại tên và điểm; đăng xuất thì về như cũ'() {
    for (const via of ['google', 'facebook', 'apple']) {
      const a = await new P('An').open(); await win(a); assert.deepEqual([a.me.via, a.me.logins], [undefined, ['google', 'facebook', 'apple']]);
      const u = crypto.randomUUID(); assert.equal((await a.login(via, u)).name, 'An'); assert.equal(a.me.via, via); assert.ok(a.me.pts > 1000, 'giữ điểm đang có');
      const b = await new P('Máy mới').open(); assert.equal((await b.login(via, u)).name, 'An'); assert.deepEqual([b.me.pts, b.me.win, b.me.via], [a.me.pts, 1, via]); await nap(50); assert.equal(a.closed, 4001, 'một người chơi chỉ mở ở một máy');
      b.say({ t: 'logout' }); assert.equal((await b.get('out')).fresh, false); b.name = 'Máy mới'; await b.hello(); assert.deepEqual([b.me.pts, b.me.via], [1000, undefined]);
      await a.open(); assert.equal(a.me.win, 1); a.say({ t: 'logout' }); assert.equal((await a.get('out')).fresh, true);
    }
  },
  async 'bản web quay thẳng lại game; bấm huỷ hoặc Google lỗi thì không vào'() {
    const a = await new P('Bình', web).open(), url = await a.ask('google'); assert.deepEqual([url.origin, url.searchParams.get('scope')], ['https://accounts.google.com', 'openid']);
    const r = await back(url, 'web1' + tag), to = r.headers.get('location'); assert.match(to, /^http:\/\/127\.0\.0\.1:5173\/#login=\d{6}$/); assert.equal((await back(url, 'web1' + tag)).status, 400, 'link chỉ dùng một lần');
    a.say({ t: 'code', code: to.slice(-6) }); await a.get('logged');
    const b = await new P('Chi', web).open(); assert.equal(await b.code('google', 'hong'), ''); assert.equal(await b.err({ t: 'code', code: 'null' }), 'code');
    const c = await b.ask('facebook'), no = await fetch(`${http}/auth/facebook?error=access_denied&state=${c.searchParams.get('state')}`, { redirect: 'manual' }); assert.equal(no.headers.get('location'), web + '/#login=');
    assert.equal((await fetch(`${http}/auth/google?code=x&state=bia`)).status, 400);
  },
  async 'app: kết quả về thẳng máy vừa bấm, không phải nhập mã'() {
    const a = await new P('Em').open(), to = (await back(await a.ask('apple', 'ios'), 'ios' + tag)).headers.get('location'); assert.match(to, /^io\.github\.tien2114988\.taekwondo:\/\?ma=\d{6}$/);
    a.say({ t: 'code', code: to.slice(-6) }); await a.get('logged');
    const b = await new P('Phúc').open(), page = async (at, user) => (await back(await b.ask('google', at), user)).text(), go = /url=http:\/\/127\.0\.0\.1:45678\/ma\/(\d*)"/;
    assert.equal((await page(45678, 'hong')).match(go)[1], '', 'bấm huỷ cũng về game'); const code = (await page(45678, 'and' + tag)).match(go)[1]; assert.equal(code.length, 6); b.say({ t: 'code', code: `${code}#_=_` }); await b.get('logged');
    const c = await new P('Lạ').open(); for (const at of [80, 70000, 45678.5, '45678', 'http://xau.vn', { ios: 1 }]) assert.doesNotMatch(await (await back(await c.ask('google', at), 'la' + tag)).text(), /url=/, 'chỗ quay về lạ thì chỉ hiện mã');
    const w = await new P('Web', web).open(); assert.match((await back(await w.ask('google', 45678), 'w' + tag)).headers.get('location'), /^http:\/\/127\.0\.0\.1:5173\/#login=\d{6}$/);
  },
  async 'gửi link lừa người khác bấm cũng không lấy được tài khoản'() {
    const nan = await new P('Nạn nhân').open(); await nan.login('google', 'nan' + tag);
    const gian = await new P('Kẻ gian').open(), code = await gian.code('google', 'nan' + tag), sai = code === '111111' ? '222222' : '111111';
    const khac = await new P('Người khác').open(); assert.equal(await khac.err({ t: 'code', code }), 'code', 'mã chỉ dùng trên máy đã bấm');
    for (let i = 0; i < 5; i++) assert.equal(await gian.err({ t: 'code', code: sai }), 'code'); assert.equal(await gian.err({ t: 'code', code }), 'code', 'dò sai 5 lần là hỏng');
  },
  async 'nơi lạ, đã đăng nhập, đang đấu dở giải thì từ chối; còn giữ phòng, trận bỏ dở thì tự rời'() {
    const a = await new P('Dũng').open(); assert.equal(await a.err({ t: 'login', via: 'constructor' }), 'login'); a.say({ t: 'room' }); const { code } = await a.get('room');
    const b = await new P('Bạn', app).open(); b.v = a.v = tag; await b.hello(); await a.hello(); b.say({ t: 'join', code }); await b.get('room'); a.ws.close(); await nap(100); await a.open(); assert.equal(a.me.room, code, 'tắt game mở lại vẫn giữ phòng');
    await a.login('google', 'dung' + tag); assert.equal(a.me.room, null); await nap(100); assert.equal(b.log.filter((m) => m.t === 'room').at(-1).players.length, 1, 'bạn cùng phòng thấy đã rời'); assert.equal(await a.err({ t: 'login', via: 'facebook' }), 'login');
    b.say({ t: 'exit' }); const c = await new P('Khoa').open(); c.v = tag + 'c'; await c.hello(); b.v = c.v; await b.hello(); b.say({ t: 'find' }); await b.get('searching'); c.say({ t: 'find' }); await b.get('match'); await c.get('match'); c.ws.close(); await nap(50); await c.open();
    await c.login('google', 'khoa' + tag); assert.equal(c.me.loss, 1, 'trận bỏ dở tính thua'); assert.equal((await b.get('rated')).win, true);
    const cup = await Promise.all(['Một', 'Hai', 'Ba'].map((n) => new P(n).open())); for (const p of cup) { p.v = tag; await p.hello(); } cup[0].say({ t: 'room', cup: true }); const r = await cup[0].get('room'); for (const p of cup.slice(1)) { p.say({ t: 'join', code: r.code }); await p.get('room'); }
    cup[0].say({ t: 'start' }); await nap(150); assert.equal(await cup[1].err({ t: 'login', via: 'google' }), 'busy');
  },
  async 'xoá dữ liệu thì gỡ game khỏi tài khoản Apple; Google thì không phải gỡ gì (xem dòng ĐÃ GỠ ở máy chủ)'() {
    const a = await new P('Hà').open(); await a.login('apple', 'go' + tag); a.say({ t: 'forget' }); await a.get('forgot');
    const b = await new P('Hải').open(); await b.login('google', 'khonggo' + tag); b.say({ t: 'forget' }); await b.get('forgot');
    const c = await new P('Hà').open(); await c.login('apple', 'go' + tag); assert.equal(c.me.win, 0); assert.equal(c.me.via, 'apple');
  },
  async 'xoá dữ liệu thì gỡ luôn đăng nhập; người bị khoá không vào được bằng máy khác'() {
    const a = await new P('Giang').open(); await a.login('google', 'giang' + tag); await win(a); const b = await new P('Giang 2').open(); await b.login('google', 'giang' + tag); assert.equal(b.me.win, 1);
    b.say({ t: 'forget' }); await b.get('forgot'); const c = await new P('Mới').open(); assert.equal((await c.login('google', 'giang' + tag)).name, null); assert.equal(c.me.win, 0);
    await win(c); const d = await new P('Tố cáo').open(); d.say({ t: 'top' }); const { key } = (await d.get('top')).rows.find((r) => r.name === 'Mới'); d.say({ t: 'report', at: 'top', key, why: 'cheat' }); await d.get('done');
    const admin = (q = '') => fetch(`${http}/admin${q}`, { method: q ? 'POST' : 'GET', headers: { Authorization: 'Bearer thu' } }), row = (await (await admin()).json()).find((r) => r.name === 'Mới'); await admin(`?ban=${row.id}`);
    const e = await new P('Lách').open(); assert.equal(await e.err({ t: 'code', code: await e.code('google', 'giang' + tag) }), 'banned');
  },
};
let bad = 0;
for (const [n, f] of Object.entries(tests)) await f().then(() => console.log('✓', n), (e) => { bad++; console.log('✗', n, '\n ', e.stack); });
process.exit(bad ? 1 : 0);
