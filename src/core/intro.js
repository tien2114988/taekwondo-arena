/**
 * Màn vào sân theo trình tự thi đấu WT (Điều 10): hai võ sĩ ôm mũ đi vào, đứng đối diện, nghiêm – chào,
 * đội mũ, rồi mới "Joon-bi". Chạm màn hình hoặc Enter để bỏ qua.
 */
import { tr } from './lang.js';
const START = 5.4, MARK = 1.2, SPEED = 1.35;
const ease = (u) => { u = Math.min(1, Math.max(0, u)); return u * u * (3 - 2 * u); };
const mix = (a, b, k) => a + (b - a) * k;

export class Intro {
  /** @param {{rig:object, hud:object, arena:object, referee:object, chung:object, hong:object, onEnd:(atMarks:boolean)=>void}} d */
  constructor(d) { Object.assign(this, d); this.on = false; }

  start(names) {
    const { chung, hong, rig, hud, arena } = this;
    this.on = true;
    this.t = 0;
    this.names = names;
    for (const f of [chung, hong]) { f.reset(f.facing * -START); f.wearHelmet(false); f.perform('wave'); f.entered = 0; }
    hud.versus(names);
    arena.cheer(1);
    // toàn cảnh từ trên cao hạ xuống
    rig.play((t) => { const k = ease(t / 2.8); return { pos: [mix(-6.5, -2, k), mix(6.4, 2.6, k), mix(9.5, 8.2, k)], look: [0, mix(1.6, 1, k), -1], fov: 46 }; });
    this.todo = [
      [2.67, () => { chung.perform('walk'); this.follow(chung); hud.athlete(names, 'chung'); arena.cheer(1); }],
      [5.33, () => { hong.perform('walk'); this.follow(hong); hud.athlete(names, 'hong'); arena.cheer(1); }],
      [8, () => { hud.athlete(null); rig.play((t) => ({ pos: [mix(0.9, 0.3, ease(t / 5)), 1.25, 5.4], look: [0, 1.05, 0], fov: 40 })); }],
      [8.9, () => { this.both('attention'); hud.announce('CHA-RYEOT', tr('Nghiêm'), 800); }],
      [9.9, () => { this.both('bow'); hud.announce('KYEONG-RYE', tr('Chào'), 1000); }],
      [11.1, () => this.both('attention')],
      [11.6, () => this.both('helmet')],
      [12.35, () => { chung.wearHelmet(true); hong.wearHelmet(true); }],
      [12.8, () => { this.stop(); this.onEnd(true); }],
    ];
  }

  both(act) { this.chung.perform(act); this.hong.perform(act); }

  /** Máy quay cầm tay đi lùi trước mặt võ sĩ. */
  follow(f) {
    const s = f.facing;
    this.rig.play((t) => ({ pos: [f.vx + s * (2.1 - 0.12 * t), 1.5 + 0.012 * Math.sin(t * 5), 1.25 - 0.15 * t], look: [f.vx, 1.45, 0], fov: 36 }));
  }

  update(dt) {
    if (!this.on) return;
    this.t += dt;
    for (const f of [this.chung, this.hong]) if (f.act === 'walk') {
      const left = Math.abs(f.x) - MARK;
      if (left <= 0) f.perform('attention');
      else f.x += f.facing * Math.min(left, SPEED * Math.min(1, 0.25 + f.t * 1.5, 0.25 + left * 1.6) * dt);
    }
    while (this.on && this.todo.length && this.t >= this.todo[0][0]) this.todo.shift()[1]();
  }

  /** Bỏ qua giữa chừng: hai người chưa tới vạch nên trận phải tự xếp lại chỗ. */
  skip() { if (this.on) { this.stop(); this.onEnd(false); } }

  stop() {
    this.on = false;
    this.rig.play(null);
    this.hud.athlete(null);
    this.hud.versus(null);
    for (const f of [this.chung, this.hong]) { f.wearHelmet(true); if (f.state === 'act') f.perform(null); }
  }
}
