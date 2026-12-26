/** Các bài tập: ba bài phản đòn (đối thủ HONG chạy theo kịch bản), rồi từng đòn một, cuối cùng là đá kẹp leo. Chữ giống app để dùng chung bản dịch. */
import { tr } from '../core/lang.js';
const NEED = 3; // số lần làm đúng để Đạt
const odd = (n) => n % 2 === 1;

export const LESSONS = [
  { title: tr('Lùi 1 nhịp, đá trả'), text: tr('Đối thủ đá chân trước, tầm gần. Kéo trượt cần ra SAU để lùi 1 nhịp cho hụt, rồi bấm SAU đá trả ngay.'), kicks: ['nhanh'], gap: 1.4, answer: (m) => /^(tat|nhanh)$/.test(m.id), btn: 'sau' },
  { title: tr('Đòn xa: lùi 2 nhịp'), text: tr('Chân sau với xa, lùi 1 nhịp vẫn dính. Kéo trượt ra SAU 2 lần liền để lùi 2 nhịp, rồi kéo cần LÊN bấm SAU để đá vào MẶT.'), kicks: ['tat'], gap: 1.6, answer: (m) => m.zone === 'head' && !m.spin, btn: 'sau', head: () => true },
  { title: tr('Lùi rồi tuýt'), text: tr('Đối thủ đá mặt chân trước. Lùi 1 nhịp, rồi giữ cần TỚI và bấm TUÝT: tuýt tầm xa, xoay người đạp vào bụng.'), kicks: ['nhanh_mat'], gap: 1.4, answer: (m) => m.id === 'tuyt', btn: 'tuyt', fwd: true },
  { title: tr('Áp sát, đẩy rồi đá'), text: tr('Kéo trượt cần TỚI để lao vào sát, kéo TỚI lần nữa để đẩy ra. Đẩy xong đá ngay.'), kicks: [], answer: (m, n, pushed) => pushed && m.kind === 'kick', btn: null, fwd: true, why: tr('Đẩy ra trước rồi mới đá') },
  { title: tr('Áp sát: đấm và tạt'), text: tr('Kéo trượt cần TỚI để lao vào sát. Bấm ĐẤM, lần sau kéo cần LÊN bấm TẠT để tạt mặt. Luân phiên.'), kicks: [], answer: (m, n) => m.id === (n % 2 ? 'ap_mat' : 'dam'), btn: (n) => (n % 2 ? 'sau' : 'truoc'), need: 4, head: odd },
  { title: tr('Đạp và chẻ'), text: tr('Bấm ĐẠP để đạp vào bụng, kéo cần LÊN rồi bấm để CHẺ xuống mặt. Đứng yên là tầm gần, giữ cần TỚI là tầm xa. Luân phiên.'), kicks: [], answer: (m, n) => (n % 2 ? /^che/ : /^dap/).test(m.id), btn: 'che', need: 4, head: odd },
  { title: tr('Tuýt và lái'), text: tr('Bấm TUÝT để tuýt vào bụng, kéo cần LÊN rồi bấm để LÁI vào mặt. Đứng yên là tầm gần, giữ cần TỚI là tầm xa. Luân phiên.'), kicks: [], answer: (m, n) => m.id === (n % 2 ? 'lai' : 'tuyt'), btn: 'tuyt', need: 4, head: odd },
  { title: tr('Xoay 360'), text: tr('Đứng xa một chút. Vừa gạt cần TỚI vừa bấm 360 để xoay vào bụng, gạt chéo LÊN thì đá mặt.'), kicks: [], answer: (m, n) => m.id === (n % 2 ? 'xoay_mat' : 'xoay'), btn: 'sau', fwd: true, need: 4, head: odd },
  { title: tr('Đá kẹp leo'), text: tr('Bấm TRƯỚC để đá bụng. Chân đang vung thì kéo cần LÊN, bấm SAU đúng một lần: chân sau leo lên mặt.'), kicks: [], leo: true }, // bài mới thêm ở cuối: bài đã Đạt lưu theo số thứ tự
  { title: tr('Áp sát phá đòn xa'), text: tr('Đối thủ vung chân sau, đòn tầm xa. Kéo trượt cần TỚI để áp vào cho họ dư chân, rồi bấm ĐẤM ngay.'), kicks: ['dap_sau'], gap: 1.7, close: true, answer: (m) => /^(dam|ap)/.test(m.id), btn: 'truoc', fwd: true },
];

