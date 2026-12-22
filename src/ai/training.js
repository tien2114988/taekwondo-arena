/** Năm bài tập lùi nhịp – phản đòn. Đối thủ (HONG) chạy theo kịch bản. */
const NEED = 3; // số lần làm đúng để Đạt

export const LESSONS = [
  { title: 'Lùi 1 nhịp, đá tạt giáp', text: 'Đối thủ đá 1 cú. Lùi 1 nhịp cho hụt rồi TẠT ngay.', kicks: ['tat'], gap: 1.6, answer: (m) => m.id === 'tat', btn: 'tat' },
  { title: 'Lùi 2 nhịp, đá tạt mặt', text: 'Đối thủ đá liên hoàn 2 cú. Lùi 2 nhịp rồi TẠT vào MẶT.', kicks: ['tat', 'tat'], gap: 1.6, answer: (m) => m.id === 'tat_mat', btn: 'tat', head: () => true },
  { title: 'Lùi rồi đá xoay sau', text: 'Đối thủ lao vào từ xa. Lùi 1 nhịp rồi XOAY vào giáp.', kicks: ['ngang'], gap: 2.1, answer: (m) => m.id === 'xoay', btn: 'xoay' },
  { title: 'Áp sát, đấm thẳng', text: 'Bước vào thật gần rồi ĐẤM vào giáp.', kicks: [], answer: (m) => m.id === 'dam', btn: 'dam' },
  { title: 'Đá cắt chân trước', text: 'CẮT vào giáp, rồi CẮT vào mặt. Luân phiên.', kicks: [], answer: (m, n) => m.id === (n % 2 ? 'cat_mat' : 'cat'), btn: 'cat', need: 4, head: (n) => n % 2 === 1 },
];

export class Training {
  /** @param {{hud:object, onDone:(i:number)=>void}} deps */
  constructor({ hud, onDone }) { this.hud = hud; this.onDone = onDone; }

  start(i, dummy) {
    this.i = i;
    this.lesson = LESSONS[i];
    this.need = this.lesson.need || NEED;
    this.dummy = dummy;
    dummy.tempo = 1.3; // tín hiệu ra đòn rõ hơn
    this.ok = 0;
    this.done = false;
    this.rest(1.2);
    this.show();
  }

  rest(t) { this.wait = t; this.kick = -1; this.dodged = 0; this.perfect = false; this.window = 0; }

  show(cue = '') {
    const l = this.lesson;
    this.hud.lesson({ n: this.i + 1, title: l.title, text: l.text, ok: this.ok, need: this.need, cue, btn: this.done ? null : l.btn, head: !!l.head?.(this.ok) });
  }

  /** Ý định của đối thủ kịch bản. */
  update(dt, me) {
    const it = { axis: 0, step: 0, block: false, attack: null }, d = this.dummy, l = this.lesson;
    if (this.done) return it;
    if (this.window > 0 && (this.window -= dt) <= 0) this.fail('Chậm quá. Đá ngay khi đối thủ còn đang hạ chân');
    if (this.kick < 0 && me.canAct && d.canAct) { // trôi cả hai về giữa sân để luôn còn chỗ lùi
      const mid = (me.x + d.x) / 2, k = Math.sign(-mid) * Math.min(Math.abs(mid), 2.2 * dt);
      me.x += k;
      d.x += k;
    }
    if (!l.kicks.length) return it;

    const gap = Math.abs(me.x - d.x);
    if (this.kick < 0) { // về đúng cự ly rồi mới ra đòn
      if (Math.abs(gap - l.gap) > 0.12) it.axis = (gap > l.gap ? 1 : -1) * d.facing;
      else this.wait -= dt;
      if (this.wait <= 0 && d.canAct && me.canAct) { this.kick = 0; it.attack = l.kicks[0]; }
    } else if (d.phase === 'active' && d.combo === this.kick && l.kicks[this.kick + 1]) it.attack = l.kicks[++this.kick];

    const cueAt = d.startup - 0.24;
    if (d.phase === 'startup' && d.t > cueAt && d.t - dt <= cueAt) this.show('LÙI!');
    return it;
  }

  onEvent(e) {
    if (this.done) return;
    const l = this.lesson, need = l.kicks.length;
    if (e.type === 'dodge' && e.side === 'chung') {
      this.dodged++;
      this.perfect ||= e.perfect;
      if (this.dodged >= need) { this.dummy.extraRec += 0.2; this.window = 1.2; this.show(l.head?.(this.ok) ? 'ĐÁ MẶT!' : 'PHẢN ĐÒN!'); }
    } else if (e.type === 'hit' && e.side === 'hong') this.fail('Trúng đòn. Lùi ngay khi đối thủ vung chân');
    else if (e.type === 'whiff' && e.side === 'hong' && !e.dodged) this.fail('Lùi sớm hoặc đứng quá xa. Đợi đối thủ đá rồi mới lùi');
    else if (e.type === 'hit' && e.side === 'chung') {
      if (this.dodged < need) return this.fail('Né đủ nhịp rồi hãy đá');
      if (!l.answer(e.move, this.ok)) return this.fail('Chưa đúng đòn của bài này');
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
