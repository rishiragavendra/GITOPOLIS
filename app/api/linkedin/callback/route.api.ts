export const runtime = "nodejs";
export const dynamic = "force-dynamic";
import { handler } from '@/lib/server/http';
import { linkedinConfigured, STATE_COOKIE, TOKEN_COOKIE } from '@/lib/server/linkedin';
import { appUrl, openCookie, safeEqual, sealCookie } from '@/lib/server/session';

export const GET = handler(async (req) => {
  const q = new URL(req.url).searchParams;
  const raw = await openCookie(STATE_COOKIE);
  const saved = raw ? (JSON.parse(raw) as { state: string; back: string }) : null;
  const done = (r: string) => { const u = new URL(saved?.back ?? '/', appUrl(req)); u.searchParams.set('linkedin', r); return Response.redirect(u); };
  const code = q.get('code');
  if (!linkedinConfigured() || !saved || !code || !safeEqual(saved.state, q.get('state') ?? '')) return done('failed');
  const r = await fetch('https://www.linkedin.com/oauth/v2/accessToken', {
    method: 'POST', signal: AbortSignal.timeout(10_000),
    body: new URLSearchParams({ grant_type: 'authorization_code', code, client_id: process.env.LINKEDIN_CLIENT_ID!, client_secret: process.env.LINKEDIN_CLIENT_SECRET!, redirect_uri: `${appUrl(req)}/api/linkedin/callback` }),
  });
  if (!r.ok) return done('failed');
  const t = (await r.json()) as { access_token: string; expires_in: number };
  await sealCookie(TOKEN_COOKIE, t.access_token, Math.min(t.expires_in, 3600)); // one hour is plenty for a post
  return done('connected');
}, { name: 'li-callback', limit: 10 });
