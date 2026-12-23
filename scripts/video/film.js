/** Phim demo: chạy bài đấu dàn dựng trên chính game (window.__game, chỉ có ở dev) theo giờ ảo, mỗi lần gọi là một khung hình. */
import { renderAudio } from './audio.js';
import { B, FIGHT, FIGHT_BEATS, cues } from './fight.js';
import { MOVES } from '/src/combat/config.js';
import { sfx } from '/src/audio/sfx.js';

export const FPS = 60;
const { engine, rig, chung, hong, ai, combat, arena, referee, touch, startMatch, menu, lobby } = window.__game;
const { stage } = window.parent;
const ease = (u) => { u = Math.min(1, Math.max(0, u)); return u * u * (3 - 2 * u); };
const mix = (a, b, k) => a + (b - a) * k;

const block = { C: false, H: false }, intent = (w) => ({ axis: 0, side: 0, step: 0, block: block[w], attack: null, head: false });
ai.update = () => intent('H');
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
  [0, orb([-12, 8], [4.5, 3.9], 1.15, 1.08, 38)], [4.25, orb([40, 28], [3.9, 3.6], 1.1, 1.1, 38)], [6.15, orb([-32, -14], [4, 3.6], [0.65, 0.9], 1.15, 40)],
  [9.95, orb([8, -8], [4.6, 4.3], 1.1, 1.08, 38)], [12.8, orb([-44, -30], [4.3, 4], 0.9, 1.12, 40)], [15.3, orb([2, -4], [3.9, 3.3], 1.1, 1.15, 38)],
  [34.05, orb([-16, 18], [4.2, 3.6], 1.1, 1.1, 38)], [41.55, orb([46, 36], [4, 3.7], 0.9, 1.18, 40)], [43.35, orb([-38, -20], [4.1, 3.7], 0.5, 1.18, 40)],
  [45.1, orb([12, 0], [4.3, 4], 1.1, 1.1, 38)], [46.75, orb([-26, -6], [4.8, 4.4], 1, 1.08, 38)], [50.05, orb([38, 8], [4.1, 4.3], [0.5, 1], [1.2, 0.95], 40)],
];

