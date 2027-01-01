/**
 * Máy chủ đấu online (Cloudflare Worker + một Durable Object): ghép trận, phòng riêng, chuyển lời để hai máy
 * nối thẳng với nhau, chuyển tiếp nút bấm khi không nối thẳng được, và bảng xếp hạng.
 * Trận đấu chạy trên máy người chơi; máy chủ chỉ tin kết quả khi hai bên báo giống nhau hoặc một bên bỏ đi.
 */
import { DurableObject } from 'cloudflare:workers';
import { START, change, stranger, cleanName, cleanLook, cleanWear, cleanUnit, cleanCode, roomCode, rude, verdict, holdOff } from './rules.js';
import { cleanStats, report } from './nets.js';
import { askUrl, lastPage, logins, unlinkApple, whoIs } from './login.js';
import { GOODS, PACK, apply, fresh, refill, stores, verify, worn } from './shop.js';
import { MIN, MAX, callOver, draw, late, open, over, sweep, table, walkover, win as advance } from './cup.js';

const WAIT = () => 9000 + Math.random() * 2000; // chờ người chừng 10 giây, không có thì ghép máy
const ANSWER = 12_000;       // một bên đã báo kết quả, chờ bên kia
const LONGEST = 20 * 60_000; // trận bỏ dở
const BOT_MIN = 20_000;      // thắng máy nhanh hơn mức này là bịa
const BACK = 3000;           // vừa nối lại, chờ bấy lâu xem có còn đấu trận cũ không
const SECS = [60, 90, 120], GAPS = [15, 0]; // giây mỗi hiệp; điểm tuyệt đối trong phòng riêng và giải của nhóm bạn, 0 = không dùng
const KEEP = 10 * 60_000;    // rớt mạng hoặc sang app khác gửi mã thì giữ chỗ trong phòng
const CALL = 180_000, LATE = 60_000, HOLD = 30_000; // gọi vào sân: 3 phút; một người đã sẵn sàng thì người kia còn 1 phút; đã sẵn sàng mà rớt mạng thì còn ít nhất nửa phút để vào lại
const MAX_TEXT = 16_384, MAX_BIN = 512;
const LOGIN = 10 * 60_000, TRIES = 5; // đăng nhập dở dang giữ 10 phút; nhập sai mã 5 lần là làm lại
const APP = 'io.github.tien2114988.taekwondo', LOOP = '/ma/'; // đường quay về của bản iPhone, Android
const DAY = 86_400_000, NETS = 4000; // số liệu mạng giữ 30 ngày, tối đa bấy nhiêu dòng
const ICE_OLD = 3600_000, ICE_TTL = 3 * 3600; // chìa khoá TURN: quá một giờ thì xin cái mới, mỗi cái sống 3 giờ (giây)
const GAMES = 30; // nhớ bấy nhiêu trận xếp hạng gần nhất của mỗi người
const WHY = ['name', 'cheat', 'other'], REPORTS = 20, BLOCKS = 200; // lý do báo cáo; số báo cáo mỗi người mỗi ngày; số người chặn được

const shown = (name) => (rude(name) ? 'Võ sĩ' : name); // tên tục đặt từ trước khi có bộ lọc
const digest = (s) => crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
/** Xem báo cáo và khoá người chơi (cách dùng: README). Chưa đặt ADMIN_KEY thì coi như không có trang này. */
async function admin(req, env, lobby, net) {
  const key = req.headers.get('Authorization')?.replace(/^Bearer /, '');
  if (!env.ADMIN_KEY || !key || !crypto.subtle.timingSafeEqual(await digest(key), await digest(env.ADMIN_KEY))) return new Response('Không có trang này', { status: 404 });
  if (net) return new Response(report(await lobby.nets()), { headers: { 'content-type': 'text/plain; charset=utf-8' } });
  if (req.method === 'POST') await lobby.moderate(Object.fromEntries(new URL(req.url).searchParams));
  return Response.json(await lobby.reports());
}

/** Google, Facebook, Apple trả người chơi về đây, rồi về thẳng game trên máy đang cầm. */
async function signIn(url, env, via, lobby) {
  const q = url.searchParams, code = q.get('code');
  const r = await lobby.signed(q.get('state') || '', via, code && await whoIs(env, via, url.origin, code));
  const go = r?.back && r.back + (r.code ?? '');
  if (!go || r.back.endsWith(LOOP)) return lastPage(r?.code, go);
  return new Response(null, { status: 302, headers: { Location: go, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } });
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url), { pathname } = url, lobby = () => env.LOBBY.get(env.LOBBY.idFromName('main-2'), { locationHint: 'apac' });
    if (pathname === '/admin' || pathname === '/admin/net') return admin(req, env, lobby(), pathname !== '/admin');
    const via = logins(env).find((v) => pathname === `/auth/${v}`);
    if (via) return signIn(url, env, via, lobby());
    if (pathname !== '/ws') return new Response('Taekwondo Tournament: máy chủ đấu online', { headers: { 'content-type': 'text/plain; charset=utf-8' } });
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('Cần WebSocket', { status: 426 });
    if (!env.ORIGINS.split(' ').includes(req.headers.get('Origin'))) return new Response('Sai nguồn', { status: 403 });
    return lobby().fetch(req);
  },
};

