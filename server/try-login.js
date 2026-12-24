/** Chỉ để thử: máy chủ thật nhưng Google, Facebook là giả, mã đăng nhập chính là tên người dùng. Lệnh chạy: xem try-login.mjs. */
globalThis.fetch = async (url, init) => {
  const u = new URL(url), q = new URLSearchParams(init.body ?? u.search), user = q.get('code');
  if (user === 'hong') return new Response('{}', { status: 400 });
  if (u.hostname === 'oauth2.googleapis.com') return Response.json({ id_token: `x.${btoa(JSON.stringify({ aud: q.get('client_id'), sub: user }))}.x` });
  if (u.pathname.endsWith('/access_token')) return Response.json({ access_token: user });
  return Response.json({ id: init.headers.Authorization.replace('Bearer ', '') });
};
export { default, Lobby } from './worker.js';