/** Dẫn người mới: ba bước ngắn, xong là vào trận thử với máy dễ (main.js). */
export const FIRST = [
  { title: tr('Đá trúng đối thủ'), text: tr('Giữ cần TỚI để lại gần, rồi bấm nút đang sáng.'), kicks: [], answer: () => true, btn: 'sau', need: 2, fwd: true },
  { title: tr('Đá lên mặt'), text: tr('Giữ cần LÊN rồi bấm nút đang sáng. Đá mặt nhiều điểm hơn.'), kicks: [], answer: (m) => m.zone === 'head', btn: 'sau', need: 2, head: () => true },
  { title: tr('Né rồi đá trả'), text: tr('Đối thủ vung chân thì kéo nhanh cần ra SAU, né xong đá trả ngay.'), kicks: ['nhanh'], gap: 1.4, answer: () => true, btn: 'sau', need: 2 },
];

/** Chế độ Đá bao: số bài là FREE, đối thủ đứng yên một chỗ (hình vẽ là cái bao), đá tự do tới khi tự thoát. */
export const FREE = -1;
export const BAG = { title: tr('Đá bao'), text: tr('Đá tự do, không giới hạn. Nút viền xanh là đòn đang vừa tầm, tiến lùi để đổi đòn. Vạch trắng là tầm bụng và tầm mặt.'), kicks: [], bag: true, need: 0 };

/** Buổi đá vợt trước giải (core/gym.js): thầy đưa vợt ra ngang bụng hoặc ngang mặt, đá trúng tầm trước khi vợt rút về. */
export const PADDLE = { title: tr('Đá vợt'), text: tr('Vợt thấp thì đá bụng, vợt cao thì kéo cần LÊN đá mặt'), kicks: [], pad: true, btn: 'sau', need: 8, fwd: true };
const OUT = 2.4; // vợt đưa ra bấy nhiêu giây
/** Khoảng cách đứng đá vợt, mét. */
export const REACH = 1.5;

export class Training {
  /** @param {{hud:object, onDone:(i:number)=>void}} deps */
  constructor({ hud, onDone }) { this.hud = hud; this.onDone = onDone; }

  start(i, dummy, list = LESSONS) {
    this.i = i;
    this.list = list;
    this.lesson = list[i] || BAG;
    this.need = this.lesson.need ?? NEED;
    this.dummy = dummy;
    dummy.tempo = 1.75; // tín hiệu ra đòn rõ hơn
    this.ok = 0;
    this.done = this.up = this.high = false;
    this.hits = this.run = this.best = 0;
    this.spot = { x: dummy.x, z: dummy.z };
    this.rest(1.2);
    this.show();
  }

  rest(t) { this.wait = t; this.kick = -1; this.dodged = 0; this.perfect = false; this.window = 0; this.pushed = false; this.first = 0; }

  show(cue = '') {
    const l = this.lesson, early = !this.done && this.dodged < l.kicks.length; // chưa né thì chỉ cần lùi (hoặc áp vào), né xong mới chỉ nút đá
    this.hud.lesson({
      n: this.list === LESSONS ? this.i + 1 : 0, title: this.list === LESSONS || l.pad ? l.title : `${this.i + 1}/${this.list.length}  ${l.title}`,
      text: this.hits ? tr('%s · %d cú trúng · liên hoàn dài nhất %d', this.last, this.hits, this.best) : l.text, ok: this.ok, need: this.need, cue,
      btn: this.done || early || (l.pad && !this.out) ? null : l.leo ? (this.up ? 'sau' : 'truoc') : l.btn?.call ? l.btn(this.ok) : l.btn, back: early && !l.close,
      head: !this.done && !early && (l.leo ? this.up : l.pad ? this.out && this.high : !!l.head?.(this.ok)), fwd: !this.done && !!l.fwd && (!!l.close || !early),
    });
  }

  /** Vợt đang đưa ra. */
  get out() { return this.window > 0 && !this.done; }

