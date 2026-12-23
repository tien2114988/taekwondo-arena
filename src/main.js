import { Engine } from './core/engine.js';
import { Arena } from './core/arena.js';
import { Referee } from './core/referee.js';
import { CameraRig } from './core/cameraRig.js';
import { Intro } from './core/intro.js';
import { settings, setSetting, onSettings } from './core/settings.js';
import { Keyboard, PlayerInput, KEYS } from './input/keyboard.js';
import { TouchPad } from './input/touch.js';
import { isTouchDevice, isPortraitTouch } from './input/index.js';
import { AIController, AI_PRESETS } from './ai/aiController.js';
import { Training } from './ai/training.js';
import { AssetStore } from './fighters/assetStore.js';
import { Fighter } from './fighters/fighter.js';
import { CFG } from './combat/config.js';
import { Combat } from './combat/combat.js';
import { CombatFX } from './combat/fx.js';
import { Hud } from './ui/hud.js';
import { Menu } from './ui/menu.js';
import { sfx } from './audio/sfx.js';
import { initShell, enterImmersive } from './ui/shell.js';

initShell();
sfx.loadVolume();
const engine = new Engine(document.getElementById('game-canvas'));
const arena = new Arena(engine.scene, engine.farScene);
arena.reflections(engine.renderer, engine.scene, engine.farScene);
const rig = new CameraRig(engine.camera);
const root = document.getElementById('ui-root');
const loading = document.getElementById('loading');
const STEP = 1 / 120; // bước mô phỏng cố định: khung hình tụt cũng không đổi kết quả né/trúng

