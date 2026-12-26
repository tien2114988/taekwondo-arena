/**
 * Cốt truyện của chế độ Giải đấu, rẽ theo thắng thua (kịch bản: KICH-BAN.md của app). Chỉ có luật và lời thoại; hình ở core/backstage.js, màn hình ở ui/career.js.
 * Hai kình địch lấy từ chính các trận đã đánh: `home` là người cuối cùng mình gặp ở Đại hội toàn quốc, `away` là võ sĩ nước ngoài đầu tiên thắng mình.
 */
import { MOVES } from '../combat/config.js';
import { tr } from '../core/lang.js';
import { WEEKS } from './camp.js';
import { NATIONS, describe, need, rankOf, team } from './career.js';

/** Bài tập (ai/training.js) trị từng nhóm đòn. */
const CURE = { punch: 5, push: 5, front: 0, rear: 1, dap: 0, che: 0, heel: 9, turn: 9 };
const groupOf = (id) => { const m = MOVES[id]; return !m ? '' : m.group !== 'kick' ? m.group : m.leg === 'front' ? 'front' : 'rear'; };
export const cure = (C) => CURE[groupOf(state(C).hurt)] ?? 0;

/** Phần truyện trong bản lưu. `who`: cá tính 0 lì, 1 ngông, 2 điềm; `queue`: các cảnh đang chờ kể; `meet`: đã đánh với `away` mấy trận. */
export const state = (C) => (C.story ??= { who: -1, home: '', beatHome: false, away: '', meet: 0, beat: false, score: '', ev: '', lost: false, won: false, named: false, foe: '', beatFoe: false, seen: [], queue: [], end: null, ...fresh() });
const fresh = () => ({ slept: [], trial: '', road: '', in: false, hurt: '', up: false }); // làm lại mỗi mùa; slept: những đêm tập đã kể
const add = (s, id, once = true) => { if (once && s.seen.includes(id)) return; if (!s.seen.includes(id)) s.seen.push(id); s.queue.push(id); };

/** Mở màn sự nghiệp: chỉ kể trước Đại hội toàn quốc. */
export function before(C) { const s = state(C); if (s.who < 0 && !C.i && !C.cup) add(s, 'start'); }

/** Đang chuẩn bị cho giải: mở màn ba tuần, bữa khuya với bạn tập, và lần đầu đủ hoặc dư ký. Gọi lại bao nhiêu lần cũng được. */
export function prep(C) {
  const s = state(C), c = C.camp;
  if (c.week >= WEEKS) { if (!c.dry) add(s, c.over > 0 ? 'over' : 'made'); } else if (!s.seen.includes('camp')) add(s, 'camp'); else if (!c.week && s.in && s.home) add(s, 'snack');
}

/** Vừa xong một trận của giải. @param {string} score số hiệp của mình trước  @param {string} hurt đòn làm mình thua nhiều điểm nhất, 'foul' = thua vì lùi né */
export function fought(C, foe, win, score, stage, hurt = '') {
  const s = state(C), { id } = C.cup;
  if (!win) s.hurt = hurt;
  if (foe[0] === '#') { s.foe = foe; s.beatFoe = win; } else {
    if (win) s.won = true;
    if (!s.away && !win) { s.away = foe; add(s, 'meet'); }
    if (foe === s.away) { s.named ||= s.meet >= 3 || (id === 'oly' && stage === 'f'); s.meet++; s.beat = win; s.score = score; s.ev = id; }
    if (!win) s.lost = true;
  }
  if (!win && C.camp?.dry) add(s, 'dry');
  if (win && s.up) { s.up = false; add(s, 'paid', false); }
}
/** Trận đấu tuyển vừa xong. */
export function tried(C, win, hurt = '') {
  const s = state(C);
  if (!win) s.hurt = hurt;
  s.queue = s.queue.filter((q) => q !== 'trial');
  s.trial = win ? 'won' : 'lost'; s.in = win; s.beatHome = win;
  s.queue.unshift(win ? 'trialwon' : 'triallost');
  if (!win) night(s);
}
/** Đêm tập sau trận thua: mỗi mùa mỗi bản một lần, bản 2 chỉ khi đã tập chung với kình địch trong nước. */
const night = (s) => { const n = [1, 2, 3].find((k) => !s.slept.includes(k) && (k !== 2 || (s.in && s.home))); if (n) { s.slept.push(n); s.queue.push('night' + n); } };

