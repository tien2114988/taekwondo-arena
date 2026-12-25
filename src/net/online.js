/** Nối tới máy chủ (WebSocket) và nối thẳng sang máy đối thủ (WebRTC). Không biết gì về giao diện. */
import { Lockstep, VERSION } from './lockstep.js';

/** Địa chỉ máy chủ; trống = bản này chưa có đấu online. */
export const SERVER = import.meta.env.VITE_ONLINE || (import.meta.env.DEV ? 'ws://127.0.0.1:5190/ws' : '');
const ICE = [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }];

export class Online {
  /** @param {{token:string, look:()=>string, unit:()=>string, wear:()=>string, purse:()=>object, onMessage:(m:object)=>void, onClose:(code:number)=>void}} d */
  constructor(d) { Object.assign(this, d); this.name = ''; this.hellos = []; setInterval(() => { if (this.open) this.ws.send('ping'); }, 25_000); }

  get open() { return this.ws?.readyState === WebSocket.OPEN; }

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
    setTimeout(() => { if (this.ws === ws && !this.pong) { this.ws = null; ws.close(); this.onClose(1006); } }, 2500);
  }

  connect() {
    return new Promise((ok, no) => {
      const ws = new WebSocket(SERVER), late = setTimeout(() => ws.close(), 6000);
      ws.binaryType = 'arraybuffer';
      ws.onopen = () => { clearTimeout(late); this.ws = ws; this.hellos = []; ok(); };
      ws.onmessage = ({ data }) => {
        if (typeof data !== 'string') return this.net?.receive(data);
        if (data === 'pong') return void (this.pong = true);
        const m = JSON.parse(data);
        if (m.t === 'rtc') { if (m.match === this.match) this.signal(m.d); return; }
        if (m.t === 'me') this.hellos.shift()?.(m); // mỗi lời chào một câu trả lời, đúng thứ tự
        this.onMessage(m);
      };
      ws.onclose = (e) => { clearTimeout(late); if (this.ws === ws) { this.ws = null; this.onClose(e.code); } else no(new Error('closed')); };
    });
  }

  say(m) { if (this.open) this.ws.send(JSON.stringify(m)); }

  /** Bắt đầu nối sang đối thủ. @returns {Lockstep} */
  play({ id, side }) {
    this.stop();
    this.match = id;
    this.relayAt = 0;
    this.oneWay = false;
    this.net = new Lockstep({ send: (b, now) => this.send(b, now) });
    try {
      const pc = (this.pc = new RTCPeerConnection({ iceServers: ICE }));
      this.dc = pc.createDataChannel('nut', { negotiated: true, id: 0, ordered: false, maxRetransmits: 0 });
      this.dc.binaryType = 'arraybuffer';
      this.dc.onmessage = ({ data }) => { this.direct = performance.now(); if (data instanceof ArrayBuffer) this.net?.receive(data); };
      pc.onicecandidate = ({ candidate }) => { if (candidate && this.pc === pc) this.say({ t: 'rtc', d: { ice: candidate.toJSON() } }); };
      this.chain = Promise.resolve();
      if (side === 'chung') this.chain = pc.setLocalDescription().then(() => this.say({ t: 'rtc', d: { sdp: pc.localDescription.toJSON() } })).catch(() => {});
    } catch { this.pc = this.dc = null; /* trình duyệt chặn WebRTC: đi qua máy chủ */ }
    return this.net;
  }

  /** Lời nhắn nối mạng của máy kia, xử lý lần lượt. */
  signal(d) {
    const pc = this.pc;
    if (!pc || !d) return;
    this.chain = this.chain.then(async () => {
      if (d.sdp) { await pc.setRemoteDescription(d.sdp); if (d.sdp.type === 'offer') { await pc.setLocalDescription(); this.say({ t: 'rtc', d: { sdp: pc.localDescription.toJSON() } }); } }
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
    const heard = dc && now - this.direct < 500, deaf = this.net?.deaf ?? Infinity;
    if (heard && deaf > 400 && deaf < Infinity) this.oneWay = true;
    if ((heard && deaf < Infinity && !this.oneWay) || (!urgent && now - this.relayAt < 30) || !this.open) return;
    this.relayAt = now;
    this.ws.send(b);
  }

  stop() { this.pc?.close(); this.pc = this.dc = this.net = this.match = null; this.direct = -1e9; }
}
