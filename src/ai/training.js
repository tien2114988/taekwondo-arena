/** Các bài tập: ba bài phản đòn (đối thủ HONG chạy theo kịch bản), rồi từng đòn một, cuối cùng là đá kẹp leo. Số trong bài = số trên nút. */
const NEED = 3; // số lần làm đúng để Đạt
const odd = (n) => n % 2 === 1;

export const LESSONS = [
  { title: 'Lùi 1 nhịp, đá trả', text: 'Đối thủ đá 1 cú. Kéo trượt cần ra SAU để lùi 1 nhịp cho hụt rồi đá vòng cầu ngay (nút 1 hoặc 2).', kicks: ['tat'], gap: 1.6, answer: (m) => /^(tat|nhanh)$/.test(m.id), btn: 'sau' },
  { title: 'Lùi 2 nhịp, đá mặt', text: 'Đối thủ đá liên hoàn 2 cú. Kéo trượt ra SAU 2 lần để lùi 2 nhịp, rồi giữ LÊN rồi bấm 2 để đá vào MẶT.', kicks: ['tat', 'tat'], gap: 1.6, answer: (m) => m.zone === 'head' && !m.spin, btn: 'sau', head: () => true },
  { title: 'Lùi rồi tuýt', text: 'Đối thủ lao vào đá mặt. Lùi 1 nhịp rồi bấm 4 (tuýt) để xoay người đạp vào bụng.', kicks: ['tat_mat'], gap: 2.0, answer: (m) => m.id === 'tuyt', btn: 'tuyt' },
  { title: 'Áp sát, đẩy rồi đá', text: 'Kéo trượt cần TỚI để lao vào sát, kéo TỚI lần nữa để đẩy ra. Đẩy xong đá ngay bằng nút 1 hoặc 2.', kicks: [], answer: (m, n, pushed) => pushed && m.kind === 'kick', btn: null, fwd: true, why: 'Đẩy ra trước rồi mới đá' },
  { title: 'Áp sát: đấm và tạt', text: 'Kéo trượt cần TỚI để lao vào sát. Bấm 1 để đấm bụng, lần sau giữ LÊN bấm 2 để tạt mặt. Luân phiên.', kicks: [], answer: (m, n) => m.id === (n % 2 ? 'ap_mat' : 'dam'), btn: (n) => (n % 2 ? 'sau' : 'truoc'), need: 4, head: odd },
  { title: 'Đạp và chẻ', text: 'Bấm 3 để đạp vào bụng, giữ LÊN rồi bấm 3 để chẻ xuống mặt. Luân phiên.', kicks: [], answer: (m, n) => (n % 2 ? /^che/ : /^dap/).test(m.id), btn: 'che', need: 4, head: odd },
  { title: 'Tuýt và lái', text: 'Bấm 4 để tuýt vào bụng, giữ LÊN rồi bấm 4 để lái vào mặt. Luân phiên.', kicks: [], answer: (m, n) => m.id === (n % 2 ? 'lai' : 'tuyt'), btn: 'tuyt', need: 4, head: odd },
  { title: 'Xoay 360', text: 'Đứng xa một chút. Vừa gạt cần TỚI vừa bấm 2 để xoay 360 vào bụng, gạt chéo LÊN thì đá mặt. Luân phiên.', kicks: [], answer: (m, n) => m.id === (n % 2 ? 'xoay_mat' : 'xoay'), btn: 'sau', fwd: true, need: 4, head: odd },
  { title: 'Đá kẹp leo', text: 'Bấm 1 để đá bụng. Chân đang vung thì giữ LÊN, bấm 2 đúng một lần: chân sau leo lên mặt.', kicks: [], leo: true }, // bài mới thêm ở cuối: bài đã Đạt lưu theo số thứ tự
];

/** Chế độ Đá bao: số bài là FREE, đối thủ đứng yên một chỗ (hình vẽ là cái bao), đá tự do tới khi tự thoát. */
export const FREE = -1;
export const BAG = { title: 'Đá bao', text: 'Đá tự do, không giới hạn. Vạch trắng là tầm bụng và tầm mặt. Sát quá thì lùi lại một nhịp.', kicks: [], bag: true, need: 0 };

export class Training {
  /** @param {{hud:object, onDone:(i:number)=>void}} deps */
  constructor({ hud, onDone }) { this.hud = hud; this.onDone = onDone; }

  start(i, dummy) {
    this.i = i;
    this.lesson = LESSONS[i] || BAG;
    this.need = this.lesson.need ?? NEED;
    this.dummy = dummy;
    dummy.tempo = 1.6; // tín hiệu ra đòn rõ hơn
    this.ok = 0;
    this.done = this.up = false;
    this.hits = this.run = this.best = 0;
    this.spot = { x: dummy.x, z: dummy.z };
    this.rest(1.2);
    this.show();
  }

  rest(t) { this.wait = t; this.kick = -1; this.dodged = 0; this.perfect = false; this.window = 0; this.pushed = false; this.first = 0; }

  show(cue = '') {
    const l = this.lesson;
    this.hud.lesson({ n: this.i + 1, title: l.title, text: this.hits ? `${this.last} · ${this.hits} cú trúng · liên hoàn dài nhất ${this.best}` : l.text, ok: this.ok, need: this.need, cue, btn: this.done ? null : l.leo ? (this.up ? 'sau' : 'truoc') : l.btn?.call ? l.btn(this.ok) : l.btn, head: l.leo ? this.up : !!l.head?.(this.ok), fwd: !this.done && !!l.fwd });
  }

