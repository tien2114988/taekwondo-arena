/** Menu tiếng Việt. Chỉ phát sự kiện; main.js quyết định trận đấu. */
import { sfx } from '../audio/sfx.js';
import { roundsWon } from '../combat/scoring.js';
import { techRows } from './hud.js';
import { MOVES, RULES } from '../combat/config.js';
import { LESSONS, FREE, BAG } from '../ai/training.js';
import { settings, setSetting } from '../core/settings.js';
import { FACES } from '../fighters/looks.js';
import { SERVER } from '../net/online.js';
import { LOBBY_SCREENS } from './lobby.js';
import { btn, head, doc } from './parts.js';
import { CAREER_SCREENS } from './career.js';
import { CUP_SCREENS } from './cup.js';
import { AWARD_SCREEN } from './award.js';
import { icon } from './icons.js';

const kbd = (s) => s.split(' ').map((k) => (k === '…' ? k : `<kbd>${k}</kbd>`)).join('');
const row = (...c) => `<tr>${c.map((x) => `<td>${x}</td>`).join('')}</tr>`;
const PICS = import.meta.glob('../assets/faces/*.webp', { query: '?url', import: 'default', eager: true }), pic = (id) => PICS[`../assets/faces/${id}.webp`];
const tile = (act, ic, label) => `<button class="tile" data-act="${act}">${icon(ic)}<b>${label}</b></button>`;
const seg = (key, opts) => `<div class="seg" data-set="${key}">${opts.map(([v, l]) => `<button data-v="${v}">${l}</button>`).join('')}</div>`;
const range = (id, min, max, unit) => `<input type="range" id="${id}" min="${min}" max="${max}" aria-label="${id}"><output data-out="${id}" data-unit="${unit}"></output>`;

