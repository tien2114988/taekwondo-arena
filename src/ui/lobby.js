/** Các màn đấu online: nhập tên, tìm trận, phòng riêng, bảng xếp hạng. Luật ghép và tính điểm nằm ở máy chủ. */
import { settings, setSetting } from '../core/settings.js';
import { Online } from '../net/online.js';

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const ERR = { noroom: 'Không có phòng này. Xem lại mã nhé.', full: 'Phòng đủ hai người rồi.', version: 'Hai máy đang chạy hai bản game khác nhau. Cả hai tải lại trang rồi thử lại.' };
const OFFLINE = 'Không nối được máy chủ. Kiểm tra mạng rồi thử lại, hoặc đấu với máy.';

const btn = (act, label, cls = '') => `<button class="btn ${cls}" data-act="${act}">${label}</button>`;
/** [id, html, class] cho Menu. */
export const LOBBY_SCREENS = [
  ['online', `<h2>Đấu online</h2><nav>
    <label class="field">Tên của bạn<input id="on-name" maxlength="16" autocomplete="off" autocapitalize="words" spellcheck="false" enterkeyhint="go" placeholder="2 tới 16 ký tự"></label>
    <p class="note" id="on-me"></p>${btn('find', 'Tìm đối thủ<small>Quá 5 giây chưa có ai thì đấu với máy cùng trình</small>', 'primary')}
    <div class="pair"><input id="on-code" class="code" maxlength="7" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="go" placeholder="Mã phòng" aria-label="Mã phòng">${btn('join', 'Vào phòng')}</div>
    <div class="pair">${btn('room', 'Tạo phòng')}${btn('top', 'Xếp hạng')}</div>
    <p class="note err" id="on-err" role="alert"></p>${btn('main', 'Quay lại', 'ghost')}</nav>`, 'home'],
  ['search', `<h2>Đang tìm đối thủ</h2><div class="count" id="on-count">5</div><p class="note">Hết giờ mà chưa có ai thì vào đấu với máy cùng trình.</p><nav>${btn('cancel', 'Huỷ', 'ghost')}</nav>`, 'home'],
  ['room', `<h2>Phòng <span class="code" id="on-room"></span></h2><nav><div id="on-players"></div><p class="note" id="on-wait"></p>
    <div class="seg" id="on-secs">${[[60, '60 giây'], [90, '90 giây'], [120, '2 phút']].map(([v, l]) => `<button data-act="secs" data-secs="${v}">${l}</button>`).join('')}</div>
    ${btn('ready', 'Sẵn sàng', 'primary')}<div class="pair">${btn('share', 'Mời bạn')}${btn('exit', 'Rời phòng', 'ghost')}</div></nav>`, 'home'],
  ['top', `<div class="panel" data-allow-scroll><h2>Bảng xếp hạng</h2><p class="note" id="on-mine"></p><table class="board"><thead><tr><th>Hạng</th><th>Tên</th><th>Điểm</th><th>Thắng – thua</th></tr></thead><tbody></tbody></table>${btn('online', 'Quay lại', 'ghost')}</div>`],
  ['leave', `<h2>Rời trận?</h2><p class="note" id="on-leave"></p><nav>${btn('stay', 'Đấu tiếp', 'primary')}${btn('leave', 'Rời trận', 'ghost')}</nav>`],
];
const LOBBY = ['online', 'search', 'room', 'top'];

