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


/* ---- Share card for /s/<code> links (moved here from functions/s/[slug].js, because a _worker.js makes Cloudflare ignore the functions folder).
   WhatsApp, Facebook, X, Telegram and LinkedIn read the title and picture from this page; a person who taps the link is sent on to /engage.html. ---- */
const BOT = /whatsapp|facebookexternalhit|facebot|meta-externalagent|twitterbot|telegrambot|linkedinbot|slackbot|discordbot|skypeuripreview|pinterest|embedly|bot\b/i;
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
async function shareCard(request, rawSlug) {
  const slug = String(rawSlug || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40);
  const origin = new URL(request.url).origin;
  const srcq = (new URL(request.url).searchParams.get('src') || '').toLowerCase().replace(/[^a-z]/g, '').slice(0, 12);
  const target = origin + '/engage.html?s=' + encodeURIComponent(slug) + (srcq ? '&src=' + srcq : '');
  if (!slug) return Response.redirect(origin + '/', 302);
  const peek = new URL(request.url).searchParams.get('card') === '1'; // add ?card=1 to see the card a bot sees
  if (!peek && !BOT.test(request.headers.get('user-agent') || '')) return Response.redirect(target, 302);
  let title = 'Have your say', desc = 'Tap to take part. It only takes a minute.', img = '', wide = false;
  try {
    const r = await fetch(SUPA + '/rest/v1/rpc/pe_public_get', {
      method: 'POST',
      headers: { apikey: KEY, Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_slug: slug, p_preview: false }),
    });
    const e = r.ok ? await r.json() : null;
    if (e && e.title) {
      try {
        const si = e.settings && e.settings.share_image;
        const okImg = (u) => typeof u === 'string' && /^https:\/\/[^\s"'<>]{4,500}$/.test(u);
        const qi = (Array.isArray(e.questions) ? e.questions : []).find((q) => q && okImg(q.img));
        const mf = e.settings && e.settings.material && e.settings.material.file;
        if (si && String(si).indexOf(SUPA + '/storage/') === 0) { img = si; wide = true; } else if (qi) img = qi.img; else if (mf && mf.url && String(mf.url).indexOf(SUPA + '/storage/') === 0 && /\.(jpe?g|png|webp)(\?|$)/i.test(mf.url)) img = mf.url;
      } catch (x) {}
      title = String(e.title).slice(0, 90);
      const who = e.org_label ? String(e.org_label).slice(0, 60) : '';
      desc = (e.description ? String(e.description).replace(/\s+/g, ' ').slice(0, 160) : (who ? who + ' wants to hear from you.' : desc));
    }
  } catch (err) { /* fall back to the generic card */ }
  const pic = img || (origin + '/og-image-sikiaiq.png');
  const html = '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>' + esc(title) + '</title>' +
    '<meta name="robots" content="noindex"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<meta property="og:type" content="website"><meta property="og:title" content="' + esc(title) + '">' +
    '<meta property="og:description" content="' + esc(desc) + '"><meta property="og:url" content="' + esc(origin + '/s/' + slug) + '">' +
    '<meta property="og:image" content="' + esc(pic) + '"><meta property="og:image:secure_url" content="' + esc(pic) + '">' +
    (wide ? '<meta property="og:image:type" content="image/jpeg">' : '') + '<meta property="og:image:alt" content="' + esc(title) + '">' +
    (wide ? '<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">' : '') + '<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="' + esc(title) + '">' +
    '<meta name="twitter:description" content="' + esc(desc) + '"><meta name="twitter:image" content="' + esc(pic) + '">' +
    '</head><body style="font-family:Arial,sans-serif;max-width:620px;margin:24px auto;padding:0 12px"><img src="' + esc(pic) + '" alt="" style="width:100%;border-radius:10px"><h2>' + esc(title) + '</h2><p>' + esc(desc) + '</p><p><a href="' + esc(target) + '">Open the poll</a></p>' + (peek ? '<p style="color:#888;font-size:13px">Share picture: ' + (wide ? 'custom (made from your option pictures)' : img ? 'option picture' : 'default') + '</p>' : '') + '</body></html>';
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300' } });
}

export default {
  async fetch(req, env) {
    const u = new URL(req.url);
    const sm = u.pathname.match(/^\/s\/([A-Za-z0-9_-]{1,40})\/?$/);
    if (sm && (req.method === 'GET' || req.method === 'HEAD')) return shareCard(req, sm[1]);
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
