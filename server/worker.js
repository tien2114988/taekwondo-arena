/**
 * Máy chủ đấu online (Cloudflare Worker + một Durable Object): ghép trận, phòng riêng, chuyển lời để hai máy
 * nối thẳng với nhau, chuyển tiếp nút bấm khi không nối thẳng được, và bảng xếp hạng.
 * Trận đấu chạy trên máy người chơi; máy chủ chỉ tin kết quả khi hai bên báo giống nhau hoặc một bên bỏ đi.
 */
import { DurableObject } from 'cloudflare:workers';
import { START, change, stranger, cleanName, cleanCode, roomCode, verdict } from './rules.js';

const WAIT = () => 4000 + Math.random() * 2000; // chờ người chừng 5 giây, không có thì ghép máy
const ANSWER = 12_000;       // một bên đã báo kết quả, chờ bên kia
const LONGEST = 20 * 60_000; // trận bỏ dở
const BOT_MIN = 20_000;      // thắng máy nhanh hơn mức này là bịa
const SECS = [60, 90, 120];
const MAX_TEXT = 16_384, MAX_BIN = 512;

export default {
  async fetch(req, env) {
    if (new URL(req.url).pathname !== '/ws') return new Response('Taekwondo Tournament: máy chủ đấu online', { headers: { 'content-type': 'text/plain; charset=utf-8' } });
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('Cần WebSocket', { status: 426 });
    if (!env.ORIGINS.split(' ').includes(req.headers.get('Origin'))) return new Response('Sai nguồn', { status: 403 });
    return env.LOBBY.get(env.LOBBY.idFromName('main'), { locationHint: 'apac' }).fetch(req);
  },
};

