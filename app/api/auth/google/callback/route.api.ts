export const runtime = "nodejs";
export const dynamic = "force-dynamic";
import { handler } from '@/lib/server/http';
import { appUrl, authConfig, openCookie, safeEqual, startSession } from '@/lib/server/session';

export const GET = handler(async (req) => {
  const back = (r: string) => Response.redirect(`${appUrl(req)}/observatory?signin=${r}`);
  const q = new URL(req.url).searchParams;
  const state = await openCookie('gitopolis_gstate');
  const code = q.get('code');
  if (!authConfig().google || !state || !code || !safeEqual(state, q.get('state') ?? '')) return back('failed');
  const t = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', signal: AbortSignal.timeout(10_000),
    body: new URLSearchParams({ code, client_id: process.env.GOOGLE_CLIENT_ID!, client_secret: process.env.GOOGLE_CLIENT_SECRET!, redirect_uri: `${appUrl(req)}/api/auth/google/callback`, grant_type: 'authorization_code' }),
  });
  if (!t.ok) return back('failed');
  const { access_token } = (await t.json()) as { access_token: string };
  const r = await fetch('https://openidconnect.googleapis.com/v1/userinfo', { headers: { Authorization: `Bearer ${access_token}` }, signal: AbortSignal.timeout(10_000) });
  const me = (await r.json()) as { email?: string; email_verified?: boolean };
  if (!r.ok || !me.email || me.email_verified !== true) return back('failed');
  await startSession(me.email);
  return back('ok');
}, { name: 'google-callback', limit: 10 });
