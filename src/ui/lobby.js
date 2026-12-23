/** Sảnh và các màn đấu online: tên, tìm trận, phòng riêng, bảng xếp hạng. Luật ghép và tính điểm nằm ở máy chủ. */
import { settings, setSetting } from '../core/settings.js';
import { Online } from '../net/online.js';
import { icon, badge } from './icons.js';

export const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const html = (tag, cls, h) => { const e = el(tag, cls); e.innerHTML = h; return e; }; // chỉ dùng cho nội dung của game, không cho tên người chơi
const ERR = { noroom: 'Không tìm thấy phòng', full: 'Phòng đã đủ người', version: 'Có bản mới, cả hai tải lại trang nhé' };
const OFFLINE = 'Không có kết nối';

export const btn = (act, label, cls = '') => `<button class="btn ${cls}" data-act="${act}">${label}</button>`;
export const head = (title, extra = '', back = 'main') => `<header><button class="ico" data-act="${back}" aria-label="Quay lại">${icon('back')}</button><h2>${title}</h2>${extra}</header>`;
const VS = '<em class="vs">VS</em>';
/** [id, html, class] cho Menu. */
export const LOBBY_SCREENS = [
  ['name', `<h2>Tên của bạn</h2><nav><input id="on-name" maxlength="16" autocomplete="off" autocapitalize="words" spellcheck="false" enterkeyhint="done" aria-label="Tên của bạn">${btn('named', 'Xong', 'gold')}</nav>`],
  ['search', `<h2>Đang tìm đối thủ</h2><div class="duel"><div class="card chung" id="on-self"></div>${VS}<div class="card hong seek"><i class="badge">?</i></div></div><p class="clock" id="on-clock"></p>${btn('cancel', 'Huỷ', 'ghost')}`],
  ['friend', `${head('Chơi với bạn')}<div class="choice"><button class="big" data-act="room">${icon('plus')}<b>Tạo phòng</b></button>
    <div class="big"><input id="on-code" class="code" maxlength="7" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="go" placeholder="Mã phòng" aria-label="Mã phòng">${btn('join', 'Vào phòng', 'primary')}</div></div>`, 'page'],
  ['room', `${head('Phòng <span class="code" id="on-room"></span>', btn('exit', 'Rời phòng', 'ghost'))}<div class="duel" id="on-players"></div>
    <div class="bar2"><div class="seg" id="on-secs">${[[60, '1:00'], [90, '1:30'], [120, '2:00']].map(([v, l]) => `<button data-act="secs" data-secs="${v}">${l}</button>`).join('')}</div>${btn('ready', 'Sẵn sàng', 'gold')}</div>`, 'page'],
  ['top', `${head('Bảng xếp hạng')}<div class="ranks"><div class="podium" id="on-podium"></div><div class="list"><ol id="on-list" data-allow-scroll></ol><div id="on-mine"></div></div></div>`, 'page'],
  ['leave', `<h2>Rời trận?</h2><p class="note">Bạn sẽ bị xử thua</p><nav>${btn('stay', 'Đấu tiếp', 'primary')}${btn('leave', 'Rời trận', 'ghost')}</nav>`],
];
const LOBBY = ['main', 'name', 'search', 'friend', 'room', 'top'];

