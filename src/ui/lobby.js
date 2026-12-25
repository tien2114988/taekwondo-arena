/** Sảnh và các màn đấu online: tên, tìm trận, phòng riêng, bảng xếp hạng. Luật ghép và tính điểm nằm ở máy chủ. */
import { settings, setSetting, onSettings } from '../core/settings.js';
import { Online } from '../net/online.js';
import { myUnit, shortName } from '../fighters/unit.js';
import { cleanUnit } from '../../server/rules.js';
import { icon, badge, LOGO } from './icons.js';
import { el, btn, head, doc, TITLE } from './parts.js';
import { drawCup, podium, tickCup, turn } from './cup.js';

const html = (tag, cls, h) => { const e = el(tag, cls); e.innerHTML = h; return e; }; // chỉ dùng cho nội dung của game, không cho tên người chơi
const ERR = { noroom: 'Không tìm thấy phòng', full: 'Phòng đã đủ người', started: 'Giải đã bắt đầu', version: 'Có bản mới, cả hai tải lại trang nhé', nobody: 'Không tìm thấy người này nữa', many: 'Hôm nay bạn đã gửi quá nhiều', login: 'Chưa đăng nhập được', busy: 'Rời phòng rồi đăng nhập nhé', code: 'Hết hạn, đăng nhập lại nhé', banned: 'Tài khoản đã bị khoá' };
const VIA = { google: 'Google', facebook: 'Facebook', apple: 'Apple' };
const OFFLINE = 'Không có kết nối', BANNED = 'Tài khoản đã bị khoá. Cần hỏi lại: Cài đặt → Hỗ trợ';
const newToken = () => crypto.randomUUID?.() || [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
const why = (w, label) => `<button class="btn" data-act="report" data-why="${w}">${label}</button>`;

const VS = '<em class="vs">VS</em>';
/** [id, html, class] cho Menu. */
export const LOBBY_SCREENS = [
  ['login', `<div class="top">${TITLE}</div><div class="enter"><div class="ways" id="on-ways"></div>${btn('guest', 'Chơi khách')}<p class="note">Vào chơi là đồng ý với ${doc('dieu-khoan', 'Điều khoản')} và ${doc('quyen-rieng-tu', 'Quyền riêng tư')}</p></div>`, 'home'],
  ['name', `<h2>Tên của bạn</h2><nav><input id="on-name" maxlength="16" autocomplete="off" autocapitalize="words" spellcheck="false" enterkeyhint="done" aria-label="Tên của bạn"><label class="unit-in"><span>Đơn vị trên áo</span><input id="on-unit" maxlength="10" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="done"></label>${btn('named', 'Xong', 'gold')}</nav><div class="links login" id="on-login"></div><p class="note">Bấm Xong là đồng ý với ${doc('dieu-khoan', 'Điều khoản')} và ${doc('quyen-rieng-tu', 'Quyền riêng tư')}</p>`],
  ['search', `<h2>Đang tìm đối thủ</h2><div class="duel"><div class="card chung" id="on-self"></div>${VS}<div class="card hong seek"><i class="badge">?</i></div></div><p class="clock" id="on-clock"></p>${btn('cancel', 'Huỷ', 'ghost')}`],
  ['friend', `${head('Chơi với bạn')}<div class="choice"><button class="big" data-act="room">${icon('friends')}<b>Đấu tay đôi</b></button><button class="big" data-act="newcup">${icon('trophy')}<b>Tạo giải</b></button>
    <div class="big"><input id="on-code" class="code" maxlength="7" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="go" placeholder="Mã phòng" aria-label="Mã phòng">${btn('join', 'Vào phòng', 'primary')}</div></div>`, 'page'],
  ['room', `${head('Phòng <span class="code" id="on-room"></span>', btn('exit', 'Rời phòng', 'ghost'))}<div class="duel" id="on-players"></div>
    <div class="bar2"><div class="seg" id="on-secs">${[[60, '1:00'], [90, '1:30'], [120, '2:00']].map(([v, l]) => `<button data-act="secs" data-secs="${v}">${l}</button>`).join('')}</div>${btn('ready', 'Sẵn sàng', 'gold')}</div>`, 'page'],
  ['top', `${head('Bảng xếp hạng')}<div class="ranks"><div class="podium" id="on-podium"></div><div class="list"><ol id="on-list" data-allow-scroll></ol><div id="on-mine"></div></div></div>`, 'page'],
  ['person', `${head('<span id="on-who"></span>', '', 'unperson')}<div class="person"><div><h3>Báo cáo</h3>${why('name', 'Tên phản cảm')}${why('cheat', 'Gian lận')}${why('other', 'Phá trận, lý do khác')}</div><div><h3>Không muốn gặp lại</h3>${btn('block', 'Chặn người này', 'primary')}<p class="note">Hai bạn sẽ không bị ghép trận và không vào phòng của nhau được.</p></div></div>`, 'page'],
  ['blocked', `${head('Người đã chặn', '', 'settings')}<div class="list blocked"><ol id="on-blocked" data-allow-scroll></ol></div>`, 'page'],
  ['forget', `<h2>Xoá dữ liệu online?</h2><p class="note">Tên, điểm xếp hạng, danh sách chặn và liên kết đăng nhập sẽ mất hẳn, không lấy lại được. Giải đấu lưu trên máy này thì còn.</p><nav>${btn('settings', 'Giữ lại', 'primary')}${btn('forgotten', 'Xoá hẳn', 'ghost')}</nav>`],
  ['leave', `<h2>Rời trận?</h2><p class="note">Bạn sẽ bị xử thua</p><nav>${btn('stay', 'Đấu tiếp', 'primary')}${btn('leave', 'Rời trận', 'ghost')}</nav>`],
];
const LOBBY = ['main', 'name', 'search', 'friend', 'room', 'top', 'cup'];

export class Lobby {
  /** @param {{menu:object, onMatch:(m:object)=>void, onRated:(m:object)=>void, onCheck:()=>void, onKicked:()=>void, onLeave:()=>void, onGesture:()=>void, onAward:(a:object)=>void}} d */
  constructor(d) {
    Object.assign(this, d);
    if (!settings.token) setSetting('token', newToken());
    this.online = new Online({ token: settings.token, look: () => settings.look, unit: () => myUnit(), onMessage: (m) => this.message(m), onClose: (c) => this.closed(c) });
    this.cur = null;  // trận đang đấu
    this.room = null; // tình trạng phòng
    this.me = null;   // điểm, hạng của mình
    this.auth = {};   // đăng nhập được bằng gì, đang đăng nhập bằng gì
    this.known = false; // máy chủ đã biết tên của kết nối này chưa
    this.then = null; // việc đang chờ người chơi đặt tên xong
    this.foe = null;  // tên đối thủ vừa gặp, null nếu là máy
    this.want = null; // việc vừa bấm, đang chờ máy chủ; bấm quay lại thì thôi
    const err = el('div', 'alert'); err.id = 'on-err'; err.setAttribute('role', 'alert'); this.menu.root.append(err);
    const $ = (this.$ = (s) => document.getElementById('on-' + s));
    for (const [id, act] of [['name', 'named'], ['unit', 'named'], ['code', 'join']]) $(id).addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); this.menu.act(act); } });
    $('name').addEventListener('input', () => this.hintUnit());
    this.drawMe();
    let face = settings.look;
    onSettings((s) => { if (s.look !== face && this.online.open) this.online.hello(this.online.name).catch(() => {}); face = s.look; }); // đổi nhân vật: báo lại cho máy kia vẽ đúng
    if (this.name) this.online.hello(this.name).catch(() => {}); // lấy điểm để hiện ở sảnh; không nối được thì khi bấm đấu sẽ báo
    document.addEventListener('visibilitychange', () => { if (!document.hidden && settings.name && this.known) this.online.wake(); });
    const back = location.hash.match(/^#login=(\d*)$/);
    if (back) { // vừa từ trang đăng nhập về
      history.replaceState(null, '', location.pathname);
      if (back[1]) this.tell({ t: 'code', code: back[1] }); else this.fail(ERR.login);
    }
    const code = new URLSearchParams(location.search).get('phong');
    if (!back && !code && !settings.signed) this.gate();
    if (code) { // mở từ link mời
      history.replaceState(null, '', location.pathname);
      $('code').value = code.slice(0, 7).toUpperCase();
      this.act('join');
    }
  }

  /** Tên gửi lên máy chủ: chỉ khi người chơi đã đồng ý điều khoản. */
  get name() { return settings.agreed ? settings.name : ''; }

  /** Nối máy chủ bằng tên đang dùng; false = không được (đã hiện lý do). */
  async enter() {
    if (this.online.open && this.known) return true;
    try { const me = await this.online.hello(this.name); if (me.name) return true; if (me.banned) { this.fail(BANNED); return false; } this.online.name = ''; this.askName(this.then); this.fail('Tên này không dùng được'); return false; } catch { this.fail(OFFLINE); return false; }
  }
  askName(then = null) { this.then = then; this.$('name').value = settings.name; this.$('unit').value = settings.unit; this.hintUnit(); this.drawLogin(); this.menu.show('name'); this.$('name').focus();
    if (!this.online.open) this.online.hello(this.name).catch(() => {}); // hỏi máy chủ đăng nhập được bằng gì
  }
  /** Màn đăng nhập: hiện khi máy này chưa chọn đăng nhập hay chơi khách. */
  gate() { this.menu.show('login'); this.drawLogin(); if (!this.online.open) this.online.hello(this.name).catch(() => { this.$('ways').innerHTML = `<p class="note">${OFFLINE}</p>`; }); }
  drawLogin() {
    const { via, logins } = this.auth, ways = logins?.filter((v) => VIA[v]);
    this.$('ways').innerHTML = ways ? ways.map((v) => `<button class="btn ${v}" data-act="login" data-via="${v}">${LOGO[v]}Đăng nhập bằng ${VIA[v]}</button>`).join('') : '<p class="note">Đang kết nối…</p>';
    this.$('login').innerHTML = via ? `<span class="note">Đã đăng nhập bằng ${VIA[via]}</span>${btn('logout', 'Đăng xuất', 'ghost')}` : ways?.length ? btn('signin', 'Đăng nhập để giữ điểm khi đổi máy', 'ghost') : '';
  }

  /** Để trống thì áo in chữ gì. */
  hintUnit() { this.$('unit').placeholder = shortName(this.$('name').value) || 'VIE'; }

  /** @returns {boolean} nút này có thuộc phần online không */
  act(act, data = {}) {
    // việc cần tên: chưa có tên thì hỏi trước rồi làm tiếp
    const go = async (m) => { this.onGesture(); if (!this.name) return this.askName(act); this.want = act; if (this.busy) return; this.busy = true; this.fail(''); this.then = act; try { if (await this.enter() && this.want === act) this.online.say(m); } finally { this.busy = false; } };
    if (act !== 'secs' && act !== 'share') this.want = null;
    switch (act) {
      case 'main': if (this.ready) this.online.say({ t: 'ready', on: false }); return false; // về sảnh, phòng vẫn giữ
      case 'friend': if (!this.room) return false; this.showRoom(); return true;
      case 'name': this.askName(); return true;
      case 'named': {
        const name = this.$('name').value.trim();
        if ([...name].length < 2) { this.fail('Tên cần ít nhất 2 ký tự'); this.$('name').focus(); return true; }
        setSetting('name', name); setSetting('agreed', true); setSetting('unit', cleanUnit(this.$('unit').value)); this.known = false; this.drawMe();
        const then = this.then; this.then = null;
        this.menu.show(['join', 'room', 'newcup'].includes(then) ? 'friend' : 'main');
        if (then) this.act(then); else this.enter();
        return true;
      }
      case 'login': this.tell({ t: 'login', via: data.via }); return true;
      case 'signin': this.gate(); return true;
      case 'guest': setSetting('signed', 'guest'); this.menu.show('main'); return true;
      case 'logout': this.tell({ t: 'logout' }); return true;
      case 'find': if (!LOBBY.includes(this.menu.current)) { this.onLeave(); this.menu.show('main'); } go({ t: 'find' }); return true;
      case 'room': go({ t: 'room' }); return true;
      case 'newcup': go({ t: 'room', cup: true }); return true;
      case 'fmt': this.online.say({ t: 'fmt', fmt: data.fmt }); return true;
      case 'start': case 'again': this.onGesture(); this.online.say({ t: act }); return true;
      case 'award': this.onAward(podium(this.room)); return true;
      case 'join': if (this.$('code').value.trim()) go({ t: 'join', code: this.$('code').value }); else this.$('code').focus(); return true;
      case 'ready': this.onGesture(); this.online.say({ t: 'ready', on: !this.ready }); return true;
      case 'secs': this.online.say({ t: 'secs', secs: +data.secs }); return true;
      case 'share': this.share(); return true;
      case 'cancel': clearInterval(this.timer); this.online.say({ t: 'cancel' }); this.menu.show('main'); return true;
      case 'exit': if (this.room?.cup?.run && !this.room.cup.over) { this.menu.show('quitcup'); return true; } // rời lúc đang đấu là bị xử thua, nên hỏi lại
        this.act('exitcup'); return true;
      case 'exitcup': this.online.say({ t: 'exit' }); this.setRoom(null); this.menu.show('main'); return true;
      case 'backroom': this.onLeave(); if (this.room) this.showRoom(); else this.back('Phòng đã đóng'); return true;
      case 'top': this.showTop(); return true;
      case 'foe': this.openPerson({ at: 'foe', name: this.foe }); return true;
      case 'seat': this.openPerson({ at: 'seat', i: +data.i, name: this.room.players[data.i].name }); return true;
      case 'rank': { const { name, key } = this.rows[data.i]; this.openPerson({ at: 'top', name, key }); return true; }
      case 'unperson': this.menu.show(['room', 'cup'].includes(this.from) && !this.room ? 'main' : this.from); return true;
      case 'report': case 'block': this.tell({ ...this.who, t: act, why: data.why }); return true;
      case 'blocked': this.$('blocked').replaceChildren(); this.menu.show('blocked'); this.tell({ t: 'blocks' }); return true;
      case 'unblock': this.tell({ t: 'unblock', key: +data.key }); return true;
      case 'forgotten': this.tell({ t: 'forget' }); return true;
      case 'stay': this.menu.show(null); return true;
      case 'leave': { const inRoom = this.cur?.room && this.room; this.online.say({ t: 'leave' }); this.quit = this.cur?.id; this.end(); this.back(''); if (inRoom) this.showRoom(); return true; }
      default: return false;
    }
  }

  /** Gửi một việc không cần tên; chưa nối thì nối trước. */
  async tell(m) { try { if (!this.online.open) await this.online.hello(this.name); this.online.say(m); } catch { this.fail(OFFLINE); } }
  /** Trang báo cáo, chặn. @param {{at:'foe'|'seat'|'top', name:string, i?:number, key?:number}} who */
  openPerson(who) { this.who = who; this.from = this.menu.current; this.$('who').textContent = who.name; this.menu.show('person'); }
  /** Máy chủ đã xoá: máy này cũng quên, lần sau là người mới. */
  forgot(text = 'Đã xoá dữ liệu online', fresh = true) {
    for (const [k, v] of Object.entries({ name: '', unit: '', agreed: false, signed: '', token: fresh ? newToken() : settings.token })) setSetting(k, v);
    const { ws } = this.online; this.online.ws = null; ws?.close(); // nối lại từ đầu bằng mã mới
    this.online.token = settings.token; this.online.name = ''; this.known = false; this.me = null; this.foe = null; this.auth = {};
    this.setRoom(null); this.drawMe(); this.gate(); this.fail(text);
  }

  /** Về sảnh từ trong trận. */
  back(text) { this.onLeave(); this.menu.show('main'); this.fail(text); }
  fail(text) { const e = this.$('err'); e.textContent = text; clearTimeout(this.hush); if (text) this.hush = setTimeout(() => { e.textContent = ''; }, 3500); }
  end() { this.cur = null; this.online.stop(); }

  /** Kết thúc trận ở máy này: báo máy chủ. Gửi lại nếu rớt mạng đúng lúc đó. @param {number[]} [s] số hiệp thắng của CHUNG, HONG */
  report(win, s) { if (this.cur && this.cur.win === undefined) { Object.assign(this.cur, { win, s }); this.online.say({ t: 'result', match: this.cur.id, win, s }); } }

  message(m) {
    if (m.t === 'me') {
      this.me = m.name ? m : null; this.auth = m; this.known = !!m.name; this.drawMe(); this.drawLogin();
      if (m.via) setSetting('signed', m.via);
      if (this.menu.current === 'login' && (m.via || !m.logins.length)) this.menu.show('main'); // đã đăng nhập từ trước, hoặc máy chủ chưa mở đăng nhập
      if (m.badUnit) { setSetting('unit', ''); this.fail('Chữ trên áo này không dùng được'); }
      if (this.room && !m.room) { const here = ['room', 'cup', 'quitcup'].includes(this.menu.current); this.setRoom(null); if (here) { this.menu.show('main'); this.fail('Phòng đã đóng'); } }
      if (this.cur?.win !== undefined && !this.cur.rated) this.online.say({ t: 'result', match: this.cur.id, win: this.cur.win, s: this.cur.s });
    } else if (m.t === 'searching') { if (this.want === 'find') this.searching(); else this.online.say({ t: 'cancel' }); }
    else if (m.t === 'match') {
      clearInterval(this.timer);
      this.online.stop();
      this.cur = { ...m, room: !m.ranked };
      this.foe = m.bot ? null : m.names[m.side === 'chung' ? 'hong' : 'chung'].name;
      this.onMatch(m, m.bot ? null : this.online.play(m));
    } else if (m.t === 'room') {
      const old = this.room?.players, before = this.room && turn(this.room), fresh = old && m.players.find((p) => !old.some((o) => o.name === p.name)), asked = ['room', 'join', 'newcup'].includes(this.want);
      this.setRoom({ ...m, at: performance.now() });
      if (this.cur) return;
      if (asked) { this.want = null; this.showRoom(); } // chỉ mở màn phòng khi người chơi vừa bấm; đã lùi ra thì thôi
      else if (['room', 'cup'].includes(this.menu.current)) { if (this.menu.current === 'cup') this.showRoom(); }
      else if (fresh) this.fail(`${fresh.name} đã vào phòng`);
      else { const t = turn(m); if (t && !t.ready && (!before || (t.rival && !before.rival))) this.fail(t.rival ? 'Đối thủ đang chờ bạn trong giải' : 'Tới lượt bạn đấu trong giải'); }
    } else if (m.t === 'top') this.drawTop(m);
    else if (m.t === 'done') { if (this.menu.current === 'person') this.act('unperson'); this.fail(m.what === 'block' ? 'Đã chặn' : 'Đã gửi báo cáo, cảm ơn bạn'); }
    else if (m.t === 'blocks') this.drawBlocked(m.rows);
    else if (m.t === 'forgot') this.forgot();
    else if (m.t === 'login') location.href = m.url;
    else if (m.t === 'logged') {
      if (m.name) { setSetting('name', m.name); setSetting('agreed', true); }
      this.known = false; this.online.hello(this.name).catch(() => {}); // chào lại bằng người chơi của tài khoản này
      setSetting('signed', m.via); this.drawMe();
      if (!this.name) this.askName(); else if (this.menu.current === 'login') this.menu.show('main');
      this.fail(`Đã đăng nhập bằng ${VIA[m.via]}`);
    } else if (m.t === 'out') this.forgot('Đã đăng xuất', m.fresh);
    else if (m.t === 'error') this.fail(ERR[m.code] || 'Có lỗi, thử lại nhé');
    else if (m.t === 'check') { if (m.match === this.cur?.id) this.onCheck(); }
    else if (m.t === 'rated') {
      if (m.match === this.cur?.id) { this.cur.rated = m; this.onRated(m); }
      else if (m.match === this.quit && m.delta) this.fail(`${m.delta} điểm`);
      if (m.delta) this.online.hello(this.online.name).catch(() => {}); // cập nhật điểm, hạng ở sảnh
    }
  }
  playing() { if (this.cur) this.online.say({ t: 'playing', match: this.cur.id }); }

  closed(code) {
    const waiting = this.menu.current === 'search';
    clearInterval(this.timer);
    this.known = false;
    if (code === 4001) { const inRoom = ['room', 'cup', 'quitcup'].includes(this.menu.current); this.setRoom(null); if (this.cur || waiting || inRoom) { this.end(); this.onKicked(); this.menu.show('main'); this.fail('Game đang mở ở tab khác'); } return; }
    if (waiting) { this.menu.show('main'); this.fail(OFFLINE); }
    // đang đấu thì nối lại để còn báo kết quả; đang có phòng thì máy chủ giữ chỗ, nối lại là ngồi vào tiếp
    const again = () => { if ((this.cur || this.room) && !this.online.open) this.online.hello(this.online.name).catch(() => setTimeout(again, 1500)); };
    setTimeout(again, 500);
  }

  /** Thẻ người chơi: huy hiệu, tên, điểm. */
  card(p, side, cls = '') {
    const c = el('div', `card ${side} ${cls}`), pts = html('span', 'pts', icon('trophy'));
    pts.append(p.pts);
    c.append(badge(p.name), el('b', '', p.name), pts);
    return c;
  }
  drawMe() {
    const name = settings.name, chip = this.menu.screens.main.querySelector('.chip'), pts = html('span', 'pts', icon('trophy'));
    pts.append(this.me ? this.me.pts : '–');
    chip.replaceChildren(badge(name), el('b', '', name || 'Đặt tên'), ...(name ? [pts] : []));
  }
  searching() {
    this.$('self').replaceChildren(...this.card({ name: settings.name, pts: this.me?.pts ?? '' }, 'chung').childNodes);
    this.menu.show('search');
    clearInterval(this.timer);
    let s = 0;
    const tick = () => { this.$('clock').textContent = `0:${String(s++).padStart(2, '0')}`; };
    tick();
    this.timer = setInterval(tick, 1000);
  }

  /** Phòng đang giữ: nút Phòng ở sảnh hiện mã, bấm là quay lại. */
  setRoom(m) {
    this.room = m;
    const t = this.menu.screens.main.querySelector('[data-act="friend"]');
    t.classList.toggle('live', !!m);
    t.querySelector('b').textContent = m ? `${m.cup ? 'Giải' : 'Phòng'} ${m.code}` : 'Phòng';
    if (!m?.cup?.over) this.awarded = false;
    clearInterval(this.ticker);
    if (m?.cup) { drawCup(m); tickCup(m); this.ticker = setInterval(() => tickCup(m), 1000); } else if (m) this.drawRoom();
  }
  /** Mở phòng đang giữ. Giải vừa xong thì trao huy chương trước, một lần. */
  showRoom() {
    const { cup } = this.room;
    if (cup?.over && !this.awarded) { this.awarded = true; this.act('award'); } else if (this.menu.current !== 'cup') this.menu.show(cup ? 'cup' : 'room');
  }
  /** Mình đã bấm sẵn sàng chưa. */
  get ready() { const r = this.room; return !!r && (r.cup ? !!turn(r)?.ready : r.players[r.me].ready); }
  drawRoom() {
    const { code, players, me, secs } = this.room, mine = players[me];
    this.$('room').textContent = code;
    const seats = [0, 1].map((i) => {
      const p = players[i], side = i ? 'hong' : 'chung';
      if (!p) { const b = html('button', 'card empty ' + side, `<i class="badge">${icon('plus')}</i><b>Mời bạn</b>`); b.dataset.act = 'share'; return b; }
      const c = this.card(p, side, p.ready ? 'ready' : '');
      c.append(p.ready ? html('u', '', icon('check')) : el('u', '', p.away ? 'Đang vắng' : p.busy ? 'Đang đấu' : ''));
      if (i !== me) c.append(this.flag('seat', i, p.name));
      if (players.some((x) => x.wins)) c.append(el('em', 'wins', p.wins)); // tỉ số các trận trong phòng
      return c;
    });
    seats.splice(1, 0, el('em', 'vs', 'VS'));
    this.$('players').replaceChildren(...seats);
    for (const b of this.$('secs').children) { b.setAttribute('aria-pressed', +b.dataset.secs === secs); b.disabled = me !== 0; }
    const ready = this.menu.screens.room.querySelector('[data-act="ready"]');
    ready.textContent = mine.ready ? 'Huỷ' : 'Sẵn sàng';
    ready.disabled = players.length < 2 || players.some((p) => p.away || p.busy);
  }

  async share() {
    const url = `${location.origin}${location.pathname}?phong=${this.room.code}`, text = `Vào đấu Taekwondo với mình, mã phòng ${this.room.code}`;
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) return await navigator.share({ title: document.title, text, url });
      await navigator.clipboard.writeText(url);
      this.fail('Đã chép link mời');
    } catch (e) { if (e.name !== 'AbortError') this.fail(url); }
  }

  async showTop() {
    for (const k of ['podium', 'list', 'mine']) this.$(k).replaceChildren();
    this.menu.show('top');
    try { if (!this.online.open) await this.online.hello(this.name); this.online.say({ t: 'top' }); } catch { this.fail(OFFLINE); }
  }
  /** Nút lá cờ cạnh tên người khác: mở trang báo cáo, chặn. */
  flag(act, i, name) { const b = html('button', 'flagged', icon('flag')); Object.assign(b.dataset, { act, i }); b.setAttribute('aria-label', `Báo cáo hoặc chặn ${name}`); return b; }
  drawBlocked(rows) {
    this.$('blocked').replaceChildren(...rows.map((r) => { const e = el('li'), b = el('button', 'btn ghost', 'Bỏ chặn'); Object.assign(b.dataset, { act: 'unblock', key: r.key }); e.append(badge(r.name), el('b', '', r.name), b); return e; }), ...(rows.length ? [] : [el('p', 'note', 'Bạn chưa chặn ai')]));
  }
  drawTop({ rows, me }) {
    this.rows = rows;
    const pts = (n) => { const e = html('span', 'pts', icon('trophy')); e.append(n); return e; };
    const row = (n, r, cls = '') => { const e = el('li', cls); e.append(el('i', 'no', n), badge(r.name), el('b', '', r.name), pts(r.pts), ...(cls || !n ? [] : [this.flag('rank', n - 1, r.name)])); return e; };
    // bục: hạng 2 – 1 – 3
    this.$('podium').replaceChildren(...[1, 0, 2].map((i) => {
      const r = rows[i], e = el('div', `step p${i + 1}`);
      if (r) e.append(...(i ? [] : [html('i', 'crown', icon('crown'))]), badge(r.name), el('b', '', r.name), pts(r.pts), ...(me.rank === i + 1 ? [] : [this.flag('rank', i, r.name)]));
      e.append(el('u', '', i + 1));
      return e;
    }));
    this.$('list').replaceChildren(...rows.slice(3).map((r, i) => row(i + 4, r, me.rank === i + 4 ? 'me' : '')));
    this.$('mine').replaceChildren(...(settings.name ? [row(me.rank ?? '–', { name: settings.name, pts: me.pts }, 'me')] : []));
  }
}
