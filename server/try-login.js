/** Chỉ để thử: máy chủ thật nhưng Google, Facebook, Apple là giả, mã đăng nhập chính là tên người dùng. Lệnh chạy: xem try-login.mjs. */
import { env } from 'cloudflare:workers';
const bin = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)), alg = { name: 'ECDSA', namedCurve: 'P-256', hash: 'SHA-256' };
/** Kiểm như Apple: mật khẩu phải do đúng khoá .p8 ký, còn hạn và đúng nơi nhận. */
async function signed(jwt) {
  const [h, p, s] = jwt.split('.'), jwk = await crypto.subtle.exportKey('jwk', await crypto.subtle.importKey('pkcs8', bin(env.APPLE_SECRET), alg, true, ['sign']));
  const pub = await crypto.subtle.importKey('jwk', { kty: jwk.kty, crv: jwk.crv, x: jwk.x, y: jwk.y }, alg, false, ['verify']), c = JSON.parse(atob(p.replace(/-/g, '+').replace(/_/g, '/')));
  return await crypto.subtle.verify(alg, pub, bin(s), new TextEncoder().encode(`${h}.${p}`)) && c.iss === env.APPLE_TEAM && c.sub === env.APPLE_ID && c.aud === 'https://appleid.apple.com' && c.exp > Date.now() / 1000;
}
globalThis.fetch = async (url, init) => {
  const u = new URL(url), q = new URLSearchParams(init.body ?? u.search), user = q.get('code');
  if (user === 'hong') return new Response('{}', { status: 400 });
  if (u.hostname === 'appleid.apple.com' && !await signed(q.get('client_secret'))) return new Response('{}', { status: 400 });
  if (u.pathname === '/auth/revoke') { console.log('ĐÃ GỠ', q.get('token')); return new Response(''); }
  if (u.hostname === 'appleid.apple.com' || u.hostname === 'oauth2.googleapis.com') return Response.json({ id_token: `x.${btoa(JSON.stringify({ aud: q.get('client_id'), sub: user }))}.x`, refresh_token: `giu-${user}` });
  if (u.pathname.endsWith('/access_token')) return Response.json({ access_token: user });
  return Response.json({ id: init.headers.Authorization.replace('Bearer ', '') });
};
export { default, Lobby } from './worker.js';
