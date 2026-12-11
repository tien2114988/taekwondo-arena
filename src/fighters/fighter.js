import * as THREE from 'three';
import { clone as skeletonClone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { MOVES, isActiveFrame } from '../combat/moves.js';
import { defaultHurtboxes, hurtboxWorld, hitboxWorld } from '../combat/hitbox.js';
import { sfx } from '../audio/sfx.js';

/**
 * Một võ sĩ: mô hình Mixamo + AnimationMixer + state machine.
 *
 * Trạng thái:
 *   idle | move | step | block | attack | hit | down | getup | win | lose
 */

/** Hướng mặt: rig Mixamo (+Y quay, mũi bàn chân chỉ +Z) nên offset = 0. */
export const FACING_OFFSET = 0;

const SPEED_WALK = 3.0;      // m/s
const SPEED_BLOCK = 1.35;    // m/s
const STEP_TIME = 0.17;      // giây
const STEP_BOOST = 2.5;      // nhân tốc độ khi nhảy bước
const FADE = 0.15;

/**
 * Cửa sổ clip "nghĩa" + thời gian phát cho các trạng thái phản ứng.
 * window = [start, end] dạng tiến độ 0..1 của clip;
 * duration = thời gian thật (giây) action được phép chạy → tự tính timeScale.
 */
const ANIM_TIMING = {
  head_hit: { window: [0, 0.6], duration: 0.55 },
  body_hit: { window: [0, 0.6], duration: 0.5 },
  knocked_down: { window: [0, 1], duration: 1.5 },
  getting_up: { window: [0, 1], duration: 1.2 },
  body_block: { window: [0.305, 0.465], duration: 0.545, loop: true },
};

export class Fighter {
  /**
   * @param {THREE.Scene} scene
   * @param {import('./assetStore.js').AssetStore} store
   * @param {'chung'|'hong'} side
   */
  constructor(scene, store, side) {
    this.side = side;
    this.store = store;

    this.root = new THREE.Group();
    this.model = skeletonClone(store.source);
    this.root.add(this.model);
    scene.add(this.root);

    // --- khung xương ---
    this.bones = new Map();
    this.model.traverse((o) => {
      if (o.isBone) this.bones.set(o.name, o);
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
        o.frustumCulled = false;
      }
    });

    // --- vị trí & hướng ---
    this.x = 0;
    this.y = 0;
    this.z = 0;
    this.rot = 0;
    this.facing = 1; // +1 nghĩa là đối thủ đang ở bên +X

    // --- animation ---
    this.mixer = new THREE.AnimationMixer(this.model);
    this.actions = new Map();
    for (const [name, clip] of store.clips) {
      const act = this.mixer.clipAction(clip);
      const looped = ['fighting_idle', 'step_forward', 'step_backward', 'body_block'].includes(name);
      act.setLoop(looped ? THREE.LoopRepeat : THREE.LoopOnce, Infinity);
      act.clampWhenFinished = true;
      act.enabled = true;
      this.actions.set(name, act);
    }
    this.currentName = null;
    this.current = null;

    // --- state ---
    this.state = 'idle';
    this.stateTime = 0;
    this.moveAxis = 0;     // -1 lùi .. +1 tiến (so với đối thủ)
    this.worldAxis = 0;    // -1 trái .. +1 phải trên trục X màn hình
    this.blocking = false;
    this.stepTime = 0;
    this.stepDir = 1;

    this.attackMove = null;
    this.attackHit = false;
    this.attackProgress = 0;

    this.hurt = null;      // {zone, t}
    this.downTime = 0;
    this.stunTime = 0;
    this.invuln = 0;       // thời gian bất khả xâm sau khi trúng đòn

    // --- hurtbox theo chiều cao thật của mô hình ---
    const box = new THREE.Box3().setFromObject(this.model);
    this.height = Math.max(1.2, box.max.y - box.min.y);
    this.hurtboxes = defaultHurtboxes(this.height);

    this._v = new THREE.Vector3();
    this.play('fighting_idle', 0);
    this.state = 'idle';
  }

  /* -------------------------------------------------- animation */
  play(name, fade = FADE, restart = false) {
    const next = this.actions.get(name);
    if (!next) return false;
    if (this.currentName === name && !restart) return true;
    const prev = this.current;
    next.reset();
    next.enabled = true;
    next.setEffectiveWeight(1);
    if (prev && prev !== next && fade > 0) {
      next.play();
      prev.crossFadeTo(next, fade, false);
    } else {
      if (prev && prev !== next) prev.stop();
      next.play();
    }
    this.current = next;
    this.currentName = name;
    this.applyTiming(name);
    return true;
  }

  /**
   * Đặt action vào cửa sổ clip và timeScale để nó chạy đúng `duration` giây.
   * @param {string} name
   * @param {[number,number]} [window_] cửa sổ clip (mặc định theo ANIM_TIMING hoặc cả clip)
   * @param {number} [duration] thời gian phát mong muốn (mặc định theo ANIM_TIMING)
   */
  applyTiming(name, window_, duration) {
    const act = this.actions.get(name);
    if (!act) return;
    const clipDur = this.clipDuration(name);
    const t = ANIM_TIMING[name];
    const [ws, we] = window_ || (t ? t.window : [0, 1]);
    const dur = duration || (t ? t.duration : clipDur);
    act.time = ws * clipDur;
    act.setEffectiveTimeScale(((we - ws) * clipDur) / dur);
  }

  /** Thời gian (đơn vị clip) mà một action kết thúc. */
  animEnd(name) {
    const t = ANIM_TIMING[name];
    return (t ? t.window[1] : 1) * this.clipDuration(name);
  }

  clipDuration(name) {
    const c = this.store.clips.get(name);
    return c ? c.duration : 1;
  }

  /* -------------------------------------------------- điều khiển */
  /** @param {{worldAxis?:number, block?:boolean, step?:boolean, stepDir?:number}} intent */
  setIntent(intent = {}) {
    if (typeof intent.worldAxis === 'number') this.worldAxis = intent.worldAxis;
    if (typeof intent.block === 'boolean') this.blocking = intent.block;
    if (intent.step && this.canAct()) {
      this.state = 'step';
      this.stepTime = STEP_TIME;
      this.stepDir = intent.stepDir ?? (this.worldAxis >= 0 ? 1 : -1);
      // hướng di chuyển tương đối đối thủ để chọn animation cho đúng
      const toward = this.stepDir * this.facing;
      const anim = toward >= 0 ? 'step_forward' : 'step_backward';
      this.play(anim, 0.08, true);
      this.actions.get(anim)?.setEffectiveTimeScale(1.7);
    }
  }

  canAct() {
    return this.state === 'idle' || this.state === 'move' || this.state === 'block';
  }

  isBusy() {
    return this.state === 'attack' || this.state === 'hit' || this.state === 'down' || this.state === 'getup';
  }

  /** Thử ra đòn. Trả về move nếu thành công. */
  tryAttack(id) {
    // cho phép ra đòn ngay trong lúc mới nhảy bước (step còn >0.05s)
    const cancelStep = this.state === 'step' && this.stepTime > 0.05;
    if (!this.canAct() && !cancelStep) return null;
    const move = MOVES[id];
    if (!move || !this.actions.has(move.anim)) return null;
    this.state = 'attack';
    this.attackMove = move;
    this.attackHit = false;
    this.attackProgress = 0;
    this.blocking = false;
    const act = this.actions.get(move.anim);
    act.setEffectiveTimeScale(1);
    this.play(move.anim, 0.07, true);
    // phát đúng cửa sổ clip nghĩa trong thời gian move.duration
    this.applyTiming(move.anim, move.animWindow, move.duration);
    // hô "kiap" — thỉnh thoảng khi tung đòn
    if (Math.random() < (move.kind === 'kick' ? 0.4 : 0.12)) sfx.kiap();
    return move;
  }

  /**
   * Đổi đích của đòn đang đánh (vd: đá vòng cầu thân → đầu) khi còn ở giai đoạn đầu.
   * Dùng cho tổ hợp K+W: K ra đòn ngay, W bấm sau đó vài khung → nhắm đầu,
   * không cần restart animation (tránh giật pose).
   * @param {string} id
   * @returns {boolean} true nếu đã đổi đích
   */
  retarget(id) {
    const move = MOVES[id];
    if (this.state !== 'attack' || !this.attackMove || !move) return false;
    if (move.anim !== this.attackMove.anim) return false;
    // tiến độ tương đối trong cửa sổ clip (attackProgress bắt đầu ở đầu animWindow)
    const [ws, we] = this.attackMove.animWindow || [0, 1];
    const rel = (this.attackProgress - ws) / Math.max(1e-6, we - ws);
    if (rel > 0.3) return false;
    this.attackMove = move;
    return true;
  }

  /* -------------------------------------------------- phản ứng trúng đòn */
  /**
   * @param {{zone:'head'|'body', move:object, blocked:boolean}} info
   * @returns {'blocked'|'hit'|'down'}
   */
  receiveHit(info) {
    this.invuln = 0.28;
    if (info.blocked) {
      this.state = 'block';
      this.play('body_block', 0.06, true);
      this.stateTime = 0;
      return 'blocked';
    }
    // trúng đầu bởi đòn xoay -> ngã
    const knockdown = info.zone === 'head' && info.move?.spin;
    if (knockdown) {
      this.knockDown();
      return 'down';
    }
    this.state = 'hit';
    this.stateTime = 0;
    this.hurt = info.zone;
    this.play(info.zone === 'head' ? 'head_hit' : 'body_hit', 0.05);
    return 'hit';
  }

  knockDown() {
    this.state = 'down';
    this.stateTime = 0;
    this.downTime = 0;
    this.attackMove = null;
    this.play('knocked_down', 0.06);
  }

  /** Buộc đứng dậy (dùng khi hết hiệp / bắt đầu hiệp mới). */
  forceGetUp() {
    if (this.state === 'down' || this.state === 'hit') {
      this.state = 'getup';
      this.stateTime = 0;
      this.play('getting_up', 0.1);
    }
  }

  celebrate(win) {
    this.state = win ? 'win' : 'lose';
    this.stateTime = 0;
    this.attackMove = null;
    this.play(win ? 'victory' : 'defeated', 0.2);
  }

  reset(x, z) {
    this.x = x;
    this.z = z;
    this.y = 0;
    this.state = 'idle';
    this.attackMove = null;
    this.blocking = false;
    this.moveAxis = 0;
    this.worldAxis = 0;
    this.hurt = null;
    this.invuln = 0;
    this.play('fighting_idle', 0);
  }

  /* -------------------------------------------------- truy vấn va chạm */
  getHurtboxes() {
    const f = { x: this.x, y: this.y, z: this.z, rot: this.rot };
    return this.hurtboxes.map((hb) => hurtboxWorld(hb, f));
  }

  /** Vị trí thế giới của một xương. */
  boneWorld(name, out = new THREE.Vector3()) {
    const b = this.bones.get(name);
    if (!b) return out.set(this.x, this.y + this.height * 0.5, this.z);
    b.getWorldPosition(out);
    return out;
  }

  /** Hitbox của đòn đang đánh (null nếu chưa đến khung hoạt động). */
  currentHitbox() {
    if (this.state !== 'attack' || !this.attackMove || this.attackHit) return null;
    const move = this.attackMove;
    if (!isActiveFrame(move, this.attackProgress)) return null;
    const p = this.boneWorld(move.bone, this._v);
    const hb = hitboxWorld(p, this.rot, move.offset, move.radius);
    hb.y += move.yBias || 0;
    return hb;
  }

  /** Đang ở trạng thái có thể bị trúng điểm không. */
  get canBeHit() {
    return this.invuln <= 0 && this.state !== 'down' && this.state !== 'getup';
  }

  /* -------------------------------------------------- cập nhật mỗi frame */
  update(dt, opponent) {
    if (dt <= 0) return;

    // hướng mặt về đối thủ
    const dx = opponent.x - this.x;
    const dz = opponent.z - this.z;
    this.rot = Math.atan2(dx, dz) + FACING_OFFSET;
    this.facing = dx >= 0 ? 1 : -1;

    // --- di chuyển (trục X màn hình) ---
    const advance = this.worldAxis * this.facing; // >0 = tiến về phía đối thủ
    this.moveAxis = advance;

    if (this.state === 'step') {
      this.stepTime -= dt;
      const speed = SPEED_WALK * STEP_BOOST;
      this.x += this.stepDir * speed * dt;
      if (this.stepTime <= 0) {
        const dir = this.stepDir * this.facing;
        const a = this.actions.get(dir >= 0 ? 'step_forward' : 'step_backward');
        if (a) a.setEffectiveTimeScale(1);
        this.state = 'idle';
        this.play('fighting_idle', 0.12);
      }
    } else if (this.state === 'idle' || this.state === 'move' || this.state === 'block') {
      if (this.blocking && this.state !== 'block') {
        this.state = 'block';
        this.play('body_block', 0.1);
      } else if (!this.blocking && this.state === 'block') {
        this.state = 'idle';
        this.play('fighting_idle', 0.12);
      }

      if (this.state === 'block') {
        this.x += this.worldAxis * SPEED_BLOCK * dt;
      } else if (Math.abs(this.worldAxis) > 0.01) {
        this.state = 'move';
        const anim = advance >= 0 ? 'step_forward' : 'step_backward';
        if (this.currentName !== anim) {
          this.play(anim, 0.12);
          this.actions.get(anim)?.setEffectiveTimeScale(1.15);
        }
        this.x += this.worldAxis * SPEED_WALK * dt;
      } else if (this.state === 'move') {
        this.state = 'idle';
        this.play('fighting_idle', 0.14);
      }
    }

    // --- trạng thái theo thời gian ---
    this.stateTime += dt;
    if (this.invuln > 0) this.invuln -= dt;

    if (this.state === 'attack') {
      const move = this.attackMove;
      const clipDur = this.clipDuration(move.anim);
      const endT = (move.animWindow ? move.animWindow[1] : 1) * clipDur;
      this.attackProgress = clipDur > 0 ? this.current.time / clipDur : 0;
      if (this.current.time >= endT - 0.001 || this.attackProgress >= 1) {
        const missed = !this.attackHit;
        this.attackMove = null;
        this.state = 'idle';
        this.play('fighting_idle', 0.14);
        if (missed) sfx.whoosh(); // gió hụt — đòn không với tới
      }
    } else if (this.state === 'hit') {
      const name = this.hurt === 'head' ? 'head_hit' : 'body_hit';
      if (this.current.time >= this.animEnd(name) - 0.02) {
        this.state = 'idle';
        this.hurt = null;
        this.play('fighting_idle', 0.16);
      }
    } else if (this.state === 'down') {
      if (this.current.time >= this.animEnd('knocked_down') - 0.03) {
        this.state = 'getup';
        this.stateTime = 0;
        this.play('getting_up', 0.1);
      }
    } else if (this.state === 'getup') {
      if (this.current.time >= this.animEnd('getting_up') - 0.03) {
        this.state = 'idle';
        this.play('fighting_idle', 0.16);
      }
    } else if (this.state === 'block') {
      // giữ action trong cửa sổ nghĩa của clip đỡ
      const t = ANIM_TIMING.body_block;
      const clipDur = this.clipDuration('body_block');
      const [ws, we] = t.window;
      if (this.currentName === 'body_block') {
        if (this.current.time > we * clipDur || this.current.time < ws * clipDur) {
          this.current.time = ws * clipDur;
        }
      }
    }

    this.root.position.set(this.x, this.y, this.z);
    this.root.rotation.y = this.rot;
    this.mixer.update(dt);
  }

  dispose(scene) {
    scene.remove(this.root);
    this.mixer.stopAllAction();
    this.model.traverse((o) => {
      if (o.isMesh) {
        o.geometry?.dispose?.();
        if (Array.isArray(o.material)) o.material.forEach((m) => m.dispose?.());
        else o.material?.dispose?.();
      }
    });
  }
}
