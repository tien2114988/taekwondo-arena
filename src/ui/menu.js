/** Menu. Chỉ phát sự kiện; main.js quyết định trận đấu. */
import { sfx } from '../audio/sfx.js';
import { roundsWon } from '../combat/scoring.js';
import { techRows } from './hud.js';
import { RULES } from '../combat/config.js';
import { LESSONS, FREE, BAG } from '../ai/training.js';
import { settings, setSetting, onSettings } from '../core/settings.js';
import { LIST, lang, setLang, tr } from '../core/lang.js';
import * as purse from '../core/purse.js';
import { ABROAD, BELTS, FACES, HITS, KITS, MATS } from '../fighters/looks.js';
import { shortName } from '../fighters/unit.js';
import { cleanUnit } from '../../server/rules.js';
import { isTouchDevice } from '../input/index.js';
import { SERVER } from '../net/online.js';
import { LOBBY_SCREENS } from './lobby.js';
import { btn, head, doc, TITLE } from './parts.js';
import { CAREER_SCREENS } from './career.js';
import { CUP_SCREENS } from './cup.js';
import { AWARD_SCREEN } from './award.js';
import { icon } from './icons.js';
import { ladder, rankIcon } from './ranks.js';
import { moved, rankFor } from '../net/rank.js';

const IPHONE = /iPhone/.test(navigator.userAgent) && !navigator.standalone;
const PICS = import.meta.glob('../assets/faces/*.webp', { query: '?url', import: 'default', eager: true }), pic = (id) => PICS[`../assets/faces/${id}.webp`];
const SHOTS = import.meta.glob('../assets/{guide,wear}/*.webp', { query: '?url', import: 'default', eager: true }), shot = (id) => SHOTS[`../assets/${id}.webp`];
const tile = (act, ic, label) => `<button class="tile" data-act="${act}">${icon(ic)}<b>${label}</b></button>`;
const seg = (key, opts) => `<div class="seg" data-set="${key}">${opts.map(([v, l]) => `<button data-v="${v}">${l}</button>`).join('')}</div>`;
const range = (id, min, max, unit) => `<input type="range" id="${id}" min="${min}" max="${max}" aria-label="${id}"><output data-out="${id}" data-unit="${unit}"></output>`;

