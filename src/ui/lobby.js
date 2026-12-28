/** Sảnh và các màn đấu online: tên, tìm trận, phòng riêng, bảng xếp hạng. Luật ghép và tính điểm nằm ở máy chủ. */
import { settings, setSetting, onSettings } from '../core/settings.js';
import { tr } from '../core/lang.js';
import { Online } from '../net/online.js';
import * as purse from '../core/purse.js';
import { sentUnit } from '../fighters/unit.js';
import { icon, badge, LOGO } from './icons.js';
import { el, btn, head, doc, TITLE } from './parts.js';
import { history, profile, rankIcon, tiers } from './ranks.js';
import { rankFor } from '../net/rank.js';
import { esc } from './hud.js';
import { drawCup, gapRule, podium, tickCup, turn } from './cup.js';

const html = (tag, cls, h) => { const e = el(tag, cls); e.innerHTML = h; return e; }; // chỉ dùng cho nội dung của game, không cho tên người chơi
const ERR = { noroom: tr('Không tìm thấy phòng'), full: tr('Phòng đã đủ người'), started: tr('Giải đã bắt đầu'), version: tr('Phòng ở bản khác: web chỉ đấu với web, app với app. Cùng là web thì tải lại trang nhé'), nobody: tr('Không tìm thấy người này nữa'), many: tr('Hôm nay bạn đã gửi quá nhiều'), login: tr('Chưa đăng nhập được'), busy: tr('Rời phòng rồi đăng nhập nhé'), code: tr('Hết hạn, đăng nhập lại nhé'), banned: tr('Tài khoản đã bị khoá'), playing: tr('Người này đang đấu, đợi xong trận nhé'), kicked: tr('Bạn đã bị xoá khỏi giải') };
const VIA = { google: 'Google', facebook: 'Facebook', apple: 'Apple' };
const OFFLINE = tr('Không có kết nối'), BANNED = tr('Tài khoản đã bị khoá. Cần hỏi lại: Cài đặt → Hỗ trợ');
const newToken = () => crypto.randomUUID?.() || [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
const why = (w, label) => `<button class="btn" data-act="report" data-why="${w}">${label}</button>`;

const VS = '<em class="vs">VS</em>';
const line = (act, ic, label, more = '') => `<button data-act="${act}" ${more}>${icon(ic)}<b>${label}</b></button>`;
/** [id, html, class] cho Menu. */
export const LOBBY_SCREENS = [
  ['login', `<div class="top">${TITLE}<button class="ico" data-act="lang" aria-label="${tr('Ngôn ngữ')}">${icon('globe')}</button></div><div class="enter"><div class="ways" id="on-ways"></div>${btn('guest', tr('Chơi khách'))}<p class="note">${tr('Vào chơi là đồng ý với')} ${doc('dieu-khoan', tr('Điều khoản'))} · ${doc('quyen-rieng-tu', tr('Quyền riêng tư'))}</p></div>`, 'home'],
  ['name', `<h2>${tr('Tên của bạn')}</h2><nav><input id="on-name" maxlength="16" autocomplete="off" autocapitalize="words" spellcheck="false" enterkeyhint="done" aria-label="${tr('Tên của bạn')}">${btn('named', tr('Xong'), 'gold')}</nav><p class="note">${tr('Bấm Xong là đồng ý với')} ${doc('dieu-khoan', tr('Điều khoản'))} · ${doc('quyen-rieng-tu', tr('Quyền riêng tư'))}</p>`],
  ['account', `${head(tr('Tài khoản'))}<div class="account"><section><div class="idcard" id="on-id"></div><div class="signin" id="on-login"></div></section><section class="rows">${line('top', 'trophy', tr('Hạng và trận gần đây'), 'data-tab="mine"')}${line('blocked', 'lock', tr('Người đã chặn'))}<div class="links">${doc('dieu-khoan', tr('Điều khoản'))}${doc('quyen-rieng-tu', tr('Quyền riêng tư'))}${doc('ho-tro', tr('Hỗ trợ'))}</div>${line('forget', 'cross', tr('Xoá dữ liệu online'), 'class="gone"')}</section></div>`, 'page'],
  ['search', `<h2>${tr('ĐANG TÌM ĐỐI THỦ')}</h2><div class="duel"><div class="card chung" id="on-self"></div>${VS}<div class="card hong seek"><i class="badge">?</i></div></div><p class="clock" id="on-clock"></p>${btn('cancel', tr('Huỷ'), 'ghost')}`],
  ['friend', `${head(tr('Chơi với bạn'))}<div class="choice"><button class="big" data-act="room">${icon('friends')}<b>${tr('Đấu tay đôi')}</b></button><button class="big" data-act="newcup">${icon('trophy')}<b>${tr('Tạo giải')}</b></button>
    <div class="big"><input id="on-code" class="code" maxlength="7" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="go" placeholder="${tr('Mã phòng')}" aria-label="${tr('Mã phòng')}">${btn('join', tr('Vào phòng'), 'primary')}</div></div>`, 'page'],
  ['room', `${head(`${tr('Phòng')} <span class="code" id="on-room"></span>`, btn('exit', tr('Rời phòng'), 'ghost'))}<div class="duel" id="on-players"></div>
    <div class="rule" id="on-gap"></div>
    <div class="bar2"><div class="seg" id="on-secs">${[[60, '1:00'], [90, '1:30'], [120, '2:00']].map(([v, l]) => `<button data-act="secs" data-secs="${v}">${l}</button>`).join('')}</div>${btn('ready', tr('Sẵn sàng'), 'gold')}</div>`, 'page'],
  ['top', `${head(tr('Xếp hạng'), `<div class="seg" id="on-tabs">${[['board', tr('Bảng xếp hạng')], ['mine', tr('Hạng của tôi')], ['tiers', tr('Các bậc')]].map(([t, l]) => `<button data-act="top" data-tab="${t}">${l}</button>`).join('')}</div>`)}<div class="record" id="on-page" data-allow-scroll></div><div class="ranks" id="on-board"><div class="podium" id="on-podium"></div><div class="list"><ol id="on-list" data-allow-scroll></ol><div id="on-mine"></div></div></div>`, 'page'],
  ['person', `${head('<span id="on-who"></span>', '', 'unperson')}<div class="person"><section id="on-about" hidden></section><div><h3>${tr('Báo cáo')}</h3>${why('name', tr('Tên phản cảm'))}${why('cheat', tr('Gian lận'))}${why('other', tr('Phá trận, lý do khác'))}</div><div><h3>${tr('Không muốn gặp lại')}</h3>${btn('block', tr('Chặn người này'), 'primary')}<p class="note">${tr('Hai bạn sẽ không bị ghép trận và không vào phòng của nhau được.')}</p></div></div>`, 'page'],
  ['blocked', `${head(tr('Người đã chặn'), '', 'account')}<div class="list blocked"><ol id="on-blocked" data-allow-scroll></ol></div>`, 'page'],
  ['forget', `<h2>${tr('XOÁ DỮ LIỆU ONLINE?')}</h2><p class="note">${tr('Tên, điểm, xu, đồ đã mua, danh sách chặn và liên kết đăng nhập sẽ mất hẳn, không lấy lại được. Giải đấu lưu trên máy này thì còn.')}</p><nav>${btn('account', tr('Giữ lại'), 'primary')}${btn('forgotten', tr('Xoá hẳn'), 'ghost')}</nav>`],
  ['leave', `<h2>${tr('Rời trận?')}</h2><p class="note">${tr('Bạn sẽ bị xử thua')}</p><nav>${btn('stay', tr('Đấu tiếp'), 'primary')}${btn('leave', tr('Rời trận'), 'ghost')}</nav>`],
];
const LOBBY = ['main', 'account', 'name', 'search', 'friend', 'room', 'top', 'cup'];

export class Lobby {
  /** @param {{menu:object, onMatch:(m:object)=>void, onRated:(m:object)=>void, onCheck:()=>void, onKicked:()=>void, onLeave:()=>void, onGesture:()=>void, onAward:(a:object)=>void}} d */
  constructor(d) {
    Object.assign(this, d);
    if (!settings.token) setSetting('token', newToken());
    this.online = new Online({ token: settings.token, look: () => settings.look, unit: sentUnit, wear: purse.wear, purse: () => { this.told = true; return purse.report(); }, onMessage: (m) => this.message(m), onClose: (c) => this.closed(c) });
    this.told = true; // đã báo ví, đang chờ máy chủ ghi; chưa chào xong cũng tính là đang chờ
    this.cur = null;  // trận đang đấu
    this.room = null; // tình trạng phòng
    this.men = false; // chủ giải đang mở danh sách để xoá người
    this.me = null;   // điểm, hạng của mình
    this.auth = {};   // đăng nhập được bằng gì, đang đăng nhập bằng gì
    this.known = false; // máy chủ đã biết tên của kết nối này chưa
    this.then = null; // việc đang chờ người chơi đặt tên xong
    this.foe = null;  // tên đối thủ vừa gặp, null nếu là máy
    this.want = null; // việc vừa bấm, đang chờ máy chủ; bấm quay lại thì thôi
    const err = el('div', 'alert'); err.id = 'on-err'; err.setAttribute('role', 'alert'); this.menu.root.append(err);
    const $ = (this.$ = (s) => document.getElementById('on-' + s));
    for (const [id, act] of [['name', 'named'], ['code', 'join']]) $(id).addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); this.menu.act(act); } });
    this.drawMe();
    let worn = settings.look + purse.wear() + sentUnit();
    onSettings((s) => { // đổi nhân vật, đổi đồ, đổi chữ trên áo: báo lại cho máy kia vẽ đúng; có xu, có món mới: báo sổ
      const now = s.look + purse.wear() + sentUnit(), changed = now !== worn;
      worn = now;
      if (changed && this.online.open) this.online.hello(this.online.name).catch(() => {}); else this.bill();
    });
    if (this.name) this.online.hello(this.name).catch(() => {}); // lấy điểm để hiện ở sảnh; không nối được thì khi bấm đấu sẽ báo
    document.addEventListener('visibilitychange', () => { if (!document.hidden && settings.name && this.known) this.online.wake(); });
    const back = location.hash.match(/^#login=(\d*)$/);
    if (back) { // vừa từ trang đăng nhập về
      history.replaceState(null, '', location.pathname);
      if (back[1]) this.tell({ t: 'code', code: back[1] }); else this.fail(ERR.login);
    }
    const code = new URLSearchParams(location.search).get('phong');
    if (!back && !code && !settings.signed) this.gate();
    if (code) { // mở từ link mời: vào thẳng phòng, khỏi tập
      setSetting('met', true);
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
    try { const me = await this.online.hello(this.name); if (me.name) return true; if (me.banned) { this.fail(BANNED); return false; } this.online.name = ''; this.askName(this.then); this.fail(tr('Tên này không dùng được')); return false; } catch { this.fail(OFFLINE); return false; }
  }
  askName(then = null) { this.then = then; this.named = this.menu.current === 'account'; // đổi tên từ trang Tài khoản thì xong về lại đó
    this.$('name').value = settings.name; this.menu.show('name'); this.$('name').focus();
    if (!this.online.open) this.online.hello(this.name).catch(() => {}); // hỏi máy chủ đăng nhập được bằng gì
  }
  /** Màn đăng nhập: hiện khi máy này chưa chọn đăng nhập hay chơi khách. */
  gate() { this.menu.show('login'); this.drawLogin(); if (!this.online.open) this.online.hello(this.name).catch(() => { this.$('ways').innerHTML = `<p class="note">${OFFLINE}</p>`; }); }
  drawLogin() {
    const { via, logins } = this.auth, ways = logins?.filter((v) => VIA[v]);
    this.$('ways').innerHTML = ways ? ways.map((v) => `<button class="btn ${v}" data-act="login" data-via="${v}">${LOGO[v]}${tr('Đăng nhập bằng %s', VIA[v])}</button>`).join('') : `<p class="note">${tr('Đang kết nối…')}</p>`;
    this.$('login').innerHTML = via ? `<p>${LOGO[via] || ''}${tr('Đã đăng nhập bằng %s', VIA[via])}</p>${btn('logout', tr('Đăng xuất'), 'ghost')}` : `<p>${tr('Đang chơi khách. Đổi máy hay xoá trình duyệt là mất điểm và xu.')}</p>${ways?.length ? btn('signin', tr('Đăng nhập'), 'primary') : ''}`;
    this.drawId();
  }

  /** @returns {boolean} nút này có thuộc phần online không */
  act(act, data = {}) {
    // việc cần tên: chưa có tên thì hỏi trước rồi làm tiếp
    const go = async (m) => { this.onGesture(); if (!this.name) return this.askName(act); this.want = act; if (this.busy) return; this.busy = true; this.fail(''); this.then = act; try { if (await this.enter() && this.want === act) this.online.say(m); } finally { this.busy = false; } };
    if (act !== 'secs' && act !== 'share') this.want = null;
    switch (act) {
      case 'main': if (this.ready) this.online.say({ t: 'ready', on: false }); return false; // về sảnh, phòng vẫn giữ
      case 'friend': if (!this.room) return false; this.showRoom(); return true;
      case 'account': this.menu.show('account'); this.drawLogin(); if (!this.online.open) this.online.hello(this.name).catch(() => {}); return true; // hỏi máy chủ đăng nhập được bằng gì
      case 'name': this.askName(); return true;
      case 'named': {
        const name = this.$('name').value.trim();
        if ([...name].length < 2) { this.fail(tr('Tên cần ít nhất 2 ký tự')); this.$('name').focus(); return true; }
        setSetting('name', name); setSetting('agreed', true); this.known = false; this.drawMe(); this.drawId();
        const then = this.then; this.then = null;
        this.menu.show(['join', 'room', 'newcup'].includes(then) ? 'friend' : then || !this.named ? 'main' : 'account'); this.named = false;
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
      case 'gap': this.online.say({ t: 'gap', gap: +data.gap }); return true;
      case 'men': this.men = !this.men; this.setRoom(this.room); return true;
      case 'kick': { const { name } = this.room.players[data.i]; this.out = { i: +data.i, name }; document.getElementById('cup-who').textContent = tr('Xoá %s khỏi giải?', name); document.getElementById('cup-fate').textContent = this.room.cup.run ? tr('Người bị xoá thua các trận còn lại') : tr('Có mã phòng thì vẫn vào lại được'); this.menu.show('kick'); return true; }
      case 'kicked': this.online.say({ t: 'kick', ...this.out }); if (!this.room) return true; this.men = false; this.setRoom(this.room); this.showRoom(); return true;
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
      case 'backroom': this.onLeave(); if (this.room) this.showRoom(); else this.back(tr('Phòng đã đóng')); return true;
      case 'top': this.showTop(data.tab); return true;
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
  openPerson(who) { this.who = who; this.from = this.menu.current; this.$('who').textContent = who.name; this.$('about').hidden = true; this.menu.show('person'); if (who.at === 'top') this.tell({ t: 'profile', key: who.key }); }
  drawProfile({ key, p, games }) {
    if (key === undefined) { if (this.tab === 'mine') this.$('page').innerHTML = profile(p) + history(games, esc); } else if (key === this.who?.key) { this.$('about').innerHTML = profile(p); this.$('about').hidden = false; }
  }
  /** Máy chủ đã xoá: máy này cũng quên, lần sau là người mới. */
  forgot(text = tr('Đã xoá dữ liệu online'), fresh = true) {
    for (const [k, v] of Object.entries({ name: '', unit: '', unitOn: true, agreed: false, signed: '', token: fresh ? newToken() : settings.token })) setSetting(k, v);
    purse.forget(fresh);
    const { ws } = this.online; this.online.ws = null; ws?.close(); // nối lại từ đầu bằng mã mới
    this.online.token = settings.token; this.online.name = ''; this.known = false; this.me = null; this.foe = null; this.auth = {};
    this.told = true; this.setRoom(null); this.drawMe(); this.gate(); this.fail(text);
  }

  /** Về sảnh từ trong trận. */
  back(text) { this.onLeave(); this.menu.show('main'); this.fail(text); }
  fail(text) { const e = this.$('err'); e.textContent = text; clearTimeout(this.hush); if (text) this.hush = setTimeout(() => { e.textContent = ''; }, 3500); }
  end() { this.cur = null; this.online.stop(); }

  /** Kết thúc trận ở máy này: báo máy chủ. Gửi lại nếu rớt mạng đúng lúc đó. @param {number[]} [s] số hiệp thắng của CHUNG, HONG */
  report(win, s) { if (this.cur && this.cur.win === undefined) { Object.assign(this.cur, { win, s }); this.online.say({ t: 'result', match: this.cur.id, win, s }); } }

  message(m) {
    if (m.t === 'me') {
      this.stats();
      this.me = m.name ? m : null; this.auth = m; this.known = !!m.name; this.drawMe(); this.drawLogin();
      if (m.via) setSetting('signed', m.via);
      if (this.menu.current === 'login' && (m.via || !m.logins.length)) this.menu.show('main'); // đã đăng nhập từ trước, hoặc máy chủ chưa mở đăng nhập
      if (m.badUnit) { setSetting('unit', ''); this.fail(tr('Chữ trên áo này không dùng được')); }
      if (this.room && !m.room) { const here = ['room', 'cup', 'quitcup', 'kick'].includes(this.menu.current); this.setRoom(null); if (here) { this.menu.show('main'); this.fail(tr('Phòng đã đóng')); } }
      if (this.cur?.win !== undefined && !this.cur.rated) this.online.say({ t: 'result', match: this.cur.id, win: this.cur.win, s: this.cur.s });
      else if (this.cur) this.online.relink();
    } else if (m.t === 'purse') { this.told = false; purse.synced(m); this.bill(); }
    else if (m.t === 'searching') { if (this.want === 'find') this.searching(); else this.online.say({ t: 'cancel' }); }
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
      else if (fresh) this.fail(tr('%s đã vào phòng', fresh.name));
      else { const t = turn(m); if (t && !t.ready && (!before || (t.rival && !before.rival))) this.fail(t.rival ? tr('Đối thủ đang chờ bạn trong giải') : tr('Tới lượt bạn đấu trong giải')); }
    } else if (m.t === 'top') this.drawTop(m);
    else if (m.t === 'profile') this.drawProfile(m);
    else if (m.t === 'done') { if (this.menu.current === 'person') this.act('unperson'); this.fail(m.what === 'block' ? tr('Đã chặn') : tr('Đã gửi báo cáo, cảm ơn bạn')); }
    else if (m.t === 'blocks') this.drawBlocked(m.rows);
    else if (m.t === 'forgot') this.forgot();
    else if (m.t === 'login') location.href = m.url;
    else if (m.t === 'logged') {
      if (m.name) { setSetting('name', m.name); setSetting('agreed', true); setSetting('met', true); }
      this.known = false; this.online.hello(this.name).catch(() => {}); // chào lại bằng người chơi của tài khoản này
      setSetting('signed', m.via); this.drawMe();
      if (!this.name) this.askName(); else if (this.menu.current === 'login') this.menu.show('main');
      this.fail(tr('Đã đăng nhập bằng %s', VIA[m.via]));
    } else if (m.t === 'out') this.forgot(tr('Đã đăng xuất'), m.fresh);
    else if (m.t === 'error') this.fail(m.code === 'wait' ? tr('Bạn vừa bỏ trận nhiều lần, chờ %s nữa nhé', `${Math.floor(m.secs / 60)}:${String(m.secs % 60).padStart(2, '0')}`) : ERR[m.code] || tr('Có lỗi, thử lại nhé'));
    else if (m.t === 'check') {
      if (m.match === this.cur?.id) this.onCheck();
      else if (m.m && !this.cur && this.onRejoin()) { // vừa mở lại game mà trận cũ còn: dựng lại trận rồi đấu tiếp
        this.cur = { ...m.m, room: !m.m.ranked };
        this.foe = m.m.names[m.m.side === 'chung' ? 'hong' : 'chung'].name;
        this.playing();
        this.onMatch(m.m, this.online.play(m.m), true);
        this.online.relink();
      }
    }
    else if (m.t === 'rated') {
      if (m.match === this.cur?.id) { this.cur.rated = m; this.onRated(m); }
      else if (m.delta && (m.match === this.quit || !this.cur)) this.fail(tr('%d điểm', m.delta));
      if (m.delta) this.online.hello(this.online.name).catch(() => {}); // cập nhật điểm, hạng ở sảnh
    }
  }
  /** Báo việc mới của ví, mỗi lần một lượt. */
  bill() { if (this.told || !this.online.open || !settings.ops.length) return; this.told = true; this.online.say({ t: 'purse', ...purse.report() }); }
  /** Số liệu mạng; đang rớt mạng thì để dành, nối lại được mới gửi: máy hay rớt mới là máy cần xem. */
  stats(m = this.unsent) { this.unsent = null; if (!m) return; if (this.online.open) this.online.say(m); else this.unsent = m; }
  playing() { if (this.cur) this.online.say({ t: 'playing', match: this.cur.id }); }

  closed(code) {
    const waiting = this.menu.current === 'search';
    clearInterval(this.timer);
    this.known = false; this.told = true;
    const { net } = this.online;
    if (net) { net.meter.d.re++; net.meter.note('offline'); }
    if (code === 4001) { const inRoom = ['room', 'cup', 'quitcup', 'kick'].includes(this.menu.current); this.setRoom(null); if (this.cur || waiting || inRoom) { this.end(); this.onKicked(); this.menu.show('main'); this.fail(tr('Game đang mở ở tab khác')); } return; }
    if (waiting) { this.menu.show('main'); this.fail(OFFLINE); }
    // đang đấu thì nối lại để còn báo kết quả; đang có phòng thì máy chủ giữ chỗ, nối lại là ngồi vào tiếp
    const again = () => { if ((this.cur || this.room) && !this.online.open) this.online.hello(this.online.name).catch(() => setTimeout(again, 1500)); };
    setTimeout(again, 500);
  }

  /** Thẻ người chơi: huy hiệu, tên, điểm. */
  card(p, side, cls = '') {
    const c = el('div', `card ${side} ${cls}`), known = typeof p.pts === 'number', pts = html('span', 'pts', known ? rankIcon(p.pts) : icon('trophy'));
    pts.append(known ? `${rankFor(p.pts).name} · ${p.pts}` : p.pts);
    c.append(badge(p.name), el('b', '', p.name), pts);
    return c;
  }
  drawMe() {
    const name = settings.name, chip = this.menu.screens.main.querySelector('.chip'), pts = html('span', 'pts', rankIcon(this.me?.pts) || icon('trophy'));
    pts.append(this.me ? this.me.pts : '–');
    chip.replaceChildren(badge(name), el('b', '', name || tr('Đặt tên')), ...(name ? [pts] : []));
  }
  /** Thẻ của mình ở trang Tài khoản: huy hiệu, tên, hạng. */
  drawId() {
    const pts = this.me?.pts, name = el('h3', '', settings.name || tr('Chưa đặt tên')), edit = html('button', 'ico', icon('pen'));
    edit.dataset.act = 'name'; edit.setAttribute('aria-label', tr('Đổi tên'));
    const who = el('div'); who.append(name, html('p', '', pts === undefined ? tr('Chưa có hạng') : `${rankIcon(pts)} ${rankFor(pts).name} · ${tr('%d điểm', pts)}${this.me.rank ? ` · ${tr('Hạng %d', this.me.rank)}` : ''}`));
    this.$('id').replaceChildren(badge(settings.name), who, edit);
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
    t.querySelector('b').textContent = m ? tr(m.cup ? 'Giải %s' : 'Phòng %s', m.code) : tr('Phòng');
    if (!m?.cup?.over) this.awarded = false;
    clearInterval(this.ticker);
    if (!m?.cup?.run) this.men = false;
    if (m?.cup) { drawCup(m, this.men); tickCup(m); this.ticker = setInterval(() => tickCup(m), 1000); } else if (m) this.drawRoom();
  }
  /** Mở phòng đang giữ. Giải vừa xong thì trao huy chương trước, một lần. */
  showRoom() {
    const { cup } = this.room;
    if (cup?.over && !this.awarded) { this.awarded = true; this.act('award'); } else if (this.menu.current !== 'cup') this.menu.show(cup ? 'cup' : 'room');
  }
  /** Mình đã bấm sẵn sàng chưa. */
  get ready() { const r = this.room; return !!r && (r.cup ? !!turn(r)?.ready : r.players[r.me].ready); }
  drawRoom() {
    const { code, players, me, secs, gap } = this.room, mine = players[me];
    this.$('room').textContent = code;
    const seats = [0, 1].map((i) => {
      const p = players[i], side = i ? 'hong' : 'chung';
      if (!p) { const b = html('button', 'card empty ' + side, `<i class="badge">${icon('plus')}</i><b>${tr('Mời bạn')}</b>`); b.dataset.act = 'share'; return b; }
      const c = this.card(p, side, p.ready ? 'ready' : '');
      c.append(p.ready ? html('u', '', icon('check')) : el('u', '', p.away ? tr('Đang vắng') : p.busy ? tr('Đang đấu') : ''));
      if (i !== me) c.append(this.flag('seat', i, p.name));
      if (players.some((x) => x.wins)) c.append(el('em', 'wins', p.wins)); // tỉ số các trận trong phòng
      return c;
    });
    seats.splice(1, 0, el('em', 'vs', 'VS'));
    this.$('players').replaceChildren(...seats);
    for (const b of this.$('secs').children) { b.setAttribute('aria-pressed', +b.dataset.secs === secs); b.disabled = me !== 0; }
    this.$('gap').innerHTML = gap === undefined ? '' : gapRule(gap, me !== 0); // máy chủ bản cũ chưa có
    const ready = this.menu.screens.room.querySelector('[data-act="ready"]');
    ready.textContent = mine.ready ? tr('Huỷ') : tr('Sẵn sàng');
    ready.disabled = players.length < 2 || players.some((p) => p.away || p.busy);
  }

  async share() {
    const url = `${location.origin}${location.pathname}?phong=${this.room.code}`, text = tr('Vào app Taekwondo Tournament đấu với mình, mã phòng %s', this.room.code);
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) return await navigator.share({ title: document.title, text, url });
      await navigator.clipboard.writeText(url);
      this.fail(tr('Đã chép link mời'));
    } catch (e) { if (e.name !== 'AbortError') this.fail(url); }
  }

  /** @param {'board'|'mine'|'tiers'} tab */
  async showTop(tab = 'board') {
    this.tab = tab;
    for (const b of this.$('tabs').children) b.setAttribute('aria-pressed', b.dataset.tab === tab);
    this.$('board').hidden = tab !== 'board'; this.$('page').hidden = tab === 'board';
    this.$('page').innerHTML = tab === 'tiers' ? tiers(this.me?.pts) : '';
    if (tab === 'board') for (const k of ['podium', 'list', 'mine']) this.$(k).replaceChildren();
    this.menu.show('top');
    if (tab === 'tiers') return;
    try { if (!this.online.open) await this.online.hello(this.name); this.online.say({ t: tab === 'mine' ? 'profile' : 'top' }); } catch { this.fail(OFFLINE); }
  }
  /** Nút lá cờ cạnh tên người khác: mở trang báo cáo, chặn. Trên bảng xếp hạng thì cả dòng là nút này, mở hồ sơ của người đó. */
  flag(act, i, name) { const b = html('button', 'flagged', icon('flag')); Object.assign(b.dataset, { act, i }); b.setAttribute('aria-label', act === 'rank' ? tr('Xem %s', name) : tr('Báo cáo hoặc chặn %s', name)); return b; }
  drawBlocked(rows) {
    this.$('blocked').replaceChildren(...rows.map((r) => { const e = el('li'), b = el('button', 'btn ghost', tr('Bỏ chặn')); Object.assign(b.dataset, { act: 'unblock', key: r.key }); e.append(badge(r.name), el('b', '', r.name), b); return e; }), ...(rows.length ? [] : [el('p', 'note', tr('Bạn chưa chặn ai'))]));
  }
  drawTop({ rows, me }) {
    this.rows = rows;
    const pts = (n) => { const e = html('span', 'pts', rankIcon(n)); e.append(n); return e; }, wl = (r) => (r.win + r.loss ? el('small', '', `${r.win}–${r.loss}`) : '');
    const row = (n, r, cls = '') => { const e = el('li', cls); e.append(el('i', 'no', n), badge(r.name), el('b', '', r.name), wl(r), pts(r.pts), ...(cls || !n ? [] : [this.flag('rank', n - 1, r.name)])); return e; };
    // bục: hạng 2 – 1 – 3
    this.$('podium').replaceChildren(...[1, 0, 2].map((i) => {
      const r = rows[i], e = el('div', `step p${i + 1}`);
      if (r) e.append(...(i ? [] : [html('i', 'crown', icon('crown'))]), badge(r.name), el('b', '', r.name), pts(r.pts), ...(me.rank === i + 1 ? [] : [this.flag('rank', i, r.name)]));
      e.append(el('u', '', i + 1));
      return e;
    }));
    this.$('list').replaceChildren(...rows.slice(3).map((r, i) => row(i + 4, r, me.rank === i + 4 ? 'me' : '')));
    this.$('mine').replaceChildren(...(settings.name ? [row(me.rank ?? '–', { ...me, name: settings.name }, 'me')] : []));
  }
}