export class Lobby extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS players (id TEXT PRIMARY KEY, name TEXT NOT NULL, pts INTEGER NOT NULL, win INTEGER NOT NULL DEFAULT 0, loss INTEGER NOT NULL DEFAULT 0);
      CREATE INDEX IF NOT EXISTS by_pts ON players (pts DESC);
      CREATE TABLE IF NOT EXISTS matches (id TEXT PRIMARY KEY, a TEXT NOT NULL, b TEXT, na TEXT, nb TEXT, foe INTEGER NOT NULL, ranked INTEGER NOT NULL, room TEXT, started INTEGER NOT NULL, due INTEGER NOT NULL, ra TEXT, rb TEXT, first TEXT, early INTEGER NOT NULL DEFAULT 0);
      CREATE TABLE IF NOT EXISTS games (id TEXT NOT NULL, at INTEGER NOT NULL, fid TEXT, foe TEXT NOT NULL, fp INTEGER NOT NULL, win INTEGER NOT NULL, delta INTEGER NOT NULL, pts INTEGER NOT NULL, s TEXT);
      CREATE INDEX IF NOT EXISTS games_by ON games (id);
      CREATE INDEX IF NOT EXISTS games_foe ON games (fid);
      CREATE TABLE IF NOT EXISTS away (id TEXT PRIMARY KEY, room TEXT NOT NULL, name TEXT, v TEXT, host INTEGER NOT NULL, wins INTEGER NOT NULL, secs INTEGER NOT NULL, due INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS cups (code TEXT PRIMARY KEY, data TEXT NOT NULL, due INTEGER);
      CREATE TABLE IF NOT EXISTS blocks (by TEXT NOT NULL, target TEXT NOT NULL, name TEXT NOT NULL, PRIMARY KEY (by, target));
      CREATE TABLE IF NOT EXISTS reports (target TEXT NOT NULL, by TEXT NOT NULL, why TEXT NOT NULL, name TEXT NOT NULL, unit TEXT, at INTEGER NOT NULL, PRIMARY KEY (target, by));
      CREATE TABLE IF NOT EXISTS links (who TEXT PRIMARY KEY, via TEXT NOT NULL, id TEXT NOT NULL UNIQUE);
      CREATE TABLE IF NOT EXISTS apple (who TEXT PRIMARY KEY, token TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS devices (dev TEXT PRIMARY KEY, id TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS logins (state TEXT PRIMARY KEY, dev TEXT NOT NULL UNIQUE, via TEXT NOT NULL, origin TEXT NOT NULL, who TEXT, code TEXT, tries INTEGER NOT NULL DEFAULT 0, due INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS wallets (id TEXT PRIMARY KEY, gold INTEGER NOT NULL, room INTEGER NOT NULL, at INTEGER NOT NULL, owned TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS told (dev TEXT PRIMARY KEY, n INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS bought (tx TEXT PRIMARY KEY, id TEXT, sku TEXT NOT NULL, at INTEGER NOT NULL);
      CREATE INDEX IF NOT EXISTS bought_by ON bought (id);
      CREATE TABLE IF NOT EXISTS nets (id TEXT NOT NULL, side TEXT NOT NULL, at INTEGER NOT NULL, place TEXT NOT NULL, d TEXT NOT NULL, PRIMARY KEY (id, side));
      CREATE INDEX IF NOT EXISTS nets_at ON nets (at);
      CREATE TABLE IF NOT EXISTS quits (id TEXT NOT NULL, at INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS missed (id TEXT PRIMARY KEY, at INTEGER NOT NULL, m TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS ice (k INTEGER PRIMARY KEY, at INTEGER NOT NULL, d TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS banned (id TEXT PRIMARY KEY, name TEXT);`); // banned.name: chỉ cấm tên đó; null = khoá hẳn
    if (!this.one("SELECT 1 AS x FROM pragma_table_info('away') WHERE name = 'gap'")) this.sql.exec('ALTER TABLE away ADD COLUMN gap INTEGER NOT NULL DEFAULT 15');
    if (!this.one("SELECT 1 AS x FROM pragma_table_info('matches') WHERE name = 's'")) this.sql.exec('ALTER TABLE matches ADD COLUMN s TEXT');
    if (!this.one("SELECT 1 AS x FROM pragma_table_info('matches') WHERE name = 'info'")) this.sql.exec('ALTER TABLE matches ADD COLUMN info TEXT');
    if (!this.one("SELECT 1 AS x FROM pragma_table_info('players') WHERE name = 'peak'")) this.sql.exec(`ALTER TABLE players ADD COLUMN peak INTEGER NOT NULL DEFAULT ${START}; ALTER TABLE players ADD COLUMN run INTEGER NOT NULL DEFAULT 0; ALTER TABLE players ADD COLUMN best INTEGER NOT NULL DEFAULT 0; UPDATE players SET peak = MAX(peak, pts)`); // run: đang thắng (dương) hoặc thua (âm) mấy trận liền; best: chuỗi thắng dài nhất
    this.foes = new Map(); // kết nối → kết nối của đối thủ, để khỏi dò cả danh sách cho từng gói nút bấm
    this.paying = new Set(); // đang hỏi store về hoá đơn của ai
    this.queue = []; // đang tìm trận; có người chờ thì luôn có hẹn giờ nên object không bị cho ngủ
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  async fetch(req) {
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server);
    this.put(server, { from: req.headers.get('Origin'), base: new URL(req.url).origin, place: [req.cf?.colo, req.cf?.country, req.cf?.asOrganization].filter(Boolean).join(' ').slice(0, 60) });
    return new Response(null, { status: 101, webSocket: client });
  }

  /* ---------------------------------------------- tiện ích */
  // Thông tin mỗi người gắn vào chính kết nối của họ nên còn nguyên khi object ngủ rồi thức lại.
  info(ws) { return ws.deserializeAttachment() || {}; }
  put(ws, o) { if ('match' in o || 'lost' in o) this.foes.clear(); ws.serializeAttachment({ ...this.info(ws), ...o }); }
  tell(ws, m) { try { ws?.send(JSON.stringify(m)); } catch { /* vừa đóng */ } }
  sockets(test) { return this.ctx.getWebSockets().filter((w) => w.readyState === WebSocket.OPEN && test(this.info(w))); }
  one(q, ...a) { return this.sql.exec(q, ...a).toArray()[0]; }
  player(id) { return this.one('SELECT name, pts, win, loss, peak, run, best FROM players WHERE id = ?', id) || { name: '', pts: START, win: 0, loss: 0, peak: START, run: 0, best: 0 }; }
  rank(pts) { return this.one('SELECT COUNT(*) + 1 AS n FROM players WHERE pts > ?', pts).n; }
  foeOf(ws) { const { match, id } = this.info(ws); return match ? this.sockets((i) => i.match === match && i.id !== id)[0] : null; }
  async wake() { const m = this.one('SELECT MIN(due) AS due FROM (SELECT due FROM matches UNION ALL SELECT due FROM away UNION ALL SELECT due FROM cups)').due; if (m) await this.ctx.storage.setAlarm(Math.max(m, Date.now() + 50)); }

  /* ---------------------------------------------- nhận tin */
  async webSocketMessage(ws, data) {
    if (typeof data !== 'string') {
      if (!this.foes.has(ws)) { if (this.info(ws).lost) this.put(ws, { lost: false }); this.foes.set(ws, this.foeOf(ws)); }
      if (data.byteLength <= MAX_BIN) try { this.foes.get(ws)?.send(data); } catch { /* vừa đóng */ }
      return;
    }
    if (data.length > MAX_TEXT) return;
    let m; try { m = JSON.parse(data); } catch { return; }
    const me = this.info(ws);
    if (m?.t === 'hello') return this.hello(ws, m);
    if (!me.id) return;
    if (m.t === 'top') return this.top(ws);
    if (m.t === 'profile') return this.profile(ws, m.key);
    if (m.t === 'rtc' || m.t === 'sync') return this.tell(this.foeOf(ws), { t: m.t, match: me.match, d: m.d });
    if (m.t === 'stats') return this.keepStats(me, m);
    if (me.lost && me.match === m.match && (m.t === 'result' || m.t === 'playing')) this.put(ws, { lost: false });
    if (m.t === 'result') return this.result(me.id, m);
    if (m.t === 'playing') { this.sql.exec('UPDATE matches SET early = 1 WHERE id = ? AND first IS NOT NULL AND first != ? AND (a = ? OR b = ?)', String(m.match), this.sideOf(m.match, me.id), me.id, me.id); return; }
    if (m.t === 'leave') return this.forfeit(me.id);
    if (m.t === 'cancel') return this.unqueue(ws);
    if (m.t === 'exit') return this.exitRoom(ws);
    if (m.t === 'report') return this.report(ws, m);
    if (m.t === 'block') return this.block(ws, m);
    if (m.t === 'unblock') this.sql.exec('DELETE FROM blocks WHERE rowid = ? AND by = ?', Number(m.key) || 0, me.id);
    if (m.t === 'unblock' || m.t === 'blocks') return this.tell(ws, { t: 'blocks', rows: this.sql.exec('SELECT rowid AS key, name FROM blocks WHERE by = ? ORDER BY name', me.id).toArray() });
    if (m.t === 'forget') return this.forget(ws);
    if (m.t === 'login') return this.login(ws, m);
    if (m.t === 'code') return this.claim(ws, m.code);
    if (m.t === 'logout') return this.logout(ws);
    if (m.t === 'purse') return this.showPurse(ws, m);
    if (m.t === 'bought') return this.bought(ws, m);
    if (!me.name) return;
    if (m.t === 'find') return this.find(ws);
    if (m.t === 'room') return this.openRoom(ws, !!m.cup);
    if (m.t === 'join') return this.joinRoom(ws, cleanCode(m.code));
    const c = this.cup(me.room);
    if (c) return this.cupMessage(ws, m, c);
    if (m.t === 'ready') { this.put(ws, { ready: !!m.on && !!me.room }); return this.roomChanged(me.room); }
    if (m.t === 'secs' && me.host && SECS.includes(m.secs)) { for (const w of this.sockets((i) => i.room === me.room)) this.put(w, { secs: m.secs, ready: false }); return this.roomChanged(me.room); }
    if (m.t === 'gap' && me.host && GAPS.includes(m.gap)) { for (const w of this.sockets((i) => i.room === me.room)) this.put(w, { gap: m.gap, ready: false }); return this.roomChanged(me.room); }
  }

  async hello(ws, m) {
    if (!/^[\w-]{20,64}$/.test(m.token)) return ws.close(4000, 'token');
    const hash = await digest(m.token);
    const dev = [...new Uint8Array(hash).slice(0, 16)].map((b) => b.toString(16).padStart(2, '0')).join(''); // không lưu mã bí mật
    const id = this.one('SELECT id FROM devices WHERE dev = ?', dev)?.id ?? dev; // máy này đã đăng nhập vào tài khoản có từ máy khác
    for (const w of this.sockets((i) => i.id === id)) if (w !== ws) { await this.gone(w); this.put(w, { id: null, match: null, room: null }); w.close(4001, 'other tab'); }
    const ban = this.one('SELECT name FROM banned WHERE id = ?', id);
    if (ban && !ban.name) return this.tell(ws, { t: 'me', name: null, banned: true });
    const live = this.one('SELECT id, a, b, na, nb, info FROM matches WHERE (a = ? OR b = ?) AND b IS NOT NULL', id, id), sent = cleanName(m.name), name = sent && sent === ban?.name ? null : sent, p = this.player(id), unit = cleanUnit(m.unit), badUnit = rude(unit);
    if (name && p.name && name !== p.name) this.sql.exec('UPDATE players SET name = ? WHERE id = ?', name, id);
    const seat = this.one('DELETE FROM away WHERE id = ? RETURNING room, host, wins, secs, gap', id); // còn chỗ trong phòng thì ngồi lại
    if (m.purse) this.take(id, dev, m.purse);
    this.put(ws, { id, dev, name, v: String(m.v).slice(0, 40), look: cleanLook(m.look), wear: worn(cleanWear(m.wear), this.wallet(id).owned), unit: (!badUnit && unit) || undefined, match: live?.id, lost: !!live, ...(live && { foe: live.a === id ? { id: live.b, name: live.nb } : { id: live.a, name: live.na } }), ...(seat && { ...seat, host: !!seat.host, ready: false }) });
    this.greet(ws, badUnit);
    if (m.purse) this.showPurse(ws);
    const c = seat && this.cup(seat.room);
    if (c?.run) await this.saveCup(seat.room, c); else if (seat) await this.roomChanged(seat.room); // đã sẵn sàng từ trước thì vào trận luôn
    const late = this.one('DELETE FROM missed WHERE id = ? RETURNING m', id); // trận đã chốt trong lúc rớt mạng
    if (late) ws.send(late.m);
    this.freshIce();
    if (live) this.stillIn(ws, live);
  }
  /** Vừa nối lại mà trận cũ chưa xong. Máy còn đấu thì gửi nút, kết quả hoặc 'playing'; app vừa mở lại thì dùng `m` để dựng lại trận, xin diễn biến từ máy kia ('sync'); im lặng là đã thoát trận (tắt app, mất mạng): kết thúc luôn, kẻo cả phòng kẹt ở "Đang đấu". */
  stillIn(ws, { id: match, a, info }) {
    this.tell(ws, { t: 'check', match, m: info ? { ...JSON.parse(info), id: match, side: this.info(ws).id === a ? 'chung' : 'hong', bot: false, ice: this.ice() } : undefined });
    setTimeout(async () => {
      const i = this.info(ws), m = i.lost && i.match === match && ws.readyState === WebSocket.OPEN && this.one('SELECT * FROM matches WHERE id = ?', match);
      if (!m) return;
      const foe = this.sockets((x) => x.match === match && x.id !== i.id && !x.lost).length > 0; // không còn ai đấu thì huỷ trận, không ai thua
      await this.settle(m, !foe ? 'void' : m.a === i.id ? 'b' : 'a', foe);
    }, BACK);
  }
  greet(ws, badUnit) {
    const { id, name, room } = this.info(ws), p = this.player(id);
    this.tell(ws, { t: 'me', room: room ?? null, name, pts: p.pts, win: p.win, loss: p.loss, rank: p.win + p.loss ? this.rank(p.pts) : null, badUnit: badUnit || undefined, via: this.via(id), logins: logins(this.env) });
  }

  /* ---------------------------------------------- đăng nhập: một tài khoản Google, Facebook hoặc Apple gắn với một người chơi */
  via(id) { return this.one('SELECT via FROM links WHERE id = ?', id)?.via; }
  /** Đang đấu dở giải của nhóm bạn: rời phòng là thua cả giải nên không tự rời giúp. */
  inCup(ws) { const c = this.cup(this.info(ws).room); return !!c?.run && !over(c.ms); }
  /** `at`: app nhận kết quả ở đâu; 'ios' = cửa sổ đăng nhập của iOS, số = cổng game đang nghe trên chính máy đó. */
  login(ws, { via, at }) {
    const { id, dev, from, base } = this.info(ws), state = crypto.randomUUID(), now = Date.now();
    if (!logins(this.env).includes(via) || this.via(id)) return this.tell(ws, { t: 'error', code: 'login' });
    if (this.inCup(ws)) return this.tell(ws, { t: 'error', code: 'busy' });
    const back = from.startsWith('http') ? `${from}/#login=` : at === 'ios' ? `${APP}:/?ma=` : Number.isInteger(at) && at > 1023 && at < 65536 ? `http://127.0.0.1:${at}${LOOP}` : '';
    this.sql.exec('DELETE FROM logins WHERE dev = ? OR due < ?', dev, now);
    this.sql.exec('DELETE FROM apple WHERE who NOT IN (SELECT who FROM links UNION SELECT who FROM logins WHERE who IS NOT NULL)'); // đăng nhập rồi bỏ ngang
    this.sql.exec('INSERT INTO logins (state, dev, via, origin, due) VALUES (?, ?, ?, ?, ?)', state, dev, via, back, now + LOGIN);
    this.tell(ws, { t: 'login', url: askUrl(this.env, via, base, state) });
  }
  /** Gọi từ signIn() ở trên. `origin` là chỗ quay về. Mã chỉ dùng được trên máy đã bấm đăng nhập, nên gửi link cho người khác bấm cũng không lấy được tài khoản của họ. */
  signed(state, via, user) {
    const l = this.one('SELECT origin FROM logins WHERE state = ? AND via = ? AND who IS NULL AND due > ?', state, via, Date.now());
    if (!l) return null;
    if (!user) { this.sql.exec('DELETE FROM logins WHERE state = ?', state); return { back: l.origin, code: null }; }
    const code = String(100_000 + crypto.getRandomValues(new Uint32Array(1))[0] % 900_000);
    this.sql.exec('UPDATE logins SET who = ?, code = ? WHERE state = ?', user.who, code, state);
    if (user.token) this.sql.exec('INSERT OR REPLACE INTO apple (who, token) VALUES (?, ?)', user.who, user.token);
    return { back: l.origin, code };
  }
  /** Nhập mã: tài khoản mới thì gắn vào người chơi hiện tại, tài khoản cũ thì máy này chuyển sang người chơi của nó. Sau đó máy phải chào lại. */
  async claim(ws, code) {
    const { id, dev } = this.info(ws), no = (c) => this.tell(ws, { t: 'error', code: c });
    const l = this.one('SELECT who, via, code FROM logins WHERE dev = ? AND who IS NOT NULL AND tries < ? AND due > ?', dev, TRIES, Date.now());
    // Google, Facebook hay gắn thêm # vào cuối địa chỉ, iPhone gửi mã kèm cả đuôi đó
    if (l?.code !== String(code).split('#')[0]) { this.sql.exec('UPDATE logins SET tries = tries + 1 WHERE dev = ?', dev); return no('code'); }
    if (this.inCup(ws)) return no('busy');
    this.sql.exec('DELETE FROM logins WHERE dev = ?', dev);
    if (this.via(id)) return no('login');
    const own = this.one('SELECT id FROM links WHERE who = ?', l.who)?.id;
    if (own && this.one('SELECT 1 AS x FROM banned WHERE id = ? AND name IS NULL', own)) return no('banned');
    if (own && own !== id) this.pour(id, own);
    this.unqueue(ws);
    await this.forfeit(id); // máy chủ còn giữ chỗ trong phòng, trận bỏ dở từ lần mở game trước
    await this.exitRoom(ws);
    if (!own) this.sql.exec('INSERT INTO links (who, via, id) VALUES (?, ?, ?)', l.who, l.via, id);
    else if (own === dev) this.sql.exec('DELETE FROM devices WHERE dev = ?', dev);
    else this.sql.exec('INSERT OR REPLACE INTO devices (dev, id) VALUES (?, ?)', dev, own);
    this.put(ws, { id: null, name: null });
    this.tell(ws, { t: 'logged', via: l.via, name: shown(this.player(own ?? id).name) || null });
  }
  /** `fresh`: người chơi này sinh ra từ chính máy này nên máy phải lấy mã mới, không thì vẫn vào được. */
  async logout(ws) {
    const { id, dev } = this.info(ws);
    if (!this.via(id)) return;
    this.unqueue(ws);
    await this.forfeit(id);
    await this.exitRoom(ws);
    this.sql.exec('DELETE FROM devices WHERE dev = ?', dev);
    this.put(ws, { id: null, name: null });
    this.tell(ws, { t: 'out', fresh: id === dev });
  }

  /* ---------------------------------------------- ví xu: xu chơi được máy tự ghi rồi báo lên, xu mua bằng tiền chỉ máy chủ cộng */
  wallet(id) {
    const w = this.one('SELECT gold, room, at, owned FROM wallets WHERE id = ?', id), now = Date.now(), pack = this.one("SELECT 1 AS x FROM bought WHERE id = ? AND sku = 'supporter'", id);
    const all = w ? refill({ ...w, owned: JSON.parse(w.owned) }, now) : fresh(now);
    if (pack) all.owned.push(...PACK);
    return all;
  }
  keep(id, { gold, room, at, owned }) { this.sql.exec('INSERT OR REPLACE INTO wallets (id, gold, room, at, owned) VALUES (?, ?, ?, ?, ?)', id, gold, room, at, JSON.stringify(owned.filter((k) => !PACK.includes(k)))); }
  /** Máy gửi `ops` kèm `n` = số việc máy chủ đã nhận trước đó, nên gửi lại sau khi rớt mạng cũng không cộng hai lần. */
  take(id, dev, { n, ops }) {
    if (!Number.isSafeInteger(n) || n < 0 || !Array.isArray(ops) || !ops.length || ops.length > 500) return;
    const had = this.one('SELECT n FROM told WHERE dev = ?', dev)?.n ?? n, news = ops.slice(Math.max(0, had - n));
    if (news.length) this.keep(id, news.reduce(apply, this.wallet(id)));
    this.sql.exec('INSERT OR REPLACE INTO told (dev, n) VALUES (?, ?)', dev, Math.max(had, n + ops.length));
  }
  showPurse(ws, m, tx) {
    const { id, dev } = this.info(ws);
    if (m) this.take(id, dev, m);
    const { gold, owned } = this.wallet(id);
    this.tell(ws, { t: 'purse', n: this.one('SELECT n FROM told WHERE dev = ?', dev)?.n ?? null, gold, owned, pay: stores(this.env), tx });
  }
  /** Khách vừa đăng nhập vào tài khoản có sẵn: xu và đồ của khách dồn sang. */
  pour(from, to) {
    this.sql.exec('UPDATE bought SET id = ? WHERE id = ?', to, from);
    const old = this.one('DELETE FROM wallets WHERE id = ? RETURNING gold, owned', from);
    if (!old) return;
    const w = this.wallet(to);
    this.keep(to, { ...w, gold: w.gold + old.gold, owned: [...new Set([...w.owned, ...JSON.parse(old.owned)])] });
  }
  /** Vừa mua xong trên store. Mỗi hoá đơn chỉ cộng xu một lần; gói ủng hộ thì theo người khôi phục sau cùng.
      shortcut: chưa trừ lại khi store hoàn tiền; cần thì nhận thông báo hoàn tiền của Apple, Google rồi trừ theo bảng bought. */
  async bought(ws, { via, sku, tx }) {
    const { id } = this.info(ws);
    if (this.paying.has(id)) return this.tell(ws, { t: 'bought', tx, later: true });
    this.paying.add(id);
    try {
      const p = await verify(this.env, via, sku, String(tx));
      if (this.info(ws).id !== id) return; // vừa đổi tài khoản: máy sẽ báo lại
      if (!p) return this.tell(ws, { t: 'bought', tx, bad: true });
      const old = this.one('SELECT id FROM bought WHERE tx = ?', p.key);
      if (!old) {
        this.sql.exec('INSERT INTO bought (tx, id, sku, at) VALUES (?, ?, ?, ?)', p.key, id, sku, Date.now());
        const w = this.wallet(id);
        if (GOODS[sku]) this.keep(id, { ...w, gold: w.gold + GOODS[sku] });
      } else if (!GOODS[sku]) this.sql.exec('UPDATE bought SET id = ? WHERE tx = ?', id, p.key);
      await p.close?.();
      this.showPurse(ws, null, tx);
    } catch (e) { console.error('hoá đơn', via, e.message); this.tell(ws, { t: 'bought', tx, later: true }); } finally { this.paying.delete(id); }
  }

  top(ws) {
    const { id } = this.info(ws), p = this.player(id), list = this.sql.exec('SELECT rowid AS key, id, name, pts, win, loss FROM players ORDER BY pts DESC, win DESC LIMIT 50').toArray(), at = list.findIndex((r) => r.id === id);
    // hạng = đúng dòng của mình trên bảng, kể cả khi nhiều người bằng điểm
    this.tell(ws, { t: 'top', rows: list.map(({ id: _, ...r }) => ({ ...r, name: shown(r.name) })), me: { ...p, rank: at >= 0 ? at + 1 : p.win + p.loss ? this.rank(p.pts) : null } });
  }

  /** Hồ sơ online của mình, hoặc của một dòng trên bảng xếp hạng (`key`); các trận gần đây chỉ mình mới xem được của mình. */
  profile(ws, key) {
    const { id } = this.info(ws), who = key === undefined ? id : this.one('SELECT id FROM players WHERE rowid = ?', Number(key) || 0)?.id;
    if (!who) return this.tell(ws, { t: 'error', code: 'nobody' });
    const p = this.player(who), games = who === id ? this.sql.exec('SELECT at, foe, fp, win, delta, pts, s FROM games WHERE id = ? ORDER BY rowid DESC', id).toArray().map((g) => ({ ...g, foe: shown(g.foe), s: g.s && JSON.parse(g.s) })) : undefined;
    this.tell(ws, { t: 'profile', key, p: { ...p, name: shown(p.name), rank: p.win + p.loss ? this.rank(p.pts) : null }, games });
  }

  /* ---------------------------------------------- báo cáo, chặn, xoá dữ liệu */
  /** Người đang nói tới: đối thủ vừa gặp, một chỗ trong phòng, hoặc một dòng trên bảng xếp hạng (`key`). Hai loại đầu kèm tên để khỏi nhầm khi phòng vừa đổi người. */
  whom(ws, m) {
    const me = this.info(ws), c = this.cup(me.room), top = m.at === 'top';
    const p = m.at === 'seat' ? (c?.run ? c.p : this.seats(me.room))[m.i | 0] : top ? this.one('SELECT id, name FROM players WHERE rowid = ?', Number(m.key) || 0) : me.foe;
    return p && p.id !== me.id && (top || p.name === m.name) ? p : null;
  }
  report(ws, m) {
    const { id } = this.info(ws), p = this.whom(ws, m), now = Date.now();
    if (!p || !WHY.includes(m.why)) return this.tell(ws, { t: 'error', code: 'nobody' });
    if (this.one('SELECT COUNT(*) AS n FROM reports WHERE by = ? AND at > ?', id, now - 86_400_000).n >= REPORTS) return this.tell(ws, { t: 'error', code: 'many' });
    this.sql.exec('INSERT OR REPLACE INTO reports (target, by, why, name, unit, at) VALUES (?, ?, ?, ?, ?, ?)', p.id, id, m.why, p.name, p.unit ?? null, now);
    this.tell(ws, { t: 'done', what: 'report' });
  }
  /** Hai người không gặp nhau nữa: không ghép trận, không vào phòng của nhau; đang chung phòng thì tách ra. */
  async block(ws, m) {
    const me = this.info(ws), p = this.whom(ws, m);
    if (!p) return this.tell(ws, { t: 'error', code: 'nobody' });
    if (this.one('SELECT COUNT(*) AS n FROM blocks WHERE by = ?', me.id).n >= BLOCKS) return this.tell(ws, { t: 'error', code: 'many' });
    this.sql.exec('INSERT OR REPLACE INTO blocks (by, target, name) VALUES (?, ?, ?)', me.id, p.id, shown(p.name));
    const seat = !this.cup(me.room)?.run && !me.match && this.seats(me.room).find((s) => s.id === p.id), out = me.host ? seat?.ws : ws;
    if (seat && (me.host || seat.host)) {
      if (out) { await this.exitRoom(out); this.greet(out); } else { this.sql.exec('DELETE FROM away WHERE id = ?', p.id); await this.roomChanged(me.room); }
    }
    this.tell(ws, { t: 'done', what: 'block' });
  }
  apart(a, b) { return !!this.one('SELECT 1 AS x FROM blocks WHERE (by = ? AND target = ?) OR (by = ? AND target = ?)', a, b, b, a); }

  /** Xoá mọi thứ máy chủ giữ về người này. Lệnh khoá thì còn, chỉ là mã băm, để không xoá đi làm lại được. */
  async forget(ws) {
    const { id, dev } = this.info(ws);
    this.unqueue(ws);
    await this.forfeit(id); // trước khi xoá, vì tính trận sẽ ghi điểm lại
    await this.exitRoom(ws);
    const apple = this.one('DELETE FROM apple WHERE who = (SELECT who FROM links WHERE id = ?) RETURNING token', id);
    this.sql.exec('DELETE FROM players WHERE id = ?', id); this.sql.exec('DELETE FROM away WHERE id = ?', id);
    this.sql.exec('DELETE FROM games WHERE id = ? OR id = ?', id, dev); this.sql.exec("UPDATE games SET foe = '', fid = NULL WHERE fid = ? OR fid = ?", id, dev); // tên trong lịch sử của người khác cũng mất
    this.sql.exec('DELETE FROM blocks WHERE by = ? OR target = ?', id, id); this.sql.exec('DELETE FROM reports WHERE by = ? OR target = ?', id, id);
    this.sql.exec('DELETE FROM links WHERE id = ?', id); this.sql.exec('DELETE FROM devices WHERE id = ? OR dev = ?', id, dev); this.sql.exec('DELETE FROM logins WHERE dev = ?', dev);
    for (const x of [id, dev]) { this.sql.exec('DELETE FROM wallets WHERE id = ?', x); this.sql.exec('UPDATE bought SET id = NULL WHERE id = ?', x); } // hoá đơn giữ lại không kèm người mua, để không dùng lại lấy xu lần nữa
    this.sql.exec('DELETE FROM told WHERE dev = ?', dev); this.sql.exec('DELETE FROM quits WHERE id = ?', id); this.sql.exec('DELETE FROM missed WHERE id = ?', id);
    if (dev !== id) this.sql.exec('DELETE FROM players WHERE id = ?', dev); // điểm chơi trên máy này trước khi đăng nhập
    ws.serializeAttachment({});
    this.tell(ws, { t: 'forgot' });
    if (apple) await unlinkApple(this.env, apple.token);
  }

  /* gọi từ admin() ở trên */
  reports() { return this.sql.exec(`SELECT r.target AS id, r.name, r.unit, COUNT(*) AS n, GROUP_CONCAT(DISTINCT r.why) AS why, MAX(r.at) AS at, p.pts, p.win, p.loss FROM reports r LEFT JOIN players p ON p.id = r.target GROUP BY r.target ORDER BY n DESC, at DESC LIMIT 200`).toArray(); }
  /** `name`: cấm tên đang dùng, phải đặt tên khác; `ban`: khoá hẳn; `free`: mở khoá; `done`: bỏ qua. Giá trị là id trong danh sách. */
  moderate({ name, ban, free, done }) {
    const id = name || ban || free || done, bad = name && this.one('SELECT name FROM reports WHERE target = ? ORDER BY at DESC', id)?.name;
    if (bad || ban) this.sql.exec('INSERT OR REPLACE INTO banned (id, name) VALUES (?, ?)', id, bad || null);
    if (bad) this.sql.exec("UPDATE players SET name = 'Võ sĩ' WHERE id = ? AND name = ?", id, bad);
    if (bad) this.sql.exec("UPDATE games SET foe = 'Võ sĩ' WHERE fid = ? AND foe = ?", id, bad);
    if (ban) { this.sql.exec('DELETE FROM players WHERE id = ?', id); this.sql.exec('DELETE FROM games WHERE id = ?', id); this.sql.exec("UPDATE games SET foe = 'Võ sĩ' WHERE fid = ?", id); }
    if (free) this.sql.exec('DELETE FROM banned WHERE id = ?', id);
    if (!name || bad) this.sql.exec('DELETE FROM reports WHERE target = ?', id);
    if (bad || ban) for (const w of this.sockets((i) => i.id === id)) w.close(1012, 'moderated'); // nối lại là gặp lệnh khoá
  }

  /* ---------------------------------------------- ghép trận */
  async find(ws) {
    this.unqueue(ws); this.put(ws, { ready: false }); // phòng riêng vẫn giữ, bạn trong phòng thấy mình đang bận
    const me = this.info(ws);
    await this.unready(ws);
    await this.forfeit(me.id); // còn trận bỏ dở thì tính thua trước
    const now = Date.now();
    this.sql.exec('DELETE FROM quits WHERE at < ?', now - DAY);
    const hold = holdOff(this.sql.exec('SELECT at FROM quits WHERE id = ?', me.id).toArray().map((q) => q.at), now);
    if (hold) return this.tell(ws, { t: 'error', code: 'wait', secs: Math.ceil(hold / 1000) });
    const { pts, win, loss } = this.player(me.id), first = !win && !loss && (!this.env.FIRST || me.v === this.env.FIRST); // chưa có trận xếp hạng nào: gặp máy rất dễ, không ghép với người (FIRST: chỉ để thử, xem try.mjs)
    this.queue = this.queue.filter((q) => q.ws.readyState === WebSocket.OPEN);
    const foe = this.queue.filter((q) => !first && !q.first && q.v === me.v && !this.apart(me.id, this.info(q.ws).id)).sort((x, y) => Math.abs(x.pts - pts) - Math.abs(y.pts - pts))[0];
    if (foe) { this.unqueue(foe.ws); return this.begin(foe.ws, ws, { ranked: true, secs: 60 }); }
    this.queue.push({ ws, pts, first, v: me.v, timer: setTimeout(() => { this.unqueue(ws); if (ws.readyState === WebSocket.OPEN) this.begin(ws, null, { ranked: true, secs: 60, first }); }, WAIT()) });
    this.tell(ws, { t: 'searching' });
  }

  unqueue(ws) { this.queue = this.queue.filter((q) => { if (q.ws === ws) clearTimeout(q.timer); return q.ws !== ws; }); }

  /** Vào trận. `b` = null: đấu với máy cùng trình, mang tên và điểm như một người chơi. */
  async begin(a, b, { ranked, secs, room = null, title, late, gap, first }) {
    const id = crypto.randomUUID(), now = Date.now(), seed = crypto.getRandomValues(new Uint32Array(1))[0], A = this.info(a), B = b && this.info(b), pa = this.player(A.id).pts, bot = b ? null : stranger(A.name, pa), pb = b ? this.player(B.id).pts : bot.pts;
    const names = { chung: { name: A.name, pts: pa, look: A.look, wear: A.wear, unit: A.unit }, hong: bot || { name: B.name, pts: pb, look: B.look, wear: B.wear, unit: B.unit } };
    const info = { secs, seed, ranked, names, title, late, gap, first: first || undefined }, ice = b && this.ice();
    this.sql.exec('INSERT INTO matches (id, a, b, na, nb, foe, ranked, room, started, due, info) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', id, A.id, B?.id ?? null, A.name, B?.name ?? bot.name, pb, ranked ? 1 : 0, room, now, now + LONGEST, b && JSON.stringify(info));
    this.put(a, { match: id, lost: false, ready: false, foe: B ? { id: B.id, name: B.name, unit: B.unit } : null });
    this.tell(a, { t: 'match', id, side: 'chung', bot: !b, ...info, ice });
    if (b) { this.put(b, { match: id, lost: false, ready: false, foe: { id: A.id, name: A.name, unit: A.unit } }); this.tell(b, { t: 'match', id, side: 'hong', bot: false, ...info, ice }); }
    if (!room) for (const w of [A.room, B?.room]) await this.roomChanged(w);
    await this.wake();
    return id;
  }

  /* ---------------------------------------------- phòng riêng */
  /** Người trong phòng, chủ phòng đứng đầu. `ws` = null: đang vắng (rớt mạng, sang app khác), chỗ vẫn giữ. */
  seats(code) {
    if (!code) return [];
    const away = this.sql.exec('SELECT id, room, name, v, host, wins, secs, gap FROM away WHERE room = ? AND due > ?', code, Date.now()).toArray();
    return [...this.sockets((i) => i.room === code).map((ws) => ({ ...this.info(ws), ws })), ...away.map((r) => ({ ...r, host: !!r.host, ready: false, ws: null }))].sort((x, y) => y.host - x.host);
  }
  async openRoom(ws, cup) {
    this.unqueue(ws); await this.exitRoom(ws);
    let code; do code = roomCode(); while (this.seats(code).length);
    this.put(ws, { room: code, host: true, ready: false, wins: 0, secs: 60, gap: 15 });
    if (cup) await this.saveCup(code, { name: `Giải của ${this.info(ws).name}`, fmt: 'ko', gap: 15, run: false, p: [], ms: [] }); else await this.roomChanged(code);
  }
  async joinRoom(ws, code) {
    const me = this.info(ws), inside = this.seats(code), host = inside.find((i) => i.host);
    if (code && me.room === code) return this.roomChanged(code);
    if (!host || this.apart(me.id, host.id)) return this.tell(ws, { t: 'error', code: 'noroom' });
    const c = this.cup(code), full = inside.length >= (c ? MAX[c.fmt] : 2), guest = full && inside.find((i) => !i.host && !i.ws);
    if (c?.run) return this.tell(ws, { t: 'error', code: 'started' });
    if (full && !guest) return this.tell(ws, { t: 'error', code: 'full' });
    if (host.v !== me.v) return this.tell(ws, { t: 'error', code: 'version' });
    if (guest) this.sql.exec('DELETE FROM away WHERE id = ?', guest.id); // khách cũ đi mất thì nhường chỗ
    this.unqueue(ws); await this.exitRoom(ws);
    this.put(ws, { room: code, host: false, ready: false, wins: 0, secs: host.secs, gap: host.gap });
    if (host.ws) this.put(host.ws, { wins: 0 }); else this.sql.exec('UPDATE away SET wins = 0 WHERE id = ?', host.id);
    await this.roomChanged(code);
  }
  async exitRoom(ws) {
    const { room, id } = this.info(ws);
    if (!room) return;
    this.put(ws, { room: null, host: false, ready: false });
    await this.quitCup(room, id);
    await this.promote(room);
  }
  /** Có người rời hẳn: người còn lại làm chủ phòng. */
  async promote(room) {
    const [left] = this.seats(room);
    if (!left) this.sql.exec('DELETE FROM cups WHERE code = ?', room);
    if (left?.ws) this.put(left.ws, { host: true, ready: false }); else if (left) this.sql.exec('UPDATE away SET host = 1 WHERE id = ?', left.id);
    await this.roomChanged(room);
  }
  /** Báo tình trạng phòng cho cả hai; đủ hai người sẵn sàng thì vào trận. */
  async roomChanged(code) {
    const all = this.seats(code), c = this.cup(code);
    if (!all.length) return;
    if (c) return this.showCup(code, c, all);
    all.forEach(({ ws }, me) => this.tell(ws, { t: 'room', code, me, secs: all[0].secs, gap: all[0].gap ?? 15, players: all.map((i) => ({ name: i.name, pts: this.player(i.id).pts, ready: !!i.ready, wins: i.wins, busy: !!i.match, away: !i.ws })) }));
    if (all.length === 2 && all.every((i) => i.ws && i.ready && !i.match)) await this.begin(all[0].ws, all[1].ws, { ranked: false, secs: all[0].secs, gap: all[0].gap ?? 15, room: code });
  }

  /* ---------------------------------------------- giải của nhóm bạn: một phòng nhiều người, luật bốc thăm ở cup.js */
  cup(code) { const r = code && this.one('SELECT data FROM cups WHERE code = ?', code); return r ? JSON.parse(r.data) : null; }

  /** Lưu, gọi tên các trận tới lượt, cho vào sân cặp nào cả hai đã sẵn sàng, rồi báo cho cả phòng. */
  async saveCup(code, c) {
    sweep(c);
    const all = this.seats(code), at = (i) => all.find((s) => s.id === c.p[i].id), now = Date.now();
    for (const [i, m] of c.ms.entries()) {
      if (m.on || !open(c.ms, i)) continue;
      m.due ??= now + CALL;
      const [a, b] = [at(m.a), at(m.b)];
      if (!m.ra || !m.rb || !a?.ws || !b?.ws || a.match || b.match) continue;
      m.on = await this.begin(a.ws, b.ws, { ranked: false, secs: all[0].secs, room: code, title: c.name, late: late(c, m), gap: c.gap });
    }
    const [due = null] = c.ms.filter((m) => m.due && !m.on && m.w === null).map((m) => m.due).sort((x, y) => x - y);
    this.sql.exec('INSERT OR REPLACE INTO cups (code, data, due) VALUES (?, ?, ?)', code, JSON.stringify(c), due);
    await this.roomChanged(code);
    await this.wake();
  }

  /** Việc trong phòng giải. Chỉ chủ phòng chỉnh thể thức, bốc thăm, xoá người, mở giải mới. */
  async cupMessage(ws, m, c) {
    const me = this.info(ws), code = me.room, all = this.seats(code);
    if (m.t === 'ready') {
      if (m.on) this.unqueue(ws);
      const x = this.turn(c, me.id);
      if (!x || (m.on && me.match)) return this.roomChanged(code); // máy chơi đang chờ trả lời
      x[c.p[x.a].id === me.id ? 'ra' : 'rb'] = !!m.on;
      if (m.on) x.due = Math.min(x.due, Date.now() + LATE);
      return this.saveCup(code, c);
    }
    if (!me.host) return;
    if (m.t === 'kick') return this.kick(ws, m, c, all);
    if (m.t === 'again' && c.run && over(c.ms)) Object.assign(c, { run: false, p: [], ms: [] });
    else if (c.run) return;
    else if (m.t === 'secs' && SECS.includes(m.secs)) for (const s of all) { if (s.ws) this.put(s.ws, { secs: m.secs }); else this.sql.exec('UPDATE away SET secs = ? WHERE id = ?', m.secs, s.id); }
    else if (m.t === 'fmt' && MAX[m.fmt] >= all.length) c.fmt = m.fmt;
    else if (m.t === 'gap' && GAPS.includes(m.gap)) c.gap = m.gap;
    else if (m.t === 'start' && all.length >= MIN) Object.assign(c, { run: true, p: all.map(({ id, name }) => ({ id, name })), ms: draw(all.length, c.fmt) });
    else return;
    await this.saveCup(code, c);
  }
  /** Chủ phòng xoá người khỏi giải; đang đấu giải thì người đó thua các trận còn lại. Đang trong sân thì đợi xong trận. */
  async kick(ws, m, c, all) {
    const { room } = this.info(ws), p = this.whom(ws, { ...m, at: 'seat' }), s = p && all.find((x) => x.id === p.id);
    if (!s) return this.tell(ws, { t: 'error', code: 'nobody' });
    if (c.ms.some((x) => x.on && [x.a, x.b].some((i) => c.p[i].id === p.id))) return this.tell(ws, { t: 'error', code: 'playing' });
    if (s.ws) { await this.exitRoom(s.ws); this.greet(s.ws); return this.tell(s.ws, { t: 'error', code: 'kicked' }); }
    this.sql.exec('DELETE FROM away WHERE id = ?', p.id);
    await this.quitCup(room, p.id);
    await this.roomChanged(room);
  }
  /** Trận đang gọi tên người này. */
  turn(c, id) { return c.ms.find((m, i) => !m.on && open(c.ms, i) && [m.a, m.b].some((x) => c.p[x].id === id)); }
  /** Đi tìm trận khác: thôi sẵn sàng. */
  async unready(ws) { const { room } = this.info(ws), c = this.cup(room); if (c?.run) await this.cupMessage(ws, { t: 'ready', on: false }, c); }
  /** Rời hẳn khi giải đang đấu: thua các trận còn lại. */
  async quitCup(code, id) { const c = this.cup(code), p = c?.run && !over(c.ms) && c.p.find((x) => x.id === id); if (p) { p.out = true; await this.saveCup(code, c); } }
  /** Một trận của giải vừa xong. Không rõ ai thắng thì đấu lại. */
  async cupResult(m, v, left) {
    const c = this.cup(m.room), i = c ? c.ms.findIndex((x) => x.on === m.id) : -1;
    if (i < 0) return;
    const x = c.ms[i], s = x.got;
    Object.assign(x, { on: null, ra: false, rb: false, due: null, got: null });
    if (v === 'void') x.due = Date.now() + CALL; else if (left || !s) walkover(c, i, v === 'a', v === 'b'); else advance(c.ms, i, v === 'a' ? x.a : x.b, s);
    await this.saveCup(m.room, c);
  }
  showCup(code, c, all) {
    const list = c.run ? c.p : all, now = Date.now(), rows = c.run ? table(c) : [];
    const players = list.map((p) => { const s = all.find((x) => x.id === p.id); return { name: p.name, pts: this.player(p.id).pts, busy: !!s?.match, away: !s?.ws, out: !!p.out }; });
    const ms = c.ms.map((m, i) => ({ r: m.r, a: m.a, b: m.b, w: m.w, s: m.s, on: !!m.on, ra: !!m.ra, rb: !!m.rb, left: !m.on && open(c.ms, i) ? Math.max(0, m.due - now) : null }));
    for (const s of all) this.tell(s.ws, { t: 'room', code, me: list.findIndex((p) => p.id === s.id), host: !!s.host, secs: all[0].secs, players, cup: { name: c.name, fmt: c.fmt, gap: c.gap ?? 15, min: MIN, max: MAX, run: c.run, over: c.run && over(c.ms), ms, rows } });
  }

  /* ---------------------------------------------- kết quả */
  sideOf(match, id) { return this.one('SELECT a FROM matches WHERE id = ?', String(match))?.a === id ? 'a' : 'b'; }

  async result(id, { match, win, s: score }) {
    const m = this.one('SELECT * FROM matches WHERE id = ? AND (a = ? OR b = ?)', String(match), id, id);
    if (!m) return;
    if (Array.isArray(score) && score.length === 2 && score.every((x) => x === 0 || x === 1 || x === 2)) {
      if (m.room) this.score(m, score);
      else if (!m.s) { m.s = JSON.stringify(score); this.sql.exec('UPDATE matches SET s = ? WHERE id = ?', m.s, m.id); } // bên báo trước được ghi
    }
    const s = m.a === id ? 'a' : 'b', says = win ? s : s === 'a' ? 'b' : 'a';
    if (!m.b) return this.settle(m, win && Date.now() - m.started < BOT_MIN ? 'void' : says);
    if (m['r' + s]) return;
    this.sql.exec(`UPDATE matches SET r${s} = ?, first = COALESCE(first, ?), due = ? WHERE id = ?`, says, s, Date.now() + ANSWER, m.id);
    const now = this.one('SELECT * FROM matches WHERE id = ?', m.id), v = verdict(now);
    if (v) return this.settle(now, v);
    // tự nhận thua thì tin ngay; nhận thắng thì hỏi lại bên kia
    if (!win) return this.settle(now, says);
    for (const w of this.sockets((i) => i.match === m.id && i.id !== id)) this.tell(w, { t: 'check', match: m.id });
    await this.wake();
  }

  /** Tỉ số hiệp để hiện trên nhánh đấu; bên báo trước được ghi. */
  score(m, s) { const c = this.cup(m.room), x = c?.ms.find((y) => y.on === m.id && !y.got); if (x) { x.got = s; this.sql.exec('UPDATE cups SET data = ? WHERE code = ?', JSON.stringify(c), m.room); } }

  /** Bỏ trận đang dở: thua. */
  async forfeit(id) { for (const m of this.sql.exec('SELECT * FROM matches WHERE a = ? OR b = ?', id, id).toArray()) await this.settle(m, m.a === id ? 'b' : 'a', true); }

  async settle(m, v, left = false) {
    this.sql.exec('DELETE FROM matches WHERE id = ?', m.id);
    if (left && m.ranked && m.b && v !== 'void') this.sql.exec('INSERT INTO quits (id, at) VALUES (?, ?)', v === 'a' ? m.b : m.a, Date.now());
    const pa = this.player(m.a), pb = m.b ? this.player(m.b) : null, foe = { a: pb ? pb.pts : m.foe, b: pa.pts };
    for (const [s, id, p] of [['a', m.a, pa], ['b', m.b, pb]]) {
      if (!id) continue;
      const [ws] = this.sockets((i) => i.id === id), won = v === s, d = v === 'void' || !m.ranked ? 0 : change(p.pts, foe[s], won, !m.b);
      if (d) {
        this.sql.exec(`INSERT INTO players (id, name, pts, win, loss, peak, run, best) VALUES (?1, ?2, ?3, ?4, ?5, MAX(?3, ${START}), ?4 - ?5, ?4)
          ON CONFLICT (id) DO UPDATE SET pts = ?3, win = win + ?4, loss = loss + ?5, peak = MAX(peak, ?3), run = CASE WHEN ?4 THEN MAX(run, 0) + 1 ELSE MIN(run, 0) - 1 END, best = MAX(best, CASE WHEN ?4 THEN MAX(run, 0) + 1 ELSE 0 END)`, id, m['n' + s], p.pts + d, won ? 1 : 0, won ? 0 : 1);
        const o = s === 'a' ? 'b' : 'a', got = !left && m.s ? JSON.parse(m.s) : null;
        this.sql.exec('INSERT INTO games (id, at, fid, foe, fp, win, delta, pts, s) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)', id, Date.now(), m[o], m['n' + o] ?? '', foe[s], won ? 1 : 0, d, p.pts + d, got && JSON.stringify(s === 'a' ? got : got.reverse()));
        this.sql.exec('DELETE FROM games WHERE id = ?1 AND rowid NOT IN (SELECT rowid FROM games WHERE id = ?1 ORDER BY rowid DESC LIMIT ?2)', id, GAMES);
      }
      const i = ws ? this.info(ws) : {}, room = !!m.room && i.room === m.room, msg = { t: 'rated', match: m.id, win: v === 'void' ? null : won, ranked: !!m.ranked, left, delta: d, pts: p.pts + d, rank: d ? this.rank(p.pts + d) : null, room };
      if (!ws) { if (m.b) this.sql.exec('INSERT OR REPLACE INTO missed (id, at, m) VALUES (?, ?, ?)', id, Date.now(), JSON.stringify(msg)); continue; }
      this.put(ws, { match: null, wins: (i.wins || 0) + (room && won ? 1 : 0) });
      this.tell(ws, msg);
    }
    if (m.room) await this.cupResult(m, v, left);
    // phòng của trận này, hoặc phòng riêng mà người chơi vẫn giữ trong lúc đấu xếp hạng
    for (const r of new Set([m.room, ...this.sockets((i) => i.id === m.a || i.id === m.b).map((w) => this.info(w).room)])) await this.roomChanged(r);
  }

  async alarm() {
    for (const { room, id } of this.sql.exec('DELETE FROM away WHERE due <= ? RETURNING room, id', Date.now()).toArray()) { await this.quitCup(room, id); await this.promote(room); }
    for (const { code } of this.sql.exec('SELECT code FROM cups WHERE due <= ?', Date.now()).toArray()) {
      const c = this.cup(code);
      const here = (i) => this.sockets((s) => s.room === code && s.id === c.p[i].id).length > 0;
      c.ms.forEach((m, i) => { if (!m.on && m.w === null && m.due && m.due <= Date.now()) callOver(c, i, here(m.a), here(m.b)); });
      await this.saveCup(code, c);
    }
    for (const m of this.sql.exec('SELECT * FROM matches WHERE due <= ?', Date.now()).toArray()) await this.settle(m, m.b ? verdict({ ...m, timeout: true }) : 'b', !!m.b && !m.ra !== !m.rb && !m.s); // một bên báo thắng mà chưa có tỉ số, bên kia im: bên kia bỏ trận
    await this.wake();
  }

  /* ---------------------------------------------- số liệu mạng, trạm chuyển tiếp */
  keepStats({ place }, { match, side, d }) {
    const o = cleanStats(d), now = Date.now();
    if (!o || !/^[\w-]{8,40}$/.test(match) || !['chung', 'hong'].includes(side)) return;
    this.sql.exec('INSERT OR IGNORE INTO nets (id, side, at, place, d) VALUES (?, ?, ?, ?, ?)', match, side, now, place || '', JSON.stringify(o));
    this.sql.exec('DELETE FROM nets WHERE at < ? OR rowid <= (SELECT MAX(rowid) FROM nets) - ?', now - 30 * DAY, NETS);
    this.sql.exec('DELETE FROM missed WHERE at < ?', now - DAY);
  }
  nets() { return this.sql.exec('SELECT id, side, at, place, d FROM nets ORDER BY at DESC LIMIT 1000').toArray(); }
  /** Địa chỉ và chìa khoá trạm TURN của Cloudflare cho trận sắp đấu; chưa cài TURN_ID, TURN_TOKEN hoặc chưa xin được thì trống, máy chơi vẫn nối thẳng hoặc đi qua đây. */
  ice() { const r = this.one('SELECT at, d FROM ice'); return r && Date.now() - r.at < ICE_TTL * 1000 - LONGEST * 2 ? JSON.parse(r.d) : undefined; }
  async freshIce() {
    const { TURN_ID, TURN_TOKEN } = this.env, had = this.one('SELECT at FROM ice');
    if (!TURN_ID || !TURN_TOKEN || this.asking || (had && Date.now() - had.at < ICE_OLD)) return;
    this.asking = true;
    try {
      const r = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${TURN_ID}/credentials/generate-ice-servers`, { method: 'POST', headers: { Authorization: `Bearer ${TURN_TOKEN}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ ttl: ICE_TTL }), signal: AbortSignal.timeout(5000) });
      if (!r.ok) throw new Error(r.status);
      const { iceServers } = await r.json();
      if (!Array.isArray(iceServers) || !iceServers.length) throw new Error('trả lời lạ');
      this.sql.exec('INSERT OR REPLACE INTO ice (k, at, d) VALUES (1, ?, ?)', Date.now(), JSON.stringify(iceServers));
    } catch (e) { console.error('TURN', e.message); } finally { this.asking = false; }
  }

  /* ---------------------------------------------- mất kết nối */
  /** Rớt mạng, tải lại trang, sang app khác: giữ chỗ trong phòng một lúc. Bấm "Rời phòng" mới là rời hẳn. */
  async gone(ws) {
    this.foes.clear();
    this.unqueue(ws);
    const { id, room, name, v, host, wins, secs, gap } = this.info(ws);
    if (!id || !room) return;
    this.put(ws, { room: null });
    this.sql.exec('INSERT OR REPLACE INTO away (id, room, name, v, host, wins, secs, gap, due) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)', id, room, name, v, host ? 1 : 0, wins || 0, secs, gap ?? 15, Date.now() + KEEP);
    const c = this.cup(room), x = c?.run && this.turn(c, id);
    if (x && x[c.p[x.a].id === id ? 'ra' : 'rb']) { x.due = Math.max(x.due, Date.now() + HOLD); return this.saveCup(room, c); } // vẫn tính là đã sẵn sàng, vào lại là đấu
    await this.roomChanged(room);
    await this.wake();
  }
  async webSocketClose(ws, code) { await this.gone(ws); try { ws.close(code === 1005 || code === 1006 ? 1000 : code); } catch { /* đã đóng */ } }
  async webSocketError(ws) { await this.gone(ws); }
}