/** Vừa xong hoặc vừa bỏ qua một giải. `r`: kết quả của finish(); `there`: kình địch nước ngoài có dự Đại hội Thế giới không. */
export function after(C, r, there = false) {
  const s = state(C), out = r.place > 2;
  if (r.rank <= 32) s.in = true;
  if (r.id === 'nat') {
    if (s.foe) { s.home = s.foe; s.beatHome = s.beatFoe; }
    if (r.place === 1) { s.in = true; add(s, 'champ'); }
    else if (r.place && r.place <= (C.unit ? 5 : 3)) { if (s.in) night(s); else { s.trial = 'open'; s.queue.push('trial'); } }
    else if (r.place) { s.road = 'far'; add(s, 'far'); night(s); }
  } else if (r.id === 'oly') {
    s.end = { place: r.place, there, in: s.in };
    s.queue.push('end');
    Object.assign(s, fresh());
  } else if (r.id === 'qual') {
    if (need(C, 'oly')[0]) { add(s, 'ticket'); add(s, 'eve'); } else if (r.place) add(s, 'noticket');
  } else if (out) night(s);
  if (s.road === 'far' && r.id !== 'nat' && r.id !== 'oly' && r.rank <= 32) { s.road = 'late'; add(s, 'late'); }
  if (r.id === 'cont') {
    if (!s.away) { s.away = Object.keys(NATIONS).filter((c) => c !== C.me && NATIONS[c].cont === NATIONS[C.me].cont).sort((a, b) => C.str[b] - C.str[a])[0]; if (s.won) add(s, 'unbeaten'); }
    if (s.home && team(C)) add(s, 'partner');
  }
  if (r.id === 'games') add(s, 'ten');
}

/** Câu của kình địch trước khi vào trận, '' = không có gì để nói. */
export function taunt(C, foe, stage) {
  const s = state(C);
  if (foe === s.home && C.year > 1 && C.cup?.id === 'nat') return s.beatHome ? tr('Tập chung cả năm, tôi thuộc hết bài của cậu rồi.') : tr('Suất này tôi giữ ấm cho cậu cả năm đó.');
  if (foe !== s.away || !s.meet) return '';
  if (C.cup?.id === 'oly' && stage === 'f') return s.beat ? tr('Đừng nương tay, %s.', '{me}') : tr('Tôi nhớ tên cậu rồi, %s. Giờ cho tôi lý do để nhớ.', '{me}');
  if (s.meet === 1) return s.beat ? tr('Lần trước tôi coi thường cậu.') : tr('Mình gặp nhau rồi thì phải?');
  if (s.meet === 2) return s.beat ? tr('Cậu thắng tôi %s. Tôi có đếm.', s.score) : tr('À, cậu. Vẫn chưa lùi được à?');
  return s.beat ? tr('%s. Tôi đợi trận này từ %s.', '{me}', describe(C, s.ev).name) : tr('%s, đúng không? Đánh đi.', '{me}');
}

/** Ba câu của ba cá tính. */
const me = (...l) => ['me', l];
/**
 * Một cảnh: [chỗ diễn, dáng của mình, kết bằng nút gì, các câu]. Chỗ: gym = phòng tập ban đêm, mat = trên sàn đấu. Câu: [ai nói, lời], lời là mảng thì chọn theo cá tính.
 * Câu của kình địch chưa có thì bỏ.
 */
