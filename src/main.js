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
import { CombatFX } from './combat/fx.js';
import { Combat } from './combat/combat.js';

const canvas = document.getElementById('game-canvas');
const engine = new Engine(canvas);
const arena = new Arena(engine.scene);
const rig = new CameraRig(engine.camera);
const input = new Input();

const loadingEl = document.getElementById('loading');
const barEl = loadingEl?.querySelector('.bar > i');
const txtEl = loadingEl?.querySelector('.txt');

async function boot() {
  const store = await new AssetStore().load((p, label) => {
    if (barEl) barEl.style.width = Math.round(p * 100) + '%';
    if (txtEl) txtEl.textContent = 'Đang nạp: ' + label;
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

  let t = 0;
  engine.onUpdate((dt) => {
    t += dt;
    fx.update(dt); // hiệu ứng theo thời gian thật
    const dtGame = dt * fx.timeScale; // hit-stop / slow-mo
    input.update();

    apply(chung, p1.update());
    apply(hong, hongIsAI ? ai.update(dtGame) : p2.update());

    chung.update(dtGame, hong);
    hong.update(dtGame, chung);
    updateChung();
    updateHong();

    combat.update(dtGame, { chung, hong });
    arena.update(dt, t);
    rig.update(chung.root.position, hong.root.position, dt);
  });

  engine.start();
  loadingEl?.classList.add('hidden');
  window.__game = {
    engine, arena, rig, input, store, chung, hong, p1, p2, ai, hud, fx, combat,
    get match() { return combat.match; },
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
