export const runtime = "nodejs";
export const dynamic = "force-dynamic";
import { fail, handler } from '@/lib/server/http';
import { appUrl, authConfig, newState, sealCookie } from '@/lib/server/session';

export const GET = handler(async (req) => {
  if (!authConfig().google) return fail(503, 'not_configured', 'Google sign-in is not set up on this server.');
  const state = newState();
  await sealCookie('gitopolis_gstate', state, 600);
  const u = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  u.search = new URLSearchParams({ client_id: process.env.GOOGLE_CLIENT_ID!, redirect_uri: `${appUrl(req)}/api/auth/google/callback`, response_type: 'code', scope: 'openid email', state, prompt: 'select_account' }).toString();
  return Response.redirect(u);
}, { name: 'google-start', limit: 10 });