/* ------------------------------------------------ cảnh đang chơi trên điện thoại */
const PLAY = [16.75, 34.05]; // phách: đoạn này của trận xem qua màn hình người chơi XANH
const PAD = { nhanh: 'truoc', tat: 'sau', ap: 'sau', che: 'che', dap: 'che', tuyt: 'tuyt', lai: 'tuyt', dam: 'truoc', xoay: 'sau' };
const later = (s, f) => setTimeout(f, s * 1000);
const $ = (q) => document.querySelector(q);
const finger = (cls) => { const e = document.createElement('div'); e.className = 'finger ' + cls; document.getElementById('app').append(e); return { e, x: 0, y: 0, to: null }; };
const thumbs = { l: finger('l'), r: finger('r') };
const centre = (e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
/** Ngón tay tới chỗ `e` rồi ấn. */
function press(e, hold = 0.16) { const f = thumbs.r; f.to = centre(e); f.e.classList.add('down'); e.classList.add('down'); later(hold, () => { f.e.classList.remove('down'); e.classList.remove('down'); }); }
const lean = (x, y) => { touch.stick.classList.toggle('on', !!(x || y)); touch.head = y < 0; touch.stick.classList.toggle('head', y < 0); touch.knob.style.transform = `translate(${x}px, ${y}px)`; };
/** Mỗi đòn của XANH trong bài đấu → bấm đúng nút đó, nhắm mặt thì gạt cần lên trước; né thì gạt cần ra sau. */
const taps = () => FIGHT.flatMap(([b, who, id, reply]) => {
  if (who === 'H') return reply === 'ne' ? [[b * B - 0.13, () => { lean(-46, 0); later(0.2, () => lean(0, 0)); }]] : [];
  const mv = id.replace('+', ''), key = PAD[mv] || PAD[mv.replace(/_.*/, '')], t = b * B - (id[0] === '+' || id === '>' ? 0 : MOVES[mv].startup + 0.02), head = /_mat/.test(mv) || mv === 'lai';
  return [...(head ? [[t - 0.16, () => { lean(0, -46); later(0.34, () => lean(0, 0)); }]] : []), [t, () => { if (key) press($('.pad.' + key)); else { lean(46, 0); later(0.34, () => lean(0, 0)); } }]]; // áp sát, đẩy: gạt cần tới
});
function moveThumbs() {
  const knob = centre(touch.knob);
  thumbs.l.to = knob;
  for (const f of Object.values(thumbs)) if (f.to) { const k = f.x ? 0.42 : 1; f.x += (f.to[0] - f.x) * k; f.y += (f.to[1] - f.y) * k; f.e.style.transform = `translate(${f.x}px, ${f.y}px) scale(${f.e.classList.contains('down') ? 0.84 : 1})`; }
  thumbs.l.e.hidden = thumbs.r.e.hidden = false;
  if (touch.el.classList.contains('hidden')) thumbs.l.e.hidden = true;
}
/** Bật/tắt màn hình điện thoại; máy quay trở lại góc của game. */
let phone = false;
function setPhone(on, cam) {
  phone = on;
  stage.phone(on ? 1.96 : 0);
  document.body.classList.toggle('film-phone', on);
  // chữ cũ đã ẩn không được chạy lại
  for (const e of document.querySelectorAll('.go')) e.classList.remove('go');
  for (const e of document.querySelectorAll('.pop')) e.remove();
  touch.show(on && !!combat.match && cur.id === 'danh');
  thumbs.r.x = thumbs.l.x = 0; thumbs.r.to = on ? centre($('.pad.sau')) : null;
  engine.renderer.setPixelRatio(on ? 3 : 2);
  engine._resize();
  rig.play(on ? null : cam);
}
/** Các bước vào một trận online, đúng màn hình của game. */
const say = (q, v) => () => { $(q).value !== undefined ? ($(q).value = v) : ($(q).textContent = v); };
const button = (act) => $(`.screen:not(.hidden) [data-act="${act}"]`);
const tapOn = (act, then) => () => { thumbs.r.to = centre(button(act)); later(0.24, () => { press(button(act), 0.14); sfx.click(); later(0.16, then); }); };
const ONLINE = [
  [0.6, tapOn('online', () => { menu.show('online'); $('#on-name').value = ''; $('#on-me').textContent = ''; })],
  ...['M', 'Mi', 'Min', 'Minh'].map((v, i) => [2.4 + i * 0.4, say('#on-name', v)]),
  [4, say('#on-me', '1240 điểm · hạng 8 · 31 thắng 19 thua')],
  [4.5, tapOn('find', () => { $('#on-count').textContent = 5; menu.show('search'); thumbs.r.to = [620, 330]; })],
  [7.6, say('#on-count', 4)],
  [8.8, () => { thumbs.r.to = null; thumbs.r.e.style.opacity = 0; lobby.onMatch({ id: 'phim', side: 'chung', bot: false, secs: 60, seed: 1, ranked: true, names: { chung: { name: 'Minh', pts: 1240 }, hong: { name: 'Khoa', pts: 1228 } } }, null); }],
];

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
  { id: 'danh', beats: FIGHT_BEATS, pre: 0.4, setup() { place(-1.05, 1.05, 'ready'); combat.phaseT = 0.42; }, at: [...cues(), ...taps()].sort((a, b) => a[0] - b[0]), phone: (t) => t >= PLAY[0] * B && t < PLAY[1] * B,
    cam: (t, len) => {
      const i = CUTS.findLastIndex(([b]) => b * B <= t), from = CUTS[i][0] * B, to = i + 1 < CUTS.length ? CUTS[i + 1][0] * B : from + 4 * B;
      if (i !== shown) { shown = i; mid = null; rig.cut(); }
      return CUTS[i][1](t - from, to - from);
    } },
  { id: 'thang', beats: 7, bare: 1, pre: 0.3,
    setup() { const s = combat.match.current.scores; place(-0.75, 2.65, 'intro', [s.chung, s.hong]); chung.celebrate(true); hong.celebrate(false); referee.signal('winchung'); arena.cheer(1); },
    cam: fixed([0.7, 0.8, 3.1], [0.35, 1.3, 2.7], [-0.1, 1.3, -0.4], [-0.15, 1.42, -0.4], [46, 42]) },
  { id: 'online', beats: 14, pre: 0.4, phone: () => true, setup() { menu.cb.onMenu(); menu.show('main'); referee.reset(); arena.score(['ONLINE', 0, 0]); }, at: ONLINE.map(([b, f]) => [b * B, f]) },
];
let shown = -1, acc = 0;
for (const s of SHOTS) { s.from = Math.round(acc * B * FPS); acc += s.beats; s.to = Math.round(acc * B * FPS); }
export const TOTAL = SHOTS.at(-1).to;

// Cảnh quay thì không chữ, chỉ giữ bảng điểm nhỏ; cảnh trên điện thoại thì để nguyên giao diện game
document.head.insertAdjacentHTML('beforeend', `<style>
  .skip, #rotate-notice { display: none !important; }
  body:not(.film-phone) :is(.pause, .touch, .finger, .screen, .pop, .callout, #announce, .warn, .toast, .sb-title, .sb-tag) { display: none !important; }
  .film-bare #hud { display: none !important; }
  :root { --cond: 'Helvetica Neue'; } #hud *, .screen *, .touch * { font-stretch: condensed; } .sb-row b, .sb-foot b { font-weight: 800; }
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
  stage.fade(Math.max(1 - ease(n / FPS / 1.1), ease((n / FPS - TOTAL / FPS + 0.7) / 0.6)));
  if (phone) moveThumbs();
  window.__vt.seek();
  if (draw) { engine.render(); if (phone) stage.back(engine.renderer.domElement); }
  n++;
}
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
window.__vt.on = true;
engine.renderer.setPixelRatio(2);
engine._resize();