  /** Ý định của đối thủ kịch bản. */
  update(dt, me) {
    const it = { axis: 0, step: 0, block: false, attack: null }, d = this.dummy, l = this.lesson;
    if (this.done) return it;
    if (l.bag) { // bao không văng đi, không choáng, không ngã
      this.me = me;
      Object.assign(d, this.spot, { push: 0 });
      if (d.state !== 'idle') d.to('idle');
      return it;
    }
    if (this.window > 0 && (this.window -= dt) <= 0) this.fail('Chậm quá. Đá ngay khi đối thủ còn đang hạ chân');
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

    const cueAt = d.startup - 0.36; // chừa 0,2–0,3 giây cho mắt và tay người chơi
    if (d.phase === 'startup' && d.t > cueAt && d.t - dt <= cueAt) this.show('LÙI!');
    return it;
  }

  /** Đá kẹp leo, mở bằng chân trước (mở bằng chân sau thì đối thủ văng ra khỏi tầm cú lên mặt): chân đầu đang vung thì nhắc bấm cú lên mặt; cú đầu trúng rồi mà không nối được thì nói vì sao. */
  follow(me) {
    this.me = me;
    const up = me.state === 'attack' && !me.combo && me.move.id === 'nhanh';
    if (up !== this.up) { this.up = up; this.show(up ? 'LÊN MẶT!' : ''); }
    if (!this.first) return;
    const next = me.attackNo !== this.first;
    if (me.canAct && next) this.fail('Cú thứ hai chưa trúng. Đứng gần hơn một chút');
    else if (me.canAct && me.presses > 1) this.fail('Bấm dồn nên mất nhịp. Mỗi cú chỉ bấm một lần');
    else if (me.canAct || (next && !me.combo)) this.fail('Chưa nối kịp. Bấm cú thứ hai khi chân đầu còn đang vung');
  }

  /** @returns {boolean} cú vừa trúng đã hoàn thành một lần kẹp leo chưa */
  climbed(e) {
    const { combo, attackNo } = this.me;
    if (combo > 1) return false; // cú thứ ba: đá thêm cũng được, không tính
    if (!combo) {
      if (e.move.id === 'nhanh' && e.points) this.first = attackNo;
      else this.fail('Cú đầu là vòng cầu chân trước vào bụng, đứng đừng xa quá hay sát quá');
      return false;
    }
    if (this.first && e.move.zone === 'head') return true;
    this.fail(this.first ? 'Cú thứ hai phải lên mặt: giữ LÊN rồi mới bấm' : 'Cú đầu chưa trúng bụng. Đứng vừa tầm rồi đá lại');
    return false;
  }

  count(e) {
    if (e.type !== 'hit' || !e.points) return;
    const { combo, attackNo } = this.me;
    this.run = combo && attackNo === this.first + 1 ? this.run + 1 : 1;
    this.first = attackNo;
    this.best = Math.max(this.best, this.run);
    this.hits++;
    this.last = e.move.label;
    this.show();
  }

  onEvent(e) {
    if (this.done) return;
    if (this.lesson.bag) return this.count(e);
    const l = this.lesson, need = l.kicks.length;
    if (e.type === 'push' && e.side === 'chung') this.pushed = true;
    if (e.type === 'dodge' && e.side === 'chung') {
      this.dodged++;
      this.perfect ||= e.perfect;
      if (this.dodged >= need) { this.dummy.extraRec += 0.2; this.window = 1.2; this.show(l.head?.(this.ok) ? 'ĐÁ MẶT!' : 'PHẢN ĐÒN!'); }
    } else if (e.type === 'hit' && e.side === 'hong') this.fail('Trúng đòn. Lùi ngay khi đối thủ vung chân');
    else if (e.type === 'block' && e.side === 'chung') this.fail('Đỡ được rồi, nhưng bài này tập lùi: kéo trượt cần ra sau');
    else if (e.type === 'jam') this.fail(e.side === 'hong' ? 'Sát quá nên dư chân. Kéo TỚI để đẩy ra, hoặc lùi 1 nhịp rồi đá' : 'Áp sát cũng tránh được đòn, nhưng bài này tập lùi');
    else if (e.type === 'whiff' && e.side === 'hong' && !e.dodged) this.fail('Lùi sớm hoặc đứng quá xa. Đợi đối thủ đá rồi mới lùi');
    else if (e.type === 'hit' && e.side === 'chung') {
      if (this.dodged < need) return this.fail('Né đủ nhịp rồi hãy đá');
      if (l.leo) { if (!this.climbed(e)) return; }
      else if (!l.answer(e.move, this.ok, this.pushed)) return this.fail(l.why || 'Chưa đúng đòn của bài này');
      if (need && !e.counter) return this.fail('Chậm quá. Đá ngay khi đối thủ còn đang hạ chân');
      this.ok++;
      this.hud.callout(this.perfect || !need ? 'CHUẨN!' : 'ĐẠT!', 'chung');
      if (this.ok >= this.need) { this.done = true; this.show('HOÀN THÀNH'); this.onDone(this.i); return; }
      this.rest(1.1);
      this.show();
    }
  }

  fail(why) {
    this.rest(1.4);
    this.show();
    this.hud.toast(why);
  }
}