export class Lobby {
  /** @param {{menu:object, onMatch:(m:object)=>void, onRated:(m:object)=>void, onCheck:()=>void, onKicked:()=>void, onLeave:()=>void, onGesture:()=>void}} d */
  constructor(d) {
    Object.assign(this, d);
    if (!settings.token) setSetting('token', crypto.randomUUID?.() || [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join(''));
    this.online = new Online({ token: settings.token, onMessage: (m) => this.message(m), onClose: (c) => this.closed(c) });
    this.cur = null;  // trận đang đấu
    this.room = null; // tình trạng phòng
    const $ = (this.$ = (s) => document.getElementById('on-' + s));
    $('name').value = settings.name;
    for (const [id, act] of [['name', 'find'], ['code', 'join']]) $(id).addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); this.menu.act(this.$('code').value.trim() ? 'join' : act); } }); // có mã phòng sẵn (mở từ link mời) thì vào phòng
    const code = new URLSearchParams(location.search).get('phong');
    if (code) { // mở từ link mời
      history.replaceState(null, '', location.pathname);
      $('code').value = code.slice(0, 7).toUpperCase();
      this.menu.show('online');
      if (settings.name) this.act('join'); else $('err').textContent = 'Nhập tên rồi bấm "Vào phòng".';
    }
  }

  /** Báo tên cho máy chủ; false = tên chưa hợp lệ hoặc không nối được (đã hiện lý do). */
  async enter() {
    const box = this.$('name'), name = box.value.trim();
    if ([...name].length < 2) { this.fail('Tên cần ít nhất 2 ký tự.'); box.focus(); return false; }
    if (name !== settings.name) setSetting('name', name);
    if (this.online.open && this.online.name === name) return true;
    try { const me = await this.online.hello(name); if (me.name) return true; this.online.name = ''; this.fail('Tên này không dùng được, thử tên khác.'); return false; } catch { this.fail(OFFLINE); return false; }
  }

  /** @returns {boolean} nút này có thuộc phần online không */
  act(act, data = {}) {
    const go = async (m) => { if (this.busy) return; this.busy = true; this.$('err').textContent = ''; try { if (await this.enter()) this.online.say(m); } finally { this.busy = false; } };
    switch (act) {
      case 'online': this.menu.show('online'); this.fail(''); if (settings.name) this.online.hello(settings.name).catch(() => this.fail(OFFLINE)); else this.$('name').focus(); return true;
      case 'find': this.onGesture(); if (!LOBBY.includes(this.menu.current)) { this.onLeave(); this.menu.show('online'); } go({ t: 'find' }); return true;
      case 'room': this.onGesture(); go({ t: 'room' }); return true;
      case 'join': this.onGesture(); if (this.$('code').value.trim()) go({ t: 'join', code: this.$('code').value }); else this.fail('Nhập mã phòng bạn bè gửi, hoặc bấm "Tạo phòng".'); return true;
      case 'ready': this.onGesture(); this.online.say({ t: 'ready', on: !this.room?.players[this.room.me].ready }); return true;
      case 'secs': this.online.say({ t: 'secs', secs: +data.secs }); return true;
      case 'share': this.share(); return true;
      case 'cancel': this.online.say({ t: 'cancel' }); this.menu.show('online'); return true;
      case 'exit': this.online.say({ t: 'exit' }); this.room = null; this.menu.show('online'); return true;
      case 'backroom': this.onLeave(); if (this.room) this.menu.show('room'); else this.back('Phòng đã đóng.'); return true;
      case 'top': this.showTop(); return true;
      case 'stay': this.menu.show(null); return true;
      case 'leave': this.online.say({ t: 'leave' }); if (this.cur?.room) this.online.say({ t: 'exit' }); this.room = null; this.quit = this.cur?.id; this.end(); this.back('Bạn đã rời trận.'); return true;
      default: return false;
    }
  }

  /** Về màn đấu online từ trong trận. */
  back(text) { this.onLeave(); this.menu.show('online'); this.fail(text); }
  fail(text) { this.$('err').textContent = text; }
  end() { this.cur = null; this.online.stop(); }

  /** Kết thúc trận ở máy này: báo máy chủ. Gửi lại nếu rớt mạng đúng lúc đó. */
  report(win) { if (this.cur && this.cur.win === undefined) { this.cur.win = win; this.online.say({ t: 'result', match: this.cur.id, win }); } }

  message(m) {
    if (m.t === 'me') {
      const { pts, rank, win, loss } = m;
      this.$('me').textContent = rank ? `${pts} điểm · hạng ${rank} · ${win} thắng ${loss} thua` : `${pts} điểm · chưa đấu trận nào`;
      if (this.cur?.win !== undefined && !this.cur.rated) this.online.say({ t: 'result', match: this.cur.id, win: this.cur.win });
    } else if (m.t === 'searching') {
      this.menu.show('search');
      clearInterval(this.timer);
      let left = m.wait;
      this.$('count').textContent = left;
      this.timer = setInterval(() => { this.$('count').textContent = Math.max(0, --left); if (left <= 0) clearInterval(this.timer); }, 1000);
    } else if (m.t === 'match') {
      clearInterval(this.timer);
      this.online.stop();
      this.cur = { ...m, room: this.room?.code };
      this.onMatch(m, m.bot ? null : this.online.play(m));
    } else if (m.t === 'room') {
      this.room = m;
      this.drawRoom();
      if (!this.cur && LOBBY.includes(this.menu.current)) this.menu.show('room');
    } else if (m.t === 'top') this.drawTop(m);
    else if (m.t === 'error') { this.fail(ERR[m.code] || 'Có lỗi, thử lại nhé.'); if (this.menu.current !== 'online') this.menu.show('online'); }
    else if (m.t === 'check') { if (m.match === this.cur?.id) this.onCheck(); }
    else if (m.t === 'rated') {
      if (m.match === this.cur?.id) { this.cur.rated = m; this.onRated(m); }
      else if (m.match === this.quit && m.delta) this.fail(`Bạn đã rời trận: ${m.delta} điểm, còn ${m.pts}.`);
      if (m.delta) this.online.hello(this.online.name).catch(() => {}); // cập nhật dòng điểm, hạng
    }
  }
  playing() { if (this.cur) this.online.say({ t: 'playing', match: this.cur.id }); }

  closed(code) {
    clearInterval(this.timer);
    this.room = null;
    if (code === 4001) { this.end(); this.onKicked(); this.menu.show('online'); this.fail('Game đang mở ở tab khác.'); return; }
    if (this.cur) { // đang đấu: nối lại để còn báo kết quả
      const again = () => { if (this.cur && !this.online.open) this.online.hello(this.online.name).catch(() => setTimeout(again, 1500)); };
      setTimeout(again, 500);
    } else if (['search', 'room'].includes(this.menu.current)) { this.menu.show('online'); this.fail(OFFLINE); }
  }

  drawRoom() {
    const { code, players, me, secs } = this.room, mine = players[me];
    this.$('room').textContent = code;
    this.$('players').replaceChildren(...[0, 1].map((i) => {
      const p = players[i], r = el('div', 'seat ' + (i ? 'hong' : 'chung') + (p?.ready ? ' ready' : ''));
      r.append(el('b', '', p ? p.name + (i === me ? ' (bạn)' : '') : 'Còn trống'), el('span', '', p ? (p.busy ? 'Đang đấu' : p.ready ? 'Sẵn sàng' : `${p.pts} điểm`) : ''), el('em', '', p ? p.wins : ''));
      return r;
    }));
    this.$('wait').textContent = players.length < 2 ? 'Gửi mã phòng hoặc link mời cho bạn bè.' : mine.ready ? 'Đang chờ người kia bấm "Sẵn sàng".' : 'Cả hai bấm "Sẵn sàng" là vào trận. Đấu trong phòng không tính điểm xếp hạng.';
    for (const b of this.$('secs').children) { b.setAttribute('aria-pressed', +b.dataset.secs === secs); b.disabled = me !== 0; }
    const ready = this.menu.screens.room.querySelector('[data-act="ready"]');
    ready.textContent = mine.ready ? 'Bỏ sẵn sàng' : 'Sẵn sàng';
    ready.disabled = players.length < 2;
  }

  async share() {
    const url = `${location.origin}${location.pathname}?phong=${this.room.code}`, text = `Vào đấu Taekwondo với mình, mã phòng ${this.room.code}`;
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) return await navigator.share({ title: document.title, text, url });
      await navigator.clipboard.writeText(url);
      this.$('wait').textContent = 'Đã chép link mời, dán gửi cho bạn bè.';
    } catch (e) { if (e.name !== 'AbortError') this.$('wait').textContent = `Link mời: ${url}`; }
  }

  async showTop() {
    const s = this.menu.screens.top;
    s.querySelector('tbody').replaceChildren();
    this.$('mine').textContent = 'Đang tải…';
    this.menu.show('top');
    try { if (!this.online.open) await this.online.hello(settings.name); this.online.say({ t: 'top' }); } catch { this.$('mine').textContent = OFFLINE; }
  }
  drawTop({ rows, me }) {
    this.$('mine').textContent = me.rank ? `Bạn hạng ${me.rank} với ${me.pts} điểm.` : 'Bạn chưa có hạng. Thắng một trận là có tên ở đây.';
    this.menu.screens.top.querySelector('tbody').replaceChildren(...rows.map((r, i) => {
      const tr = el('tr', me.rank === i + 1 && r.name === me.name ? 'me' : '');
      tr.append(...[i + 1, r.name, r.pts, `${r.win} – ${r.loss}`].map((x) => el('td', '', x)));
      return tr;
    }));
  }
}
