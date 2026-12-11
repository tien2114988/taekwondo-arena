import * as THREE from 'three';
import { Engine } from './core/engine.js';
import { Arena } from './core/arena.js';
import { CameraRig } from './core/cameraRig.js';
import { Input, P1_KEYS } from './core/input.js';
import { AssetStore } from './fighters/assetStore.js';
import { Fighter } from './fighters/fighter.js';
import { dressFighter } from './fighters/appearance.js';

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

  let t = 0;
  engine.onUpdate((dt) => {
    t += dt;
    input.update();

    // điều khiển tạm thời để kiểm tra (P1)
    const axis = (input.isDown(P1_KEYS.right) ? 1 : 0) - (input.isDown(P1_KEYS.left) ? 1 : 0);
    chung.setIntent({
      worldAxis: axis,
      block: input.isDown(P1_KEYS.block),
      step: input.wasPressed(P1_KEYS.forward),
      stepDir: axis === 0 ? 1 : axis,
    });
    if (input.wasPressed(P1_KEYS.punch)) chung.tryAttack('jab');
    if (input.wasPressed(P1_KEYS.roundhouse)) chung.tryAttack('roundhouse_body');
    if (input.wasPressed(P1_KEYS.frontKick)) chung.tryAttack('front_kick');
    if (input.wasPressed(P1_KEYS.axeKick)) chung.tryAttack('axe_kick');
    if (input.wasPressed(P1_KEYS.spinKick)) chung.tryAttack('spin_kick');

    hong.setIntent({ worldAxis: 0 });

    chung.update(dt, hong);
    hong.update(dt, chung);
    updateChung();
    updateHong();

    arena.update(dt, t);
    rig.update(chung.root.position, hong.root.position, dt);
  });

  engine.start();
  loadingEl?.classList.add('hidden');
  window.__game = { engine, arena, rig, input, store, chung, hong };
  console.log('[game] nạp xong. clips =', [...store.clips.keys()].join(', '));
}

boot().catch((e) => {
  console.error(e);
  if (txtEl) txtEl.textContent = 'LỖI: ' + e.message;
});
