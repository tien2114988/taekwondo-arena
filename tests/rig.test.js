import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { Rig } from '../src/fighters/rig.js';
import { MOVES } from '../src/combat/config.js';
import * as P from '../src/fighters/poses.js';
import { Feet } from '../src/fighters/feet.js';

globalThis.self ??= globalThis;
const b = readFileSync('src/assets/fighter.glb');
const gltf = await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), '');
const model = gltf.scene, rig = new Rig(model);
const at = (n) => model.getObjectByName(n).getWorldPosition(new THREE.Vector3());

/** Mọi khung hình của mọi đòn: [tên, pose, đòn, đúng lúc chạm]. */
function* frames() {
  yield ['STANCE', P.STANCE]; yield ['BLOCK', P.BLOCK];
  for (let t = 0; t < 3.3; t += 0.1) yield [`thủ ${t.toFixed(1)}`, P.idlePose(t)];
  for (let u = 0; u <= 1; u += 0.1) { yield [`trúng giáp ${u.toFixed(1)}`, P.hitPose('body', u)]; yield [`trúng mặt ${u.toFixed(1)}`, P.hitPose('head', u)]; }
  for (const m of Object.values(MOVES)) {
    const k = P.buildKeys(m);
    for (let t = 0; t <= k.T; t += k.T / 40) yield [`${m.id} ${t.toFixed(2)}`, P.sampleMove(k, t), m];
    yield [`${m.id} chạm`, P.sampleMove(k, k.S0), m, true];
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
    for (const [n, p, m] of frames()) {
      pose(p);
      const y = ['Left', 'Right'].map((s) => Math.min(at(s + 'ToeBase').y - 0.022, at(s + 'Foot').y - 0.085)), low = Math.min(...y);
      if (low < -0.02) bad.push(`${n} lún ${(low * 100).toFixed(1)}cm`);
      if (m && !/^xoay/.test(m.id) && low > 0.045) bad.push(`${n} lơ lửng ${(low * 100).toFixed(1)}cm`);
    }
    expect(bad).toEqual([]);
  });
  it('bàn chân / nắm tay tới đúng điểm va chạm', () => {
    for (const [n, p, m, hit] of frames()) {
      if (!hit) continue;
      pose(p);
      const e = m.leg === 'hand' ? at('RightHand') : at((m.leg === 'front' ? 'Left' : 'Right') + 'Foot');
      expect(Math.hypot(m.kind === 'push' ? 0 : e.x - (P.SRC[m.id.replace('xoay', 'nhanh')]?.side || 0), e.y - m.y, e.z - m.ext), n).toBeLessThan(0.14);
      const S = m.leg === 'front' ? 'Left' : 'Right';
      if (/^(tat|nhanh|ap|xoay)/.test(m.id)) { // dollyo chạm bằng mu bàn chân: cổ chân phải duỗi gần thẳng ống chân
        const f = at(S + 'Foot'), shin = f.clone().sub(at(S + 'Leg')), foot = at(S + 'ToeBase').sub(f);
        expect(shin.angleTo(foot) * 180 / Math.PI, n).toBeLessThan(45);
      }
      if (/^(dap|tuyt|lai|che)/.test(m.id)) { // đạp, chẻ, móc gót: chân đá phải thẳng gối
        const k = at(S + 'Leg'), knee = k.clone().sub(at(S + 'UpLeg')).angleTo(at(S + 'Foot').sub(k)) * 180 / Math.PI;
        expect(knee, n).toBeLessThan(25);
      }
    }
  });
  it('trong một đòn không có khớp nào giật (đổi vận tốc đột ngột giữa hai khung)', () => {
    const bad = [];
    for (const m of Object.values(MOVES)) {
      const { list } = P.buildKeys(m);
      for (const [n, i] of [['hông', 0], ['chân trước', 9], ['chân sau', 18]]) for (let f = 2; f < list.length; f++) {
        const a = Math.hypot(...[0, 1, 2].map((d) => (list[f][i + d] - 2 * list[f - 1][i + d] + list[f - 2][i + d]) * 120 * 120));
        if (a > 1500) bad.push(`${m.id} ${n} ${(f / 120).toFixed(2)}s ${a.toFixed(0)} m/s²`);
      }
    }
    expect(bad).toEqual([]);
  });
  it('đá chạm rồi thì chỉ thu về, không quay thêm vòng nào', () => {
    for (const m of Object.values(MOVES)) {
      const k = P.buildKeys(m), from = P.sampleMove(k, k.S1);
      for (const i of [3, 6]) for (const p of k.list.slice(Math.ceil(k.S1 * 120))) expect(Math.abs(p[i] - from[i]), m.id).toBeLessThan(Math.PI);
    }
  });
});

describe('bàn chân bám sàn', () => {
  it('đi bộ, đứng nhún: chân đang đứng không trượt', () => {
    const feet = new Feet(), dt = 1 / 60;
    let a = 0, slide = 0, steps = 0, prev = null;
    for (let i = 0; i < 300; i++) {
      a += (i < 200 ? 1.7 : 0) * dt;
      const p = P.idlePose(i * dt);
      feet.update(p, { x: 0, z: a, yaw: 0 }, false, dt);
      const now = [9, 18].map((k, j) => ({ x: p[k + 2] + a, mode: feet.f[j].mode }));
      if (prev) now.forEach((n, j) => { if (n.mode === 'plant' && prev[j].mode === 'plant') slide = Math.max(slide, Math.abs(n.x - prev[j].x)); if (n.mode === 'swing' && prev[j].mode === 'plant') steps++; });
      prev = now;
    }
    expect(slide).toBeLessThan(1e-9);
    expect(steps).toBeGreaterThan(6);
  });
});

it('tà áo sau không bao giờ bị đùi chọc qua, và đứng thì rủ thẳng', () => {
  const o = new THREE.Vector3(), inv = new THREE.Matrix4(), tail = model.getObjectByName('Tail');
  let worst = [1];
  for (const mir of [false, true]) for (const [name, p] of frames()) {
    pose(p, mir); inv.copy(tail.matrixWorld).invert();
    for (const s of ['Left', 'Right']) for (const d of [0.1, 0.15, 0.2]) {
      o.copy(at(s + 'Leg')).sub(at(s + 'UpLeg')).setLength(d).add(at(s + 'UpLeg')).applyMatrix4(inv); // hệ của tà áo: gốc ở mép đai, tấm vải ở z = -0,022
      if (o.y < 0.03 && o.y > -0.21 && Math.abs(o.x) < 0.17 && o.z + 0.022 < worst[0]) worst = [o.z + 0.022, name, s, d, mir];
    }
  }
  expect(worst[0], worst.join(' ')).toBeGreaterThan(0.075); // đùi dày chừng 7 cm
  pose(P.STANCE);
  expect(new THREE.Vector3(0, -1, 0).transformDirection(tail.matrixWorld).y).toBeLessThan(-0.93);
});
