/* SikiaIQ session cookie helper (Cloudflare Pages "advanced mode" worker).
   Put this file next to index.html in the folder you upload. It keeps the long-lived
   refresh token in an HttpOnly cookie, so page scripts can never read it.
   Delete the file and re-upload to switch it off: the page falls back to its old behaviour.
   Every request that is not /__s/... is passed straight to your normal site files. */
const SUPA = 'https://xjfbytiyzpeijbpnfhuc.supabase.co';
const KEY = 'sb_publishable_aOnmFvGYeevP6fVd4qxFZw_K6tcC7MC';   // the public key, already in the page
const CK = '__Host-vq_rt';
const MONTH = 60 * 60 * 24 * 30;
const TOKEN_OK = /^[A-Za-z0-9._~-]{6,400}$/;

const J = (obj, status, cookie) => {
  const h = new Headers({ 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  if (cookie) h.append('Set-Cookie', cookie);
  return new Response(JSON.stringify(obj), { status: status || 200, headers: h });
};
const setCk = (v, remember) => CK + '=' + v + '; Path=/; Secure; HttpOnly; SameSite=Strict' + (remember ? '; Max-Age=' + MONTH : '');
const clrCk = () => CK + '=; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=0';
function readCk(req) { const m = (req.headers.get('Cookie') || '').split(/;\s*/).find((c) => c.startsWith(CK + '=')); return m ? m.slice(CK.length + 1) : ''; }
function sameOrigin(req) {
  const o = req.headers.get('Origin'), self = new URL(req.url).origin;
  return req.headers.get('X-VQ') === '1' && o === self && (req.headers.get('Sec-Fetch-Site') || 'same-origin') === 'same-origin';
}

export default {
  async fetch(req, env) {
    const u = new URL(req.url);
    if (!u.pathname.startsWith('/__s/')) return env.ASSETS.fetch(req);
    const op = u.pathname.slice(5);
    if (op === 'ping' && req.method === 'GET') return J({ vq: 1 });
    if (req.method !== 'POST' || !sameOrigin(req)) return J({ error: 'Not allowed' }, 403);
    let b = {}; try { b = await req.json(); } catch (e) {}
    const remember = b && b.remember === true;
    if (op === 'clear') return J({ ok: true }, 200, clrCk());
    if (op === 'keep') {
      if (!b || typeof b.refresh_token !== 'string' || !TOKEN_OK.test(b.refresh_token)) return J({ error: 'Bad request' }, 400);
      return J({ ok: true }, 200, setCk(b.refresh_token, remember));
    }
    if (op === 'refresh') {
      const rt = readCk(req) || (b && typeof b.refresh_token === 'string' ? b.refresh_token : '');
      if (!TOKEN_OK.test(rt)) return J({ error: 'No session' }, 401, clrCk());
      let r, j = null;
      try {
        r = await fetch(SUPA + '/auth/v1/token?grant_type=refresh_token', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: KEY, 'X-Forwarded-For': req.headers.get('CF-Connecting-IP') || '' }, body: JSON.stringify({ refresh_token: rt }) });
        j = await r.json();
      } catch (e) { return J({ error: 'Could not reach sign-in service' }, 502); }          // keep the cookie: a network blip must not sign anyone out
      const transient = r.status >= 500 || r.status === 429;
      if (!r.ok || !j || !j.access_token || !j.refresh_token) return J({ error: 'Session ended' }, transient ? 502 : 401, transient ? null : clrCk());
      const rest = Object.assign({}, j); delete rest.refresh_token;
      return J(rest, 200, setCk(j.refresh_token, remember));
    }
    return J({ error: 'Not found' }, 404);
  },
};
