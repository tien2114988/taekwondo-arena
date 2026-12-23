/** Phim demo: chạy bài đấu dàn dựng trên chính game (window.__game, chỉ có ở dev) theo giờ ảo, mỗi lần gọi là một khung hình. */
import { renderAudio } from './audio.js';
import { B, DUEL, MAIN, RANKED, cues } from './fight.js';
import { MOVES } from '/src/combat/config.js';
import { sfx } from '/src/audio/sfx.js';
import { settings } from '/src/core/settings.js';

export const FPS = 60;
const { engine, rig, chung, hong, ai, combat, arena, referee, touch, startMatch, menu, lobby } = window.__game;
const { stage } = window.parent, TWIN = location.search.includes('twin'); // TWIN: chiếc điện thoại thứ hai, cầm võ sĩ ĐỎ
const SELF = TWIN ? 'H' : 'C', NAME = TWIN ? 'Khoa' : 'Minh';
const ease = (u) => { u = Math.min(1, Math.max(0, u)); return u * u * (3 - 2 * u); };
const mix = (a, b, k) => a + (b - a) * k;

const block = { C: false, H: false }, intent = (w) => ({ axis: 0, side: 0, step: 0, block: block[w], attack: null, head: false });
const wild = ai.update.bind(ai); // sau sảnh vẫn là hai máy đấu biểu diễn
ai.update = (dt, o) => (window.__game.mode.type === 'demo' ? wild(dt, o) : intent('H'));
touch.read = () => intent('C');
const F = { C: chung, H: hong, block: (w, on) => { block[w] = on; } };

/* ------------------------------------------------ máy quay */
let mid = null;
/** Quay quanh điểm giữa hai người: góc (độ), khoảng cách, cao độ máy, cao độ nhìn, tiêu cự; mỗi số đi từ giá trị đầu tới giá trị cuối. */
const orb = (...a) => (t, len) => {
  const k = Math.min(1, t / len), [an, r, h, y, fov] = a.map((p) => (Array.isArray(p) ? mix(p[0], p[1], k) : p)), m = [(chung.vx + hong.vx) / 2, (chung.vz + hong.vz) / 2];
  mid = mid ? mid.map((v, i) => mix(v, m[i], 0.12)) : m;
  const w = (an * Math.PI) / 180;
  return { pos: [mid[0] + Math.sin(w) * r, h, mid[1] + Math.cos(w) * r], look: [mid[0], y, mid[1]], fov };
};
const fixed = (p0, p1, l0, l1, fov, over) => (t, len) => { const k = ease(t / (over || len)); return { pos: p0.map((v, i) => mix(v, p1[i], k)), look: l0.map((v, i) => mix(v, l1[i], k)), fov: mix(...fov, k) }; };

/** Cắt máy trong bài đấu: [từ phách, góc máy]. */
const CUTS = [
  [0, orb([-10, 6], [4.3, 3.8], 1.12, 1.08, 38)], [2.9, orb([38, 26], [3.9, 3.6], 1.05, 1.1, 38)], [5, orb([-34, -16], [4.2, 3.7], [0.6, 0.9], 1.12, 40)], [7.4, orb([4, -6], [3.8, 3.5], 1.1, 1.1, 38)],
  [10.4, orb([-46, -30], [4.1, 3.6], 0.7, 1.15, 40)], [13.4, orb([24, 6], [4.4, 3.8], 1.05, 1.12, 38)], [16.2, orb([-20, -8], [3.8, 3.5], 0.8, 1.2, 38)],
  [30.2, orb([-14, 8], [4.1, 3.6], 1.1, 1.1, 38)], [32.8, orb([44, 30], [3.9, 3.5], 0.7, 1.12, 40)], [35.2, orb([-30, -14], [4.2, 3.7], 0.9, 1.1, 38)], [38.6, orb([10, 24], [3.8, 3.5], 0.65, 1.18, 40)],
  [41.6, orb([-8, 4], [4.1, 3.6], 1.1, 1.08, 38)], [44.9, orb([-36, 6], [4.3, 3.9], [0.55, 0.95], [1.2, 0.98], 40)],
];