export class Menu {
  /** @param {HTMLElement} root  @param {{onStart:(mode:object)=>void, onResume:()=>void, onMenu:()=>void, onAct:(act:string, data:object)=>boolean}} cb */
  constructor(root, cb) {
    this.cb = cb;
    this.mode = { type: 'ai', difficulty: 'normal' };
    const screen = (id, html, cls = '') => `<section class="screen ${cls} hidden" id="menu-${id}">${html}</section>`;
    root.insertAdjacentHTML('beforeend', [
      screen('main', `<div class="top">${SERVER ? '<button class="chip" data-act="name" aria-label="Đổi tên"></button>' : ''}<h1><span class="logo1">Taekwondo</span> <span class="logo2">Tournament</span></h1><button class="ico me-face" data-act="faces" aria-label="Chọn nhân vật"><img alt=""></button><button class="ico" data-act="help" aria-label="Hướng dẫn">${icon('help')}</button><button class="ico" data-act="settings" aria-label="Cài đặt">${icon('gear')}</button></div>
        <div class="dock">${SERVER ? tile('top', 'trophy', 'Xếp hạng') + tile('friend', 'friends', 'Phòng') : ''}${tile('career', 'medal', 'Giải đấu')}${SERVER ? tile('diff', 'bot', 'Đấu máy') : ''}${tile('train', 'target', 'Tập luyện')}<button class="btn gold play" data-act="${SERVER ? 'find' : 'diff'}">Đấu</button></div>`, 'home'),
      screen('diff', `${head('Đấu với máy')}<div class="choice">${[['easy', 'Dễ'], ['normal', 'Vừa'], ['hard', 'Khó']].map(([d, l]) => `<button class="big ${d}" data-diff="${d}"><i class="belt"></i><b>${l}</b></button>`).join('')}</div>`, 'page'),
      screen('faces', `${head('Chọn nhân vật')}<div class="seg faces" data-set="look" data-allow-scroll>${Object.entries(FACES).map(([id, [name]]) => `<button data-v="${id}"><img src="${pic(id)}" alt="" loading="lazy"><b>${name}</b></button>`).join('')}</div><p class="note">Chọn võ sĩ nữ thì đối thủ cũng là nữ, như thi đấu thật.</p>`, 'page'),
      screen('train', `${head('Tập luyện')}<div class="lessons" data-allow-scroll>${LESSONS.map((l, i) => `<button class="btn" data-lesson="${i}"><b>${i + 1}</b><span>${l.title}</span><em></em></button>`).join('')}<button class="btn" data-lesson="${FREE}"><b>+</b><span>${BAG.title}</span><em></em></button></div>`, 'page'),
      screen('help', `${head('Hướng dẫn')}<div class="panel" data-allow-scroll>
        <h3>Né và phản đòn</h3><p>Đối thủ đá bao nhiêu cú thì lùi bấy nhiêu nhịp. Lùi khi chân họ vừa vung ra: sớm quá sẽ bị đuổi kịp, muộn quá thì dính đòn. Đá hụt xong họ không đỡ được trong chốc lát, đó là lúc phản đòn.</p>
        <h3>Các đòn</h3><p>Chỉ có 4 nút, chữ trên nút đổi theo cần gạt và cự ly: thấy chữ gì thì bấm ra đòn đó. Giữ LÊN trong lúc bấm thì đá vào MẶT.</p>
        <table><tr><th>Nút</th><th>Bụng</th><th>Mặt (giữ LÊN)</th></tr>${[
          ['1', 'Vòng cầu chân trước', 'Vòng cầu chân trước'], ['2', 'Vòng cầu chân sau', 'Vòng cầu chân sau'], ['3', 'Đạp (gần: chân trước, xa: chân sau)', 'Chẻ (gần: chân trước, xa: chân sau)'], ['4', 'Tuýt: xoay người đạp gót vào bụng', 'Lái: xoay người móc gót vào mặt'],
          ['Giữ TỚI + 2', 'Xoay 360', 'Xoay 360 (gạt chéo lên)'], ['1 khi áp sát', 'Đấm bụng', 'Tạt mặt (luật cấm đấm mặt)'], ['2 khi áp sát', 'Tạt bụng', 'Tạt mặt']].map(([a, b, c]) => row(/^\d$/.test(a) ? kbd(a) : a, b, c)).join('')}</table>
        <p>Bấm 1, 2 nối nhịp là liên hoàn đổi chân, tối đa 3 cú; bấm dồn dập thì mất nhịp: không nối được, thu chân cũng chậm hơn. Đẩy xong bấm đá ngay thì cú đá nối luôn.</p>
        <h3>Tự động</h3><table>${row('Buông cần', 'Tự đỡ. Đỡ được một cú, cú nối ngay sau đó thì trúng')}</table>
        <h3>Di chuyển</h3><table>${row('Giữ cần tới / lùi', 'Đi từng bước') + row('Kéo trượt ra sau', 'Giật lùi 1 nhịp để né rồi phản công. Kéo 2 lần thì lùi 2 nhịp, nhịp thứ 3 là phạm lỗi') + row('Kéo trượt tới', 'Lao vào sát, đối thủ đang đá thì dư chân. Kéo lần nữa thì đẩy ra') + row('Giữ cần lên / xuống', 'Đi vòng quanh đối thủ') + row('Toàn màn hình trên iPhone', 'Safari: Chia sẻ → Thêm vào MH chính')}</table>
        <h3>Bàn phím</h3><table>${[['Di chuyển (chạm lùi = lùi 1 nhịp, chạm tới 2 lần = lao vào / đẩy ra)', 'A D ← →'], ['Đi vòng, nhắm mặt', 'W S ↑ ↓'], ['Ra đòn', '1 2 3 4'], ['Ra đòn, cách khác', 'J K L U'], ['Phím tắt: đấm, áp sát / đẩy, 360', '5 6 7'], ['Đỡ; bấm ngay sau khi ra đòn = giả đòn', '8 Space']].map(([a, b]) => row(a, kbd(b))).join('')}</table><p>Tạm dừng: ${kbd('Esc')}. Tay cầm cũng dùng được.</p>
        <h3>Điểm</h3><table>${row('Đấm bụng', '1') + row('Vòng cầu, đạp, tạt vào bụng', '2') + row('Vòng cầu, chẻ, tạt vào mặt', '3') + row('Tuýt, xoay 360 vào bụng', '4') + row('Lái, xoay 360 vào mặt', '6')}</table>
        <h3>Luật</h3><p>Thắng ${RULES.roundsToWin} hiệp trước là thắng trận. Điểm tính riêng từng hiệp. Chênh ${RULES.pointGap} điểm thì dừng hiệp ngay, riêng từ bán kết trở lên thì đấu hết giờ.</p>
        <p><b>Đúng cự ly mới có điểm.</b> Đá thân thì cả bàn chân phải nằm trên giáp, trước ngực hay sau lưng đều tính; xa quá là "Sượt", sát quá là "Dư chân", không có điểm. Đá mặt chỉ cần chạm là có điểm. Đứng dính sát thì chỉ đấm và tạt mặt mới ăn điểm.</p>
        <p>Chỉ cú đạp mới chặn được cú đá của đối thủ; đang tuýt, lái mà bị đạp trúng thì dễ ngã. Đối thủ vừa ra đòn mà bạn đang thủ thì đạp, tuýt, lái của bạn nhanh hơn và khó bị trúng hơn. Cú đẩy không có điểm.</p>
        <p><b>Luật ${RULES.passiveLimit} giây:</b> ai ${RULES.passiveLimit} giây không ra đòn thì bị phạt 1 gam-jeom, màn hình đếm ngược trước 3 giây. Cả hai đứng im ${RULES.stillWarn} giây thì trọng tài hô "Gong-gyeok" (tấn công), thêm ${RULES.stillLimit} giây nữa thì phạt người lùi, hoặc cả hai. Đẩy không tính là ra đòn.</p>
        <p>Các lỗi khác bị dừng trận và phạt gam-jeom: chân ra ngoài vạch; ngã (trừ khi vừa ăn điểm đòn xoay); lùi 3 nhịp liền, hoặc giữ lùi quá lâu mà không ra đòn; nhấc chân doạ ${RULES.feintLimit} lần; đẩy đối thủ ra vạch mà không đá theo; đẩy lúc đối thủ đang đá; đẩy liên tục không tách ra. Áp sát ${RULES.clinchTime} giây mà không ai đánh thì trọng tài tách hai người, không phạt.</p>
        <p>Mỗi gam-jeom cho đối thủ 1 điểm. Trong ${RULES.lastSeconds} giây cuối hiệp, lỗi ra vạch, ngã và né tránh cho đối thủ ${RULES.lastSecondsPoints} điểm. Đủ ${RULES.maxGamJeom} gam-jeom trong một hiệp thì thua hiệp đó.</p>
        <p>Hòa điểm thì xét lần lượt: điểm đòn xoay, điểm đá mặt, đá giáp, đấm, số lần trúng. </p>
        <p><b>Bị đếm và knock-out:</b> đòn nào trúng cũng có thể làm ngã, trọng tài dừng giờ và đếm tới 8. Đòn điểm càng cao càng dễ ngã; trúng nhiều cú cùng loại (từ cú thứ 7 với đá giáp, thứ 4 với đá mặt và đòn xoay; cú đạp thường thì rất hiếm) và càng về cuối trận càng dễ. Nghỉ giữa hiệp thì hồi một nửa. Bị đếm lần thứ ${RULES.koFrom} trong trận trở đi thì có thể bất tỉnh: thua knock-out luôn.</p>
        <p><b>Thể lực:</b> thanh nhỏ dưới tên. Mỗi cú đá tốn một ít, đòn xoay tốn gấp đôi. Đá nhanh, đá liên hoàn thoải mái; chỉ khi vung loạn xạ liên tục mà không trúng ai thì mới hụt hơi: dưới một phần ba là đá và đi chậm dần, đứng lại thở vài giây là hồi. Đá trúng thì tốn ít hơn.</p>
        <h3>Giải đấu</h3><p>Mỗi giải có hệ số G, vô địch được G × 10 điểm: ${kbd('G1')} Cúp Rồng Vàng, Cúp Đông Nam Á; ${kbd('G2')} Cúp Bạch Hổ; ${kbd('G4')} vô địch châu Á, Đại hội châu Á; ${kbd('G6')} Masters; ${kbd('G10')} Masters Final; ${kbd('G20')} Đại hội Thế giới. Điểm mùa trước còn một nửa, mùa trước nữa thì hết.</p><p>Vào tứ kết Đại hội toàn quốc thì lên đội tuyển dự Cúp Đông Nam Á, giải vô địch châu Á. Vào tứ kết châu Á thì dự Đại hội châu Á. Đại hội Thế giới lấy top 5 thế giới, nhất bảng Siêu Cúp và người qua vòng loại.</p>
        <p>Top 5 thế giới vào thẳng Đại hội Thế giới, còn lại đánh vòng loại châu lục. Ở Đại hội Thế giới, ai thua người vào chung kết thì được đấu vớt tranh huy chương đồng. Bỏ trận giữa chừng là thua.</p>
        <h3>Giải của nhóm bạn</h3><p>Phòng → Tạo giải, gửi mã cho bạn bè: 3–16 người đánh loại trực tiếp, hoặc 3–8 người đánh vòng tròn (thắng 3 điểm, bằng điểm thì xét đối đầu rồi hiệu số hiệp). Ô trên của cặp đấu mặc giáp xanh, ô dưới giáp đỏ.</p><p>Tới lượt mà 3 phút không vào sân, hoặc đối thủ đã sẵn sàng mà bạn để quá 1 phút, thì bị xử thua. Rời giải là thua các trận còn lại.</p>
        <h3>Tên đòn</h3><table>${Object.values(MOVES).map((m) => row(m.label, m.ko)).join('')}</table></div>`, 'page'),
      screen('settings', `${head('Cài đặt')}<div class="panel" data-allow-scroll><div class="opts">
        <span>Âm lượng</span><div>${range('vol', 0, 100, '%')}</div>
        <span>Nhạc nền</span><div>${range('music', 0, 100, '%')}</div>
        <span>Mỗi hiệp</span>${seg('roundSeconds', [[60, '60 giây'], [90, '90 giây'], [120, '2 phút']])}
        <span>Đồ hoạ</span>${seg('quality', [['auto', 'Tự động'], ['low', 'Thấp'], ['medium', 'Vừa'], ['high', 'Cao']])}
        <span>Khung hình/giây</span>${seg('fps', [[30, '30'], [60, '60'], [120, 'Tối đa']])}
        <span>Điều khiển cảm ứng</span>${seg('touchMode', [['buttons', 'Nút'], ['swipe', 'Vuốt']])}
        <span>Cỡ nút</span><div>${range('btnSize', 64, 92, 'px')}</div>
        <span>Độ rõ nút</span><div>${range('btnOpacity', 20, 100, '%')}</div>
        <span>Rung</span>${seg('vibrate', [[true, 'Bật'], [false, 'Tắt']])}</div>${SERVER ? `<h3>Đấu online</h3><div class="links">${btn('blocked', 'Người đã chặn', 'ghost')}${btn('forget', 'Xoá dữ liệu online', 'ghost')}</div>` : ''}<h3>Về game</h3><div class="links">${doc('dieu-khoan', 'Điều khoản', 'btn ghost')}${doc('quyen-rieng-tu', 'Quyền riêng tư', 'btn ghost')}${doc('ho-tro', 'Hỗ trợ', 'btn ghost')}</div></div>`, 'page'),
      screen('pause', `<h2>Tạm dừng</h2><nav>${btn('resume', 'Tiếp tục', 'primary')}${btn('restart', 'Chơi lại')}${btn('quit', 'Về sảnh', 'ghost')}</nav>`),
      screen('result', `<h2 id="res-title"></h2><p class="note" id="res-reason"></p><div class="final"><b class="chung"></b><span></span><b class="hong"></b></div><p id="res-pts" hidden></p><details data-allow-scroll><summary>Thống kê</summary><div id="res-stats"></div></details><div class="pair">${btn('quit', 'Về sảnh', 'ghost')}${btn('restart', 'Đấu lại', 'gold')}</div><button class="btn ghost foe" data-act="foe">${icon('flag')} Báo cáo, chặn</button>`, 'result'),
      ...[...LOBBY_SCREENS, ...CUP_SCREENS, AWARD_SCREEN].map((s) => screen(...s)), ...CAREER_SCREENS.map((s) => screen(...s)),
      screen('passed', `<h2>Hoàn thành bài tập</h2><nav>${btn('next', 'Bài tiếp theo', 'primary')}${btn('restart', 'Tập lại')}${btn('quit', 'Về sảnh', 'ghost')}</nav>`, 'result win'),
    ].join(''));
    this.root = root;
    this.screens = Object.fromEntries([...root.querySelectorAll('.screen')].map((e) => [e.id.slice(5), e]));
    root.addEventListener('click', (e) => this.click(e));
    this.bindSettings();
  }

