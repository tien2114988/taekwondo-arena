import { Engine } from './core/engine.js';
import { Arena } from './core/arena.js';
import { Referee } from './core/referee.js';
import { CameraRig } from './core/cameraRig.js';
import { Intro } from './core/intro.js';
import { settings, setSetting, onSettings } from './core/settings.js';
import { Keyboard, PlayerInput } from './input/keyboard.js';
import { TouchPad } from './input/touch.js';
import { isTouchDevice, isPortraitTouch } from './input/index.js';
import { AIController, AI_PRESETS, presetFor } from './ai/aiController.js';
import { Training } from './ai/training.js';
import { AssetStore } from './fighters/assetStore.js';
import { Fighter } from './fighters/fighter.js';
import { NO_INTENT } from './fighters/fighterCore.js';
import { CFG, RULES } from './combat/config.js';
import { Combat } from './combat/combat.js';
import { CombatFX } from './combat/fx.js';
import { Hud } from './ui/hud.js';
import { Menu } from './ui/menu.js';
import { Lobby } from './ui/lobby.js';
import { SERVER } from './net/online.js';
import { stateHash } from './net/lockstep.js';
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
const CARD = 2.6;     // giây hiện bảng tên hai người trước trận online
const SILENT = 8000;  // mili giây không nghe thấy đối thủ thì coi như họ đã rời trận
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

  const kb = new Keyboard(), player = new PlayerInput(kb), touch = new TouchPad(root);
  hud.onLesson = (l) => touch.hint(l?.btn, l?.head, l?.fwd);
  const ai = new AIController(hong), demo = new AIController(chung);

  let mode = { type: 'demo' }, paused = false, overT = -1, acc = 0;
  let net = null, flip = false, cardT = 0; // trận online: đường nối, mình là HONG (nhìn từ phía bên kia sàn), giờ hiện bảng tên

  /** Trọng tài ra hiệu, khán giả phản ứng theo diễn biến. */
  function react(e) {
    const seen = (s) => (flip ? { chung: 'hong', hong: 'chung' }[s] || s : s); // trọng tài đứng phía bên kia thì tay trái phải đổi chỗ
    if (e.type === 'hit') arena.cheer(e.move.zone === 'head' || e.move.spin ? 1 : 0.45);
    else if (e.type === 'dodge' && e.perfect) arena.cheer(0.5);
    else if (e.type === 'shijak' || e.type === 'kyesok') { referee.signal('shijak'); if (mode.type === 'ai' || mode.type === 'demo') ai.reset(); if (mode.type === 'demo') demo.reset(); } // reset đặt lại tốc độ đòn của võ sĩ đó
    else if (e.type === 'kalyeo') referee.signal('kalyeo');
    else if (e.type === 'gonggyeok') referee.signal('gonggyeok');
    else if (e.type === 'gamjeom') referee.signal(seen(e.side));
    else if (e.type === 'round') {
      referee.signal('win' + seen(e.side));
      arena.cheer(1);
      // nghỉ giữa hiệp: máy quay lướt chậm quanh hai người
      if (combat.match.phase === 'rest') { touch.show(false); rig.play((t) => ({ pos: [Math.sin(t * 0.12 - 0.5) * 6.4, 2.1, Math.cos(t * 0.12 - 0.5) * 6.4], look: [0, 1, 0], fov: 38 })); }
    } else if (e.type === 'ready') { referee.reset(); rig.play(null); hud.roundStats(null); showPads(); }
  }

  /** Sau menu là hai võ sĩ máy đấu biểu diễn, không tiếng, không điểm. */
  function startDemo() {
    if (intro.on) intro.stop();
    leaveNet();
    mode = { type: 'demo' };
    rig.play(null);
    paused = false; overT = -1;
    hud.lesson(null); hud.show(false);
    touch.show(false);
    chung.ring.visible = hong.ring.visible = false;
    fx.buzzSides = []; sfx.muted = true;
    combat.reset({ chung, hong }, { training: true });
    chung.auto = hong.auto = false;
    ai.setDifficulty('normal'); demo.setDifficulty('normal');
  }

  function leaveNet() { net = null; flip = false; cardT = 0; lobby?.end(); hud.online(null); combat.rng = Math.random; RULES.roundDuration = settings.roundSeconds; }

  function showPads() { if (isTouchDevice() && mode.type !== 'demo') touch.show(true); }

  function startMatch(m) {
    leaveNet();
    sfx.muted = false;
    sfx.ensure();
    if (isTouchDevice()) enterImmersive();
    mode = m; paused = false; overT = -1; acc = 0;
    hud.clear(); hud.lesson(null); hud.show(true);
    fx.buzzSides = ['chung'];
    const title = 'Trận chung kết';
    hud.names(title, 'BẠN', m.type === 'ai' ? 'MÁY' : 'HONG');
    touch.show(false);
    if (m.type === 'train') showPads();
    if (intro.on) intro.stop();
    rig.play(null);
    kb.drain(); player.reset();
    chung.tempo = hong.tempo = 1;
    combat.reset({ chung, hong }, { training: m.type === 'train', intro: m.type !== 'train' });
    chung.auto = true; hong.auto = false;
    if (m.type !== 'train') intro.start({ title: `${title} · thắng 2/3 hiệp`, chung: ['BẠN', 'Giáp xanh · CHUNG'], hong: [`MÁY (${AI_PRESETS[m.difficulty].label})`, 'Giáp đỏ · HONG'] });
    if (m.type === 'ai') ai.setDifficulty(m.difficulty);
    if (m.type === 'train') training.start(m.lesson, hong);
    chung.ring.visible = m.type === 'train' || m.difficulty === 'easy';
    hong.ring.visible = m.type === 'train';
  }

  /** Trận online do máy chủ ghép. `link` = đường nối sang máy kia, null nếu đối thủ là máy. */
  function startOnline(m, link) {
    sfx.muted = false;
    if (intro.on) intro.stop();
    mode = { type: m.bot ? 'ai' : 'net', online: m };
    net = link; flip = m.side === 'hong';
    paused = false; overT = -1; acc = 0; cardT = CARD;
    hud.clear(); hud.lesson(null); hud.online(m.side); hud.show(true);
    fx.buzzSides = [m.side];
    touch.show(false);
    kb.drain(); player.reset();
    RULES.roundDuration = m.secs;
    let s = m.seed; // số ngẫu nhiên duy nhất trong trận (hoà mọi mặt) phải giống nhau ở hai máy
    combat.rng = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32;
    chung.tempo = hong.tempo = 1;
    combat.reset({ chung, hong }, { intro: true });
    chung.auto = true; hong.auto = !m.bot;
    if (m.bot) ai.setDifficulty(presetFor(m.names.chung.pts));
    chung.ring.visible = hong.ring.visible = false;
    const { chung: a, hong: b } = m.names, title = m.ranked ? 'Đấu xếp hạng' : 'Đấu giao hữu', sub = (n, side) => `${n.pts} điểm${side === m.side ? ' · Bạn' : m.bot ? ' · Cùng trình' : ''}`;
    hud.names(title, a.name, b.name);
    hud.versus({ title: `${title} · thắng 2/3 hiệp`, chung: [a.name, sub(a, 'chung')], hong: [b.name, sub(b, 'hong')] });
    const z = flip ? -1 : 1;
    rig.play((t) => ({ pos: [z * (-1.6 + t * 0.35), 1.9, z * (6.6 - t * 0.35)], look: [0, 1.05, 0], fov: 40 }));
    arena.cheer(1);
    menu.show(null);
  }

  /** Trận online dừng giữa chừng. */
  function stopOnline(title, reason) {
    const info = { side: mode.online.side, room: !mode.online.ranked };
    net = null; cardT = 0;
    paused = true;
    touch.show(false); hud.show(false);
    menu.stopped(title, reason, info);
  }

  /** Máy chủ đã chốt kết quả. */
  function rated(r) {
    if (combat.match.phase !== 'over') stopOnline(r.win === null ? 'Trận bị huỷ' : r.win ? 'Bạn thắng' : 'Bạn thua', r.left && r.win ? 'Đối thủ đã rời trận' : r.win === null ? 'Kết quả hai máy báo không khớp' : 'Máy chủ đã chốt kết quả');
    ratedText = r.win === null ? 'Trận không tính điểm.' : r.ranked ? `${r.delta > 0 ? '+' : ''}${r.delta} điểm · còn ${r.pts} · hạng ${r.rank}`.replace('còn', r.delta > 0 ? 'được' : 'còn') : '';
    menu.points(ratedText);
  }
  let ratedText = null;

  function pause() {
    if (mode.online) { // không dừng được trận online, chỉ hỏi có muốn rời không
      if (overT < 0 && !paused && menu.current !== 'leave') { document.getElementById('on-leave').textContent = mode.online.ranked ? 'Trận vẫn đang chạy. Rời đi là thua và mất điểm.' : 'Trận vẫn đang chạy. Rời đi là thua.'; menu.show('leave'); }
      return;
    }
    if (paused || mode.type === 'demo' || combat.match.phase === 'over' || overT >= 0) return;
    paused = true;
    menu.show('pause');
  }
  function resume() { paused = false; kb.drain(); touch.reset(); }

  let lobby = null;
  const menu = new Menu(root, { onStart: startMatch, onResume: resume, onMenu: startDemo, onAct: (act, data) => { if (act === 'quit' && mode.online && !mode.online.ranked) lobby.act('exit'); return !!lobby?.act(act, data); } });
  addEventListener('keydown', (e) => {
    if (e.code === 'Escape') { if (menu.current === 'leave') menu.show(null); else if (mode.online || !paused) pause(); else { menu.show(null); resume(); } }
    if (e.code === 'Enter' && !paused && !mode.online) skip();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden && !mode.online) pause(); });
  addEventListener('resize', () => { if (isPortraitTouch() && !mode.online) pause(); });
  onSettings((s) => engine.setQuality(s.quality));

  /** Gộp bàn phím/tay cầm với cảm ứng. */
  const merge = (a, b) => ({ axis: a.axis || b.axis, side: a.side || b.side, step: a.step || b.step, block: a.block || b.block, attack: a.attack || b.attack, head: a.attack ? a.head : b.head });
  const turned = (it) => (flip ? { ...it, axis: -it.axis, side: -it.side, step: -it.step } : it); // HONG nhìn từ phía kia nên trái/phải, xa/gần ngược lại
  const once = (it) => ({ ...it, step: 0, attack: null });

  /** Một khung hình của trận đấu với người: chạy khi đã có nút của cả hai. */
  function runNet(dt, me) {
    if (combat.match.phase === 'over') { net.flush(); return void (acc += dt); } // ngã ngũ rồi thì tự diễn nốt, không cần nút của ai
    if (cardT > 0) return net.flush();
    net.update(dt, turned(me), (mine, theirs) => combat.update(STEP, flip ? { chung: theirs, hong: mine } : { chung: mine, hong: theirs }), () => stateHash(combat));
    if (net.desync) { lobby.report(true); return stopOnline('Trận bị huỷ', 'Hai máy tính ra kết quả khác nhau'); } // cả hai cùng báo thắng → máy chủ huỷ trận
    if (net.silent > SILENT) {
      if (lobby.online.open) { lobby.report(true); stopOnline('Bạn thắng', 'Đối thủ mất kết nối'); } else stopOnline('Mất kết nối', 'Mạng của bạn bị ngắt giữa trận');
    } else if (net.silent > 900) hud.toast('Mạng chậm, đang chờ đối thủ');
  }

  engine.onUpdate((dt) => {
    fx.update(dt);
    if (cardT > 0 && (cardT -= dt) <= 0) { if (net && !net.heard && net.silent < SILENT) cardT = 0.1; else { hud.versus(null); combat.enterReady(); } }
    if (!paused) {
      const events = kb.drain();
      let me = mode.type === 'demo' ? null : merge(player.read(dt, events, 1), touch.read());
      if (me) touch.label(chung.gapTo(hong), me);
      if (menu.current === 'leave') me = NO_INTENT;
      if (net) runNet(dt, me);
      else if (cardT <= 0) acc += dt;
      while (acc >= STEP) {
        acc -= STEP;
        combat.update(STEP, {
          chung: net ? NO_INTENT : me || demo.update(STEP, hong),
          hong: net ? NO_INTENT : mode.type === 'train' ? training.update(STEP, chung) : ai.update(STEP, chung),
        });
        if (me) me = once(me);
      }
      // màn hình 120Hz+: khung không có bước mô phỏng nào vẫn phải nhớ nút bấm
      if (net) { /* Lockstep tự nhớ */ } else if (me?.attack) chung.buffer({ attack: me.attack, head: me.head }); else if (me?.step) chung.buffer({ step: me.step });
      intro.update(dt);
      chung.render(dt, hong);
      hong.render(dt, chung);
      if (flip) referee.update(dt, hong, chung, combat.count); else referee.update(dt, chung, hong, combat.count);
      if (mode.type === 'ai' || mode.type === 'net') { hud.sync(combat.match); const r = combat.match.phase === 'rest' ? combat.match.rounds.at(-1) : combat.match.current; arena.score([combat.match.phase === 'intro' ? (mode.online ? 'ONLINE' : 'CHUNG KẾT') : `HIỆP ${r.index} · ${hud.el.time.textContent}`, r.scores.chung, r.scores.hong]); }

      // chờ một giây cho máy kia chạy nốt rồi mới báo, vì báo xong là máy chủ thôi chuyển nút
      if (mode.online && overT >= 0 && overT < 3.6) lobby.report(combat.match.winner === mode.online.side);
      if (overT < 0 && combat.match.phase === 'over') { overT = 4.6; ratedText = null; if (menu.current === 'leave') menu.show(null); }
      else if (overT >= 0 && (overT -= dt) < 0) {
        touch.show(false);
        hud.show(false);
        if (mode.type === 'train') { paused = true; menu.passed(mode.lesson); }
        else { overT = 1e9; menu.result(combat.match, mode.online && { side: mode.online.side, room: !mode.online.ranked }); if (ratedText !== null) menu.points(ratedText); }
      }
    }
    if (flip) rig.update(hong.root.position, chung.root.position, dt); else rig.update(chung.root.position, hong.root.position, dt);
    engine.focus = engine.camera.position.distanceTo(rig.target);
    arena.update(dt, engine.camera);
  });

  startDemo();
  menu.show('main');
  if (SERVER) lobby = new Lobby({ menu, onMatch: startOnline, onRated: rated, onCheck: () => { if (net && net.silent < 3000 && combat.match.phase !== 'over') lobby.playing(); }, onKicked: startDemo, onLeave: startDemo, onGesture: () => { if (isTouchDevice()) enterImmersive(); } });
  engine.start();
  loading.classList.add('hidden');
  if (import.meta.env.DEV) window.__game = { engine, rig, chung, hong, ai, fx, arena, referee, combat, training, menu, startMatch, touch, get lobby() { return lobby; }, get net() { return net; }, get mode() { return mode; } };
}

boot().catch((e) => {
  console.error(e);
  loading.querySelector('.txt').textContent = 'Không tải được game. Kiểm tra mạng rồi mở lại trang.';
});
