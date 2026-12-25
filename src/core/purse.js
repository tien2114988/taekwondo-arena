/**
 * Xu trong game: trên web chỉ kiếm bằng chơi, chỉ mua đồ đổi hình; app: core/purse.gd (tests/purse.test.js so mức thưởng hai bên).
 * Máy tự ghi xu chơi được và món đã mua vào `ops` rồi báo máy chủ, nên không có mạng vẫn chơi, vẫn mua được; máy chủ giữ sổ thật theo tài khoản (server/shop.js).
 */
import { settings, setSettings } from './settings.js';
import { PRICE, PACK } from '../../server/shop.js';

export const WIN = { easy: 10, normal: 20, hard: 30, online: 30 }, FIRST_WIN = 50, LESSON = 20, MEDAL = { 1: 400, 2: 200, 3: 100 };
export const BOTS = 10; // mỗi ngày chỉ chừng này trận thắng máy có xu
export const FREE = { kit: 'trang', belt: 'den', mat: 'blue', hit: 'goc' };

const date = () => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].join('-'); };

export function add(n) { if (n) setSettings({ gold: settings.gold + n, ops: [...settings.ops, n] }); return n; }
/** Vừa thắng một trận. `kind`: mức máy, online, hoặc trống (trận của giải: xu nằm ở huy chương). @returns {number} số xu được */
export function won(kind = '', day = date()) {
  const d = settings.day.date === day ? { ...settings.day } : { date: day, bots: 0, won: false };
  let n = WIN[kind] || 0;
  if (kind && kind !== 'online' && ++d.bots > BOTS) n = 0;
  if (!d.won) n += FIRST_WIN;
  d.won = true;
  setSettings({ day: d });
  return add(n);
}

const key = (tab, id) => `${tab}.${id}`;
export const inPack = (tab, id) => PACK.includes(key(tab, id));
export const price = (tab, id) => PRICE[key(tab, id)];
export const owned = (tab, id) => (!price(tab, id) && !inPack(tab, id)) || settings.owned.includes(key(tab, id));
/** Món đang dùng; món chưa mua thì về đồ sẵn có. */
export const using = (tab) => (owned(tab, settings[tab]) ? settings[tab] : FREE[tab]);
/** Đồ đang mặc, gửi cho máy kia: "võ phục.đai". */
export const wear = () => `${using('kit')}.${using('belt')}`;

const spend = (w, k) => (Object.hasOwn(PRICE, k) && !w.owned.includes(k) && w.gold >= PRICE[k] ? { ...w, gold: w.gold - PRICE[k], owned: [...w.owned, k] } : null);
export function buy(tab, id) {
  const k = key(tab, id), w = spend(settings, k);
  if (w) setSettings({ gold: w.gold, owned: w.owned, ops: [...settings.ops, k], [tab]: id });
  return !!w;
}

/** Việc chưa báo, kèm số việc máy chủ đã nhận trước đó. */
export const report = () => ({ n: settings.op_n, ops: settings.ops.slice(0, 500) });
/** Sổ của máy chủ về: bỏ những việc máy chủ đã ghi, làm lại những việc chưa báo. */
export function synced({ n, gold, owned: have }) {
  let { ops, op_n } = settings;
  if (n != null) { ops = ops.slice(Math.max(0, n - op_n)); op_n = n; }
  const w = ops.reduce((a, op) => (typeof op === 'string' ? spend(a, op) || a : { ...a, gold: a.gold + op }), { gold, owned: have });
  setSettings({ gold: w.gold, owned: w.owned, ops, op_n });
}
/** Máy này quên người chơi: ví ở lại trên máy chủ. `fresh`: máy sẽ là người mới, đánh số việc lại từ đầu. */
export const forget = (fresh) => setSettings({ gold: 0, owned: [], ops: [], ...(fresh && { op_n: 0 }) });