  show(name) {
    this.current = name;
    for (const k in this.screens) this.screens[k].classList.toggle('hidden', k !== name);
    if (name === 'train') this.root.querySelectorAll('[data-lesson]').forEach((b) => { b.querySelector('em').textContent = settings.lessons.includes(+b.dataset.lesson) ? 'Đạt' : ''; });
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
      setSetting(key, JSON.parse(/^[\d]|^(true|false)$/.test(b.dataset.v) ? b.dataset.v : `"${b.dataset.v}"`));
      return this.syncSettings();
    }
    this.act(act, b.dataset);
  }
  act(act, data) {
    if (this.cb.onAct(act, data)) return;
    if (act === 'restart') return this.start(this.mode);
    if (act === 'next') return this.start({ type: 'train', lesson: this.mode.lesson + 1 });
    if (act === 'resume') { this.show(null); return this.cb.onResume(); }
    if (act === 'quit') { this.show('main'); return this.cb.onMenu(); }
    if (act) this.show(act);
  }

  bindSettings() {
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

  passed(i) { this.show('passed'); this.screens.passed.querySelector('[data-act="next"]').hidden = i + 1 >= LESSONS.length; }

  /** @param {{side:string, room:boolean, foe:string}|{career:boolean, side:string}|null} net trận online: mình là bên nào, có đang trong phòng không, tên đối thủ nếu là người; hoặc trận của giải đấu */
  result(match, net = null) {
    const t = roundsWon(match), g = (s) => match.rounds.reduce((n, x) => n + x.gamjeom[s], 0), r = this.screens.result, st = match.stats;
    this.outcome(match.winner === (net?.side || 'chung'), net);
    this.resultButtons(net);
    r.querySelector('#res-reason').textContent = match.rounds.at(-1).reason;
    r.querySelector('.final').hidden = false;
    r.querySelector('.final .chung').textContent = t.chung;
    r.querySelector('.final .hong').textContent = t.hong;
    r.querySelector('.final span').replaceChildren(...match.rounds.map((x) => Object.assign(document.createElement('i'), { textContent: `${x.scores.chung} – ${x.scores.hong}` })));
    r.querySelector('details').hidden = false;
    // cộng thông số các hiệp
    const sum = (s) => match.rounds.reduce((a, { tech: { [s]: k } }) => { a.attacks += k.attacks; a.hits += k.hits; for (const n in k.n) a.n[n] += k.n[n]; return a; }, { attacks: 0, hits: 0, n: { spin: 0, head: 0, body: 0, punch: 0 } });
    const line = (l, a, b) => `<div class="st"><b>${a}</b><span>${l}</span><b>${b}</b></div>`;
    r.querySelector('#res-stats').innerHTML = techRows({ chung: sum('chung'), hong: sum('hong') }, { chung: g('chung'), hong: g('hong') })
      + line('Né đòn (hoàn hảo)', ...['chung', 'hong'].map((s) => `${st[s].dodges} (${st[s].perfects})`)) + line('Phản đòn', st.chung.counters, st.hong.counters) + line('Đỡ được', st.chung.blocked, st.hong.blocked);
    this.show('result');
  }

  /** Tiêu đề THẮNG / THUA. */
  outcome(win, net, title = win ? 'Thắng' : 'Thua') {
    const r = this.screens.result;
    r.querySelector('#res-title').textContent = title;
    r.classList.toggle('win', !!win);
  }
  resultButtons(net) {
    const b = this.screens.result.querySelector('.pair .gold');
    [b.dataset.act, b.textContent] = !net ? ['restart', 'Đấu lại'] : net.career ? ['bracket', 'Nhánh đấu'] : net.room ? ['backroom', net.cup ? 'Về giải' : 'Về phòng'] : ['find', 'Đấu tiếp'];
    this.screens.result.querySelector('.foe').hidden = !net?.foe;
    this.points(net && !net.room && !net.career ? '…' : '');
  }
  /** Điểm xếp hạng trên màn kết quả. @param {string|{delta:number, pts:number}} r chuỗi: '' = ẩn, '…' = đang chờ máy chủ */
  points(r) { const p = this.screens.result.querySelector('#res-pts'); p.hidden = !r; p.innerHTML = r.delta === undefined ? r || '' : `<b>${r.delta > 0 ? '+' : ''}${r.delta}</b>${icon('trophy')}${r.pts}`; }
  /** Trận online dừng giữa chừng: không có bảng thống kê. */
  stopped(win, reason, net) {
    const r = this.screens.result;
    this.outcome(win, net, win === null ? 'Trận bị huỷ' : undefined);
    r.querySelector('#res-reason').textContent = reason;
    r.querySelector('.final').hidden = true;
    r.querySelector('details').hidden = true;
    this.resultButtons(net);
    this.show('result');
  }
}