  /** Ý định của đối thủ kịch bản. */
  update(dt, me) {
    const it = { axis: 0, step: 0, block: false, attack: null }, d = this.dummy, l = this.lesson;
    if (this.done) return it;
    if (l.bag || l.pad) { // bao, vợt không văng đi, không choáng, không ngã
      this.me = me;
      Object.assign(d, this.spot, { push: 0 });
      if (d.state !== 'idle') d.to('idle');
      if (l.pad) this.hold(dt);
      return it;
    }
    if (this.window > 0 && (this.window -= dt) <= 0) this.fail(tr('Chậm quá. Đá ngay khi đối thủ còn đang hạ chân'));
    if (this.kick < 0 && me.canAct && d.canAct) { // trôi cả hai về giữa sân để luôn còn chỗ lùi
      for (const a of ['x', 'z']) {
        const mid = (me[a] + d[a]) / 2, k = Math.sign(-mid) * Math.min(Math.abs(mid), 2.2 * dt);
        me[a] += k;
        d[a] += k;
      }
    }
    if (l.leo) this.follow(me);
    if (!l.kicks.length) return it;

    const gap = me.gapTo(d);
    if (this.kick < 0) { // về đúng cự ly rồi mới ra đòn
      if (Math.abs(gap - l.gap) > 0.12) it.axis = (gap > l.gap ? 1 : -1) * d.facing;
      else this.wait -= dt;
      if (this.wait <= 0 && d.canAct && me.canAct) { this.kick = 0; it.attack = l.kicks[0]; }
    } else if (d.phase === 'active' && d.combo === this.kick && l.kicks[this.kick + 1]) it.attack = l.kicks[++this.kick];

    const cueAt = Math.max(0, d.startup - (l.kicks[0] === 'tat' ? 0.42 : 0.36)); // đòn nhanh thì nhắc ngay lúc vung; chừa 0,2–0,3 giây cho mắt và tay người chơi
    if (d.phase === 'startup' && d.t > cueAt && d.t - dt <= cueAt) this.show(l.close ? tr('ÁP VÀO!') : tr('LÙI!'));
    return it;
  }

  /** Đưa vợt ra, hết giờ thì rút về. Vợt chưa đưa ra thì đá không trúng gì. */
  hold(dt) {
    if (this.window > 0) { if ((this.window -= dt) <= 0) this.fail(tr('Chậm quá. Vợt đưa ra là đá ngay')); } else {
      const { me } = this, near = REACH - me.gapTo(this.dummy);
      if (me.canAct && near > 0) { const k = Math.min(near, 2.2 * dt); me.x -= me.fx * k; me.z -= me.fz * k; } // đá xong lùi lại đúng tầm, không thì dính sát thầy
      if ((this.wait -= dt) <= 0) {
        this.window = OUT; this.high = Math.random() < 0.5;
        this.show(this.high ? tr('ĐÁ MẶT!') : tr('ĐÁ BỤNG!'));
      }
    }
    this.dummy.invuln = this.out ? 0 : 0.1;
  }

  /** Đá kẹp leo, mở bằng chân trước (mở bằng chân sau thì đối thủ văng ra khỏi tầm cú lên mặt): chân đầu đang vung thì nhắc bấm cú lên mặt; cú đầu trúng rồi mà không nối được thì nói vì sao. */
  follow(me) {
    this.me = me;
    const up = me.state === 'attack' && !me.combo && me.move.id === 'nhanh';
    if (up !== this.up) { this.up = up; this.show(up ? tr('LÊN MẶT!') : ''); }
    if (!this.first) return;
    const next = me.attackNo !== this.first;
    if (me.canAct && next) this.fail(tr('Cú thứ hai chưa trúng. Đứng gần hơn một chút'));
    else if (me.canAct && me.presses > 1) this.fail(tr('Bấm dồn nên mất nhịp. Mỗi cú chỉ bấm một lần'));
    else if (me.canAct || (next && !me.combo)) this.fail(tr('Chưa nối kịp. Bấm cú thứ hai khi chân đầu còn đang vung'));
  }

