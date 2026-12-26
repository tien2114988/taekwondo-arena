/** Ví xu và kiểm tra hoá đơn mua hàng. Giá phải giống PRICE, PACK trong core/purse.gd của app (tests/shop.test.js so hai bên khi có thư mục app). */
import { jwt } from './login.js';

export const PRICE = {
  'kit.vang': 800, 'kit.ngoc': 800, 'kit.tim': 800, 'kit.dem': 1500, 'kit.ho': 2000, 'kit.lua': 2500, 'kit.sao': 3000,
  'belt.poom': 300, 'belt.trang': 300, 'belt.vang': 300,
  'mat.ngoc': 500, 'mat.cam': 500, 'mat.dem': 500, 'mat.tuyet': 1200, 'mat.kim': 1500,
  'hit.lua': 600, 'hit.bang': 600, 'hit.set': 1200,
};
export const PACK = ['kit.rong', 'belt.kim', 'hit.kim']; // chỉ có trong gói ủng hộ
export const GOODS = { coins_1000: 1000, coins_5500: 5500, coins_12000: 12_000, supporter: 0 }; // mã món trên hai store → số xu
const APP = 'io.github.tien2114988.taekwondo', IOS = 'com.kldh.taekwondotournament', DAY = 2500, MOST = 7 * DAY, ONE = 1000;

/** Xu chơi được là do máy người chơi báo, nên mỗi ngày chỉ nhận thêm chừng DAY, để dành được tối đa 7 ngày. */
export const refill = (w, now) => ({ ...w, room: Math.min(MOST, w.room + Math.floor((now - w.at) / 86_400_000 * DAY)), at: now });
export const fresh = (now) => ({ gold: 0, owned: [], room: MOST, at: now });
/** Một việc máy báo lên: số = xu vừa được, chữ = món vừa mua. Không hợp lệ thì bỏ qua. */
export function apply(w, op) {
  if (Number.isInteger(op) && op > 0) { const n = Math.min(op, w.room, ONE); w.gold += n; w.room -= n; }
  else if (typeof op === 'string' && Object.hasOwn(PRICE, op) && !w.owned.includes(op) && w.gold >= PRICE[op]) { w.gold -= PRICE[op]; w.owned.push(op); }
  return w;
}
/** Đồ mặc gửi cho máy đối thủ: có món chưa mua thì về đồ thường. */
export const worn = (wear, owned) => { const [kit, belt] = (wear ?? '').split('.'); return [`kit.${kit}`, `belt.${belt}`].every((k) => !(Object.hasOwn(PRICE, k) || PACK.includes(k)) || owned.includes(k)) ? wear : undefined; };

/** Store đã đặt đủ khoá; chưa đặt thì app không hiện chỗ mua. */
export const stores = (env) => [env.IAP_ISSUER && env.IAP_KEY && env.IAP_SECRET && 'ios', env.PLAY_EMAIL && env.PLAY_SECRET && 'android'].filter(Boolean);

const secs = () => Math.floor(Date.now() / 1000), ask = (url, init) => fetch(url, { ...init, signal: AbortSignal.timeout(8000) });
/**
 * Hỏi thẳng Apple hoặc Google xem giao dịch có thật không. Ném lỗi = chưa rõ, để lần sau hỏi lại.
 * @returns {Promise<{key: string, close?: () => Promise<void>}|null>} null = không hợp lệ; `close`: báo Google đã giao hàng, gọi sau khi cộng xu
 */
export async function verify(env, via, sku, tx) {
  if (!stores(env).includes(via) || !Object.hasOwn(GOODS, sku)) return null;
  if (via === 'ios') {
    if (!/^\d{1,25}$/.test(tx)) return null;
    const token = await jwt({ alg: 'ES256', kid: env.IAP_KEY, typ: 'JWT' }, { iss: env.IAP_ISSUER, iat: secs(), exp: secs() + 300, aud: 'appstoreconnect-v1', bid: IOS }, env.IAP_SECRET);
    for (const host of ['api.storekit', 'api.storekit-sandbox']) { // TestFlight và người duyệt app của Apple mua ở sandbox
      const r = await ask(`https://${host}.apple.com/inApps/v1/transactions/${tx}`, { headers: { Authorization: `Bearer ${token}` } });
      if (r.status === 404) continue;
      if (!r.ok) throw new Error(`${host} trả ${r.status}`);
      const p = JSON.parse(atob((await r.json()).signedTransactionInfo.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))); // nhận thẳng từ Apple qua HTTPS nên không cần kiểm chữ ký
      return p.bundleId === IOS && p.productId === sku && !p.revocationDate ? { key: `ios:${p.originalTransactionId}` } : null;
    }
    throw new Error('Apple chưa thấy giao dịch'); // giao dịch mới có khi chậm vài phút
  }
  if (!/^[\w.:-]{10,1000}$/.test(tx)) return null;
  const t = await ask('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: await jwt({ alg: 'RS256', typ: 'JWT' }, { iss: env.PLAY_EMAIL, scope: 'https://www.googleapis.com/auth/androidpublisher', aud: 'https://oauth2.googleapis.com/token', iat: secs(), exp: secs() + 300 }, env.PLAY_SECRET) }) });
  if (!t.ok) throw new Error(`đăng nhập Google Play trả ${t.status}`);
  const headers = { Authorization: `Bearer ${(await t.json()).access_token}` }, at = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${APP}/purchases/products/${sku}/tokens/${tx}`;
  const r = await ask(at, { headers });
  if ([400, 404, 410].includes(r.status)) return null;
  if (!r.ok) throw new Error(`Google Play trả ${r.status}`);
  const p = await r.json();
  if (p.purchaseState === 2) throw new Error('chưa trả tiền xong');
  if (p.purchaseState !== 0) return null;
  const done = GOODS[sku] ? p.consumptionState === 1 : p.acknowledgementState === 1;
  return { key: `android:${tx}`, close: async () => { if (done) return; const c = await ask(`${at}:${GOODS[sku] ? 'consume' : 'acknowledge'}`, { method: 'POST', headers }); if (!c.ok) throw new Error(`Google Play không nhận đã giao: ${c.status}`); } };
}
