/** Nối tới máy chủ (WebSocket) và nối thẳng sang máy đối thủ (WebRTC). Không biết gì về giao diện. */
import { Lockstep, VERSION } from './lockstep.js';

/** Địa chỉ máy chủ; trống = bản này chưa có đấu online. */
export const SERVER = import.meta.env.VITE_ONLINE || (import.meta.env.DEV ? 'ws://127.0.0.1:5190/ws' : '');
const QUIET = 120;  // ms không nghe đường thẳng thì gửi kèm qua máy chủ ngay, trước khi hình phải đứng chờ (16 nhịp = 267 ms)
const SURE = 1200, DEAD = 3500; // ms hỏi máy chủ mà chưa thấy trả lời: ngờ mạng của mình; chắc chắn đã đứt
const CHUNK = 12_000;
const ICE = [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }];

export class Online {
  /** @param {{token:string, look:()=>string, unit:()=>string, wear:()=>string, purse:()=>object, onMessage:(m:object)=>void, onClose:(code:number)=>void}} d */
  constructor(d) { Object.assign(this, d); this.name = ''; this.hellos = []; setInterval(() => { if (this.open) this.ws.send('ping'); }, 25_000); setInterval(() => this.watch(), 700); }

  get open() { return this.ws?.readyState === WebSocket.OPEN; }

  /** Mạng của mình còn sống không. Không nghe đối thủ mà cái này cũng sai thì lỗi ở mình. */
  get sure() { return this.open && !(this.asked && performance.now() - this.asked > SURE); }
  /** Đang đấu mà im ắng thì hỏi thăm máy chủ liên tục; đường nối đã chết thì bỏ để nối lại, trình duyệt có khi vài phút mới biết. */
  watch() {
    if (!this.net || this.net.silent < 500 || !this.open) return;
    if (this.asked && performance.now() - this.asked > DEAD) return this.drop();
    this.asked ||= performance.now();
    this.ws.send('ping');
  }
  drop() { const { ws } = this; this.ws = null; ws.close(); this.onClose(1006); }

  /** Nối (nếu chưa, trượt thì thử thêm một lần) rồi báo tên. Xong khi máy chủ trả lời 'me'; không nối được thì lỗi. */
  async hello(name) {
    this.name = name;
    if (!this.open) await (this.opening ??= this.connect().catch(() => this.connect()).finally(() => { this.opening = null; }));
    const me = new Promise((ok, no) => { this.hellos.push(ok); setTimeout(() => no(new Error('timeout')), 6000); });
    this.say({ t: 'hello', token: this.token, name: this.name, v: VERSION, look: this.look?.(), unit: this.unit?.(), wear: this.wear?.(), purse: this.purse?.() });
    return me;
  }

  /** Vừa quay lại từ app khác: đường nối có thể đã chết mà trình duyệt chưa biết. Không trả lời thì bỏ để nối lại. */
  wake() {
    const ws = this.ws;
    if (!this.open) return void this.hello(this.name).catch(() => {});
    this.pong = false;
    ws.send('ping');
    setTimeout(() => { if (this.ws === ws && !this.pong) this.drop(); }, 2500);
  }

  connect() {
    return new Promise((ok, no) => {
      const ws = new WebSocket(SERVER), late = setTimeout(() => ws.close(), 6000);
      ws.binaryType = 'arraybuffer';
      ws.onopen = () => { clearTimeout(late); this.ws = ws; this.hellos = []; this.asked = 0; ok(); };
      ws.onmessage = ({ data }) => {
        this.asked = 0;
        if (typeof data !== 'string') return this.net?.receive(data);
        if (data === 'pong') return void (this.pong = true);
        const m = JSON.parse(data);
        if (m.t === 'rtc') { if (m.match === this.match) this.signal(m.d); return; }
        if (m.t === 'sync') { if (m.match === this.match) this.sync(m.d || {}); return; }
        if (m.t === 'me') this.hellos.shift()?.(m); // mỗi lời chào một câu trả lời, đúng thứ tự
        this.onMessage(m);
      };
      ws.onclose = (e) => { clearTimeout(late); if (this.ws === ws) { this.ws = null; this.onClose(e.code); } else no(new Error('closed')); };
    });
  }

  say(m) { if (this.open) this.ws.send(JSON.stringify(m)); }

  /** Bắt đầu nối sang đối thủ. @returns {Lockstep} */
  play({ id, side, ice }) {
    this.stop();
    Object.assign(this, { match: id, side, ice: ice || ICE, gen: 0, served: 0, parts: [] });
    this.relayAt = 0;
    this.oneWay = false;
    this.net = new Lockstep({ send: (b, now) => this.send(b, now) });
    this.link(1);
    return this.net;
  }

