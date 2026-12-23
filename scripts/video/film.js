/** Phim demo: chạy bài đấu dàn dựng trên chính game (window.__game, chỉ có ở dev) theo giờ ảo, mỗi lần gọi là một khung hình. */
import { renderAudio } from './audio.js';
import { B, FIGHT_BEATS, cues } from './fight.js';
import { sfx } from '/src/audio/sfx.js';

export const FPS = 60;
const { engine, rig, chung, hong, ai, combat, arena, referee, touch, startMatch } = window.__game;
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
  [16.75, orb([40, 18], [3.5, 3.1], 1.35, 1.15, 40)], [21.9, orb([-20, -36], [3.5, 3.2], 1.15, 1.2, 40)], [24.35, orb([32, 20], [3.5, 3.1], 0.95, 1.2, 40)],
  [26.75, orb([-12, 8], [4.6, 4], 0.8, 1.1, 38)], [29.75, orb([-44, -30], [4.1, 3.8], 0.55, 1.18, 40)], [31.55, orb([26, 8], [4, 3.7], 1.1, 1.12, 38)],
  [34.05, orb([-16, 18], [4.2, 3.6], 1.1, 1.1, 38)], [41.55, orb([46, 36], [4, 3.7], 0.9, 1.18, 40)], [43.35, orb([-38, -20], [4.1, 3.7], 0.5, 1.18, 40)],
  [45.1, orb([12, 0], [4.3, 4], 1.1, 1.1, 38)], [46.75, orb([-26, -6], [4.8, 4.4], 1, 1.08, 38)], [50.05, orb([38, 8], [4.1, 4.3], [0.5, 1], [1.2, 0.95], 40)],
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
  { id: 'danh', beats: FIGHT_BEATS, pre: 0.4, setup() { place(-1.05, 1.05, 'ready'); combat.phaseT = 0.42; }, at: cues(),
    cam: (t, len) => {
      const i = CUTS.findLastIndex(([b]) => b * B <= t), from = CUTS[i][0] * B, to = i + 1 < CUTS.length ? CUTS[i + 1][0] * B : from + 4 * B;
      if (i !== shown) { shown = i; mid = null; rig.cut(); }
      return CUTS[i][1](t - from, to - from);
    } },
  { id: 'thang', beats: 7, bare: 1, pre: 0.3,
    setup() { const s = combat.match.current.scores; place(-0.75, 2.65, 'intro', [s.chung, s.hong]); chung.celebrate(true); hong.celebrate(false); referee.signal('winchung'); arena.cheer(1); },
    cam: fixed([0.7, 0.8, 3.1], [0.35, 1.3, 2.7], [-0.1, 1.3, -0.4], [-0.15, 1.42, -0.4], [46, 42]) },
];
let shown = -1, acc = 0;
for (const s of SHOTS) { s.from = Math.round(acc * B * FPS); acc += s.beats; s.to = Math.round(acc * B * FPS); }
export const TOTAL = SHOTS.at(-1).to;

// Không chữ trên phim: chỉ giữ bảng điểm nhỏ của game trong lúc đấu
document.head.insertAdjacentHTML('beforeend', `<style>
  .pause, .skip, .touch, #rotate-notice, .screen, .pop, .callout, #announce, .warn, .toast, .sb-title, .sb-tag { display: none !important; }
  .film-bare #hud { display: none !important; }
  :root { --cond: 'Helvetica Neue'; } #hud * { font-stretch: condensed; } .scoreboard { zoom: 1.5; } .sb-row b, .sb-foot b { font-weight: 800; }
  #fade { position: absolute; inset: 0; z-index: 50; background: #05060f; pointer-events: none; }
</style>`);
const fade = document.createElement('div');
fade.id = 'fade';
document.getElementById('app').append(fade);

/* ------------------------------------------------ chạy từng khung */
const log = [], crowd = [];
let live = false, n = 0, cur = null, todo = [], clock = 0;
for (const k of ['punch', 'kick', 'headHit', 'block', 'whoosh', 'kiap', 'whistle', 'click', 'chime']) sfx[k] = () => { if (live) log.push([n / FPS, k]); };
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
    rig.play(() => s.cam(clock, len));
    for (let i = 0; i < s.pre * FPS; i++) sim(1 / FPS);
    live = true;
  }
  clock = t;
  while (todo.length && todo[0][0] <= t) todo.shift()[1](F);
  sim(1 / FPS);
  crowd.push(arena.level);
  fade.style.opacity = Math.max(1 - ease(n / FPS / 1.1), ease((n / FPS - TOTAL / FPS + 0.7) / 0.6));
  window.__vt.seek();
  if (draw) engine.render();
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
engine.renderer.setPixelRatio(2);
startMatch({ type: 'ai', difficulty: 'normal' });
dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter' }));
combat.hud.names('', 'XANH', 'ĐỎ');
window.__vt.on = true;
engine.renderer.setSize(innerWidth, innerHeight, false);
for (const k of ['farRT', 'blurRT']) engine[k].setSize(innerWidth, innerHeight);
engine.camera.aspect = innerWidth / innerHeight;
engine.camera.updateProjectionMatrix();