/** Cần gạt nhỏ chỉ hướng kéo; `fast`: kéo nhanh. */
const lever = (dir = '', fast = false) => `<span class="lever ${dir} ${fast ? 'fast' : ''}"><i></i></span>`;
const card = (id, body) => `<div class="card2"><img src="${shot('guide/' + id)}" alt="">${body}</div>`;
const table = (rows) => `<dl class="keys2">${rows.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>`;
const kbd = (s) => s.split(' ').map((k) => `<kbd>${k}</kbd>`).join('');
/** Trang Cách chơi: xem hình là chính, chữ thật ít. App: help() trong ui/menu.gd. */
const HELP = {
  kick: () => [false, true].map((up) => `<div class="cards5"><div class="how">${lever(up ? 'up' : '')}<b>${tr(up ? 'Giữ cần LÊN\nrồi bấm' : 'Chỉ bấm').replace('\n', '<br>')}</b></div>${(up ? [['truoc_mat', 'TRƯỚC', 3], ['sau_mat', 'SAU', 3], ['che', 'CHẺ', 3], ['lai', 'LÁI', 6]] : [['truoc', 'TRƯỚC', 2], ['sau', 'SAU', 2], ['dap', 'ĐẠP', 2], ['tuyt', 'TUÝT', 4]])
    .map(([id, name, n]) => card(id, `<p><b class="pill ${id}">${tr(name)}</b> ${tr('%d điểm', n)}</p>`)).join('')}</div>`).join('') + `<p class="tip">${tr('Áp sát thì TRƯỚC thành đấm, SAU thành tạt.  Giữ TỚI rồi bấm SAU: xoay 360.')}</p>`,
  range: () => `<div class="cards3">${[['truoc', tr('Tầm gần'), tr('TRƯỚC\nhoặc đứng yên bấm ĐẠP, TUÝT'), tr('Lùi 1 nhịp là né được')], ['dap', tr('Tầm xa'), tr('SAU\nhoặc giữ TỚI rồi bấm ĐẠP, TUÝT'), tr('Lùi liền 2 nhịp, hoặc áp vào')], ['xoay', tr('Xa nhất'), tr('Giữ TỚI rồi bấm SAU:\nxoay 360'), tr('Lùi liền 2 nhịp, hoặc áp vào')]]
    .map(([id, a, b, c]) => card(id, `<h3>${a}</h3><p>${b.replace('\n', '<br>')}</p><small>${c}</small>`)).join('')}</div><p class="tip big2">${tr('Nút viền xanh: đối thủ đang vừa tầm đòn đó. Đá sai tầm thì dễ bị phản công!')}</p>`,
  move: () => `<div class="cards4">${[['di', lever('right'), tr('Giữ cần'), tr('Đi tới, đi lùi')], ['lao', lever('right', true), tr('Kéo nhanh TỚI'), tr('Lao vào sát')], ['ne', lever('left', true), tr('Kéo nhanh ra SAU'), tr('Lùi né đòn')], ['do', lever(), tr('Buông cần'), tr('Tự đỡ đòn')]]
    .map(([id, l, a, b]) => card(id, `${l}<h3>${a}</h3><small>${b}</small>`)).join('')}</div><p class="tip big2">${tr('Đối thủ đá hụt là lúc dễ ăn điểm nhất: né xong đá trả ngay!')}</p>`,
  score: () => `<div class="cards5 same">${[['dam', 1, tr('Đấm')], ['truoc', 2, tr('Đá bụng')], ['truoc_mat', 3, tr('Đá mặt')], ['tuyt', 4, tr('Xoay, vào bụng')], ['lai', 6, tr('Xoay, vào mặt')]].map(([id, n, l]) => card(id, `<b class="plus">+${n}</b><p>${l}</p>`)).join('')}</div>
    <div class="rules2">${[['good', tr('Thắng'), [tr('Thắng %d hiệp trước là thắng trận', RULES.roundsToWin), tr('Hơn %d điểm là thắng hiệp luôn', RULES.pointGap), tr('Bị đếm %d lần có thể thua knock-out', RULES.koFrom)]], ['bad', tr('Lỗi: đối thủ được 1 điểm'), [tr('%d giây không ra đòn', RULES.passiveLimit), tr('Ra khỏi vạch, ngã, lùi 3 nhịp liền'), tr('Đủ %d lỗi là thua hiệp', RULES.maxGamJeom)]]]
    .map(([c, h, l]) => `<div class="card2 ${c}"><h3>${h}</h3>${l.map((x) => `<p>${x}</p>`).join('')}</div>`).join('')}</div>`,
  keys: () => table([[kbd('A D ← →'), tr('Đi tới, đi lùi')], [tr('Chạm phím lùi'), tr('Lùi né đòn')], [tr('Chạm phím tới 2 lần'), tr('Lao vào sát')], [kbd('W ↑'), tr('Giữ lúc bấm đòn: đá lên mặt')], [kbd('1 2 3 4') + ' ' + kbd('J K L U'), tr('Trước, sau, đạp / chẻ, tuýt / lái')], [kbd('5 6 7'), tr('Đấm, đẩy, xoay 360')], [kbd('8 Space'), tr('Đỡ')], [kbd('Esc'), tr('Tạm dừng')]]),
  pad: () => table([['X, A, Y, B', tr('Trước, sau, đạp / chẻ, tuýt / lái')], ['LB, LT', tr('Đỡ')], ['RB, RT', tr('Đấm, đẩy')], [tr('Chạm cần lùi'), tr('Lùi né đòn')], [tr('Chạm cần tới 2 lần'), tr('Lao vào sát')], [tr('Bấm cần xuống'), tr('Xoay 360')]]),
};
/** Các ngăn của cửa hàng: tên ngăn, món, ghi chú. */
const SHOP = {
  look: [tr('Võ sĩ'), FACES, tr('Chọn võ sĩ nữ thì đối thủ cũng là nữ, như thi đấu thật.')], kit: [tr('Võ phục'), KITS, tr('Chỉ đổi hình, không làm đòn mạnh hơn.')], belt: [tr('Đai'), BELTS, tr('Chỉ đổi hình, không làm đòn mạnh hơn.')],
  mat: [tr('Sàn đấu'), MATS, tr('Dùng khi đấu máy, tập luyện và đấu online. Chỉ máy bạn thấy.')], hit: [tr('Hiệu ứng'), HITS, tr('Hiện khi bạn đá trúng. Chỉ máy bạn thấy.')],
};