export class Lobby extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS players (id TEXT PRIMARY KEY, name TEXT NOT NULL, pts INTEGER NOT NULL, win INTEGER NOT NULL DEFAULT 0, loss INTEGER NOT NULL DEFAULT 0);
      CREATE INDEX IF NOT EXISTS by_pts ON players (pts DESC);
      CREATE TABLE IF NOT EXISTS matches (id TEXT PRIMARY KEY, a TEXT NOT NULL, b TEXT, na TEXT, nb TEXT, foe INTEGER NOT NULL, ranked INTEGER NOT NULL, room TEXT, started INTEGER NOT NULL, due INTEGER NOT NULL, ra TEXT, rb TEXT, first TEXT, early INTEGER NOT NULL DEFAULT 0);`);
    this.queue = []; // đang tìm trận; có người chờ thì luôn có hẹn giờ nên object không bị cho ngủ
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  async fetch() {
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server);
    return new Response(null, { status: 101, webSocket: client });
  }

  /* ---------------------------------------------- tiện ích */
  // Thông tin mỗi người gắn vào chính kết nối của họ nên còn nguyên khi object ngủ rồi thức lại.
  info(ws) { return ws.deserializeAttachment() || {}; }
  put(ws, o) { ws.serializeAttachment({ ...this.info(ws), ...o }); }
  tell(ws, m) { try { ws?.send(JSON.stringify(m)); } catch { /* vừa đóng */ } }
  sockets(test) { return this.ctx.getWebSockets().filter((w) => w.readyState === WebSocket.OPEN && test(this.info(w))); }
  one(q, ...a) { return this.sql.exec(q, ...a).toArray()[0]; }
  player(id) { return this.one('SELECT name, pts, win, loss FROM players WHERE id = ?', id) || { name: '', pts: START, win: 0, loss: 0 }; }
  rank(pts) { return this.one('SELECT COUNT(*) + 1 AS n FROM players WHERE pts > ?', pts).n; }
  foeOf(ws) { const { match, id } = this.info(ws); return match ? this.sockets((i) => i.match === match && i.id !== id)[0] : null; }
  async wake() { const m = this.one('SELECT MIN(due) AS due FROM matches').due; if (m) await this.ctx.storage.setAlarm(Math.max(m, Date.now() + 50)); }

  /* ---------------------------------------------- nhận tin */
  async webSocketMessage(ws, data) {
    if (typeof data !== 'string') { if (data.byteLength <= MAX_BIN) try { this.foeOf(ws)?.send(data); } catch { /* vừa đóng */ } return; }
    if (data.length > MAX_TEXT) return;
    let m; try { m = JSON.parse(data); } catch { return; }
    const me = this.info(ws);
    if (m?.t === 'hello') return this.hello(ws, m);
    if (!me.id) return;
    if (m.t === 'top') return this.top(ws);
    if (m.t === 'rtc') return this.tell(this.foeOf(ws), { t: 'rtc', match: me.match, d: m.d });
    if (m.t === 'result') return this.result(me.id, m);
    if (m.t === 'playing') { this.sql.exec('UPDATE matches SET early = 1 WHERE id = ? AND first IS NOT NULL AND first != ? AND (a = ? OR b = ?)', String(m.match), this.sideOf(m.match, me.id), me.id, me.id); return; }
    if (m.t === 'leave') return this.forfeit(me.id);
    if (m.t === 'cancel') return this.unqueue(ws);
    if (m.t === 'exit') return this.exitRoom(ws);
    if (!me.name) return;
    if (m.t === 'find') return this.find(ws);
    if (m.t === 'room') return this.openRoom(ws);
    if (m.t === 'join') return this.joinRoom(ws, cleanCode(m.code));
    if (m.t === 'ready') { this.put(ws, { ready: !!m.on }); return this.roomChanged(me.room); }
    if (m.t === 'secs' && me.host && SECS.includes(m.secs)) { for (const w of this.sockets((i) => i.room === me.room)) this.put(w, { secs: m.secs, ready: false }); return this.roomChanged(me.room); }
  }

  async hello(ws, m) {
    if (!/^[\w-]{20,64}$/.test(m.token)) return ws.close(4000, 'token');
    const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(m.token));
    const id = [...new Uint8Array(hash).slice(0, 16)].map((b) => b.toString(16).padStart(2, '0')).join(''); // không lưu mã bí mật
    for (const w of this.sockets((i) => i.id === id)) if (w !== ws) { this.gone(w); this.put(w, { id: null, match: null, room: null }); w.close(4001, 'other tab'); }
    const live = this.one('SELECT id FROM matches WHERE (a = ? OR b = ?) AND b IS NOT NULL', id, id), name = cleanName(m.name), p = this.player(id);
    if (name && p.name && name !== p.name) this.sql.exec('UPDATE players SET name = ? WHERE id = ?', name, id);
    this.put(ws, { id, name, v: String(m.v).slice(0, 40), match: live?.id });
    this.tell(ws, { t: 'me', name, pts: p.pts, win: p.win, loss: p.loss, rank: p.win + p.loss ? this.rank(p.pts) : null });
  }

  top(ws) {
    const { id } = this.info(ws), p = this.player(id), list = this.sql.exec('SELECT id, name, pts, win, loss FROM players ORDER BY pts DESC, win DESC LIMIT 50').toArray(), at = list.findIndex((r) => r.id === id);
    // hạng = đúng dòng của mình trên bảng, kể cả khi nhiều người bằng điểm
    this.tell(ws, { t: 'top', rows: list.map(({ id: _, ...r }) => r), me: { ...p, rank: at >= 0 ? at + 1 : p.win + p.loss ? this.rank(p.pts) : null } });
  }

  /* ---------------------------------------------- ghép trận */
  async find(ws) {
    this.unqueue(ws); this.exitRoom(ws);
    const me = this.info(ws);
    await this.forfeit(me.id); // còn trận bỏ dở thì tính thua trước
    const pts = this.player(me.id).pts;
    this.queue = this.queue.filter((q) => q.ws.readyState === WebSocket.OPEN);
    const foe = this.queue.filter((q) => q.v === me.v).sort((x, y) => Math.abs(x.pts - pts) - Math.abs(y.pts - pts))[0];
    if (foe) { this.unqueue(foe.ws); return this.begin(foe.ws, ws, { ranked: true, secs: 60 }); }
    this.queue.push({ ws, pts, v: me.v, timer: setTimeout(() => { this.unqueue(ws); if (ws.readyState === WebSocket.OPEN) this.begin(ws, null, { ranked: true, secs: 60 }); }, WAIT()) });
    this.tell(ws, { t: 'searching' });
  }

  unqueue(ws) { this.queue = this.queue.filter((q) => { if (q.ws === ws) clearTimeout(q.timer); return q.ws !== ws; }); }

  /** Vào trận. `b` = null: đấu với máy cùng trình, mang tên và điểm như một người chơi. */
  async begin(a, b, { ranked, secs, room = null }) {
    const id = crypto.randomUUID(), now = Date.now(), seed = crypto.getRandomValues(new Uint32Array(1))[0], A = this.info(a), B = b && this.info(b), pa = this.player(A.id).pts, bot = b ? null : stranger(A.name, pa), pb = b ? this.player(B.id).pts : bot.pts;
    this.sql.exec('INSERT INTO matches (id, a, b, na, nb, foe, ranked, room, started, due) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', id, A.id, B?.id ?? null, A.name, B?.name ?? null, pb, ranked ? 1 : 0, room, now, now + LONGEST);
    const names = { chung: { name: A.name, pts: pa }, hong: bot || { name: B.name, pts: pb } };
    this.put(a, { match: id, ready: false });
    this.tell(a, { t: 'match', id, side: 'chung', bot: !b, secs, seed, ranked, names });
    if (b) { this.put(b, { match: id, ready: false }); this.tell(b, { t: 'match', id, side: 'hong', bot: false, secs, seed, ranked, names }); }
    await this.wake();
  }

  /* ---------------------------------------------- phòng riêng */
  openRoom(ws) {
    this.unqueue(ws); this.exitRoom(ws);
    let code; do code = roomCode(); while (this.sockets((i) => i.room === code).length);
    this.put(ws, { room: code, host: true, ready: false, wins: 0, secs: 60 });
    this.roomChanged(code);
  }
  joinRoom(ws, code) {
    const inside = code ? this.sockets((i) => i.room === code) : [], me = this.info(ws), host = inside.map((w) => this.info(w)).find((i) => i.host);
    if (inside.includes(ws)) return this.roomChanged(code);
    if (!host) return this.tell(ws, { t: 'error', code: 'noroom' });
    if (inside.length > 1) return this.tell(ws, { t: 'error', code: 'full' });
    if (host.v !== me.v) return this.tell(ws, { t: 'error', code: 'version' });
    this.unqueue(ws); this.exitRoom(ws);
    this.put(ws, { room: code, host: false, ready: false, wins: 0, secs: host.secs });
    for (const w of inside) this.put(w, { wins: 0 });
    this.roomChanged(code);
  }
  exitRoom(ws) {
    const { room, host } = this.info(ws);
    if (!room) return;
    this.put(ws, { room: null, host: false, ready: false });
    const [left] = this.sockets((i) => i.room === room);
    if (left) { this.put(left, { host: host || this.info(left).host, ready: false }); this.roomChanged(room); }
  }
  /** Báo tình trạng phòng cho cả hai; đủ hai người sẵn sàng thì vào trận. */
  async roomChanged(code) {
    const list = code ? this.sockets((i) => i.room === code).sort((x, y) => this.info(y).host - this.info(x).host) : [];
    if (!list.length) return;
    const all = list.map((w) => this.info(w));
    list.forEach((w, me) => this.tell(w, { t: 'room', code, me, secs: all[0].secs, players: all.map((i) => ({ name: i.name, pts: this.player(i.id).pts, ready: i.ready, wins: i.wins, busy: !!i.match })) }));
    if (list.length === 2 && all.every((i) => i.ready && !i.match)) await this.begin(list[0], list[1], { ranked: false, secs: all[0].secs, room: code });
  }

  /* ---------------------------------------------- kết quả */
  sideOf(match, id) { return this.one('SELECT a FROM matches WHERE id = ?', String(match))?.a === id ? 'a' : 'b'; }

  async result(id, { match, win }) {
    const m = this.one('SELECT * FROM matches WHERE id = ? AND (a = ? OR b = ?)', String(match), id, id);
    if (!m) return;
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

  /** Bỏ trận đang dở: thua. */
  async forfeit(id) { for (const m of this.sql.exec('SELECT * FROM matches WHERE a = ? OR b = ?', id, id).toArray()) await this.settle(m, m.a === id ? 'b' : 'a', true); }

  async settle(m, v, left = false) {
    this.sql.exec('DELETE FROM matches WHERE id = ?', m.id);
    const pa = this.player(m.a), pb = m.b ? this.player(m.b) : null, foe = { a: pb ? pb.pts : m.foe, b: pa.pts };
    for (const [s, id, p] of [['a', m.a, pa], ['b', m.b, pb]]) {
      if (!id) continue;
      const [ws] = this.sockets((i) => i.id === id), won = v === s, d = v === 'void' || !m.ranked ? 0 : change(p.pts, foe[s], won, !m.b);
      if (d) this.sql.exec('INSERT INTO players (id, name, pts, win, loss) VALUES (?1, ?2, ?3, ?4, ?5) ON CONFLICT (id) DO UPDATE SET pts = ?3, win = win + ?4, loss = loss + ?5', id, m['n' + s], p.pts + d, won ? 1 : 0, won ? 0 : 1);
      if (!ws) continue;
      const i = this.info(ws), room = !!m.room && i.room === m.room;
      this.put(ws, { match: null, wins: (i.wins || 0) + (room && won ? 1 : 0) });
      this.tell(ws, { t: 'rated', match: m.id, win: v === 'void' ? null : won, ranked: !!m.ranked, left, delta: d, pts: p.pts + d, rank: d ? this.rank(p.pts + d) : null, room });
    }
    if (m.room) await this.roomChanged(m.room);
  }

  async alarm() {
    for (const m of this.sql.exec('SELECT * FROM matches WHERE due <= ?', Date.now()).toArray()) await this.settle(m, m.b ? verdict({ ...m, timeout: true }) : 'b');
    await this.wake();
  }

  /* ---------------------------------------------- mất kết nối */
  gone(ws) { this.unqueue(ws); this.exitRoom(ws); }
  webSocketClose(ws, code) { this.gone(ws); try { ws.close(code === 1005 || code === 1006 ? 1000 : code); } catch { /* đã đóng */ } }
  webSocketError(ws) { this.gone(ws); }
}
