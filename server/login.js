/** Đăng nhập Google, Facebook (OAuth). Chỉ xin mã người dùng, không xin tên hay email; mã và token không lưu lại, chỉ giữ bản băm. */
const FB = 'v27.0';
const VIA = {
  google: { page: 'https://accounts.google.com/o/oauth2/v2/auth', scope: 'openid', extra: { prompt: 'select_account' } },
  facebook: { page: `https://www.facebook.com/${FB}/dialog/oauth`, scope: 'public_profile' },
};
const keys = (env, via) => ({ id: env[`${via.toUpperCase()}_ID`], secret: env[`${via.toUpperCase()}_SECRET`] });

/** Những nơi đã đặt đủ khoá; chưa đặt thì game không hiện nút. */
export const logins = (env) => Object.keys(VIA).filter((v) => { const k = keys(env, v); return k.id && k.secret; });
export const backTo = (host, via) => `${host}/auth/${via}`;

export function askUrl(env, via, host, state) {
  const { page, scope, extra } = VIA[via];
  return `${page}?${new URLSearchParams({ client_id: keys(env, via).id, redirect_uri: backTo(host, via), response_type: 'code', scope, state, ...extra })}`;
}

async function json(url, init) {
  const r = await fetch(url, { ...init, signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`${new URL(url).hostname} trả ${r.status}`);
  return r.json();
}

/** Đổi mã lấy từ trang đăng nhập thành bản băm của người dùng. @returns {Promise<string|null>} */
export async function whoIs(env, via, host, code) {
  const { id, secret } = keys(env, via), ask = { client_id: id, client_secret: secret, redirect_uri: backTo(host, via), code };
  let user;
  try {
    if (via === 'google') {
      const { id_token: t } = await json('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ ...ask, grant_type: 'authorization_code' }) });
      const p = JSON.parse(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))); // nhận thẳng từ Google qua HTTPS nên không cần kiểm chữ ký
      user = p.aud === id && p.sub;
    } else {
      const { access_token: t } = await json(`https://graph.facebook.com/${FB}/oauth/access_token?${new URLSearchParams(ask)}`);
      user = (await json(`https://graph.facebook.com/${FB}/me?fields=id`, { headers: { Authorization: `Bearer ${t}` } })).id;
    }
  } catch (e) { console.error('đăng nhập', via, e.message); }
  if (!user) return null;
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${via}:${user}`));
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Trang cuối cho bản iPhone, Android: hiện mã để nhập vào game. */
export const codePage = (code) => new Response(`<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Taekwondo Tournament</title>
<style>body{margin:0;min-height:100vh;display:grid;place-content:center;gap:12px;padding:24px;text-align:center;font:18px/1.5 system-ui;color:#14213d;background:#eef4ff}b{font-size:56px;letter-spacing:.15em}p{margin:0;max-width:22em}</style>
${code ? `<p>Quay lại game và nhập mã</p><b>${code}</b><p>Chỉ nhập vào game trên máy của bạn. Ai hỏi xin mã này cũng đừng đưa.</p>` : '<p>Chưa đăng nhập được. Quay lại game và thử lại nhé.</p>'}`, {
  status: code ? 200 : 400,
  headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'" },
});
