// Giờ ảo: khi bật, setTimeout và hoạt ảnh CSS chạy theo khung hình của phim chứ không theo đồng hồ thật.
(() => {
  const st = window.setTimeout.bind(window), ct = window.clearTimeout.bind(window), rnd = Math.random;
  const vt = (window.__vt = { on: false, t: 0, q: new Map(), id: 1e9, raf: window.requestAnimationFrame.bind(window) }), born = new WeakMap();
  window.setTimeout = (f, ms = 0, ...a) => { if (!vt.on) return st(f, ms, ...a); vt.q.set(++vt.id, [vt.t + ms / 1000, f]); return vt.id; };
  window.clearTimeout = (id) => { if (!vt.q.delete(id)) ct(id); };
  vt.advance = (dt) => { vt.t += dt; for (const [id, [at, f]] of [...vt.q]) if (at <= vt.t) { vt.q.delete(id); f(); } };
  vt.seek = () => { for (const a of document.getAnimations()) { if (!born.has(a)) { born.set(a, vt.t); a.pause(); } const ms = (vt.t - born.get(a)) * 1000; if (ms >= a.effect.getComputedTiming().endTime) a.finish(); else a.currentTime = ms; } };
  let s = 0;
  vt.seed = (v) => { s = v * 7919; Math.random = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  vt.unseed = () => { Math.random = rnd; };
})();
