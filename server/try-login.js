/** Chỉ để thử: máy chủ thật nhưng Google, Facebook, Apple và hai store là giả, mã đăng nhập chính là tên người dùng. Lệnh chạy: xem try-login.mjs. */
import { env } from 'cloudflare:workers';
const bin = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)), alg = { name: 'ECDSA', namedCurve: 'P-256', hash: 'SHA-256' };
/** Kiểm như Apple: mật khẩu phải do đúng khoá .p8 ký, còn hạn và đúng nơi nhận. */
async function signed(jwt) {
  const [h, p, s] = jwt.split('.'), jwk = await crypto.subtle.exportKey('jwk', await crypto.subtle.importKey('pkcs8', bin(env.APPLE_SECRET), alg, true, ['sign']));
  const pub = await crypto.subtle.importKey('jwk', { kty: jwk.kty, crv: jwk.crv, x: jwk.x, y: jwk.y }, alg, false, ['verify']), c = JSON.parse(atob(p.replace(/-/g, '+').replace(/_/g, '/')));
  return await crypto.subtle.verify(alg, pub, bin(s), new TextEncoder().encode(`${h}.${p}`)) && c.iss === env.APPLE_TEAM && c.sub === env.APPLE_ID && c.aud === 'https://appleid.apple.com' && c.exp > Date.now() / 1000;
}
const pub = async (pem, a) => { const { kty, n, e, crv, x, y } = await crypto.subtle.exportKey('jwk', await crypto.subtle.importKey('pkcs8', bin(pem), a, true, ['sign'])); return crypto.subtle.importKey('jwk', { kty, n, e, crv, x, y }, a, false, ['verify']); };
/** Giấy thông hành ký đúng khoá, trả về phần nội dung. */
async function pass(token, pem, a) { const [h, p, s] = token.split('.'); return await crypto.subtle.verify(a, await pub(pem, a), bin(s), new TextEncoder().encode(`${h}.${p}`)) && JSON.parse(atob(p.replace(/-/g, '+').replace(/_/g, '/'))); }
/** Store giả. Apple: mã giao dịch bắt đầu bằng 1 = xu 1000, 2 = gói ủng hộ, 3 = đã hoàn tiền, 4 = app khác, 9 = chưa thấy; số chẵn cuối thì nằm ở sandbox. Google: tên mã nói lên trạng thái. */
const used = new Set();
async function store(u, init) {
  const auth = init.headers?.Authorization?.replace('Bearer ', '');
  if (u.hostname.startsWith('api.storekit')) {
    const c = await pass(auth, env.IAP_SECRET, alg), id = u.pathname.split('/').at(-1);
    if (!c || c.iss !== env.IAP_ISSUER || c.aud !== 'appstoreconnect-v1' || !c.bid) return new Response('', { status: 401 });
    if (id[0] === '9' || (id.at(-1) % 2 === 0) !== u.hostname.includes('sandbox')) return new Response('{}', { status: 404 });
    return Response.json({ signedTransactionInfo: `x.${btoa(JSON.stringify({ bundleId: id[0] === '4' ? 'com.khac' : c.bid, productId: id[0] === '2' ? 'supporter' : 'coins_1000', originalTransactionId: id, revocationDate: id[0] === '3' ? 1 : undefined }))}.x` });
  }
  if (auth !== 'play-ok') return new Response('', { status: 401 });
  const [token, what] = u.pathname.split('/tokens/')[1].split(':');
  if (what) { console.log('GOOGLE', what, token); used.add(token); return new Response(''); }
  if (token.startsWith('khong-co')) return new Response('{}', { status: 404 });
  return Response.json({ purchaseState: token.startsWith('cho-tra') ? 2 : token.startsWith('huy') ? 1 : 0, consumptionState: used.has(token) ? 1 : 0, acknowledgementState: 0 });
}
globalThis.fetch = async (url, init) => {
  const u = new URL(url);
  if (/storekit|androidpublisher/.test(u.hostname)) return store(u, init);
  if (init.body?.get?.('assertion')) { const c = await pass(init.body.get('assertion'), env.PLAY_SECRET, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }); return c?.iss === env.PLAY_EMAIL ? Response.json({ access_token: 'play-ok' }) : new Response('', { status: 400 }); }
  const q = new URLSearchParams(init.body ?? u.search), user = q.get('code');
  if (user === 'hong') return new Response('{}', { status: 400 });
  if (u.hostname === 'appleid.apple.com' && !await signed(q.get('client_secret'))) return new Response('{}', { status: 400 });
  if (u.pathname === '/auth/revoke') { console.log('ĐÃ GỠ', q.get('token')); return new Response(''); }
  if (u.hostname === 'appleid.apple.com' || u.hostname === 'oauth2.googleapis.com') return Response.json({ id_token: `x.${btoa(JSON.stringify({ aud: q.get('client_id'), sub: user }))}.x`, refresh_token: `giu-${user}` });
  if (u.pathname.endsWith('/access_token')) return Response.json({ access_token: user });
  return Response.json({ id: init.headers.Authorization.replace('Bearer ', '') });
};
export { default, Lobby } from './worker.js';
