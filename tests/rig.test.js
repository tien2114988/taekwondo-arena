import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { Rig } from '../src/fighters/rig.js';
import { MOVES } from '../src/combat/config.js';
import * as P from '../src/fighters/poses.js';

globalThis.self ??= globalThis;
const b = readFileSync('public/assets/fighter.glb');
const gltf = await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), '');
const model = gltf.scene, rig = new Rig(model);
const at = (n) => model.getObjectByName(n).getWorldPosition(new THREE.Vector3());

/** Mọi khung hình của mọi đòn: [tên, pose]. */
function* frames() {
  yield ['STANCE', P.STANCE]; yield ['BLOCK', P.BLOCK];
  for (let t = 0; t < 3.3; t += 0.1) yield [`thủ ${t.toFixed(1)}`, P.idlePose(t)];
  for (let u = 0; u <= 1; u += 0.1) { yield [`trúng giáp ${u.toFixed(1)}`, P.hitPose('body', u)]; yield [`trúng mặt ${u.toFixed(1)}`, P.hitPose('head', u)]; yield [`lùi ${u.toFixed(1)}`, P.stepPose(true, u)]; yield [`tới ${u.toFixed(1)}`, P.stepPose(false, u)]; }
  for (const m of Object.values(MOVES)) {
    const k = P.buildKeys(m);
    for (const ph of ['startup', 'active', 'recovery']) for (let u = 0; u <= 1; u += ph === 'active' ? 2 : 0.1) yield [`${m.id} ${ph} ${u.toFixed(1)}`, P.sampleMove(k, P.STANCE, ph, u), false, m, ph];
  }
}
const pose = (p, mir = false) => { rig.beforeMixer(); rig.apply(p, mir, 1); model.updateMatrixWorld(true); };

describe('tư thế nhân vật', () => {
  it('tay không bao giờ xuyên giáp', () => {
    const bad = [];
    for (const [n, p] of frames()) for (const mir of [false, true]) {
      pose(p, mir);
      for (const s of ['Left', 'Right']) { const d = rig.armSink(at(s + 'Arm'), at(s + 'ForeArm'), at(s + 'Hand')); if (d > 0.012) bad.push(`${n} ${s} ${(d * 100).toFixed(1)}cm`); }
    }
    expect(bad).toEqual([]);
  });
  it('bàn chân không lún sàn và chân trụ chạm sàn', () => {
    const bad = [];
    for (const [n, p, , m] of frames()) {
      pose(p);
      const y = ['Left', 'Right'].map((s) => Math.min(at(s + 'ToeBase').y - 0.022, at(s + 'Foot').y - 0.085)), low = Math.min(...y);
      if (low < -0.02) bad.push(`${n} lún ${(low * 100).toFixed(1)}cm`);
      if (m && !n.includes('startup 0.0') && low > 0.045) bad.push(`${n} lơ lửng ${(low * 100).toFixed(1)}cm`);
    }
    expect(bad).toEqual([]);
  });
  it('bàn chân / nắm tay tới đúng điểm va chạm', () => {
    for (const [n, p, , m, ph] of frames()) {
      if (ph !== 'active') continue;
      pose(p);
      const e = m.leg === 'hand' ? at('RightHand') : at((m.leg === 'front' ? 'Left' : 'Right') + 'Foot');
      expect(Math.hypot(e.x, e.y - m.y, e.z - m.ext), n).toBeLessThan(0.14);
    }
  });
});
