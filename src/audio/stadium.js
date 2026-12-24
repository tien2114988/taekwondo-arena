/** Khán đài và nhạc nền: hai đoạn lặp do scripts/audio dựng sẵn. Nhạc 90 nhịp/phút, một ô nhịp 2,67 giây, khớp các mốc của màn vào sân. */
import crowdUrl from '../assets/crowd.m4a';
import themeUrl from '../assets/theme.m4a';

const PAD = 0.2, LOOPS = [[crowdUrl, 10], [themeUrl, 64 / 3]]; // [file, độ dài vòng lặp]; hai đầu file có đoạn chồng dài PAD giây
const MUSIC = { intro: [0.55, 12000], hush: [0, 400], fight: [0.16, 1100], rest: [0.34, 5000], award: [0.4, 12000], pause: [0.12, 700] }; // cảnh → [độ to của nhạc, lọc tiếng cao]

export class Stadium {

  /** @param {AudioContext} ctx */
  prepare(ctx) {
    this.ready ||= Promise.all(LOOPS.map(async ([url]) => ctx.decodeAudioData(await (await fetch(url)).arrayBuffer()))).then((b) => { this.buffers = b; }).catch(() => { this.ready = null; }); // chưa tải được thì chơi không nhạc, trận sau thử lại
    return this.ready;
  }

  /** Bật hai vòng lặp từ đầu. @param {AudioContext} ctx @param {AudioNode} out */
  start(ctx, out, at = performance.now()) {
    this.stop();
    if (!this.buffers) { const again = (this.wait = () => this.start(ctx, out, at)); this.prepare(ctx).then(() => this.buffers && this.wait === again && again()); return; }
    const press = ctx.createDynamicsCompressor();
    press.connect(out);
    this.nodes = this.buffers.map((buffer, i) => {
      const src = ctx.createBufferSource(), tone = ctx.createBiquadFilter(), gain = ctx.createGain();
      src.buffer = buffer; src.loop = true; src.loopStart = PAD; src.loopEnd = PAD + LOOPS[i][1]; tone.type = 'lowpass'; gain.gain.value = 0;
      src.connect(tone).connect(gain).connect(press); src.start(0, PAD + ((performance.now() - at) / 1000) % LOOPS[i][1]);
      return { src, tone, gain };
    });
    this.ctx = ctx; this.press = press; this.last = -1;
  }

  /** Mỗi khung hình. @param {string} scene khoá của MUSIC @param {number} v độ phấn khích của khán đài 0..1 @param {number} vol âm lượng nhạc 0..1 */
  update(scene, v, vol) {
    if (!this.nodes) return;
    const t = this.ctx.currentTime;
    if (scene === this.scene && t - this.last < 0.05) return;
    const [people, band] = this.nodes, [loud, cut] = MUSIC[scene];
    this.last = t; this.scene = scene;
    people.gain.gain.setTargetAtTime(scene === 'pause' ? 0 : 0.05 + 0.75 * v * v, t, 0.12); people.tone.frequency.setTargetAtTime(700 + 9000 * v, t, 0.12);
    band.gain.gain.setTargetAtTime(loud * vol, t, scene === 'hush' ? 0.15 : 0.35); band.tone.frequency.setTargetAtTime(cut, t, 0.3);
  }

  stop() { this.wait = null; for (const n of this.nodes || []) n.src.stop(); this.press?.disconnect(); this.nodes = this.press = null; this.scene = ''; }
}
