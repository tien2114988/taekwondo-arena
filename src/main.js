import { Engine } from './core/engine.js';
import { Arena } from './core/arena.js';
import { CameraRig } from './core/cameraRig.js';
import { Input, P1_KEYS, P2_KEYS } from './core/input.js';
import { PlayerController } from './core/controllers.js';
import { AIController } from './ai/aiController.js';
import { AssetStore } from './fighters/assetStore.js';
import { Fighter } from './fighters/fighter.js';
import { dressFighter } from './fighters/appearance.js';
import { Hud } from './ui/hud.js';
import { Menu } from './ui/menu.js';
import { CombatFX } from './combat/fx.js';
import { Combat } from './combat/combat.js';
import { sfx } from './audio/sfx.js';
import { initShell, enterImmersive } from './ui/shell.js';

initShell(); // PWA + chặn zoom/cuộn + overlay "Xoay ngang"

const canvas = document.getElementById('game-canvas');const engine = new Engine(canvas);
const arena = new Arena(engine.scene);
const rig = new CameraRig(engine.camera);
const input = new Input();

const loadingEl = document.getElementById('loading');
const barEl = loadingEl?.querySelector('.bar > i');
const txtEl = loadingEl?.querySelector('.txt');

async function boot() {
  const store = await new AssetStore().load((p, label) => {
    if (barEl) barEl.style.width = Math.round(p * 100) + '%';
    if (txtEl) txtEl.textContent = `Đang nạp: ${label} · ${Math.round(p * 100)}%`;
  });

  const chung = new Fighter(engine.scene, store, 'chung');
  const hong = new Fighter(engine.scene, store, 'hong');
  chung.reset(-1.4, 0);
  hong.reset(1.4, 0);

  const updateChung = dressFighter(chung, 'chung');
  const updateHong = dressFighter(hong, 'hong');

  // M4: HUD + hiệu ứng + luật hiệp đấu
  const hud = new Hud(document.getElementById('ui-root'));
  const fx = new CombatFX(engine.scene, engine.camera, rig, hud);
  const combat = new Combat({ fx, hud });
  hud.show(false); // ẩn HUD khi đang ở menu

  // M3: cả hai bên đều là người chơi (P1 bàn phím+gamepad0, P2 mũi tên+gamepad1).
  // M5: hong mặc định là AI (chế độ 1 người); menu M6 sẽ chọn easy/normal/hard hoặc 2 người.
  const p1 = new PlayerController(input, P1_KEYS, 0);
  const p2 = new PlayerController(input, P2_KEYS, 1);
  const ai = new AIController(hong, 'normal', chung);
  let hongIsAI = true;

  const apply = (fighter, intent) => {
    fighter.setIntent(intent);
    if (intent.attack) {
      if (!fighter.tryAttack(intent.attack)) fighter.retarget(intent.attack);
    }
  };

  /* -------------------------------------------------- menu & trận đấu */
  let paused = true; // đứng ở menu cho tới khi người chơi chọn chế độ
  let overT = -1; // bộ đếm hiện màn hình kết quả sau khi trận xong

  const startMatch = (mode) => {
    sfx.ensure();
    enterImmersive(); // fullscreen + khoá hướng ngang (trong gesture của người chơi)
    ai.setDifficulty(mode.difficulty || 'normal');
    hongIsAI = mode.type === 'ai';
    menu.hideAll();
    hud.show(true);
    combat.reset({ chung, hong });
    paused = false;
    overT = -1;
  };

  const menu = new Menu(document.getElementById('ui-root'), {
    onStart: startMatch,
    onRestart: () => startMatch(menu.mode),
    onMenu: () => {
      paused = true;
      overT = -1;
      hud.show(false);
      combat.reset({ chung, hong });
      menu.showMain();
    },
  });
  menu.showMain();

  let t = 0;
  engine.onUpdate((dt) => {
    t += dt;
    fx.update(dt); // hiệu ứng theo thời gian thật
    const dtGame = dt * fx.timeScale; // hit-stop / slow-mo
    input.update();

    if (!paused) {
      apply(chung, p1.update());
      apply(hong, hongIsAI ? ai.update(dtGame, chung) : p2.update());
      combat.update(dtGame, { chung, hong });
    }

    chung.update(dtGame, hong);
    hong.update(dtGame, chung);
    updateChung();
    updateHong();

    arena.update(dt, t);
    rig.update(chung.root.position, hong.root.position, dt);

    // trận xong → ăn mừng 1 nhịp rồi hiện bảng kết quả
    if (!paused && combat.match.phase === 'over') {
      overT = overT < 0 ? 2.6 : overT - dt;
      if (overT <= 0) {
        paused = true;
        hud.show(false);
        menu.showResult(combat.match);
      }
    }
  });

  engine.start();
  loadingEl?.classList.add('hidden');
  window.__game = {
    engine, arena, rig, input, store, chung, hong, p1, p2, ai, hud, fx, combat, menu, sfx,
    get match() { return combat.match; },
    get paused() { return paused; },
    startMatch,
    setHongAI(v) { hongIsAI = !!v; },
    setAIDifficulty(d) { ai.setDifficulty(d); },
    get hongIsAI() { return hongIsAI; },
  };
  console.log('[game] nạp xong. clips =', [...store.clips.keys()].join(', '));
}

boot().catch((e) => {
  console.error(e);
  if (txtEl) txtEl.textContent = 'LỖI: ' + e.message;
});
