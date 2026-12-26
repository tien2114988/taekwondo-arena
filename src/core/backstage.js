/** Sân khấu của cốt truyện: phòng tập ban đêm hoặc sàn đấu sau trận, có mình, thầy, và kình địch hoặc bao đá. Máy quay cắt theo người đang nói. Lời thoại ở career/story.js. */
import { trackSuit } from '../fighters/surface.js';
import { stand } from '../fighters/poses.js';
import { Official } from './referee.js';

const SPOT = { x: 0.1, z: -1.25 }, DOOR = { x: 3.4, z: -2.4 }, KICKS = ['tat', 'nhanh', 'tat_mat', 'dap'];
const REST = stand([0.27, -0.37, 0.08], [-0.27, -0.37, 0.08], 0, 0.03, 0.17), TALK = [stand([0.2, -0.05, 0.4], [-0.27, -0.37, 0.08], 0.08, 0.05, 0.17), stand([0.26, -0.2, 0.32], [-0.2, -0.1, 0.36], -0.05, 0.05, 0.17)];

/** Huấn luyện viên mặc đồ thể thao; dùng chung cho cốt truyện và màn vào sân. */
export function makeCoach(scene, store) {
  const o = new Official(scene, store, ['suit'], 'referee', { roughness: 0.86, wrinkle: 0.06 });
  trackSuit(o.model.getObjectByName('suit'), store);
  return o;
}
/** Tóc bạc là thầy của mình, tóc đen là thầy bên kia. */
export const silver = (o, b) => o.model.getObjectByName('hair_referee').material.color.setRGB(...(b ? [4.2, 4.2, 4.4] : [1, 1, 1])); // ảnh gốc màu đen

export class Backstage {
  /** @param {{coach:object, rig:object, arena:object, bag:object, referee:object, chung:object, hong:object}} d */
  constructor(d) { Object.assign(this, d); this.on = false; this.solo = false; }

  /** @param {{set:string, mood:string, lines:{by:string}[]}} sc  @param {{me:object, home?:object, away?:object}} cast mặt và đồ của từng người */
  start(sc, cast) {
    const { chung, hong } = this;
    silver(this.coach, true);
    Object.assign(this, { on: true, sc, cast, t: 0, wait: 0.9, n: 0, by: '', guest: '' });
    this.solo = !sc.lines.some((l) => l.by === 'home' || l.by === 'away'); // không có kình địch thì đứng đó là cái bao
    this.arena.night(sc.set === 'gym');
    this.coach.root.visible = true; this.referee.root.visible = false;
    this.coach.at = sc.set === 'gym' ? { ...DOOR, yaw: -1.2 } : { ...SPOT, yaw: 0 };
    chung.look(cast.me);
    for (const f of [chung, hong]) { f.reset(f.facing * -1.2); f.wearHelmet(false); f.held.visible = false; f.ring.visible = false; f.armed(sc.set !== 'gym'); if (!this.solo) f.perform('attention'); }
    this.bag.show(this.solo, hong); hong.root.visible = !this.solo;
    if (sc.mood === 'win') chung.celebrate(true); else if (sc.mood === 'lose' || sc.mood === 'sad') chung.celebrate(false);
    this.line(0);
  }
  /** Tới câu thứ `i`. */
  line(i) {
    const { sc, chung, hong } = this, by = sc.lines[i]?.by, on = by === 'ask' ? 'me' : by;
    if (i && chung.state !== 'act' && chung.state !== 'attack' && chung.state !== 'idle') if (this.solo) chung.to('idle'); else chung.perform('attention'); // buồn hay mừng một câu rồi thôi
    if (!on || on === this.by) return;
    if ((on === 'home' || on === 'away') && on !== this.guest) { this.guest = on; hong.look(this.cast[on]); }
    if (!i) return this.rig.play((t) => ({ pos: [0.3 - t * 0.02, 1.35, Math.max(3.9, 4.5 - t * 0.1)], look: [0, 0.62, -0.3], fov: 42 })); // câu đầu: toàn cảnh
    this.by = on;
    const s = { me: -1, home: 1, away: 1 }[on];
    this.rig.play(on === 'coach' ? () => { const { x, z } = this.coach.at; return { pos: [x + 0.38, 1.6, z + 1.55], look: [x, 1.36, z], fov: 38 }; } // đi theo thầy, đứng gần để mình không che
      : (t) => { const p = (s < 0 ? chung : hong).root.position; return { pos: [p.x - s * (1.5 - t * 0.01), 1.55, p.z + 1.5], look: [p.x, 1.3, p.z], fov: 34 }; });
  }
  /** Ý định của mình: đá bao đều tay trừ lúc đang gục đầu. */
  intent(dt) {
    const it = { axis: 0, step: 0, block: false, attack: null }, { chung, hong } = this;
    if (!this.solo || !chung.canAct) return it;
    const gap = chung.gapTo(hong);
    if (Math.abs(gap - 1.5) > 0.12) it.axis = gap > 1.5 ? 1 : -1;
    else if ((this.wait -= dt) <= 0) { this.wait = 0.75 + (this.n % 3) * 0.3; it.attack = KICKS[this.n++ % KICKS.length]; }
    return it;
  }
  update(dt) {
    this.t += dt;
    const talk = (this.by || this.sc.lines[0]?.by) === 'coach', { at } = this.coach, p = this.chung.root.position;
    this.coach.walk(dt, SPOT.x, SPOT.z, Math.atan2(p.x - at.x, p.z - at.z) * 0.55, talk ? TALK[Math.floor(this.t / 1.7) % 2] : REST, 1.5);
  }
  stop() {
    if (!this.on) return;
    this.on = false;
    this.coach.root.visible = false; this.coach.at = null; this.referee.root.visible = true;
    this.arena.night(false);
    this.bag.show(false); this.hong.root.visible = true;
    for (const f of [this.chung, this.hong]) { f.wearHelmet(true); f.armed(true); if (f.state === 'act') f.perform(null); }
    this.rig.play(null);
  }
}
