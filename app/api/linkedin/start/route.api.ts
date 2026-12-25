export const runtime = "nodejs";
export const dynamic = "force-dynamic";
import { fail, handler } from '@/lib/server/http';
import { linkedinConfigured, STATE_COOKIE } from '@/lib/server/linkedin';
import { appUrl, newState, sealCookie } from '@/lib/server/session';

export const GET = handler(async (req) => {
  if (!linkedinConfigured()) return fail(503, 'not_configured', 'Direct LinkedIn posting is not set up on this server.');
  const back = new URL(req.url).searchParams.get('back') ?? '/';
  const state = newState();
  // Only same-site paths are kept as the way back.
  await sealCookie(STATE_COOKIE, JSON.stringify({ state, back: /^\/(?![/\\])/.test(back) ? back.slice(0, 500) : '/' }), 600);
  const u = new URL('https://www.linkedin.com/oauth/v2/authorization');
  u.search = new URLSearchParams({ response_type: 'code', client_id: process.env.LINKEDIN_CLIENT_ID!, redirect_uri: `${appUrl(req)}/api/linkedin/callback`, state, scope: 'openid profile w_member_social' }).toString();
  return Response.redirect(u);
}, { name: 'li-start', limit: 10 });