export class Lobby {
  /** @param {{menu:object, onMatch:(m:object)=>void, onRated:(m:object)=>void, onCheck:()=>void, onKicked:()=>void, onLeave:()=>void, onGesture:()=>void}} d */
  constructor(d) {
    Object.assign(this, d);
    if (!settings.token) setSetting('token', crypto.randomUUID?.() || [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join(''));
    this.online = new Online({ token: settings.token, onMessage: (m) => this.message(m), onClose: (c) => this.closed(c) });
    this.cur = null;  // trận đang đấu
    this.room = null; // tình trạng phòng
    this.me = null;   // điểm, hạng của mình
    this.known = false; // máy chủ đã biết tên của kết nối này chưa
    this.then = null; // việc đang chờ người chơi đặt tên xong
    this.want = null; // việc vừa bấm, đang chờ máy chủ; bấm quay lại thì thôi
    const err = el('div', 'alert'); err.id = 'on-err'; err.setAttribute('role', 'alert'); this.menu.root.append(err);
    const $ = (this.$ = (s) => document.getElementById('on-' + s));
    for (const [id, act] of [['name', 'named'], ['code', 'join']]) $(id).addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); this.menu.act(act); } });
    this.drawMe();
    if (settings.name) this.online.hello(settings.name).catch(() => {}); // lấy điểm để hiện ở sảnh; không nối được thì khi bấm đấu sẽ báo
    document.addEventListener('visibilitychange', () => { if (!document.hidden && settings.name && this.known) this.online.wake(); });
    const code = new URLSearchParams(location.search).get('phong');
    if (code) { // mở từ link mời
      history.replaceState(null, '', location.pathname);
      $('code').value = code.slice(0, 7).toUpperCase();
      this.act('join');
    }
  }

  /** Nối máy chủ bằng tên đang dùng; false = không được (đã hiện lý do). */
  async enter() {
    if (this.online.open && this.known) return true;
    try { const me = await this.online.hello(settings.name); if (me.name) return true; this.online.name = ''; this.askName(this.then); this.fail('Tên này không dùng được'); return false; } catch { this.fail(OFFLINE); return false; }
  }
  askName(then = null) { this.then = then; this.$('name').value = settings.name; this.menu.show('name'); this.$('name').focus(); }

  /** @returns {boolean} nút này có thuộc phần online không */
  act(act, data = {}) {
    // việc cần tên: chưa có tên thì hỏi trước rồi làm tiếp
    const go = async (m) => { this.onGesture(); if (!settings.name) return this.askName(act); this.want = act; if (this.busy) return; this.busy = true; this.fail(''); this.then = act; try { if (await this.enter() && this.want === act) this.online.say(m); } finally { this.busy = false; } };
    if (act !== 'secs' && act !== 'share') this.want = null;
    switch (act) {
      case 'main': if (this.room?.players[this.room.me].ready) this.online.say({ t: 'ready', on: false }); return false; // về sảnh, phòng vẫn giữ
      case 'friend': if (!this.room) return false; this.menu.show('room'); return true;
      case 'name': this.askName(); return true;
      case 'named': {
        const name = this.$('name').value.trim();
        if ([...name].length < 2) { this.fail('Tên cần ít nhất 2 ký tự'); this.$('name').focus(); return true; }
        setSetting('name', name); this.known = false; this.drawMe();
        const then = this.then; this.then = null;
        this.menu.show(then === 'join' || then === 'room' ? 'friend' : 'main');
        if (then) this.act(then); else this.enter();
        return true;
      }
      case 'find': if (!LOBBY.includes(this.menu.current)) { this.onLeave(); this.menu.show('main'); } go({ t: 'find' }); return true;
      case 'room': go({ t: 'room' }); return true;
      case 'join': if (this.$('code').value.trim()) go({ t: 'join', code: this.$('code').value }); else this.$('code').focus(); return true;
      case 'ready': this.onGesture(); this.online.say({ t: 'ready', on: !this.room?.players[this.room.me].ready }); return true;
      case 'secs': this.online.say({ t: 'secs', secs: +data.secs }); return true;
      case 'share': this.share(); return true;
      case 'cancel': clearInterval(this.timer); this.online.say({ t: 'cancel' }); this.menu.show('main'); return true;
      case 'exit': this.online.say({ t: 'exit' }); this.setRoom(null); this.menu.show('main'); return true;
      case 'backroom': this.onLeave(); if (this.room) this.menu.show('room'); else this.back('Phòng đã đóng'); return true;
      case 'top': this.showTop(); return true;
      case 'stay': this.menu.show(null); return true;
      case 'leave': { const inRoom = this.cur?.room && this.room; this.online.say({ t: 'leave' }); this.quit = this.cur?.id; this.end(); this.back(''); if (inRoom) this.menu.show('room'); return true; }
      default: return false;
    }
  }

  /** Về sảnh từ trong trận. */
  back(text) { this.onLeave(); this.menu.show('main'); this.fail(text); }
  fail(text) { const e = this.$('err'); e.textContent = text; clearTimeout(this.hush); if (text) this.hush = setTimeout(() => { e.textContent = ''; }, 3500); }
  end() { this.cur = null; this.online.stop(); }

  /** Kết thúc trận ở máy này: báo máy chủ. Gửi lại nếu rớt mạng đúng lúc đó. */
  report(win) { if (this.cur && this.cur.win === undefined) { this.cur.win = win; this.online.say({ t: 'result', match: this.cur.id, win }); } }

  message(m) {
    if (m.t === 'me') {
      this.me = m; this.known = true; this.drawMe();
      if (this.room && !m.room) { const here = this.menu.current === 'room'; this.setRoom(null); if (here) { this.menu.show('main'); this.fail('Phòng đã đóng'); } }
      if (this.cur?.win !== undefined && !this.cur.rated) this.online.say({ t: 'result', match: this.cur.id, win: this.cur.win });
    } else if (m.t === 'searching') { if (this.want === 'find') this.searching(); else this.online.say({ t: 'cancel' }); }
    else if (m.t === 'match') {
      clearInterval(this.timer);
      this.online.stop();
      this.cur = { ...m, room: !m.ranked };
      this.onMatch(m, m.bot ? null : this.online.play(m));
    } else if (m.t === 'room') {
      const old = this.room?.players, mate = m.players[1 - m.me], asked = this.want === 'room' || this.want === 'join';
      this.setRoom(m);
      if (this.cur) return;
      if (asked) { this.want = null; this.menu.show('room'); } // chỉ mở màn phòng khi người chơi vừa bấm; đã lùi ra thì thôi
      else if (old?.length === 1 && mate && this.menu.current !== 'room') this.fail(`${mate.name} đã vào phòng`);
    } else if (m.t === 'top') this.drawTop(m);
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
    if (code === 4001) { const inRoom = this.menu.current === 'room'; this.setRoom(null); if (this.cur || waiting || inRoom) { this.end(); this.onKicked(); this.menu.show('main'); this.fail('Game đang mở ở tab khác'); } return; }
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
    t.querySelector('b').textContent = m ? `Phòng ${m.code}` : 'Phòng';
    if (m) this.drawRoom();
  }
  drawRoom() {
    const { code, players, me, secs } = this.room, mine = players[me];
    this.$('room').textContent = code;
    const seats = [0, 1].map((i) => {
      const p = players[i], side = i ? 'hong' : 'chung';
      if (!p) { const b = html('button', 'card empty ' + side, `<i class="badge">${icon('plus')}</i><b>Mời bạn</b>`); b.dataset.act = 'share'; return b; }
      const c = this.card(p, side, p.ready ? 'ready' : '');
      c.append(p.ready ? html('u', '', icon('check')) : el('u', '', p.away ? 'Đang vắng' : p.busy ? 'Đang đấu' : ''));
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
    try { if (!this.online.open) await this.online.hello(settings.name); this.online.say({ t: 'top' }); } catch { this.fail(OFFLINE); }
  }
  drawTop({ rows, me }) {
    const pts = (n) => { const e = html('span', 'pts', icon('trophy')); e.append(n); return e; };
    const row = (n, r, cls = '') => { const e = el('li', cls); e.append(el('i', 'no', n), badge(r.name), el('b', '', r.name), pts(r.pts)); return e; };
    // bục: hạng 2 – 1 – 3
    this.$('podium').replaceChildren(...[1, 0, 2].map((i) => {
      const r = rows[i], e = el('div', `step p${i + 1}`);
      if (r) e.append(...(i ? [] : [html('i', 'crown', icon('crown'))]), badge(r.name), el('b', '', r.name), pts(r.pts));
      e.append(el('u', '', i + 1));
      return e;
    }));
    this.$('list').replaceChildren(...rows.slice(3).map((r, i) => row(i + 4, r, me.rank === i + 4 ? 'me' : '')));
    this.$('mine').replaceChildren(...(settings.name ? [row(me.rank ?? '–', { name: settings.name, pts: me.pts }, 'me')] : []));
  }
}
