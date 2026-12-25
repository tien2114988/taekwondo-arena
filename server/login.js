/** Đăng nhập Google, Facebook, Apple (OAuth). Chỉ xin mã người dùng, không xin tên hay email; chỉ giữ bản băm; riêng Apple giữ thêm token để gỡ liên kết khi người chơi xoá dữ liệu (App Store bắt buộc). */
const FB = 'v27.0';
const VIA = {
  google: { page: 'https://accounts.google.com/o/oauth2/v2/auth', scope: 'openid', extra: { prompt: 'select_account' } },
  facebook: { page: `https://www.facebook.com/${FB}/dialog/oauth`, scope: 'public_profile' },
  apple: { page: 'https://appleid.apple.com/auth/authorize', scope: '', extra: { response_mode: 'query' } }, // không xin gì thì Apple mới cho trả về bằng GET
};
const TOKEN = { google: 'https://oauth2.googleapis.com/token', apple: 'https://appleid.apple.com/auth/token' };
const keys = (env, via) => ({ id: env[`${via.toUpperCase()}_ID`], secret: env[`${via.toUpperCase()}_SECRET`] });

/** Những nơi đã đặt đủ khoá; chưa đặt thì game không hiện nút. */
export const logins = (env) => Object.keys(VIA).filter((v) => { const k = keys(env, v); return k.id && k.secret && (v !== 'apple' || (env.APPLE_TEAM && env.APPLE_KEY)); });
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

const b64 = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
/** Ký một giấy thông hành ngắn hạn bằng khoá riêng (.p8 của Apple, khoá tài khoản dịch vụ của Google). */
export async function jwt(head, body, pem) {
  const alg = head.alg === 'ES256' ? { name: 'ECDSA', namedCurve: 'P-256', hash: 'SHA-256' } : { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };
  const raw = Uint8Array.from(atob(pem.replace(/-----[^-]+-----|\\n|\s/g, '')), (c) => c.charCodeAt(0)), key = await crypto.subtle.importKey('pkcs8', raw, alg, false, ['sign']); // \\n: khoá chép từ file JSON của Google
  const text = [head, body].map((o) => b64(new TextEncoder().encode(JSON.stringify(o)))).join('.');
  return `${text}.${b64(await crypto.subtle.sign(alg, key, new TextEncoder().encode(text)))}`;
}
/** Apple không cấp mật khẩu sẵn mà cấp khoá riêng để tự ký một mật khẩu mỗi lần dùng. */
const appleSecret = (env) => { const { id, secret } = keys(env, 'apple'), now = Math.floor(Date.now() / 1000); return jwt({ alg: 'ES256', kid: env.APPLE_KEY }, { iss: env.APPLE_TEAM, iat: now, exp: now + 300, aud: 'https://appleid.apple.com', sub: id }, secret); };

/** Người chơi đã xoá dữ liệu: gỡ game khỏi tài khoản Apple của họ. */
export async function unlinkApple(env, token) {
  try {
    const r = await fetch('https://appleid.apple.com/auth/revoke', { method: 'POST', body: new URLSearchParams({ client_id: env.APPLE_ID, client_secret: await appleSecret(env), token, token_type_hint: 'refresh_token' }), signal: AbortSignal.timeout(8000) });
    if (!r.ok) throw new Error(`trả ${r.status}`);
  } catch (e) { console.error('gỡ Apple', e.message); }
}

/** Đổi mã lấy từ trang đăng nhập thành bản băm của người dùng. @returns {Promise<{who:string, token?:string}|null>} `token`: chỉ có với Apple */
export async function whoIs(env, via, host, code) {
  const { id, secret } = keys(env, via);
  let user, token;
  try {
    const ask = { client_id: id, client_secret: via === 'apple' ? await appleSecret(env) : secret, redirect_uri: backTo(host, via), code };
    if (TOKEN[via]) {
      const { id_token: t, refresh_token } = await json(TOKEN[via], { method: 'POST', body: new URLSearchParams({ ...ask, grant_type: 'authorization_code' }) });
      const p = JSON.parse(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))); // nhận thẳng từ Google, Apple qua HTTPS nên không cần kiểm chữ ký
      user = p.aud === id && p.sub;
      if (via === 'apple') token = refresh_token;
    } else {
      const { access_token: t } = await json(`https://graph.facebook.com/${FB}/oauth/access_token?${new URLSearchParams(ask)}`);
      user = (await json(`https://graph.facebook.com/${FB}/me?fields=id`, { headers: { Authorization: `Bearer ${t}` } })).id;
    }
  } catch (e) { console.error('đăng nhập', via, e.message); }
  if (!user) return null;
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${via}:${user}`));
  return { who: [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join(''), token };
}

/** Trang cuối cho bản app. `go`: địa chỉ đưa mã thẳng về game (Android); không có thì hiện mã để nhập (app 1.9 trở về trước). */
export const lastPage = (code, go) => new Response(`<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">${go ? `<meta http-equiv="refresh" content="0;url=${go}">` : ''}<title>Taekwondo Tournament</title>
<style>:root{color-scheme:only light}body{margin:0;min-height:100vh;display:grid;place-content:center;gap:12px;padding:24px;text-align:center;font:18px/1.5 system-ui;color:#14213d;background:#d0ddf1}b{font-size:56px;letter-spacing:.15em}p{margin:0;max-width:22em}</style>
${go ? '<p>Đang quay lại game…</p><p>Chờ lâu không thấy gì thì đóng trang này.</p>' : code ? `<p>Quay lại game và nhập mã</p><b>${code}</b><p>Chỉ nhập vào game trên máy của bạn. Ai hỏi xin mã này cũng đừng đưa.</p>` : '<p>Chưa đăng nhập được. Quay lại game và thử lại nhé.</p>'}`, {
  status: code || go ? 200 : 400,
  headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'" },
});