async function boot() {
  const store = await new AssetStore().load((p) => {
    loading.querySelector('.bar > i').style.width = Math.round(p * 100) + '%';
    loading.querySelector('.txt').textContent = `Đang tải ${Math.round(p * 100)}%`;
  });
  const chung = new Fighter(engine.scene, store, 'chung'), hong = new Fighter(engine.scene, store, 'hong');
  const referee = new Referee(engine.scene, store);
  const hud = new Hud(root, { onPause: () => pause(), onSkip: () => skip() });
  const fx = new CombatFX(engine.scene, engine.camera, rig, hud);
  const training = new Training({
    hud,
    onDone: (i) => { if (!settings.lessons.includes(i)) setSetting('lessons', [...settings.lessons, i]); overT = 1.6; },
  });
  const combat = new Combat({ fx, hud, onEvent: (e) => { react(e); if (mode.type === 'train') training.onEvent(e); } });

  const intro = new Intro({ rig, hud, arena, referee, chung, hong, onEnd: (atMarks) => { combat.enterReady(atMarks); showPads(); } });
  const skip = () => { intro.skip(); combat.skipRest(); };

  const kb = new Keyboard(), p1 = new PlayerInput(kb, KEYS.p1, 0), p2 = new PlayerInput(kb, KEYS.p2, 1);
  const pads = { solo: new TouchPad(root, 'full', 1), left: new TouchPad(root, 'left', 1), right: new TouchPad(root, 'right', -1) };
  hud.onLesson = (l) => pads.solo.hint(l?.btn, l?.head);
  const ai = new AIController(hong), demo = new AIController(chung);

  let mode = { type: 'demo' }, paused = false, overT = -1, acc = 0;

  /** Trọng tài ra hiệu, khán giả phản ứng theo diễn biến. */
  function react(e) {
    if (e.type === 'hit') arena.cheer(e.move.zone === 'head' || e.move.spin ? 1 : 0.45);
    else if (e.type === 'dodge' && e.perfect) arena.cheer(0.5);
    else if (e.type === 'shijak' || e.type === 'kyesok') { referee.signal('shijak'); ai.reset(); demo.reset(); }
    else if (e.type === 'kalyeo') referee.signal('kalyeo');
    else if (e.type === 'gonggyeok') referee.signal('gonggyeok');
    else if (e.type === 'gamjeom') referee.signal(e.side);
    else if (e.type === 'round') {
      referee.signal('win' + e.side);
      arena.cheer(1);
      // nghỉ giữa hiệp: máy quay lướt chậm quanh hai người
      if (combat.match.phase === 'rest') { hidePads(); rig.play((t) => ({ pos: [Math.sin(t * 0.12 - 0.5) * 6.4, 2.1, Math.cos(t * 0.12 - 0.5) * 6.4], look: [0, 1, 0], fov: 38 })); }
    } else if (e.type === 'ready') { referee.reset(); rig.play(null); hud.roundStats(null); showPads(); }
  }

  /** Sau menu là hai võ sĩ máy đấu biểu diễn, không tiếng, không điểm. */
  function startDemo() {
    if (intro.on) intro.stop();
    mode = { type: 'demo' };
    rig.play(null);
    rig.lookOffset.y = 1.05;
    paused = false; overT = -1;
    hud.lesson(null); hud.show(false);
    hidePads();
    chung.ring.visible = hong.ring.visible = false;
    fx.reset(); fx.buzzSides = []; sfx.muted = true;
    combat.reset({ chung, hong }, { training: true });
    ai.setDifficulty('normal'); demo.setDifficulty('normal');
  }

  function hidePads() { for (const p of Object.values(pads)) p.show(false); }
  function showPads() { if (isTouchDevice() && mode.type !== 'demo') (mode.type === '2p' ? [pads.left, pads.right] : [pads.solo]).forEach((p) => p.show(true)); }

  function startMatch(m) {
    sfx.muted = false;
    sfx.ensure();
    if (isTouchDevice()) enterImmersive();
    mode = m; paused = false; overT = -1; acc = 0;
    fx.reset(); hud.clear(); hud.lesson(null); hud.show(true);
    fx.buzzSides = m.type === '2p' ? ['chung', 'hong'] : ['chung'];
    const title = m.type === '2p' ? 'Giao hữu 2 người' : 'Trận chung kết', a = m.type === '2p' ? 'CHUNG' : 'BẠN', b = m.type === 'ai' ? 'MÁY' : 'HONG';
    hud.names(title, a, b);
    hidePads();
    if (m.type === 'train') showPads();
    if (intro.on) intro.stop();
    rig.play(null);
    rig.lookOffset.y = isTouchDevice() && m.type === '2p' ? 0.6 : 1.05; // 2 người chung máy: nâng võ sĩ lên khỏi hai cụm nút
    kb.drain(); p1.reset(); p2.reset();
    chung.tempo = hong.tempo = 1;
    combat.reset({ chung, hong }, { training: m.type === 'train', intro: m.type !== 'train' });
    if (m.type !== 'train') intro.start({ title: `${title} · thắng 2/3 hiệp`, chung: [a, 'Giáp xanh · CHUNG'], hong: [m.type === 'ai' ? `${b} (${AI_PRESETS[m.difficulty].label})` : b, 'Giáp đỏ · HONG'] });
    if (m.type === 'ai') ai.setDifficulty(m.difficulty);
    if (m.type === 'train') training.start(m.lesson, hong);
    chung.ring.visible = m.type === 'train' || m.difficulty === 'easy';
    hong.ring.visible = m.type === 'train';
  }

  function pause() {
    if (paused || mode.type === 'demo' || combat.match.phase === 'over' || overT >= 0) return;
    paused = true;
    menu.show('pause');
  }
  function resume() { paused = false; kb.drain(); for (const p of Object.values(pads)) p.reset(); }

  const menu = new Menu(root, { onStart: startMatch, onResume: resume, onMenu: startDemo });
  addEventListener('keydown', (e) => {
    if (e.code === 'Escape') { if (paused) { menu.show(null); resume(); } else pause(); }
    if (e.code === 'Enter' && !paused) skip();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  addEventListener('resize', () => { if (isPortraitTouch()) pause(); });
  onSettings((s) => engine.setQuality(s.quality));

  /** Gộp bàn phím/tay cầm với cảm ứng. */
  const merge = (a, b) => ({ axis: a.axis || b.axis, side: a.side || b.side, step: a.step || b.step, block: a.block || b.block, attack: a.attack || b.attack, head: a.attack ? a.head : b.head });
  const once = (it) => ({ ...it, step: 0, attack: null });

  engine.onUpdate((dt) => {
    fx.update(dt);
    if (!paused) {
      const events = kb.drain(), two = mode.type === '2p';
      let h1 = null, h2 = null;
      if (mode.type !== 'demo') h1 = merge(p1.read(dt, events, chung.facing), (two ? pads.left : pads.solo).read());
      if (two) h2 = merge(p2.read(dt, events, hong.facing), pads.right.read());
      // nút bấm lúc hit-stop không bị mất: ghi vào bộ đệm của võ sĩ ngay
      for (const p of Object.values(pads)) p.label(chung.gapTo(hong) < CFG.clinch);
      const scaled = dt * fx.timeScale;
      if (scaled === 0) { for (const [f, h] of [[chung, h1], [hong, h2]]) if (h?.attack) f.buffer({ attack: h.attack, head: h.head }); else if (h?.step) f.buffer({ step: h.step }); }
      acc += scaled;
      while (acc >= STEP) {
        acc -= STEP;
        combat.update(STEP, {
          chung: h1 || demo.update(STEP, hong),
          hong: h2 || (mode.type === 'train' ? training.update(STEP, chung) : ai.update(STEP, chung)),
        });
        if (h1) h1 = once(h1);
        if (h2) h2 = once(h2);
      }
      // màn hình 120Hz+: khung không có bước mô phỏng nào vẫn phải nhớ nút bấm
      if (h1?.attack) chung.buffer({ attack: h1.attack, head: h1.head }); else if (h1?.step) chung.buffer({ step: h1.step });
      if (h2?.attack) hong.buffer({ attack: h2.attack, head: h2.head }); else if (h2?.step) hong.buffer({ step: h2.step });
      intro.update(scaled);
      chung.render(scaled, hong);
      hong.render(scaled, chung);
      referee.update(scaled, chung, hong, combat.count);
      if (mode.type === 'ai' || two) { hud.sync(combat.match); const r = combat.match.phase === 'rest' ? combat.match.rounds.at(-1) : combat.match.current; arena.score([combat.match.phase === 'intro' ? 'CHUNG KẾT' : `HIỆP ${r.index} · ${hud.el.time.textContent}`, r.scores.chung, r.scores.hong]); }

      if (overT < 0 && combat.match.phase === 'over') overT = 4.6;
      else if (overT >= 0 && (overT -= dt) < 0) {
        hidePads();
        hud.show(false);
        if (mode.type === 'train') { paused = true; menu.passed(mode.lesson); }
        else { overT = 1e9; menu.result(combat.match); }
      }
    }
    rig.update(chung.root.position, hong.root.position, dt);
    engine.focus = engine.camera.position.distanceTo(rig.target);
    arena.update(dt, engine.camera);
  });

  startDemo();
  menu.show('main');
  engine.start();
  loading.classList.add('hidden');
  if (import.meta.env.DEV) window.__game = { engine, rig, chung, hong, ai, fx, arena, referee, combat, training, menu, startMatch, pads, get mode() { return mode; } };
}

boot().catch((e) => {
  console.error(e);
  loading.querySelector('.txt').textContent = 'Không tải được game. Kiểm tra mạng rồi mở lại trang.';
});