export class Menu {
  /** @param {HTMLElement} root  @param {{onStart:(mode:object)=>void, onResume:()=>void, onMenu:()=>void, onFirst:()=>void, onAct:(act:string, data:object)=>boolean}} cb */
  constructor(root, cb) {
    this.cb = cb;
    this.mode = { type: 'ai', difficulty: 'normal' };
    const screen = (id, html, cls = '') => `<section class="screen ${cls} hidden" id="menu-${id}">${html}</section>`;
    root.insertAdjacentHTML('beforeend', [
      screen('main', `<div class="top">${SERVER ? `<button class="chip" data-act="account" aria-label="${tr('Tài khoản')}"></button>` : ''}${TITLE}<button class="ico purse" data-act="faces" data-tab="kit"></button><button class="ico me-face" data-act="me" aria-label="${tr('Nhân vật')}"><img alt=""></button><button class="ico" data-act="help" aria-label="${tr('Cách chơi')}">${icon('help')}</button><button class="ico" data-act="settings" aria-label="${tr('Cài đặt')}">${icon('gear')}</button></div>
        <div class="dock">${SERVER ? tile('top', 'trophy', tr('Xếp hạng')) + tile('friend', 'friends', tr('Phòng')) : ''}${tile('career', 'medal', tr('Giải đấu'))}${SERVER ? tile('diff', 'bot', tr('Đấu máy')) : ''}${tile('train', 'target', tr('Tập luyện'))}<button class="btn gold play" data-act="${SERVER ? 'find' : 'diff'}">${tr('ĐẤU')}</button></div>`, 'home'),
      screen('diff', `${head(tr('Đấu máy'))}<div class="choice">${[['easy', tr('Dễ')], ['normal', tr('Vừa')], ['hard', tr('Khó')]].map(([d, l]) => `<button class="big ${d}" data-diff="${d}"><i class="belt"></i><b>${l}</b></button>`).join('')}</div>`, 'page'),
      screen('me', '', 'page see'),
      screen('faces', '', 'page'),
      screen('train', `${head(tr('Tập luyện'))}<div class="lessons" data-allow-scroll>${LESSONS.map((l, i) => `<button class="btn" data-lesson="${i}"><b>${i + 1}</b><span>${l.title}</span><em></em></button>`).join('')}<button class="btn" data-lesson="${FREE}"><b>+</b><span>${BAG.title}</span><em></em></button></div>`, 'page'),
      screen('help', '', 'page'),
      screen('lang', `${head(tr('Ngôn ngữ'), '', 'unlang')}<div class="langs">${LIST.map(([name, l]) => `<button class="btn ${l === lang ? 'primary' : ''}" data-act="setlang" data-lang="${l}" lang="${l}">${name}</button>`).join('')}</div>`, 'page'),
      screen('settings', `${head(tr('Cài đặt'), `<button class="btn" data-act="lang">${icon('globe')} ${LIST.find((e) => e[1] === lang)[0]}</button>`)}<div class="panel" data-allow-scroll><div class="opts">
        <span>${tr('Âm lượng')}</span><div>${range('vol', 0, 100, '%')}</div>
        <span>${tr('Nhạc nền')}</span><div>${range('music', 0, 100, '%')}</div>
        <span>${tr('Mỗi hiệp')}</span>${seg('roundSeconds', [[60, tr('60 giây')], [90, tr('90 giây')], [120, tr('2 phút')]])}
        <span>${tr('Đồ hoạ')}</span>${seg('quality', [['auto', tr('Tự động')], ['low', tr('Thấp')], ['medium', tr('Vừa')], ['high', tr('Cao')]])}
        <span>${tr('Khung hình/giây')}</span>${seg('fps', [[30, '30'], [60, '60'], [120, tr('Tối đa')]])}
        <span>${tr('Điều khiển cảm ứng')}</span>${seg('touchMode', [['buttons', tr('Nút')], ['swipe', tr('Vuốt')]])}
        <span>${tr('Cỡ nút')}</span><div>${range('btnSize', 64, 92, 'px')}</div>
        <span>${tr('Độ rõ của nút')}</span><div>${range('btnOpacity', 20, 100, '%')}</div>
        <span>${tr('Cảnh truyện')}</span>${seg('story', [[true, tr('Bật')], [false, tr('Tắt')]])}
        <span>${tr('Rung máy')}</span>${seg('vibrate', [[true, tr('Bật')], [false, tr('Tắt')]])}${IPHONE ? `<span>${tr('Toàn màn hình')}</span><p>${tr('Safari: Chia sẻ → Thêm vào MH chính')}</p>` : ''}</div><h3>${tr('Về game')}</h3><div class="links">${doc('dieu-khoan', tr('Điều khoản'), 'btn ghost')}${doc('quyen-rieng-tu', tr('Quyền riêng tư'), 'btn ghost')}${doc('ho-tro', tr('Hỗ trợ'), 'btn ghost')}</div></div>`, 'page'),
      screen('pause', `<h2>${tr('Tạm dừng')}</h2><nav>${btn('resume', tr('TIẾP TỤC'), 'primary')}${btn('restart', tr('Đánh lại từ đầu'))}${btn('help', tr('Cách chơi'))}${btn('quit', tr('Về sảnh'), 'ghost')}</nav>`),
      screen('result', `<div class="res"><section><h2 id="res-title"></h2><p class="note" id="res-reason"></p><div class="final"><div><b class="chung"></b><small></small></div><div><b class="hong"></b><small></small></div></div><ol id="res-rounds"></ol><div class="res-gain"><div id="res-pts" hidden></div><p class="won" id="res-gold" hidden></p></div></section><div id="res-stats"></div></div><nav><button class="btn ghost foe" data-act="foe">${icon('flag')} ${tr('Báo cáo, chặn')}</button>${btn('quit', tr('Về sảnh'), 'ghost')}${btn('restart', tr('ĐẤU LẠI'), 'gold')}</nav>`, 'result'),
      ...[...LOBBY_SCREENS, ...CUP_SCREENS, AWARD_SCREEN].map((s) => screen(...s)), ...CAREER_SCREENS.map((s) => screen(...s)),
      screen('passed', `<h2 id="pas-title"></h2><p class="won" id="pas-note"></p><nav>${btn('next', tr('Bài tiếp theo'), 'primary')}${btn('restart', tr('Tập lại'))}${btn('quit', tr('Về sảnh'), 'ghost')}</nav>`, 'result win'),
    ].join(''));
    this.root = root;
    this.screens = Object.fromEntries([...root.querySelectorAll('.screen')].map((e) => [e.id.slice(5), e]));
    root.addEventListener('click', (e) => this.click(e));
    this.bindSettings();
  }