const SCENES = {
  start: () => ['gym', 'bag', '', [['coach', tr('Mười giờ rồi. Về đi, còn đèn cho thầy tắt.')], ['ask', [tr('Một lượt nữa thôi thầy.'), tr('Nhà vô địch thì phải về trễ chứ thầy.'), tr('Em còn sai một nhịp. Sửa xong em về.')]],
    ['coach', tr('Em đá nhanh. Ai cũng thấy. Nhưng em chỉ biết tiến.')], ['coach', tr('Lùi một nhịp rồi hãy đá. Mai thầy đăng ký cho em lên Đại hội toàn quốc.')]]],
  champ: () => ['mat', 'win', '', [['home', tr('Đừng có cười. Hôm nay tôi trượt chân thôi.')], ['coach', tr('Đội tuyển có một suất thi đấu. Giờ là của em.')], ['home', tr('Tôi vô tập chung. Để canh cậu. Cậu mà lơ là là tôi lấy lại.')]]],
  trial: (s, C) => ['mat', '', 'trial', C.year > 1 ? [['home', tr('Lại là cậu. Đánh một trận, ai thắng thì đi.')]] : [['home', tr('Tôi thắng cậu mà người ta cho hai đứa vô chung đội. Vậy là sao?')], ['coach', tr('Là đánh lại một trận. Ai thắng thì đi Cúp khu vực.')]]],
  trialwon: () => ['mat', 'win', '', [['home', tr('Rồi, cậu đi. Đi mà thua là tôi không cho về.')]]],
  triallost: () => ['mat', 'lose', '', [['home', tr('Tôi đi trước. Cậu ở nhà tập đi, tôi cần người đánh cùng cho ra hồn.')]]],
  far: () => ['mat', 'lose', '', [['home', tr('Đánh cũng được đó. Tiếc là suất chỉ có một.')], ['coach', tr('Cúp Rồng Vàng ai đăng ký cũng được đánh. Không cần đội tuyển.')], me(tr('Xa mấy em cũng đi.'), tr('Vậy em lấy cúp đó về trước.'), tr('Vậy mình tính lại từ giải đó.'))]],
  late: () => ['gym', '', '', [['home', tr('Ủa. Cậu đi cửa nào vô đây?')], ['coach', tr('Cửa xa nhất.')]]],
  meet: () => ['mat', 'lose', '', [['away', tr('Trận hay. Cậu tên gì nhỉ?')], me('{me}.', tr('%s. Nhớ đi, đỡ phải hỏi lại.', '{me}'), tr('%s. Lần sau tôi nhắc.', '{me}')), ['away', tr('Xin lỗi. Tôi gặp nhiều người quá, chắc sẽ quên.')], ['coach', tr('Nhớ cảm giác này. Đừng nhớ mặt người ta, nhớ cái lúc em đứng yên.')]]],
  unbeaten: () => ['mat', '', '', [['away', tr('Người ta bảo chưa ai thắng được cậu.')], ['away', tr('Tại cậu chưa gặp tôi.')]]],
  night1: (s) => ['gym', 'sad', 'lesson', [['coach', tr('Khóc chưa?')], me(tr('Chưa. Đá xong đã.'), tr('Ai khóc. Mồ hôi đó thầy.'), tr('Em đang đếm. Em dính cùng một đòn mấy lần liền.')), ['coach', why(s)]]],
  night2: (s) => ['gym', 'sad', 'lesson', [['home', tr('Đèn sáng là tôi biết cậu ở đây.')], me(tr('Giữ bao giùm đi.'), tr('Vô học hỏi hả?'), tr('Đứng đó. Đá tôi đúng đòn hồi chiều.')), ['home', tr('Mai mà còn thua kiểu đó là tôi giận thiệt.')], ['coach', why(s)]]],
  night3: (s) => ['gym', 'sad', 'lesson', [['coach', tr('Thầy từng bỏ tập nửa năm sau một trận thua. Em nghỉ được mấy ngày rồi?')], me(tr('Chưa ngày nào.'), tr('Nghỉ là gì vậy thầy?'), tr('Bốn tiếng. Em có ngủ.')), ['coach', tr('Ừ. Vậy thì em khác thầy.')], ['coach', why(s)]]],
  paid: () => ['mat', 'win', '', [['coach', tr('Thấy chưa. Cái đó là của đêm hôm bữa.')]]],
  partner: (s) => ['gym', '', '', s.lost ? [['home', tr('Tôi coi lại trận cậu thua %s mười một lần rồi.', '{away}')], ['me', tr('Coi chi dữ vậy?')], ['home', tr('Cậu thua người ta thì khác gì tôi thua người ta. Đứng dậy, tập tiếp.')]]
    : [['home', tr('Tôi coi %s đánh mười một trận rồi.', '{away}')], ['me', tr('Coi chi dữ vậy?')], ['home', tr('Để cậu khỏi thua. Đứng dậy, tập tiếp.')]]],
  ten: (s, C) => ['gym', '', '', [['me', tr('Thầy, cái huy chương bạc trong tủ là của ai?')], ['coach', tr('Của thầy. Chung kết Đại hội Thế giới. Thầy dẫn một điểm, còn mười giây.')], ['coach', tr('Thầy lùi. Rồi lùi. Rồi lùi nữa. Trọng tài phạt, bên kia được hai điểm.')],
    ['coach', tr('Hai mươi năm rồi, thầy vẫn đếm lại mười giây đó.')], ['coach', tr('Nên thầy không cấm em lùi. Thầy chỉ cấm em chạy.')], ['coach', need(C, 'gp1')[0] ? tr('Xếp đồ đi. Rome lạnh đó.') : tr('Năm nay mình coi qua ti vi. Coi cho kỹ vào.')]]],
  ticket: () => ['gym', 'win', '', [['home', tr('Có vé rồi! Có vé rồi! …Tôi la vậy chứ không có mừng giùm cậu đâu.')], ['coach', tr('Đại hội Thế giới. Thầy tưởng không bao giờ quay lại đó nữa.')]]],
  noticket: () => ['gym', 'sad', '', [me(tr('Sang năm em đi lại từ đầu.'), tr('Cho họ mượn cái vé đó một năm thôi.'), tr('Em biết mình thiếu chỗ nào rồi.')), ['coach', tr('Hồi đó thầy vô tới chung kết mà vẫn chưa học xong. Em học xong trước thầy rồi.')], ['home', tr('Sang năm hai đứa mình giành lại suất đó. Rồi một đứa đi lấy vé.')]]],
  eve: () => ['gym', 'bag', '', [['coach', tr('Ngủ đi.')], ['me', tr('Thầy cũng có ngủ đâu.')], ['coach', tr('Ngày mai nếu dẫn một điểm, còn mười giây, em làm gì?')], ['me', tr('Lùi một nhịp. Rồi đá.')]]],
  camp: (s, C) => ['gym', 'bag', '', [['coach', tr('Ba tuần nữa cân. Hạng của em là dưới %s ký.', C.camp.max)], me(tr('Thầy cứ cho bài, em tập.'), tr('Dư có chút xíu. Em lo được.'), tr('Em ghi lại từng bữa rồi thầy.')),
    ['coach', tr('Xuống ký từ từ, ăn cho đúng. Đừng có nhịn.')], ['coach', tr('Đủ cân là để được vô sân. Đủ sức là để ở lại trong sân.')]]],
  snack: () => ['gym', '', '', [['home', tr('Cả đội đi ăn khuya rồi. Cậu không đi hả?')], me(tr('Mai tập sớm.'), tr('Nhà vô địch đâu có ăn khuya.'), tr('Tuần này tôi tính đủ bữa rồi.')), ['home', tr('Tôi cũng không đi. …Tại không đói thôi, đừng có nghĩ nhiều.')]]],
  made: () => ['gym', 'win', '', [['coach', tr('Đủ cân. Xuống ăn cơm đi.')], me(tr('Dạ. Ăn xong em tập.'), tr('Thấy chưa thầy, em nói rồi mà.'), tr('Em ăn vừa thôi. Mai còn đánh.')), ['coach', tr('Ăn từ từ. No quá thì chân nặng.')]]],
  over: () => ['gym', 'sad', '', [['coach', tr('Dư ký rồi. Được cân thêm một lần nữa thôi.')], me(tr('Em chạy.'), tr('Một lần là đủ.'), tr('Em tính sai một bữa.')), ['coach', tr('Ra mồ hôi thì kịp. Mà sức đổ ra đó là sức của ngày mai.')]]],
  dry: () => ['gym', 'sad', '', [['coach', tr('Cuối trận chân em đứng yên. Em biết vì sao không?')], me(tr('Tại em để tới phút chót.'), tr('Tại cái cân, không phải tại em.'), tr('Em mất nước từ hôm cân.')), ['coach', tr('Lần sau lo từ tuần đầu. Đừng vắt kiệt người vì cái cân nữa.')]]],
  end: (s) => {
    const { place, there, in: chosen } = s.end, last = ['home', chosen ? tr('Đại hội toàn quốc tháng sau. Suất đó, tôi lấy lại.') : tr('Đại hội toàn quốc tháng sau. Muốn có suất thì thắng tôi đã.')];
    if (place === 1) return ['mat', 'win', '', [['coach', '…'], ['home', tr('Thầy khóc kìa.')], ['coach', tr('Đèn sân sáng quá thôi.')], ...(there ? [['away', s.named ? tr('%s. Sang năm, cũng chỗ này.', '{me}') : tr('%s. Lần này thì tôi nhớ.', '{me}')]] : []), last]];
    if (place && place <= 3) return ['mat', 'win', '', [['coach', tr('Cái này để kế bên cái của thầy. Tủ còn chỗ.')], ['home', tr('Còn chỗ là để cho cái vàng. Của tôi.')], last]];
    if (place) return ['mat', 'lose', '', [me(tr('Em còn đứng được. Còn đánh được.'), tr('Họ chưa thấy hết bài của em đâu.'), tr('Em chậm một nhịp. Em biết nhịp nào.')), ['coach', tr('Em không chạy. Bao nhiêu đó là hơn thầy rồi.')], last]];
    return ['gym', 'bag', '', [['home', there ? tr('%s vô sân kìa.', '{away}') : tr('Đại hội Thế giới bắt đầu rồi kìa.')], ['me', tr('Mười giờ rồi. Thầy về đi, để em tắt đèn.')], ['coach', tr('Một lượt nữa thôi.')], last]];
  },
};
const why = (s) => (s.hurt === 'foul' ? tr('Em không thua đòn nào. Em thua vì chạy. Tập lại từ chỗ đó.') : MOVES[s.hurt] ? tr('Em thua vì đòn này: %s. Tối nay tập đúng một chuyện đó.', tr(MOVES[s.hurt].label)) : tr('Tối nay tập lại từ đầu. Lùi một nhịp, rồi đá.'));