  /** Mở đường thẳng lần thứ `gen`. Rớt mạng, đổi mạng thì mở lại từ đầu; bên CHUNG luôn là bên mời. */
  link(gen) {
    this.pc?.close();
    Object.assign(this, { gen, direct: -1e9, turned: false });
    try {
      const pc = (this.pc = new RTCPeerConnection({ iceServers: this.ice }));
      this.dc = pc.createDataChannel('nut', { negotiated: true, id: 0, ordered: false, maxRetransmits: 0 });
      this.dc.binaryType = 'arraybuffer';
      this.dc.onmessage = ({ data }) => { this.direct = performance.now(); if (data instanceof ArrayBuffer) this.net?.receive(data); };
      pc.onicecandidate = ({ candidate }) => { if (candidate && this.pc === pc) this.say({ t: 'rtc', d: { g: gen, ice: candidate.toJSON() } }); };
      pc.onconnectionstatechange = () => { if (pc.connectionState === 'connected') this.route(pc); };
      this.chain = Promise.resolve();
      if (this.side === 'chung') this.chain = pc.setLocalDescription().then(() => this.say({ t: 'rtc', d: { g: gen, sdp: pc.localDescription.toJSON() } })).catch(() => {});
    } catch { this.pc = this.dc = null; /* trình duyệt chặn WebRTC: đi qua máy chủ */ }
  }
  /** Vừa nối lại máy chủ giữa trận: mạng có thể đã đổi, rủ máy kia mở lại đường thẳng. */
  relink() { if (!this.net || performance.now() - this.direct < 500) return; this.link(this.gen + 1); this.say({ t: 'rtc', d: { g: this.gen, again: true } }); }
  /** Đường vừa thông có đi qua trạm TURN không. */
  async route(pc) {
    try {
      const all = [...(await pc.getStats()).values()], t = all.find((s) => s.type === 'transport'), p = all.find((s) => s.id === t?.selectedCandidatePairId) || all.find((s) => s.type === 'candidate-pair' && s.nominated && s.state === 'succeeded');
      if (this.pc === pc) this.turned = [p?.localCandidateId, p?.remoteCandidateId].some((id) => all.find((s) => s.id === id)?.candidateType === 'relay');
    } catch { /* chỉ để đo */ }
  }
  /** Nút bấm đang đi đường nào. */
  get way() { return performance.now() - this.direct > QUIET ? 'relay' : this.turned ? 'turn' : 'direct'; }

  /** Hai máy nói chuyện để vào lại trận: `ask` = máy kia vừa mở lại game, xin diễn biến từ đầu trận. */
  sync({ ask, i, n, s }) {
    const { net } = this;
    if (ask) {
      if (this.served++ > 5) return; // xin hoài là phá
      const text = net.story(), parts = Math.ceil(text.length / CHUNK);
      for (let k = 0; k < parts; k++) this.say({ t: 'sync', d: { i: k, n: parts, s: text.slice(k * CHUNK, (k + 1) * CHUNK) } });
      net.meter.note('foe back');
    } else if (typeof s === 'string' && n < 99) {
      this.parts[i] = s;
      if (this.parts.filter((x) => x !== undefined).length === n && net.past === undefined) net.recall(this.parts.join(''));
    }
  }

  /** Lời nhắn nối mạng của máy kia, xử lý lần lượt. */
  signal(d) {
    if (!d || !this.net) return;
    if (d.again && d.g <= this.gen) d.g = this.gen + 1; // máy kia vừa mở lại game nên đếm lại từ đầu
    if (d.g > this.gen) { this.link(d.g); if (d.again && this.side === 'hong') this.say({ t: 'rtc', d: { g: d.g } }); }
    const pc = this.pc;
    if (!pc || d.g !== this.gen) return;
    this.chain = this.chain.then(async () => {
      if (d.sdp) { await pc.setRemoteDescription(d.sdp); if (d.sdp.type === 'offer') { await pc.setLocalDescription(); this.say({ t: 'rtc', d: { g: d.g, sdp: pc.localDescription.toJSON() } }); } }
      else if (d.ice) await pc.addIceCandidate(d.ice);
    }).catch(() => { /* không nối thẳng được thì vẫn còn đường qua máy chủ */ });
  }

  /**
   * Đi thẳng nếu đường thẳng đang thông cả hai chiều, không thì gửi thêm qua máy chủ, tối đa 30 gói/giây; vừa bấm nút thì gửi ngay.
   * Đường thẳng có thể chết một chiều: mình vẫn nghe mà máy kia điếc. Đã bị một lần thì gửi cả hai đường tới hết trận.
   */
  send(b, urgent) {
    const now = performance.now(), dc = this.dc?.readyState === 'open';
    if (dc) try { this.dc.send(b); } catch { /* nghẽn: gói sau bù */ }
    const heard = dc && now - this.direct < QUIET, deaf = this.net?.deaf ?? Infinity;
    if (heard && deaf > 400 && deaf < Infinity) this.oneWay = true;
    if ((heard && deaf < QUIET && !this.oneWay) || (!urgent && now - this.relayAt < 30) || !this.open) return;
    this.relayAt = now;
    this.ws.send(b);
  }

  stop() { this.pc?.close(); this.pc = this.dc = this.net = this.match = null; this.direct = -1e9; }
}