  show(name) {
    if (name === 'main' && !settings.met && (settings.signed || !SERVER)) return this.cb.onFirst(); // người mới: tập nhanh rồi vào trận thử
    if (this.current === 'me' && name !== 'me') { this.putUnit(); this.cb.onMe(false); }
    this.current = name;
    for (const k in this.screens) this.screens[k].classList.toggle('hidden', k !== name);
    if (name === 'train') this.root.querySelectorAll('[data-lesson]').forEach((b) => { b.querySelector('em').textContent = settings.lessons.includes(+b.dataset.lesson) ? tr('Đạt') : ''; });
    if (name) (this.screens[name].querySelector('.gold, .primary') || this.screens[name].querySelector('.btn:not([data-act="exit"])'))?.focus({ preventScroll: true });
  }
  start(mode) { this.mode = mode; this.show(null); this.cb.onStart(mode); }

  click(e) {
    const b = e.target.closest('button');
    if (!b || !b.closest('.screen')) return;
    sfx.click();
    const { act, diff, lesson } = b.dataset;
    if (diff) return this.start({ type: 'ai', difficulty: diff });
    if (lesson) return this.start({ type: 'train', lesson: +lesson });
    if (b.dataset.v !== undefined) {
      const key = b.parentElement.dataset.set;
      if (key === 'unitOn') this.putUnit();
      setSetting(key, JSON.parse(/^[\d]|^(true|false)$/.test(b.dataset.v) ? b.dataset.v : `"${b.dataset.v}"`));
      if (key === 'unitOn') { this.me(); this.look(settings.unitOn); }
      return this.syncSettings();
    }
    this.act(act, b.dataset);
  }
  act(act, data) {
    if (this.cb.onAct(act, data)) return;
    if (act === 'restart') return this.start(this.mode);
    if (act === 'next') return this.start({ type: 'train', lesson: this.mode.lesson + 1 });
    if (act === 'resume') { this.show(null); return this.cb.onResume(); }
    if (act === 'help') return this.help(data?.tab);
    if (act === 'unhelp') return this.show(this.paused ? 'pause' : 'main');
    if (act === 'first') return this.cb.onFirst();
    if (act === 'me') return this.me();
    if (act === 'turn') return this.cb.onTurn();
    if (act === 'faces') { if (this.current !== 'faces') this.home = this.current === 'me' ? 'me' : 'main'; return this.faces(data?.tab, data?.id); }
    if (act === 'buy') { if (purse.buy(data.tab, data.id)) sfx.fanfare(); return this.faces(data.tab); }
    if (act === 'lang') this.from = this.current;
    if (act === 'unlang') return this.show(this.from);
    if (act === 'setlang') return setLang(data.lang);
    if (act === 'quit') { setSetting('met', true); this.show('main'); return this.cb.onMenu(); }
    if (act) this.show(act);
  }