/** Cảnh đầu hàng đợi, null = hết chuyện để kể. @param {{me:string, home:string, away:string}} names */
export function scene(C, names) {
  const s = state(C), id = s.queue[0];
  if (!id) return null;
  const [set, mood, end, all] = SCENES[id](s, C), put = (t) => t.replace(/\{(me|home|away)\}/g, (_, k) => names[k]);
  const lines = all.filter(([by]) => !(by === 'home' && !s.home) && !(by === 'away' && !s.away)).map(([by, t]) => ({ by, text: by === 'ask' ? t.map(put) : put(Array.isArray(t) ? t[Math.max(0, s.who)] : t) }));
  return { id, set, mood, end, lines };
}
export const told = (C) => { state(C).queue.shift(); };
export const pick = (C, i) => { state(C).who = i; };

/** Tai mắt của thầy ở góc sân: nhớ chuyện vừa xảy ra để nhắc giữa hiệp, và đòn nào làm mình thua. */
export class Corner {
  constructor(side) { this.side = side; this.all = {}; this.runs = 0; this.round(); }
  round() { this.got = {}; this.blocks = 0; this.punished = 0; this.ran = 0; this.missed = -1; this.link = 0; }
  /** @param {object} e sự kiện của Combat  @param {number} time đồng hồ của hiệp (đếm lùi)  @param {boolean} linked cú trúng là cú nối của kẹp leo */
  on(e, time, linked = false) {
    const mine = e.side === this.side;
    if (e.type === 'hit' && !mine && e.points) {
      this.got[e.move.id] = (this.got[e.move.id] || 0) + 1;
      this.all[e.move.id] = (this.all[e.move.id] || 0) + e.points;
      if (linked) this.link++;
      if (this.missed >= 0 && this.missed - time < 0.9) this.punished++;
      this.missed = -1;
    } else if (e.type === 'whiff' && mine) this.missed = time;
    else if (e.type === 'block' && mine) this.blocks++;
    else if (e.type === 'gamjeom' && (mine || e.side === 'both') && e.foul === 'avoid') { this.ran++; this.runs++; }
  }
  /** Đòn lấy của mình nhiều điểm nhất cả trận; 'foul' nếu bị phạt vì lùi từ 3 lần mà ít dính đòn. */
  worst() { const [id, pts] = Object.entries(this.all).sort((a, b) => b[1] - a[1])[0] || ['', 0]; return this.runs >= 3 && pts <= this.runs ? 'foul' : id; }
  /** @param {{win:boolean, next:number, gas:number}} r mình thắng hiệp vừa rồi không, sắp vào hiệp mấy, còn bao nhiêu sức (0..1) */
  tip({ win, next, gas }) {
    const n = {}, sum = Object.values(this.got).reduce((a, b) => a + b, 0);
    for (const id in this.got) { const g = id === 'lai' ? id : groupOf(id); n[g] = (n[g] || 0) + this.got[id]; }
    const [top, k] = Object.entries(n).sort((a, b) => b[1] - a[1])[0] || ['', 0];
    if (this.ran) return tr('Hai nhịp thôi. Nhịp thứ ba là chạy.');
    if (this.link > 1) return tr('Dính cú đầu rồi thì đừng đứng im. Lùi, hoặc áp vô.');
    if (this.punished > 1) return tr('Đá hụt thì kéo lùi ngay. Đừng đứng chờ.');
    if (k > 1 && TIPS[top]) return TIPS[top];
    if (sum > 3 && this.blocks < 2) return tr('Buông cần ra, tay em tự lên đỡ.');
    if (gas < 0.3) return tr('Em đang đá gió. Thở đã.');
    if (next > 2) return tr('Hiệp cuối. Thầy hết chuyện để dạy rồi.');
    return win ? tr('Chưa xong đâu. Uống nước đi.') : tr('Hiệp đó xong rồi. Bảng điểm về không.');
  }
}
const TIPS = {
  punch: tr('Bên kia lao vô đấm thì đứng yên mà đạp.'), heel: tr('Người ta xoay là hở lưng. Đá vào lưng.'), lai: tr('Đừng đứng nhìn. Thấy xoay là đá liền.'),
  rear: tr('Bên kia mê chân sau. Chờ, rồi tuýt.'), turn: tr('Áp sát vô. Đòn đó cần chỗ rộng.'),
};
