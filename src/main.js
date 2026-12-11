import * as THREE from 'three';
import { Engine } from './core/engine.js';
import { Arena } from './core/arena.js';
import { CameraRig } from './core/cameraRig.js';
import { Input } from './core/input.js';

const canvas = document.getElementById('game-canvas');
const engine = new Engine(canvas);
const arena = new Arena(engine.scene);
const rig = new CameraRig(engine.camera);
const input = new Input();

// --- Placeholder võ sĩ (thay bằng model Mixamo ở M2) ---
const p1 = new THREE.Mesh(
  new THREE.CapsuleGeometry(0.28, 1.0, 6, 14),
  new THREE.MeshStandardMaterial({ color: 0x4da3ff, roughness: 0.6 })
);
p1.castShadow = true;
p1.position.set(-1.6, 0.9, 0);

const p2 = p1.clone();
p2.material = new THREE.MeshStandardMaterial({ color: 0xff5f7e, roughness: 0.6 });
p2.position.set(1.6, 0.9, 0);

engine.scene.add(p1, p2);

let t = 0;
engine.onUpdate((dt) => {
  t += dt;
  input.update();
  arena.update(dt, t);

  // di chuyển placeholder bằng phím để kiểm tra input
  const sp = 3 * dt;
  if (input.isDown(['KeyA'])) p1.position.x -= sp;
  if (input.isDown(['KeyD'])) p1.position.x += sp;
  if (input.isDown(['ArrowLeft'])) p2.position.x -= sp;
  if (input.isDown(['ArrowRight'])) p2.position.x += sp;

  rig.update(p1.position, p2.position, dt);
});

engine.start();

// Gỡ màn hình loading
const loading = document.getElementById('loading');
if (loading) loading.classList.add('hidden');

window.__game = { engine, arena, rig, input };