  help(tab = 'kick') {
    if (this.current !== 'help') this.paused = this.current === 'pause';
    const tabs = [['kick', tr('Ra đòn')], ['range', tr('Khoảng cách')], ['move', tr('Di chuyển')], ['score', tr('Điểm và luật')], !isTouchDevice() && ['keys', tr('Bàn phím')], [...(navigator.getGamepads?.() || [])].some(Boolean) && ['pad', tr('Tay cầm')]].filter(Boolean);
    this.screens.help.innerHTML = head(tr('Cách chơi'), `<div class="seg">${tabs.map(([id, l]) => `<button data-act="help" data-tab="${id}" aria-pressed="${id === tab}">${l}</button>`).join('')}</div>${this.paused ? '' : btn('first', tr('TẬP THỬ'), 'gold')}`, 'unhelp')
      + `<div class="guide" data-allow-scroll>${HELP[tab]()}</div>`;
    this.show('help');
  }

  /** Trang Nhân vật: bên phải là mình bằng hình 3D (main.js showMe), bên trái là mặt, đồ đang mặc và chữ trên áo. App: me() trong ui/menu.gd. */
  me() {
    const worn = (tab, id, src) => { const n = SHOP[tab][1][id][0]; return `<button data-act="faces" data-tab="${tab}"><img src="${src}" alt=""><small>${SHOP[tab][0]}</small><b>${tab === 'look' ? (lang !== 'vi' && ABROAD[id]) || n : tr(n)}</b></button>`; };
    this.screens.me.innerHTML = head(tr('Nhân vật'), `<button class="ico purse" data-act="faces" data-tab="kit"></button>`) + `<div class="mine"><div class="spin"><button class="ico" data-act="turn" aria-label="${tr('Xoay người')}">${icon('turn')}</button></div>
      <div class="worn">${worn('look', settings.look, pic(settings.look))}${worn('kit', purse.using('kit'), shot(`wear/kit_${purse.using('kit')}`))}${worn('belt', purse.using('belt'), shot(`wear/belt_${purse.using('belt')}`))}</div>
      <div class="onshirt"><h3>${tr('Chữ sau lưng áo')}</h3>${seg('unitOn', [[true, tr('Hiện')], [false, tr('Ẩn')]])}${settings.unitOn ? `<input id="me-unit" maxlength="10" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="done" aria-label="${tr('Chữ sau lưng áo')}"><p class="note">${tr('Đơn vị, câu lạc bộ hay tên nước. Để trống: tên rút gọn.')}</p>` : `<p class="note">${tr('Áo để trơn, đối thủ cũng không thấy chữ.')}</p>`}</div></div>`;
    const box = this.screens.me.querySelector('#me-unit');
    if (box) {
      box.value = settings.unit; box.placeholder = shortName(settings.name) || 'VIE';
      box.addEventListener('focus', () => this.look(true));
      box.addEventListener('change', () => this.putUnit());
      box.addEventListener('keydown', (e) => { if (e.key === 'Enter') box.blur(); });
    }
    this.drawPurse(); this.syncSettings();
    this.show('me');
    this.cb.onMe(true);
  }
  /** Quay lưng cho thấy chữ trên áo, hay quay mặt lại. */
  look(back) { this.cb.onTurn(null); if (back) this.cb.onTurn(); }
  putUnit() {
    const box = this.screens.me.querySelector('#me-unit'), unit = box && cleanUnit(box.value);
    if (!box || unit === settings.unit) return;
    setSetting('unit', unit); box.value = unit;
    if (this.current === 'me') this.cb.onMe(true);
  }

