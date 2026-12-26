/**
 * Màn vào sân: từng bên đi ra từ đường hầm sau người cầm bảng đơn vị, có huấn luyện viên theo sau, rồi theo trình tự thi đấu WT (Điều 10):
 * võ sĩ ôm mũ lên sàn, đứng đối diện, nghiêm – chào, đội mũ, rồi mới "Joon-bi". Chạm màn hình hoặc Enter để bỏ qua.
 */
import { tr } from './lang.js';
import { ground } from './medics.js';
const DOOR = 13.9, STAGE = 5.4, MARK = 1.2, SPEED = 1.35; // trong hầm, trên sàn đấu, vạch
const AHEAD = 1.8, BEHIND = 1.5, POST = [5.75, -2.3], CORNER = [7.7, -1.1]; // người cầm bảng đi trước, thầy đi sau; chỗ hai người đứng khi võ sĩ đã lên sàn
const ease = (u) => { u = Math.min(1, Math.max(0, u)); return u * u * (3 - 2 * u); };
const mix = (a, b, k) => a + (b - a) * k;

export class Intro {
  /** @param {{rig:object, hud:object, arena:object, referee:object, escort:object, chung:object, hong:object, onEnd:(atMarks:boolean)=>void}} d */
  constructor(d) { Object.assign(this, d); this.on = false; }
  /** Đã tới lúc chào: nhạc và khán đài lặng xuống. */
  get hush() { return this.t > 15.2; }

  /** @param {{title:string, chung:string[], hong:string[], mine:string}} names mỗi bên: tên, dòng phụ, cờ, cờ dạng chữ, chữ trên bảng; `mine` = bên của mình */
  start(names) {
    const { chung, hong, rig, hud, arena } = this;
    this.on = true;
    this.t = 0;
    this.names = names;
    this.who = null;
    for (const f of [chung, hong]) { f.reset(f.facing * -DOOR); f.wearHelmet(false); f.perform('attention'); f.entered = 0; }
    this.referee.root.visible = false;
    hud.versus(names);
    arena.cheer(1);
    arena.entrance(0.5);
    // toàn cảnh từ trên cao hạ xuống
    rig.play((t) => { const k = ease(t / 2.8); return { pos: [mix(-6.5, -2, k), mix(6.4, 2.6, k), mix(9.5, 8.2, k)], look: [0, mix(1.6, 1, k), -1], fov: 46 }; });
    this.todo = [
      [2.67, () => this.gate(chung)],
      [6.1, () => this.follow(chung)],
      [8.8, () => this.gate(hong)],
      [12.2, () => this.follow(hong)],
      [14.9, () => { this.solo(null); this.referee.root.visible = true; hud.athlete(null); rig.play((t) => ({ pos: [mix(0.9, 0.3, ease(t / 5)), 1.25, 5.4], look: [0, 1.05, 0], fov: 40 })); }],
      [15.7, () => { this.both('attention'); hud.announce('CHA-RYEOT', tr('Nghiêm'), 800); }],
      [16.7, () => { this.both('bow'); hud.announce('KYEONG-RYE', tr('Chào'), 1000); }],
      [17.9, () => this.both('attention')],
      [18.4, () => this.both('helmet')],
      [19.15, () => { chung.wearHelmet(true); hong.wearHelmet(true); }],
      [19.6, () => { this.stop(); this.onEnd(true); }],
    ];
  }

  both(act) { this.chung.perform(act); this.hong.perform(act); }
  /** Ai đang được chiếu; null = cả sân sáng lại. */
  solo(f) { this.who = f; this.arena.entrance(f ? 1 : 0); this.escort.show(!!f); }

  /** Đi ra khỏi đường hầm: máy quay thấp, lùi dần trước đoàn. */
  gate(f) {
    const s = f.facing, n = this.names[f.side];
    this.solo(f);
    this.jet = this.t + 0.35;
    this.escort.lead(f.side, n[4] || '', n[3] || '', this.names.mine === f.side, ['linh', 'thu', 'mina'].find((w) => w !== this.chung.want && w !== this.hong.want));
    f.perform('walk');
    this.hud.athlete(this.names, f.side);
    this.arena.cheer(1);
    this.rig.play((t) => { const k = ease(t / 3.4); return { pos: [-s * mix(7.7, 5.5, k), mix(0.1, 0.7, k), mix(0.8, 1.5, k)], look: [f.vx + s * 1.1, mix(0.7, 0.72, k), 0], fov: 42 }; });
  }

  /** Lên sàn đấu: máy quay cầm tay đi lùi trước mặt võ sĩ, người cầm bảng đứng lại phía sau. */
  follow(f) {
    const s = f.facing;
    f.reset(-s * STAGE); f.wearHelmet(false); f.perform('walk');
    this.jet = Infinity;
    this.post = true;
    this.arena.cheer(1);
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
    while (this.on && this.todo.length && this.t >= this.todo[0][0]) { this.post = false; this.todo.shift()[1](); }
  }

  /** Chạy sau khi hai võ sĩ đã đặt xong hình khung này: hạ người xuống nền nhà, đặt chỗ hai người đi cùng. */
  draw(dt) {
    if (!this.on) return;
    for (const f of [this.chung, this.hong]) f.root.position.y = ground(f.vx, f.vz);
    const f = this.who, e = this.escort;
    if (!f) return;
    const s = f.facing, yaw = (Math.PI / 2) * s;
    this.arena.entrance(1, f.vx);
    if (this.post) { e.put(e.girl, -s * POST[0], POST[1], yaw * 0.55, dt); e.put(e.coach, -s * CORNER[0], CORNER[1], yaw * 0.8, dt); }
    else { e.put(e.girl, f.vx + s * AHEAD, 0, yaw, dt); e.put(e.coach, f.vx - s * BEHIND, -0.45, yaw, dt); }
    e.jets(-s * 12, this.t - this.jet);
  }

  /** Bỏ qua giữa chừng: hai người chưa tới vạch nên trận phải tự xếp lại chỗ. */
  skip() { if (this.on) { this.stop(); this.onEnd(false); } }

  stop() {
    this.on = false;
    this.rig.play(null);
    this.hud.athlete(null);
    this.hud.versus(null);
    this.solo(null);
    this.referee.root.visible = true;
    for (const f of [this.chung, this.hong]) { f.wearHelmet(true); if (f.state === 'act') f.perform(null); }
  }
}