  /** @returns {boolean} cú vừa trúng đã hoàn thành một lần kẹp leo chưa */
  climbed(e) {
    const { combo, attackNo } = this.me;
    if (combo > 1) return false; // cú thứ ba: đá thêm cũng được, không tính
    if (!combo) {
      if (e.move.id === 'nhanh' && e.points) this.first = attackNo;
      else this.fail(tr('Cú đầu là vòng cầu chân trước vào bụng, đứng đừng xa quá hay sát quá'));
      return false;
    }
    if (this.first && e.move.zone === 'head') return true;
    this.fail(this.first ? tr('Cú thứ hai phải lên mặt: kéo cần LÊN rồi mới bấm') : tr('Cú đầu chưa trúng bụng. Đứng vừa tầm rồi đá lại'));
    return false;
  }

  count(e) {
    if (e.type !== 'hit' || !e.points) return;
    const { combo, attackNo } = this.me;
    this.run = combo && attackNo === this.first + 1 ? this.run + 1 : 1;
    this.first = attackNo;
    this.best = Math.max(this.best, this.run);
    this.hits++;
    this.last = tr(e.move.label);
    this.show();
  }

  onEvent(e) {
    if (this.done) return;
    if (this.lesson.bag) return this.count(e);
    if (this.lesson.pad) {
      if (e.type !== 'hit' || !this.out) return;
      if (e.move.kind !== 'kick' || (e.move.zone === 'head') !== this.high) return this.fail(this.high ? tr('Vợt ở trên cao: kéo cần LÊN rồi đá') : tr('Vợt ngang bụng: đá bụng, đừng kéo cần LÊN'));
      return this.score(tr('CHUẨN!'), 0.7);
    }
    const l = this.lesson, need = l.kicks.length;
    if (e.type === 'push' && e.side === 'chung') this.pushed = true;
    if (e.type === (l.close ? 'jam' : 'dodge') && e.side === 'chung') {
      this.dodged++;
      this.perfect ||= e.perfect;
      if (this.dodged >= need) { this.dummy.extraRec += 0.2; this.window = 1.2; this.show(l.head?.(this.ok) ? tr('ĐÁ MẶT!') : tr('PHẢN ĐÒN!')); }
    } else if (e.type === 'hit' && e.side === 'hong') this.fail(l.close ? tr('Trúng đòn. Áp vào ngay khi đối thủ vung chân') : l.kicks[0] === 'tat' ? tr('Trúng đòn. Đòn xa phải lùi liền 2 nhịp') : tr('Trúng đòn. Lùi ngay khi đối thủ vung chân'));
    else if (e.type === 'block' && e.side === 'chung') this.fail(l.close ? tr('Đỡ được rồi, nhưng bài này tập áp vào: kéo trượt cần TỚI') : tr('Đỡ được rồi, nhưng bài này tập lùi: kéo trượt cần ra sau'));
    else if (e.type === 'jam') this.fail(e.side === 'hong' ? tr('Sát quá nên dư chân. Kéo TỚI để đẩy ra, hoặc lùi 1 nhịp rồi đá') : tr('Áp sát cũng tránh được đòn, nhưng bài này tập lùi'));
    else if (l.close && e.type === 'whiff' && e.side === 'hong') this.fail(tr('Bài này tập áp vào: kéo trượt cần TỚI khi đối thủ vung chân'));
    else if (e.type === 'whiff' && (e.side === 'hong' ? !e.dodged : need && !l.close && this.dodged >= need)) this.fail(tr('Lùi sớm hoặc đứng quá xa. Đợi đối thủ đá rồi mới lùi'));
    else if (e.type === 'hit' && e.side === 'chung') {
      if (this.dodged < need) return this.fail(tr('Né đủ nhịp rồi hãy đá'));
      if (l.leo) { if (!this.climbed(e)) return; }
      else if (!l.answer(e.move, this.ok, this.pushed)) return this.fail(l.why || tr('Chưa đúng đòn của bài này'));
      if (need && !l.close && !e.counter) return this.fail(tr('Chậm quá. Đá ngay khi đối thủ còn đang hạ chân'));
      this.score(this.perfect || !need ? tr('CHUẨN!') : tr('ĐẠT!'), 1.1);
    }
  }
  /** Đúng thêm một lần. */
  score(text, wait) {
    this.ok++;
    this.hud.callout(text, 'chung');
    if (this.ok >= this.need) { this.done = true; this.show(tr('HOÀN THÀNH')); this.onDone(this.i); return; }
    this.rest(wait);
    this.show();
  }

  fail(why) {
    this.rest(1.4);
    this.show();
    this.hud.toast(why);
  }
}