  /** Nhân vật và cửa hàng. @param {string} [id] món vừa bấm: có rồi thì mặc luôn, chưa có thì hiện giá */
  faces(tab = 'look', id = '') {
    const [, goods, note] = SHOP[tab], have = (x) => tab === 'look' || purse.owned(tab, x);
    if (id && have(id)) setSetting(tab, id);
    const seen = id && !have(id) ? id : '', now = tab === 'look' ? settings.look : purse.using(tab), shown = Object.entries(goods).filter(([x]) => have(x) || !purse.inPack(tab, x)), price = seen && purse.price(tab, seen), short = price - settings.gold;
    this.screens.faces.innerHTML = head(tr(tab === 'look' ? 'Võ sĩ' : 'Cửa hàng'), `<span class="purse"></span><div class="seg">${Object.entries(SHOP).map(([k, [l]]) => `<button data-act="faces" data-tab="${k}" aria-pressed="${k === tab}">${l}</button>`).join('')}</div>`, this.home)
      + `<div class="goods g-${tab}" style="--n: ${tab === 'look' ? 6 : shown.length}" data-allow-scroll>${shown.map(([x, [name]]) => {
        const title = tab === 'look' ? (lang !== 'vi' && ABROAD[x]) || name : tr(name), mine = have(x), cost = purse.price(tab, x);
        return `<button data-act="faces" data-tab="${tab}" data-id="${x}" class="${x === seen ? 'seen' : ''}" aria-pressed="${x === now}" ${mine ? '' : `aria-label="${tr('%s, giá %d xu', title, cost)}"`}><img src="${tab === 'look' ? pic(x) : shot(`wear/${tab}_${x}`)}" alt=""><b>${title}</b>${tab === 'look' ? '' : mine ? `<small>${x === now ? tr('Đang dùng') : tr('Đã có')}</small>` : `<small class="cost">${icon('coin')}${cost}</small>`}</button>`;
      }).join('')}</div>`
      + (!seen ? `<p class="note">${note}</p>` : short > 0 ? `<p class="tip">${tr('Còn thiếu %d xu. Thắng trận và thắng giải để nhận thêm.', short)}</p>` : `<button class="btn gold" data-act="buy" data-tab="${tab}" data-id="${seen}">${icon('coin')} ${tr('MUA · %d XU', price)}</button>`);
    this.drawPurse();
    this.show('faces');
    if (!seen || short > 0) this.screens.faces.querySelector(id ? `[data-id="${id}"]` : `[data-tab="${tab}"]`).focus({ preventScroll: true });
  }
  drawPurse() {
    for (const e of this.root.querySelectorAll('.purse')) e.innerHTML = `${icon('coin')}<b>${settings.gold}</b>`;
    for (const e of this.root.querySelectorAll('button.purse')) e.setAttribute('aria-label', tr('Cửa hàng, bạn có %d xu', settings.gold));
  }