/* ------------------------------------------------ cảnh đang chơi trên điện thoại */
const PLAY = [17.4, 30.2]; // phách: đoạn này của trận xem qua màn hình người chơi XANH
const PAD = { nhanh: 'truoc', tat: 'sau', ap: 'sau', che: 'che', dap: 'che', tuyt: 'tuyt', lai: 'tuyt', dam: 'truoc', xoay: 'sau' };
const later = (s, f) => setTimeout(f, s * 1000);
const $ = (q) => document.querySelector(q);
const finger = (cls) => { const e = document.createElement('div'); e.className = 'finger ' + cls; document.getElementById('app').append(e); return { e, x: 0, y: 0, to: null }; };
const thumbs = { l: finger('l'), r: finger('r') };
const centre = (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
/** Ngón tay tới chỗ `e` rồi ấn. */
function press(e, hold = 0.16) { const f = thumbs.r; f.to = centre(e); f.e.classList.add('down'); e.classList.add('down'); later(hold, () => { f.e.classList.remove('down'); e.classList.remove('down'); }); }
let tilt = [0, 0];
const lean = (x, y) => { tilt = [x, y]; touch.stick.classList.toggle('on', !!(x || y)); touch.head = y < 0; touch.stick.classList.toggle('head', y < 0); touch.knob.style.transform = `translate(${x}px, ${y}px)`; };
const label = touch.label.bind(touch);
touch.label = (gap) => label(gap, { head: tilt[1] < 0, axis: Math.sign(tilt[0]) }); // chữ trên nút đổi theo cần đang gạt
/** Mỗi đòn của mình trong bài đấu → bấm đúng nút đó, nhắm mặt thì gạt cần lên trước, 360 thì gạt tới; né thì gạt cần ra sau. */
const taps = (fight) => fight.flatMap(([b, who, id, reply]) => {
  if (who !== SELF) return reply === 'ne' ? [[b * B - 0.13, () => { lean(-46, 0); later(0.2, () => lean(0, 0)); }]] : [];
  const mv = id.replace('+', ''), key = PAD[mv] || PAD[mv.replace(/_.*/, '')], t = b * B - (id[0] === '+' || id === '>' ? 0 : MOVES[mv].startup + 0.02), y = MOVES[mv]?.zone === 'head' ? -46 : 0, x = /^xoay/.test(mv) || !key ? 46 : 0;
  return [...(x || y ? [[t - (key ? 0.12 : 0), () => { lean(x, y); later(0.3, () => lean(0, 0)); }]] : []), ...(key ? [[t, () => press($('.pad.' + key))]] : [])]; // áp sát, đẩy: chỉ gạt cần tới
});
function moveThumbs() {
  const knob = centre(touch.knob);
  thumbs.l.to = knob;
  for (const f of Object.values(thumbs)) if (f.to) { const k = f.x ? 0.42 : 1; f.x += (f.to[0] - f.x) * k; f.y += (f.to[1] - f.y) * k; f.e.style.transform = `translate(${f.x}px, ${f.y}px) scale(${f.e.classList.contains('down') ? 0.84 : 1})`; }
  thumbs.l.e.hidden = touch.el.classList.contains('hidden');
  thumbs.r.e.hidden = !thumbs.r.to;
}
/** Bật/tắt màn hình điện thoại; máy quay trở lại góc của game. */
let phone = false;
function setPhone(on, cam) {
  phone = on;
  if (!TWIN) { stage.phone(on ? 1.96 : 0); stage.pair(cur.id === 'p2p'); }
  document.body.classList.toggle('film-phone', on);
  // chữ cũ đã ẩn không được chạy lại
  for (const e of document.querySelectorAll('.go')) e.classList.remove('go');
  for (const e of document.querySelectorAll('.pop')) e.remove();
  touch.show(on && cur.id === 'danh');
  thumbs.r.x = thumbs.l.x = 0; thumbs.r.to = on && cur.id === 'danh' ? centre($('.pad.sau')) : null;
  engine.renderer.setPixelRatio(on ? 3 : 2);
  engine._resize();
  rig.play(on ? null : cam);
}
/** Các bước trên giao diện, đúng màn hình của game; máy chủ thì phim tự đóng vai. */
const button = (act) => $(`.screen:not(.hidden) [data-act="${act}"]`);
const tapOn = (act, then) => () => { const b = button(act), f = thumbs.r; if (!f.to) f.x = 0; f.to = centre(b); later(0.26, () => { press(b, 0.14); sfx.click(); later(0.15, then); }); };
const lift = () => { thumbs.r.to = null; };
const home = (pts) => { menu.cb.onMenu(); lobby.me = { pts }; lobby.drawMe(); menu.show('main'); referee.reset(); };
const PEOPLE = 'Hoàng Long 1684|Bảo Ngọc 1622|Quốc Huy 1587|Phương Thảo 1540|minhkhoa 1498|Gia Bảo 1475|Thu Hà 1431|Đăng Khoa 1402|ducanh 1377|Trúc Anh 1340|Minh 1316|Hải Đăng 1298|vietanh 1287|Mỹ Duyên 1254|Phúc Lâm 1231|Kim Ngân 1208'.split('|').map((x) => { const i = x.lastIndexOf(' '); return { name: x.slice(0, i), pts: +x.slice(i + 1) }; });
/** Vào trận online: bảng tên 2,6 giây rồi đánh; trả về [giây, việc][] kể từ lúc ghép được. */
const CARD = 2.64, GO = CARD + 0.44;
const online = (names, ranked, fight) => [
  [0, () => { lift(); clearInterval(lobby.timer); lobby.onMatch({ id: 'phim', side: TWIN ? 'hong' : 'chung', bot: false, secs: 60, seed: 1, ranked, names }, null); rig.cut(); }],
  [CARD, () => { chung.reset(-1.05); hong.reset(1.05); combat.phaseT = 0.42; touch.show(true); thumbs.r.x = thumbs.l.x = 0; thumbs.r.to = centre($('.pad.sau')); }],
  ...[...cues(fight), ...taps(fight)].map(([t, f]) => [GO + t, f]),
];
const over = (room, delta, pts) => () => {
  const R = (index, c, h) => ({ index, scores: { chung: c, hong: h }, gamjeom: { chung: 0, hong: 0 }, winner: c > h ? 'chung' : 'hong', reason: '', tech: combat.match.current.tech }), s = combat.match.current.scores;
  lift(); touch.show(false); combat.hud.show(false);
  menu.result({ winner: 'chung', stats: combat.match.stats, rounds: [R(1, 12, 9), R(2, s.chung, s.hong)] }, { side: TWIN ? 'hong' : 'chung', room });
  if (delta) later(0.5, () => menu.points({ delta, pts }));
};
const FOE = { chung: { name: 'Minh', pts: 1300 }, hong: { name: 'Hải Đăng', pts: 1298 } }, PAIR = { chung: { name: 'Minh', pts: 1316 }, hong: { name: 'Khoa', pts: 1402 } };
const seats = (...ready) => () => lobby.message({ t: 'room', code: 'K7M2P', me: 0, secs: 60, players: ready.map((r, i) => ({ ...Object.values(PAIR)[i], ready: r, wins: 0 })) });
const at = (list, from = 0) => list.map(([b, f]) => [from * B + b * B, f]);
const HANG = [
  ...at([[1.8, tapOn('find', () => { lobby.searching(); clearInterval(lobby.timer); $('#on-clock').textContent = '0:00'; lift(); })], [4.8, () => { $('#on-clock').textContent = '0:01'; }]]),
  ...online(FOE, true, RANKED).map(([t, f]) => [6.6 * B + t, f]),
  ...at([[25.4, over(false, 16, 1316)], [29.2, tapOn('quit', () => home(1316))], [31.2, tapOn('top', () => { menu.show('top'); lobby.drawTop({ rows: PEOPLE, me: { name: 'Minh', pts: 1316, rank: 11 } }); })]]),
  ...at([[34, () => { thumbs.r.to = [640, 270]; thumbs.r.e.classList.add('down'); }], ...Array.from({ length: 48 }, (_, i) => [34.6 + i / 16, () => { const k = ease(i / 47); thumbs.r.to = [640, 270 - k * 130]; $('#on-list').scrollTop = k * 300; }]), [37.8, () => { thumbs.r.e.classList.remove('down'); lift(); }]]),
];
const PHONG = at([
  [0.5, tapOn('friend', () => menu.show('friend'))], [2.4, tapOn('room', () => { lobby.room = null; menu.show('room'); seats(false)(); })],
  [4.6, () => { lift(); seats(false, false)(); }], [5.8, seats(false, true)], [6.6, tapOn('ready', seats(true, true))],
]);

/* ------------------------------------------------ dựng cảnh */
function place(xc, xh, phase, score = [0, 0]) {
  const m = combat.match;
  combat.halted = combat.count = null;
  m.phase = phase; m.current.winner = null; m.current.running = false; m.current.time = 60;
  m.current.scores = { chung: score[0], hong: score[1] };
  chung.reset(xc); hong.reset(xh);
  referee.reset(); combat.hud.clear();
}
const both = (act) => () => { chung.perform(act); hong.perform(act); };

const SHOTS = [
  { id: 'san', beats: 7, bare: 1, pre: 0.5,
    setup() { place(-5.4, 5.4, 'intro'); chung.wearHelmet(false); hong.wearHelmet(false); both('attention')(); arena.score(['CHUNG KẾT', 0, 0]); arena.cheer(1); },
    cam: fixed([-7.2, 6.6, 9], [-1.5, 2.2, 8], [0, 2.6, -2], [0, 1.9, -1], [50, 44], 8 * B) },
  { id: 'chao', beats: 5, bare: 1, pre: 0.6,
    setup() { place(-1.2, 1.2, 'intro'); both('attention')(); },
    at: [[0.25, both('bow')], [1.4, both('attention')]], cam: orb([-14, -2], [5, 4.4], 1.2, 1.02, 38) },
  { id: 'danh', beats: 50, pre: 0.4, setup() { place(-1.05, 1.05, 'ready'); combat.phaseT = 0.42; }, at: [...cues(MAIN), ...taps(MAIN)], phone: (t) => t >= PLAY[0] * B && t < PLAY[1] * B,
    cam: (t, len) => {
      const i = CUTS.findLastIndex(([b]) => b * B <= t), from = CUTS[i][0] * B, to = i + 1 < CUTS.length ? CUTS[i + 1][0] * B : from + 4 * B;
      if (i !== shown) { shown = i; mid = null; rig.cut(); }
      return CUTS[i][1](t - from, to - from);
    } },
  { id: 'hang', beats: 39.5, pre: 1.2, phone: () => true, setup: () => home(1300), at: HANG },
  { id: 'phong', beats: 9, pre: 0.6, phone: () => true, setup: () => home(1316), at: PHONG },
  { id: 'p2p', beats: 32.5, pre: 0, phone: () => true, setup() {}, at: [...online(PAIR, false, DUEL), [26.5 * B, over(true)]] },
];
let shown = -1, acc = 0;
for (const s of SHOTS) { s.from = Math.round(acc * B * FPS); acc += s.beats; s.to = Math.round(acc * B * FPS); s.at = s.at?.sort((a, b) => a[0] - b[0]); }
export const TOTAL = SHOTS.at(-1).to;
const twin = () => window.parent.frames[1].film;

// Cảnh quay thì không chữ, chỉ giữ bảng điểm nhỏ; cảnh trên điện thoại thì để nguyên giao diện game
document.head.insertAdjacentHTML('beforeend', `<style>
  .skip, #rotate-notice { display: none !important; }
  body:not(.film-phone) :is(.pause, .touch, .finger, .screen, .pop, .callout, #announce, .warn, .toast, .sb-title, .sb-tag) { display: none !important; }
  .film-bare #hud { display: none !important; }
  body:not(.film-phone) .scoreboard { zoom: 1.5; }
  .finger { position: absolute; left: -31px; top: -31px; z-index: 60; width: 62px; height: 62px; border-radius: 50%; border: 2px solid rgba(255, 255, 255, 0.75); background: rgba(255, 255, 255, 0.2); box-shadow: 0 4px 16px rgba(0, 0, 0, 0.35); pointer-events: none; }
  .finger.down { background: rgba(255, 255, 255, 0.55); box-shadow: 0 0 0 8px rgba(255, 255, 255, 0.22); }
  .btn.down { filter: brightness(1.5); } :focus-visible { outline: none; }
</style>`);

/* ------------------------------------------------ chạy từng khung */
const log = [], crowd = [];
let live = false, n = 0, cur = null, todo = [], clock = 0;
for (const k of ['punch', 'kick', 'headHit', 'block', 'whoosh', 'kiap', 'whistle', 'click', 'chime']) sfx[k] = () => { if (live && (!sfx.muted || k === 'click')) log.push([n / FPS, k]); };
function sim(dt) {
  for (const f of engine.updaters) f(dt, 0);
  window.__vt.advance(dt);
}
/** Dựng khung thứ n; `draw` = false khi chỉ cần chạy mô phỏng cho nhanh. */
function frame(draw) {
  const s = SHOTS.find((x) => n < x.to), len = (s.to - s.from) / FPS, t = (n - s.from) / FPS;
  if (s !== cur) {
    cur = s; mid = null; live = false; clock = 0;
    window.__vt.seed(SHOTS.indexOf(s) + 7);
    document.body.classList.toggle('film-bare', !!s.bare);
    s.setup();
    todo = [...(s.at || [])];
    const now = !!s.phone?.(0);
    if (now || phone) setPhone(now, null);
    rig.play(now ? null : () => s.cam(clock, len));
    for (let i = 0; i < s.pre * FPS; i++) sim(1 / FPS);
    live = true;
  }
  clock = t;
  const want = !!s.phone?.(t);
  if (want !== phone) setPhone(want, () => s.cam(clock, len));
  while (todo.length && todo[0][0] <= t) todo.shift()[1](F);
  sim(1 / FPS);
  crowd.push(arena.level);
  if (TWIN) return void after(draw);
  stage.fade(Math.max(1 - ease(n / FPS / 1.1), ease((n / FPS - TOTAL / FPS + 0.7) / 0.6)));
  if (s.id === 'p2p') twin().step(draw);
  after(draw);
}
function after(draw) {
  if (phone) moveThumbs();
  window.__vt.seek();
  if (draw) { engine.render(); if (phone && !TWIN) stage.back(engine.renderer.domElement); }
  n++;
}
/** Chiếc điện thoại thứ hai chỉ chạy trong cảnh hai máy, theo từng khung của máy thứ nhất. */
export const step = (draw) => { if (!cur) n = SHOTS.at(-1).from; frame(draw); };
export async function frames(k, draw = true) {
  for (let i = 0; i < k && n < TOTAL; i++) frame(draw && i === k - 1);
  if (draw) await new Promise((r) => window.__vt.raf(() => window.__vt.raf(r)));
  return n;
}
export const audio = () => renderAudio({ log, crowd, total: TOTAL / FPS, fps: FPS, B, shots: SHOTS.map((s) => ({ id: s.id, t: s.from / FPS })) });
export const info = () => ({ TOTAL, log, shots: SHOTS.map((s) => [s.id, s.from, s.to]) });

{ // bảng điểm treo: font có đủ dấu tiếng Việt
  const g = arena.board.getContext('2d'), d = Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, 'font');
  Object.defineProperty(g, 'font', { set(v) { d.set.call(this, v.replace('800', 'condensed 900').replace('Avenir Next Condensed', 'Helvetica Neue')); } });
}
engine.stop();
engine.setQuality('high');
menu.show(null);
startMatch({ type: 'ai', difficulty: 'normal' });
dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter' }));
combat.hud.names('Đấu xếp hạng', 'Minh', 'Khoa');
settings.name = NAME;
lobby.online.say = () => {}; lobby.online.hello = async () => ({ name: NAME }); lobby.online.onClose = () => {}; // phim không đụng tới máy chủ
if (TWIN) window.film = { step };
window.__vt.on = true;
engine.renderer.setPixelRatio(2);
engine._resize();