  bindSettings() {
    let at = null; // trang Nhân vật: kéo ngang trên nửa có người thì người xoay theo
    this.screens.me.addEventListener('pointerdown', (e) => { at = e.target.closest('button, input, .worn, .onshirt') ? null : e.clientX; });
    addEventListener('pointermove', (e) => { if (at === null || this.current !== 'me') return; this.cb.onTurn((at - e.clientX) * 0.012); at = e.clientX; });
    for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { at = null; });
    onSettings(() => this.drawPurse());
    for (const id of ['vol', 'music', 'btnSize', 'btnOpacity']) {
      this.root.querySelector('#' + id).addEventListener('input', (e) => {
        if (id === 'vol') sfx.setVolume(e.target.value / 100); else setSetting(id, +e.target.value);
        this.syncSettings();
      });
    }
    this.syncSettings();
  }
  syncSettings() {
    const vals = { vol: Math.round(sfx.volume * 100), music: settings.music, btnSize: settings.btnSize, btnOpacity: settings.btnOpacity };
    for (const id in vals) { this.root.querySelector('#' + id).value = vals[id]; const o = this.root.querySelector(`[data-out="${id}"]`); o.textContent = vals[id] + o.dataset.unit; }
    this.root.querySelector('.me-face img').src = pic(settings.look);
    this.root.querySelectorAll('.seg button').forEach((b) => b.setAttribute('aria-pressed', String(settings[b.parentElement.dataset.set]) === b.dataset.v));
  }

  passed(i, gold = 0) {
    this.root.querySelector('#pas-title').textContent = tr('ĐẠT BÀI %d', i + 1);
    this.root.querySelector('#pas-note').textContent = LESSONS[i].title + (gold ? tr('  ·  +%d xu', gold) : '');
    const next = this.screens.passed.querySelector('.primary'), story = !!this.mode.story; // bài tập trong cốt truyện: xong thì về lại mùa giải
    [next.dataset.act, next.textContent] = story ? ['career', tr('TIẾP TỤC')] : ['next', tr('Bài tiếp theo')];
    this.show('passed'); next.hidden = !story && i + 1 >= LESSONS.length;
    for (const b of this.screens.passed.querySelectorAll('nav .btn:not(.primary)')) b.hidden = false;
  }

  /** Xong một buổi tập trước giải. */
  trained(title, note) {
    this.root.querySelector('#pas-title').textContent = title; this.root.querySelector('#pas-note').textContent = note;
    const [next, again, quit] = this.screens.passed.querySelectorAll('nav .btn');
    next.dataset.act = 'career'; next.textContent = tr('TIẾP TỤC'); next.hidden = false; again.hidden = quit.hidden = true;
    this.show('passed');
  }

  /** @param {{side:string, room:boolean, foe:string}|{career:boolean, side:string}|null} net trận online: mình là bên nào, có đang trong phòng không, tên đối thủ nếu là người; hoặc trận của giải đấu  @param {{chung:string, hong:string}} names */
  result(match, net = null, gold = 0, names = {}) {
    const t = roundsWon(match), g = (s) => match.rounds.reduce((n, x) => n + x.gamjeom[s], 0), r = this.screens.result, st = match.stats;
    this.outcome(match.winner === (net?.side || 'chung'), net);
    this.resultButtons(net);
    r.classList.remove('bare');
    r.querySelector('#res-reason').textContent = '';
    for (const s of ['chung', 'hong']) { const b = r.querySelector(`.final .${s}`); b.textContent = t[s]; b.nextSibling.textContent = names[s] || ''; }
    r.querySelector('#res-rounds').innerHTML = match.rounds.map((x) => `<li><span>${tr('Hiệp %d', x.index)}</span><b class="${x.winner}">${x.scores.chung} – ${x.scores.hong}</b><span>${x.reason}</span></li>`).join('');
    // cộng thông số các hiệp
    const sum = (s) => match.rounds.reduce((a, { tech: { [s]: k } }) => { a.attacks += k.attacks; a.hits += k.hits; for (const n in k.n) a.n[n] += k.n[n]; return a; }, { attacks: 0, hits: 0, n: { spin: 0, head: 0, body: 0, punch: 0 } });
    const line = (l, a, b) => `<div class="st"><b>${a}</b><span>${l}</span><b>${b}</b></div>`;
    r.querySelector('#res-stats').innerHTML = techRows({ chung: sum('chung'), hong: sum('hong') }, { chung: g('chung'), hong: g('hong') })
      + line(tr('Né đòn (hoàn hảo)'), ...['chung', 'hong'].map((s) => `${st[s].dodges} (${st[s].perfects})`)) + line(tr('Phản đòn'), st.chung.counters, st.hong.counters) + line(tr('Đỡ được'), st.chung.blocked, st.hong.blocked);
    this.gold(gold);
    this.show('result');
  }
  gold(n) { const p = this.screens.result.querySelector('#res-gold'); p.hidden = !n; p.textContent = tr('+%d xu', n); }

  /** Tiêu đề THẮNG / THUA. */
  outcome(win, net, title = win ? tr('Thắng') : tr('Thua')) {
    const r = this.screens.result;
    r.querySelector('#res-title').textContent = title;
    r.classList.toggle('win', !!win);
  }
  resultButtons(net) {
    const b = this.screens.result.querySelector('nav .gold');
    [b.dataset.act, b.textContent] = !net ? ['restart', tr('ĐẤU LẠI')] : net.trial ? ['bracket', tr('TIẾP TỤC')] : net.career ? ['bracket', tr('NHÁNH ĐẤU')] : net.room ? ['backroom', net.cup ? tr('Về giải') : tr('Về phòng')] : ['find', tr('Đấu tiếp')];
    this.screens.result.querySelector('.foe').hidden = !net?.foe;
    this.points(net && !net.room && !net.career ? '…' : '');
  }
  /** Điểm xếp hạng trên màn kết quả. @param {string|{delta:number, pts:number}} r chuỗi: '' = ẩn, '…' = đang chờ máy chủ */
  points(r) {
    const p = this.screens.result.querySelector('#res-pts'), m = r.delta && moved(r.pts - r.delta, r.pts);
    p.hidden = !r; p.classList.toggle('up', m > 0);
    p.innerHTML = r.delta === undefined ? r || '' : `${rankIcon(r.pts)}<span><b>${r.delta > 0 ? '+' : ''}${r.delta}</b>${m ? `<em class="${m > 0 ? 'up' : 'down'}">${m > 0 ? tr('LÊN HẠNG!') : tr('Xuống hạng')}</em> ` : ''}${rankFor(r.pts).name} · ${r.pts}${ladder(r.pts)}</span>`;
    if (m > 0) sfx.fanfare();
    if (r.gold) this.gold(r.gold);
  }
  /** Trận online dừng giữa chừng: không có bảng thống kê. */
  stopped(win, reason, net) {
    const r = this.screens.result;
    this.outcome(win, net, win === null ? tr('TRẬN BỊ HUỶ') : undefined);
    r.querySelector('#res-reason').textContent = reason;
    r.classList.add('bare');
    this.gold(0);
    this.resultButtons(net);
    this.show('result');
  }
}
